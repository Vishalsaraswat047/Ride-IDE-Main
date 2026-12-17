//! Slash Link relay: secure WebSocket routing between a user's own devices.
//!
//! - Transport: WS/WSS at `/slash/link` (TLS terminates at the reverse
//!   proxy in production — the server never asks clients to expose ports).
//! - Auth: `?deviceId=&linkToken=` (token compared as sha256 hash).
//! - Routing: mobile→desktop commands are delivered ONLY when a live
//!   `slash_grants` row authorizes that exact pair. Desktop→mobile updates
//!   fan out to the user's authorized mobiles. Nothing is queued in the
//!   relay: an offline desktop gets an honest `desktop-offline` receipt.
//! - Devices open OUTBOUND connections; no inbound ports on the PC.

import type { FastifyInstance } from "fastify";
import { WebSocketServer, type WebSocket } from "ws";
import { db, now, type Row } from "../db.js";
import { getDevice, hashLinkToken, hasGrant, touchDevice } from "./slashDb.js";
import { ringCloudMirrorTask } from "../ring/ringCloud.js";
import { spendTaskCredits, refundTaskCredits, TASK_CREDIT_COSTS, type TaskType } from "../credits.js";

interface LinkSocket {
  ws: WebSocket;
  userId: string;
  deviceId: string;
  platform: string;
  alive: boolean;
}

const sockets = new Map<string, LinkSocket>(); // deviceId -> socket

export function isDesktopOnline(deviceId: string): boolean {
  return sockets.has(deviceId);
}

/** Deliver one message to a connected device (used by REST task creation). */
export function sendToDevice(deviceId: string, msg: Record<string, unknown>): boolean {
  return sendTo(deviceId, msg);
}

function sendTo(deviceId: string, msg: Record<string, unknown>): boolean {
  const s = sockets.get(deviceId);
  if (!s || s.ws.readyState !== s.ws.OPEN) return false;
  try {
    s.ws.send(JSON.stringify(msg));
    return true;
  } catch {
    return false;
  }
}

/** Fan out to the user's online mobiles that hold a grant for `desktopId`. */
function sendToGrantedMobiles(userId: string, desktopId: string, msg: Record<string, unknown>): number {
  let n = 0;
  const grants = db
    .prepare("SELECT mobile_device_id FROM slash_grants WHERE user_id = ? AND desktop_device_id = ? AND revoked = 0")
    .all(userId, desktopId) as Row[];
  for (const g of grants) {
    if (sendTo(String(g.mobile_device_id), msg)) n++;
  }
  return n;
}

function notifyMobilesOfPresence(userId: string, desktopId: string, online: boolean): void {
  sendToGrantedMobiles(userId, desktopId, { type: "device.presence", desktopDeviceId: desktopId, online, at: now() });
}

function closeSocket(deviceId: string, ringCode?: number): void {
  const s = sockets.get(deviceId);
  if (!s) return;
  sockets.delete(deviceId);
  touchDevice(deviceId, false);
  if (s.platform === "desktop") notifyMobilesOfPresence(s.userId, deviceId, false);
  try {
    if (s.platform === "ring" && ringCode) s.ws.close(ringCode);
    else s.ws.close();
  } catch {}
}

export function kickDevice(deviceId: string): void {
  closeSocket(deviceId, 4401);
}

export async function registerSlashRelay(app: FastifyInstance): Promise<void> {
  const wss = new WebSocketServer({ noServer: true });
  // A server restart drops all of its sockets, including those whose close
  // event could not be persisted before shutdown.
  db.prepare("UPDATE slash_devices SET online = 0 WHERE online = 1").run();

  app.server.on("upgrade", (req, socket, head) => {
    const url = new URL(req.url ?? "/", "http://x");
    if (url.pathname !== "/slash/link") return; // not ours — other handlers decide
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req));
  });

  // Heartbeat: a socket that misses a full 30s beat cycle is dropped, so dead
  // phones/PCs read offline within ~60s, never stuck online.
  const beat = setInterval(() => {
    for (const [id, s] of sockets) {
      if (!s.alive) {
        closeSocket(id);
        continue;
      }
      s.alive = false;
      try {
        s.ws.ping();
      } catch {
        closeSocket(id);
      }
    }
  }, 30_000);
  beat.unref?.();
  app.addHook("preClose", async () => {
    clearInterval(beat);
    for (const ws of wss.clients) ws.terminate();
    wss.close();
  });

  wss.on("connection", (ws: WebSocket, req) => {
    const url = new URL(req.url ?? "/", "http://x");
    const deviceId = String(url.searchParams.get("deviceId") ?? "");
    const linkToken = String(url.searchParams.get("linkToken") ?? "");
    const dev = deviceId ? getDevice(deviceId) : undefined;
    if (!dev || !dev.authorized || dev.link_token_hash !== hashLinkToken(linkToken)) {
      // Defer the 4401 close so the upgraded socket is flowing first; some
      // proxies drop a close frame sent synchronously during the handshake,
      // which left the simulator stuck on "Reconnecting…" with a stale device.
      setTimeout(() => {
        try {
          ws.close(4401, "unauthorized device");
        } catch {}
      }, 30);
      setTimeout(() => {
        try { ws.terminate(); } catch {}
      }, 1500);
      return;
    }
    // Single session per device: the newest connection wins.
    closeSocket(deviceId, 4409);
    const sess: LinkSocket = { ws, userId: String(dev.user_id), deviceId, platform: String(dev.platform), alive: true };
    sockets.set(deviceId, sess);
    touchDevice(deviceId, true);
    if (sess.platform === "desktop") notifyMobilesOfPresence(sess.userId, deviceId, true);
    ws.send(JSON.stringify({ type: "link.hello", deviceId, at: now() }));
    flushQueuedTasksForDevice(sess);

    ws.on("pong", () => {
      if (sockets.get(deviceId) !== sess) return;
      sess.alive = true;
      touchDevice(deviceId, true);
    });
    ws.on("message", (raw) => {
      if (sockets.get(deviceId) !== sess) return;
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      if (msg && typeof msg === "object" && !Array.isArray(msg)) handleLinkMessage(sess, msg);
    });
    ws.on("close", () => {
      if (sockets.get(deviceId) === sess) {
        sockets.delete(deviceId);
        touchDevice(deviceId, false);
        if (sess.platform === "desktop") notifyMobilesOfPresence(sess.userId, deviceId, false);
      }
    });
    ws.on("error", () => {});
  });
}

/**
 * On (re)connect, redeliver work that was queued while this device was
 * offline. Without this, `waiting_device` tasks were a dead end: only a
 * manual GET /api/slash/tasks poll could ever recover them.
 */
function flushQueuedTasksForDevice(sess: LinkSocket): void {
  try {
    const rows = db
      .prepare(
        "SELECT * FROM slash_tasks WHERE user_id = ? AND exec_device = ? AND status IN ('queued', 'waiting_device') ORDER BY created_at ASC LIMIT 20",
      )
      .all(sess.userId, sess.deviceId) as Row[];
    for (const row of rows) {
      sendTo(sess.deviceId, { type: "task.request", taskId: String(row.task_id), title: String(row.title ?? ""), destination: String(row.destination ?? ""), at: now() });
    }
  } catch { /* tasks table may not exist on a brand-new install */ }
}

function handleLinkMessage(sess: LinkSocket, msg: Record<string, unknown>): void {
  const type = String(msg.type ?? "");
  const nowMs = now();
  if (msg.taskId) {
    const owner = db.prepare("SELECT user_id, destination FROM slash_tasks WHERE task_id = ?")
      .get(String(msg.taskId)) as Row | undefined;
    if (owner && (owner.user_id !== sess.userId || owner.destination === "cloud")) {
      sess.ws.send(JSON.stringify({ type: "command.rejected", reason: "not-device-task", at: nowMs }));
      return;
    }
  }

  // ── mobile → desktop commands (grant-gated) ──────────────────────────
  if (sess.platform === "android") {
    // A phone acting as EXECUTOR reports its own terminal state here. Mirror
    // it directly so the result survives even when the desktop is offline
    // (and never gets clobbered back to waiting_device by the receipt below).
    const isTerminal = type === "task.result" || type === "task.done" || (type === "task.status" && ["completed", "failed", "cancelled"].includes(String(msg.status ?? "")));
    if (isTerminal && msg.taskId) {
      const status = String(msg.status ?? "completed");
      db.prepare("UPDATE slash_tasks SET status = ?, result_summary = COALESCE(?, result_summary), error = COALESCE(?, error), updated_at = ? WHERE task_id = ? AND user_id = ?").run(
        status,
        msg.summary ? String(msg.summary) : null,
        msg.error ? String(msg.error) : null,
        nowMs,
        String(msg.taskId),
        sess.userId,
      );
      if (status === "completed") {
        const spent = spendTaskCredits({ userId: sess.userId, taskType: inferTaskType({ ...msg, destination: "phone" }), taskId: String(msg.taskId), credits: typeof msg.credits === "number" ? Number(msg.credits) : undefined, provider: typeof msg.provider === "string" ? String(msg.provider) : "none", meta: { via: "slash-link-phone", deviceId: sess.deviceId } });
        if (spent.ok) sess.ws.send(JSON.stringify({ type: "credit.balance", taskId: String(msg.taskId), charged: spent.charged, balance: spent.balance, at: nowMs }));
      }
    }
    const desktopId = String(msg.desktopDeviceId ?? msg.execDeviceId ?? "");
    if (!desktopId || !hasGrant(sess.userId, desktopId, sess.deviceId)) {
      // Executor results need no desktop grant to be recorded (done above);
      // only commands TO a desktop are grant-gated.
      if (!isTerminal) sess.ws.send(JSON.stringify({ type: "command.rejected", reason: "no-grant", at: nowMs }));
      return;
    }
    if (!isDesktopOnline(desktopId)) {
      if (isTerminal) return; // already mirrored; nothing to queue on the PC
      // Honest receipt: the PC is not connected, nothing executes there.
      sess.ws.send(
        JSON.stringify({
          type: "task.receipt",
          taskId: String(msg.taskId ?? ""),
          queued: false,
          execDeviceId: desktopId,
          reason: "desktop-offline",
          hint: "Start Slash Desktop on the PC and enable Slash Link, then resend.",
          at: nowMs,
        }),
      );
      db.prepare("UPDATE slash_tasks SET status = 'waiting_device', exec_device = ?, updated_at = ? WHERE task_id = ? AND user_id = ?").run(
        desktopId,
        nowMs,
        String(msg.taskId ?? ""),
        sess.userId,
      );
      return;
    }
    const forward: Record<string, unknown> = { ...msg, fromDeviceId: sess.deviceId, at: nowMs };
    if (!sendTo(desktopId, forward)) {
      sess.ws.send(JSON.stringify({ type: "task.receipt", taskId: String(msg.taskId ?? ""), queued: false, reason: "delivery-failed", at: nowMs }));
    }
    return;
  }

  // ── desktop → phone task dispatch (phone is the executor) ────────────
  // Previously a phone socket could only ever SEND commands to a desktop;
  // there was no path for a desktop/REST task to reach a phone executor.
  if (sess.platform === "desktop" && (type === "task.request" || type === "phone.task")) {
    const phoneId = String(msg.execDeviceId ?? msg.destinationDeviceId ?? msg.mobileDeviceId ?? "");
    if (!phoneId || !hasGrant(sess.userId, sess.deviceId, phoneId)) {
      sess.ws.send(JSON.stringify({ type: "command.rejected", reason: "no-grant", at: nowMs }));
      return;
    }
    if (!sendTo(phoneId, { ...msg, type: "task.request", fromDeviceId: sess.deviceId, at: nowMs })) {
      sess.ws.send(JSON.stringify({ type: "task.receipt", taskId: String(msg.taskId ?? ""), queued: false, reason: "phone-offline", at: nowMs }));
      if (msg.taskId) {
        db.prepare("UPDATE slash_tasks SET status = 'waiting_device', updated_at = ? WHERE task_id = ? AND user_id = ?").run(nowMs, String(msg.taskId), sess.userId);
      }
    }
    return;
  }

  // ── desktop → mobile updates (fan-out to granted mobiles) ────────────
  if (sess.platform === "desktop") {
    const allowed = new Set([
      "task.receipt",
      "task.status",
      "task.progress",
      "task.log",
      "task.result",
      // Desktop Electron client sends `task.done` on success (slashLink.ts);
      // without it here, successful remote completions were silently dropped
      // and never reached the phone, the DB, or the credit ledger.
      "task.done",
      "approval.required",
      "approval.decided",
      "device.presence",
    ]);
    if (!allowed.has(type)) return;
    sendToGrantedMobiles(sess.userId, sess.deviceId, { ...msg, execDeviceId: sess.deviceId, at: nowMs });
    // Mirror terminal state into the shared task record.
    if ((type === "task.status" || type === "task.result" || type === "task.done") && msg.taskId) {
      const status = String(msg.status ?? (type === "task.result" || type === "task.done" ? "completed" : ""));
      if (status) {
        const taskId = String(msg.taskId);
        const task = db.prepare(
          "SELECT t.origin_device, t.title, d.platform FROM slash_tasks t LEFT JOIN slash_devices d ON d.device_id = t.origin_device AND d.user_id = t.user_id WHERE t.task_id = ? AND t.user_id = ?",
        ).get(taskId, sess.userId) as Row | undefined;
        db.prepare("UPDATE slash_tasks SET status = ?, result_summary = COALESCE(?, result_summary), error = COALESCE(?, error), updated_at = ? WHERE task_id = ? AND user_id = ?").run(
          status,
          msg.summary ? String(msg.summary) : null,
          msg.error ? String(msg.error) : null,
          nowMs,
          taskId,
          sess.userId,
        );
        if (task?.platform === "ring") {
          void ringCloudMirrorTask(sess.userId, taskId);
          sendTo(String(task.origin_device), {
            type: "task.update", taskId, title: task.title, status, at: nowMs,
            resultSummary: msg.summary ?? "", error: msg.error ?? "",
          });
        }
        // Charge once, only after the task actually completed. Retries, model
        // fallbacks and duplicate terminal events resolve to the same ledger row.
        if (status === "completed") {
          const taskId = String(msg.taskId);
          const taskType = inferTaskType(msg);
          const spent = spendTaskCredits({
            userId: sess.userId,
            taskType,
            taskId,
            credits: typeof msg.credits === "number" ? Number(msg.credits) : undefined,
            provider: typeof msg.provider === "string" ? String(msg.provider) : "none",
            meta: { via: "slash-link", deviceId: sess.deviceId },
          });
          if (spent.ok) {
            sess.ws.send(JSON.stringify({ type: "credit.balance", taskId, charged: spent.charged, balance: spent.balance, at: nowMs }));
          } else {
            sess.ws.send(JSON.stringify({ type: "credit.error", taskId, error: spent.error, balance: spent.balance, at: nowMs }));
          }
        } else if (status === "failed" || status === "cancelled") {
          // Deliver value or charge nothing: release any provisional charge.
          const refunded = refundTaskCredits(sess.userId, String(msg.taskId), status);
          if (refunded.charged !== 0) {
            sess.ws.send(JSON.stringify({ type: "credit.balance", taskId: String(msg.taskId), charged: refunded.charged, balance: refunded.balance, at: nowMs }));
          }
        }
      }
    }
    return;
  }
}

/**
 * A device may declare its task type. Otherwise infer from the payload so a
 * plain chat turn stays free (0 credits) and never gets charged by accident.
 */
function inferTaskType(msg: Record<string, unknown>): TaskType {
  const declared = String(msg.taskType ?? "") as TaskType;
  if (declared && TASK_CREDIT_COSTS[declared]) return declared;
  if (msg.provider === "duffel") return "booking";
  if (msg.provider === "composio") return "composio_simple";
  if (msg.browser === true || msg.cdpUrl || msg.browserMode) return "browser_simple";
  if (msg.destination === "phone" || msg.mobileUi === true || msg.phone === true || String(msg.taskType ?? "") === "mobile_ui") return "mobile_ui";
  return "chat";
}
