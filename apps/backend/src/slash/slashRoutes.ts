//! Slash REST: devices, pairing, grants, shared tasks/files/threads.
//!
//! One account (`req.user` from the RIDE JWT) owns every row. A phone that
//! signs in sees history — but may COMMAND a PC only through a grant
//! created by claiming a short pairing code shown on that PC.

import { randomInt } from "node:crypto";
import type { FastifyInstance } from "fastify";
import {
  validateEnvelope,
  type TaskApprovalState,
  type TaskArtifactRef,
  type TaskCardData,
  type TaskEvidence,
  type TaskLink,
  type TaskOutputEnvelope,
  type TaskProgressStep,
} from "@ride/contracts";
import { db, genId, now, randToken, type Row } from "../db.js";
import { getDevice, hashLinkToken, hashPairCode, newTaskId, TASK_STATUSES } from "./slashDb.js";
import {
  decideApproval,
  isTaskCardStatus,
  isTaskLifecycleState,
  listTaskOutputs,
  persistTaskOutput,
  readApproval,
  readTaskOutput,
  requestApproval,
  schemaForTask,
} from "./slashTaskOutputs.js";
import {
  appendEvent,
  conversationForTask,
  createConversation,
  getConversation,
  getExecution,
  listConversations,
  listEvents,
  listExecutionsInConversation,
  openExecution,
  type ConversationRow,
  type ExecutionEventRow,
  type ExecutionRow,
} from "./slashExecutions.js";
import { kickDevice, sendToDevice } from "./slashRelay.js";
import { mirrorThreadToCloud, readThreadsFromCloud, type CloudMessage } from "./slashCloud.js";
import { mirrorDevice, supabaseUserIdByEmail } from "../supabase.js";
import { ringCloudGetTask, ringCloudMirrorTask, ringCloudPullTasks } from "../ring/ringCloud.js";

const MAX_FILE_B64 = 8 * 1024 * 1024; // 8 MB per file (~6 MB binary)
const MAX_FILES_PER_TASK = 10;

export async function registerSlashRoutes(app: FastifyInstance): Promise<void> {
  // ── Devices ──────────────────────────────────────────────────────────
  app.post("/api/slash/devices/register", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const body = req.body as { platform?: string; name?: string; appVersion?: string; deviceId?: string };
    const platform = String(body.platform ?? "");
    if (!["desktop", "android"].includes(platform)) return reply.code(400).send({ error: "platform must be desktop|android" });
    const name = String(body.name ?? (platform === "desktop" ? "My Windows PC" : "My Android Phone")).slice(0, 80);
    const linkToken = randToken(32);
    const stamp = now();
    let deviceId = String(body.deviceId ?? "");
    const existing = deviceId ? (db.prepare("SELECT * FROM slash_devices WHERE device_id = ? AND user_id = ?").get(deviceId, req.user.id) as Row | undefined) : undefined;
    if (existing) {
      // Re-register (reinstall): rotate the link token, keep the id + grants.
      db.prepare("UPDATE slash_devices SET name = ?, app_version = ?, link_token_hash = ?, authorized = 1, last_seen = ? WHERE device_id = ?").run(
        name, String(body.appVersion ?? ""), hashLinkToken(linkToken), stamp, deviceId,
      );
    } else {
      deviceId = genId("dev");
      db.prepare(
        "INSERT INTO slash_devices (device_id, user_id, platform, name, app_version, link_token_hash, online, last_seen, authorized, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?, 1, ?)",
      ).run(deviceId, req.user.id, platform, name, String(body.appVersion ?? ""), hashLinkToken(linkToken), stamp, stamp);
    }
    // Cloud copy of the device list, so the Master Panel sees every phone and
    // PC without reading this server's SQLite. Best effort by design: the
    // local registration already succeeded, and the next call retries.
    void (async () => {
      const supaUserId = await supabaseUserIdByEmail(String(req.user!.email ?? "")).catch(() => null);
      if (supaUserId) await mirrorDevice(supaUserId, deviceId, name, platform).catch(() => false);
    })();
    return { deviceId, linkToken, warning: "Store the link token in the OS keystore. It is shown once and only its hash is kept server-side." };
  });

  app.get("/api/slash/devices", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const devices = db.prepare("SELECT device_id, platform, name, app_version, online, last_seen, authorized, created_at FROM slash_devices WHERE user_id = ? AND authorized = 1 ORDER BY created_at").all(req.user.id) as Row[];
    const grants = db.prepare("SELECT id, desktop_device_id, mobile_device_id, scope, created_at FROM slash_grants WHERE user_id = ? AND revoked = 0").all(req.user.id) as Row[];
    return { devices, grants };
  });

  app.delete("/api/slash/devices/:id", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const { id } = req.params as { id: string };
    const dev = getDevice(id);
    if (!dev || dev.user_id !== req.user.id) return reply.code(404).send({ error: "Device not found" });
    db.prepare("UPDATE slash_devices SET authorized = 0, online = 0 WHERE device_id = ?").run(id);
    db.prepare("UPDATE slash_grants SET revoked = 1 WHERE user_id = ? AND (desktop_device_id = ? OR mobile_device_id = ?)").run(req.user.id, id, id);
    kickDevice(id);
    return { ok: true };
  });

  // ── Pairing (QR shows `code`; phone claims it) ────────────────────────
  app.post("/api/slash/pair/request", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const body = req.body as { desktopDeviceId?: string };
    const desktopId = String(body.desktopDeviceId ?? "");
    const dev = getDevice(desktopId);
    if (!dev || dev.user_id !== req.user.id || dev.platform !== "desktop") {
      return reply.code(404).send({ error: "Desktop device not found" });
    }
    const code = String(randomInt(100_000, 1_000_000)); // 6 digits
    const stamp = now();
    db.prepare("INSERT INTO slash_pairing (code_hash, user_id, desktop_device_id, mobile_device_id, expires_at, used, created_at) VALUES (?, ?, ?, NULL, ?, 0, ?)").run(
      hashPairCode(code), req.user.id, desktopId, stamp + 10 * 60 * 1000, stamp,
    );
    return { code, expiresInSec: 600 };
  });

  app.post("/api/slash/pair/claim", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const body = req.body as { code?: string; mobileDeviceId?: string };
    const mobileId = String(body.mobileDeviceId ?? "");
    const mobile = getDevice(mobileId);
    if (!mobile || mobile.user_id !== req.user.id || mobile.platform !== "android") {
      return reply.code(404).send({ error: "Mobile device not found — register this phone first" });
    }
    const row = db.prepare("SELECT * FROM slash_pairing WHERE code_hash = ? AND user_id = ?").get(hashPairCode(String(body.code ?? "")), req.user.id) as Row | undefined;
    if (!row || Number(row.used) || Number(row.expires_at) < now()) {
      return reply.code(404).send({ error: "Invalid or expired pairing code" });
    }
    db.prepare("UPDATE slash_pairing SET used = 1, mobile_device_id = ? WHERE code_hash = ?").run(mobileId, String(row.code_hash));
    const gid = genId("grt");
    db.prepare("INSERT OR IGNORE INTO slash_grants (id, user_id, desktop_device_id, mobile_device_id, scope, revoked, created_at) VALUES (?, ?, ?, ?, 'tasks', 0, ?)").run(
      gid, req.user.id, String(row.desktop_device_id), mobileId, now(),
    );
    // Re-claim after expiry/revoke must re-enable (INSERT OR IGNORE skips).
    db.prepare("UPDATE slash_grants SET revoked = 0 WHERE user_id = ? AND desktop_device_id = ? AND mobile_device_id = ?").run(req.user.id, String(row.desktop_device_id), mobileId);
    return { ok: true, desktopDeviceId: String(row.desktop_device_id) };
  });

  app.delete("/api/slash/grants/:id", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const { id } = req.params as { id: string };
    db.prepare("UPDATE slash_grants SET revoked = 1 WHERE id = ? AND user_id = ?").run(id, req.user.id);
    return { ok: true };
  });

  // ── Shared tasks ─────────────────────────────────────────────────────
  app.post("/api/slash/tasks", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const body = req.body as { title?: string; destination?: string; execDeviceId?: string; originDeviceId?: string; steps?: unknown[] };
    const title = String(body.title ?? "").trim().slice(0, 500);
    if (!title) return reply.code(400).send({ error: "title required" });
    const destination = String(body.destination ?? "desktop");
    if (!["desktop", "phone"].includes(destination)) return reply.code(400).send({ error: "destination must be desktop|phone" });
    // Device identity must be real, owned by this user, and platform-matched:
    // previously any execDeviceId string was accepted, so a task could be
    // addressed to another user's device (or a phone record flipped desktop).
    const originId = body.originDeviceId ? String(body.originDeviceId) : "";
    if (originId) {
      const origin = getDevice(originId);
      if (!origin || String(origin.user_id) !== req.user.id) return reply.code(400).send({ error: "originDeviceId does not belong to this account" });
    }
    const execId = body.execDeviceId ? String(body.execDeviceId) : "";
    if (execId) {
      const exec = getDevice(execId);
      if (!exec || String(exec.user_id) !== req.user.id) return reply.code(400).send({ error: "execDeviceId does not belong to this account" });
      const wantPlatform = destination === "phone" ? "android" : "desktop";
      if (String(exec.platform) !== wantPlatform) return reply.code(400).send({ error: `exec device platform must be ${wantPlatform} for destination ${destination}` });
    }
    const taskId = newTaskId();
    const stamp = now();
    db.prepare(
      "INSERT INTO slash_tasks (task_id, user_id, origin_device, exec_device, destination, title, status, steps_json, progress_json, result_summary, error, files_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 'queued', ?, '{}', '', '', '[]', ?, ?)",
    ).run(taskId, req.user.id, originId, execId || null, destination, title, JSON.stringify(Array.isArray(body.steps) ? body.steps.slice(0, 200) : []), stamp, stamp);
    void ringCloudMirrorTask(req.user.id, taskId);
    // Wake the executor now; if it is offline the row stays queued/waiting
    // and flushQueuedTasksForDevice redelivers it on reconnect.
    let delivered = false;
    if (execId) delivered = sendToDevice(execId, { type: "task.request", taskId, title, destination, at: stamp });
    return { taskId, delivered };
  });

  app.get("/api/slash/tasks", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const q = req.query as { since?: string; limit?: string };
    const since = Number(q.since ?? 0);
    const limit = Math.min(100, Math.max(1, Number(q.limit ?? 50)));
    const rows = db.prepare("SELECT * FROM slash_tasks WHERE user_id = ? AND updated_at > ? ORDER BY updated_at DESC LIMIT ?").all(req.user.id, since, limit) as Row[];
    // Merge cloud-only rows from Supabase (written by the ring or another
    // backend instance) so the app sees ring-originated tasks.
    const seen = new Set(rows.map((r) => String(r.task_id)));
    const cloud = await ringCloudPullTasks(req.user.id, since).catch(() => []);
    for (const c of cloud) {
      if (seen.has(String(c.task_id))) continue;
      rows.push(c);
    }
    rows.sort((a, b) => Number(b.updated_at ?? 0) - Number(a.updated_at ?? 0));
    return { tasks: rows.slice(0, limit).map(publicTask) };
  });

  app.get("/api/slash/tasks/:id", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const { id } = req.params as { id: string };
    let row = db.prepare("SELECT * FROM slash_tasks WHERE task_id = ? AND user_id = ?").get(id, req.user.id) as Row | undefined;
    if (!row) {
      const cloudRow = await ringCloudGetTask(req.user.id, id).catch(() => null);
      if (cloudRow) row = cloudRow;
    }
    if (!row) return reply.code(404).send({ error: "Task not found" });
    return publicTask(row);
  });

  app.patch("/api/slash/tasks/:id", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const { id } = req.params as { id: string };
    const row = db.prepare("SELECT * FROM slash_tasks WHERE task_id = ? AND user_id = ?").get(id, req.user.id) as Row | undefined;
    if (!row) return reply.code(404).send({ error: "Task not found" });
    if (row.destination === "cloud") return reply.code(409).send({ error: "Cloud tasks are updated by the task worker." });
    const body = req.body as { status?: string; progress?: unknown; steps?: unknown[]; resultSummary?: string; error?: string };
    const updates: string[] = [];
    const vals: Array<string | number | bigint | null | Buffer> = [];
    if (body.status !== undefined) {
      if (!(TASK_STATUSES as readonly string[]).includes(String(body.status))) return reply.code(400).send({ error: "Unknown status" });
      updates.push("status = ?");
      vals.push(String(body.status));
    }
    if (body.progress !== undefined) {
      updates.push("progress_json = ?");
      vals.push(JSON.stringify(body.progress).slice(0, 32_000));
    }
    if (body.steps !== undefined && Array.isArray(body.steps)) {
      updates.push("steps_json = ?");
      vals.push(JSON.stringify(body.steps.slice(0, 200)).slice(0, 64_000));
    }
    if (body.resultSummary !== undefined) {
      updates.push("result_summary = ?");
      vals.push(String(body.resultSummary).slice(0, 8_000));
    }
    if (body.error !== undefined) {
      updates.push("error = ?");
      vals.push(String(body.error).slice(0, 4_000));
    }
    if (!updates.length) return reply.code(400).send({ error: "Nothing to update" });
    updates.push("updated_at = ?");
    vals.push(now(), id);
    db.prepare(`UPDATE slash_tasks SET ${updates.join(", ")} WHERE task_id = ?`).run(...vals);
    const updated = db.prepare("SELECT * FROM slash_tasks WHERE task_id = ?").get(id) as Row;
    void ringCloudMirrorTask(req.user.id, id);
    return publicTask(updated);
  });

  // ── Task files (capped, hashed) ──────────────────────────────────────
  app.post("/api/slash/tasks/:id/files", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const { id } = req.params as { id: string };
    const task = db.prepare("SELECT * FROM slash_tasks WHERE task_id = ? AND user_id = ?").get(id, req.user.id) as Row | undefined;
    if (!task) return reply.code(404).send({ error: "Task not found" });
    const body = req.body as { name?: string; dataB64?: string; sha256?: string };
    const name = String(body.name ?? "").split(/[\\/]/).pop()?.slice(0, 120) ?? "";
    const dataB64 = String(body.dataB64 ?? "");
    if (!name || !dataB64) return reply.code(400).send({ error: "name + dataB64 required" });
    if (dataB64.length > MAX_FILE_B64) return reply.code(413).send({ error: "File too large (8 MB cap)" });
    const count = (db.prepare("SELECT COUNT(*) AS c FROM slash_files WHERE task_id = ?").get(id) as Row).c as number;
    if (count >= MAX_FILES_PER_TASK) return reply.code(413).send({ error: "Too many files for this task" });
    const bytes = Buffer.from(dataB64, "base64");
    const { createHash } = await import("node:crypto");
    const digest = createHash("sha256").update(bytes).digest("hex");
    if (body.sha256 && String(body.sha256).toLowerCase() !== digest) {
      return reply.code(422).send({ error: "sha256 mismatch — re-upload" });
    }
    const fid = genId("slf");
    db.prepare("INSERT INTO slash_files (id, task_id, user_id, name, size, sha256, data_b64, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(
      fid, id, req.user.id, name, bytes.length, digest, dataB64, now(),
    );
    return { ok: true, fileId: fid, size: bytes.length, sha256: digest };
  });

  app.get("/api/slash/tasks/:id/files", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const { id } = req.params as { id: string };
    const task = db.prepare("SELECT * FROM slash_tasks WHERE task_id = ? AND user_id = ?").get(id, req.user.id) as Row | undefined;
    if (!task) return reply.code(404).send({ error: "Task not found" });
    const files = db.prepare("SELECT id, name, size, sha256, created_at FROM slash_files WHERE task_id = ? ORDER BY created_at").all(id) as Row[];
    return { files };
  });

  app.get("/api/slash/tasks/:id/files/:fileId", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const { id, fileId } = req.params as { id: string; fileId: string };
    const f = db.prepare("SELECT * FROM slash_files WHERE id = ? AND task_id = ? AND user_id = ?").get(fileId, id, req.user.id) as Row | undefined;
    if (!f) return reply.code(404).send({ error: "File not found" });
    return { id: String(f.id), name: String(f.name), size: Number(f.size), sha256: String(f.sha256), dataB64: String(f.data_b64) };
  });

  // ── Typed task output (the typed card) ───────────────────────────────
  // The renderer kind, the field set, the action set and the permission
  // policy come from the shared registry — the caller may not invent them.
  app.put("/api/slash/tasks/:id/output", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const { id } = req.params as { id: string };
    if (db.prepare("SELECT 1 FROM slash_tasks WHERE task_id=? AND (user_id<>? OR destination='cloud')").get(id,req.user.id)
      || db.prepare("SELECT 1 FROM slash_task_outputs WHERE task_id=? AND user_id<>?").get(id,req.user.id)) {
      return reply.code(409).send({ error: "This task output is not editable." });
    }
    const body = (req.body ?? {}) as Record<string, unknown>;

    const schemaId = String(body.schemaId ?? "");
    const title = String(body.title ?? "").slice(0, 300);
    const targetApp = body.targetApp === undefined ? undefined : String(body.targetApp).slice(0, 120);
    const schema = schemaForTask(schemaId, title, targetApp);
    if (!schema) return reply.code(400).send({ error: "Unknown task schema — the card has no declared renderer" });

    const kind = String(body.kind ?? schema.kind);
    if (kind !== schema.kind) {
      return reply.code(400).send({ error: `kind "${kind}" does not match schema ${schema.schemaId} (${schema.kind})` });
    }

    const status = String(body.status ?? "running");
    if (!isTaskCardStatus(status)) return reply.code(400).send({ error: `Unknown status "${status}"` });
    const lifecycle = String(body.lifecycle ?? "draft");
    if (!isTaskLifecycleState(lifecycle)) return reply.code(400).send({ error: `Unknown lifecycle "${lifecycle}"` });

    const data = body.data as { kind?: string; value?: unknown } | undefined;
    if (!data || typeof data !== "object" || data.kind !== schema.kind) {
      return reply.code(400).send({ error: `data.kind must be "${schema.kind}"` });
    }

    const envelope: TaskOutputEnvelope = {
      taskId: id,
      schemaId: schema.schemaId,
      kind: schema.kind,
      status,
      lifecycle,
      title: title || schema.title,
      targetApp: targetApp || schema.targetApp,
      appIcon: body.appIcon === undefined ? undefined : String(body.appIcon).slice(0, 80),
      summary: body.summary === undefined ? undefined : String(body.summary).slice(0, 1_000),
      steps: Array.isArray(body.steps) ? (body.steps as TaskProgressStep[]).slice(0, 100) : [],
      evidence: Array.isArray(body.evidence) ? (body.evidence as TaskEvidence[]).slice(0, 100) : [],
      warnings: Array.isArray(body.warnings) ? body.warnings.map((w) => String(w).slice(0, 500)).slice(0, 50) : [],
      nextAction: body.nextAction === undefined ? undefined : String(body.nextAction).slice(0, 500),
      approval: body.approval === undefined ? undefined : (body.approval as TaskApprovalState),
      artifacts: Array.isArray(body.artifacts) ? (body.artifacts as TaskArtifactRef[]).slice(0, 100) : [],
      links: Array.isArray(body.links) ? (body.links as TaskLink[]).slice(0, 100) : [],
      updatedAt: now(),
      data: data as TaskCardData,
    };

    // "Completed" is only legal when the declared data is really there and
    // the verification criteria have evidence behind them.
    if (status === "completed") {
      const validation = validateEnvelope(envelope, schema);
      if (!validation.ok) {
        return reply.code(422).send({
          error: `Cannot claim completion — missing required data: ${validation.missingRequired.join(", ")}`,
          missingRequired: validation.missingRequired,
        });
      }
      if (schema.verification.required && !envelope.evidence.some((e) => e && e.ok === true)) {
        return reply.code(422).send({ error: "Cannot claim completion — no passing evidence for the verification criteria" });
      }
    }

    const stored = persistTaskOutput(req.user.id, id, envelope);
    return { ok: true, output: stored };
  });

  app.get("/api/slash/tasks/:id/output", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const { id } = req.params as { id: string };
    const output = readTaskOutput(req.user.id, id);
    if (!output) return reply.code(404).send({ error: "No stored output for this task" });
    return { output };
  });

  app.get("/api/slash/task-outputs", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const q = req.query as { limit?: string };
    return { outputs: listTaskOutputs(req.user.id, Number(q.limit ?? 50)) };
  });

  // ── Approval (allow / deny) ──────────────────────────────────────────
  // The decision is made here, on the server: a live payment is blocked, a
  // changed action needs a fresh review, and a Deny keeps the task open.
  app.post("/api/slash/tasks/:id/approval/request", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const { id } = req.params as { id: string };
    if (db.prepare("SELECT 1 FROM slash_tasks WHERE task_id=? AND destination='cloud'").get(id)) {
      return reply.code(409).send({ error: "Cloud approvals are created by the task worker." });
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const actionId = String(body.actionId ?? "").trim();
    if (!actionId) return reply.code(400).send({ error: "actionId required" });
    const approval = requestApproval(req.user.id, id, {
      action: actionId,
      target: String(body.target ?? "").slice(0, 300),
      amount: body.amount === undefined ? undefined : String(body.amount).slice(0, 60),
      currency: body.currency === undefined ? undefined : String(body.currency).slice(0, 20),
      recipient: body.recipient === undefined ? undefined : String(body.recipient).slice(0, 200),
      item: body.item === undefined ? undefined : String(body.item).slice(0, 200),
      time: body.time === undefined ? undefined : String(body.time).slice(0, 120),
      scope: body.scope === undefined ? undefined : String(body.scope).slice(0, 200),
    });
    return { ok: true, approval };
  });

  app.get("/api/slash/tasks/:id/approval", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const { id } = req.params as { id: string };
    const approval = readApproval(req.user.id, id);
    if (!approval) return reply.code(404).send({ error: "No approval for this task" });
    return { approval };
  });

  app.post("/api/slash/tasks/:id/approval", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const { id } = req.params as { id: string };
    const body = (req.body ?? {}) as Record<string, unknown>;
    const ringTask = db.prepare(
      "SELECT 1 FROM slash_tasks WHERE task_id = ? AND user_id = ? AND destination = 'cloud'",
    ).get(id, req.user.id);
    if (ringTask) {
      const { resolveRingApproval } = await import("../ring/ringRoutes.js");
      return resolveRingApproval(req, reply, { userId: req.user.id, deviceId: "" });
    }
    const actionId = String(body.actionId ?? "").trim();
    if (!actionId) return reply.code(400).send({ error: "actionId required" });

    const result = decideApproval(req.user.id, id, {
      actionId,
      allow: body.allow === true,
      target: body.target === undefined ? undefined : String(body.target).slice(0, 300),
      amount: body.amount === undefined ? undefined : String(body.amount).slice(0, 60),
      currency: body.currency === undefined ? undefined : String(body.currency).slice(0, 20),
      recipient: body.recipient === undefined ? undefined : String(body.recipient).slice(0, 200),
      item: body.item === undefined ? undefined : String(body.item).slice(0, 200),
      time: body.time === undefined ? undefined : String(body.time).slice(0, 120),
      scope: body.scope === undefined ? undefined : String(body.scope).slice(0, 200),
      provider: body.provider === undefined ? undefined : String(body.provider).slice(0, 120),
      environment: "live",
    });

    if (result.decision === "blocked") {
      return reply.code(403).send({
        error: result.reason,
        granted: false,
        providerCalls: result.providerCalls,
        approval: result.approval,
      });
    }
    if (result.stale) {
      return reply.code(409).send({
        error: result.reason,
        granted: false,
        stale: true,
        providerCalls: result.providerCalls,
        approval: result.approval,
      });
    }
    return { ok: true, ...result };
  });

  // ── Shared threads (conversation sync) ───────────────────────────────
  app.post("/api/slash/threads/sync", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const body = req.body as { threadId?: string; deviceId?: string; title?: string; messages?: unknown[] };
    const threadId = String(body.threadId ?? genId("thd")).slice(0, 80);
    if (db.prepare("SELECT 1 FROM slash_threads WHERE thread_id=? AND user_id<>?").get(threadId, req.user.id)) {
      return reply.code(409).send({ error: "Thread id unavailable." });
    }
    const messages = Array.isArray(body.messages) ? body.messages.slice(-200) : [];
    const stamp = now();
    db.prepare(
      "INSERT INTO slash_threads (thread_id, user_id, device_id, title, messages_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(thread_id) DO UPDATE SET title = excluded.title, messages_json = excluded.messages_json, updated_at = excluded.updated_at",
    ).run(threadId, req.user.id, String(body.deviceId ?? ""), String(body.title ?? "").slice(0, 160), JSON.stringify(messages).slice(0, 200_000), stamp, stamp);

    // Mirror to the shared Supabase store so the other device and the Master
    // Panel see this conversation. A cloud outage never fails the write.
    await mirrorThreadToCloud(req.user.id, req.user.email, {
      threadId,
      deviceId: String(body.deviceId ?? ""),
      title: String(body.title ?? "").slice(0, 200),
      messages: messages as CloudMessage[],
      updatedAt: stamp,
    });

    return { ok: true, threadId };
  });

  app.get("/api/slash/threads", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const q = req.query as { since?: string };
    const since = Number(q.since ?? 0);
    const rows = db.prepare("SELECT thread_id, device_id, title, messages_json, updated_at FROM slash_threads WHERE user_id = ? AND updated_at > ? ORDER BY updated_at DESC LIMIT 100").all(req.user.id, since) as Row[];

    // The cloud copy is merged in, so a conversation written on the other
    // device reaches this one even when its local SQLite copy is behind.
    const cloud = await readThreadsFromCloud(req.user.id, since);
    const seen = new Set(rows.map((r) => String(r.thread_id)));
    for (const t of cloud) {
      if (!t.threadId || seen.has(t.threadId)) continue;
      rows.push({
        thread_id: t.threadId,
        device_id: t.deviceId,
        title: t.title,
        messages_json: JSON.stringify(t.messages),
        updated_at: t.updatedAt,
      } as unknown as Row);
    }
    rows.sort((a, b) => Number(b.updated_at ?? 0) - Number(a.updated_at ?? 0));
    return { threads: rows.slice(0, 100) };
  });
// ── Shared model preferences ─────────────────────────────────────────────
  app.get("/api/slash/model-prefs", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const row = db.prepare("SELECT reasoning_model, coding_model, vision_model FROM slash_model_prefs WHERE user_id = ?").get(req.user.id) as Row | undefined;
    return row ? {
      reasoningModel: row.reasoning_model,
      codingModel: row.coding_model,
      visionModel: row.vision_model,
    } : {
      reasoningModel: "nvidia/nemotron-3-ultra-550b-a55b:free",
      codingModel: "minimaxai/minimax-m3.1-flash",
      visionModel: "mistralai/mistral-large-4-1t-a52b",
    };
  });

  app.post("/api/slash/model-prefs", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const body = req.body as { reasoningModel?: string; codingModel?: string; visionModel?: string };
    const reasoning = String(body.reasoningModel ?? "nvidia/nemotron-3-ultra-550b-a55b:free").slice(0, 120);
    const coding = String(body.codingModel ?? "minimaxai/minimax-m3.1-flash").slice(0, 120);
    const vision = String(body.visionModel ?? "mistralai/mistral-large-4-1t-a52b").slice(0, 120);
    const stamp = now();
    db.prepare(
      "INSERT INTO slash_model_prefs (user_id, reasoning_model, coding_model, vision_model, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET reasoning_model = excluded.reasoning_model, coding_model = excluded.coding_model, vision_model = excluded.vision_model, updated_at = excluded.updated_at",
    ).run(req.user.id, reasoning, coding, vision, stamp);
    return { ok: true, reasoningModel: reasoning, codingModel: coding, visionModel: vision };
  });

  // ── Conversations, executions and events ─────────────────────────────
  //
  // A task belongs to exactly one conversation. Ownership is decided here
  // from stored rows, never from what a caller claims, so a result can only
  // ever be attached to the chat that started it.

  app.post("/api/slash/conversations", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const body = req.body as { workerId?: string; title?: string };
    const workerId = String(body.workerId ?? "").slice(0, 80);
    if (!workerId) return reply.code(400).send({ error: "workerId is required" });
    const row = createConversation(req.user.id, workerId, String(body.title ?? "").slice(0, 120));
    return { conversation: publicConversation(row) };
  });

  app.get("/api/slash/conversations", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    return { conversations: listConversations(req.user.id).map(publicConversation) };
  });

  app.get("/api/slash/conversations/:id", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const { id } = req.params as { id: string };
    const conv = getConversation(req.user.id, id);
    if (!conv) return reply.code(404).send({ error: "Conversation not found" });
    // Only this conversation's tasks, so switching chats cannot show another
    // chat's executions.
    return {
      conversation: publicConversation(conv),
      executions: listExecutionsInConversation(req.user.id, id).map(publicExecution),
    };
  });

  app.post("/api/slash/executions", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const body = req.body as {
      taskId?: string;
      conversationId?: string;
      workerId?: string;
      applicationId?: string;
      idempotencyKey?: string;
    };
    const taskId = String(body.taskId ?? "").trim();
    const conversationId = String(body.conversationId ?? "").trim();
    if (!taskId || !conversationId) {
      return reply.code(400).send({ error: "taskId and conversationId are required" });
    }
    const result = openExecution(req.user.id, {
      taskId,
      conversationId,
      workerId: String(body.workerId ?? ""),
      applicationId: String(body.applicationId ?? ""),
      idempotencyKey: body.idempotencyKey,
    });
    if (!result.ok) {
      const code = result.code === "conversation_not_found" ? 404 : 409;
      return reply.code(code).send({ error: result.reason, code: result.code });
    }
    return {
      execution: publicExecution(result.execution),
      reused: result.reused,
    };
  });

  app.post("/api/slash/executions/:id/events", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const { id } = req.params as { id: string };
    const body = req.body as {
      eventId?: string;
      eventType?: string;
      status?: string;
      payload?: unknown;
      seq?: number;
    };
    const result = appendEvent(req.user.id, {
      executionId: id,
      eventId: body.eventId,
      eventType: String(body.eventType ?? ""),
      status: body.status,
      payload: body.payload,
      seq: body.seq,
    });
    if (!result.ok) {
      const code = result.code === "execution_not_found" ? 404 : 400;
      return reply.code(code).send({ error: result.reason, code: result.code });
    }
    // A duplicate is reported as success: re-delivery is normal after a
    // reconnect and must not look like a failure to the executor.
    return { event: publicEvent(result.event), duplicate: result.duplicate };
  });

  app.get("/api/slash/executions/:id/events", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const { id } = req.params as { id: string };
    if (!getExecution(req.user.id, id)) {
      return reply.code(404).send({ error: "Execution not found" });
    }
    const after = Number((req.query as { afterSeq?: string }).afterSeq ?? 0) || 0;
    return { events: listEvents(req.user.id, id, after).map(publicEvent) };
  });

  app.get("/api/slash/executions/:id/tasks", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const { id } = req.params as { id: string };
    const execution = getExecution(req.user.id, id);
    if (!execution) return reply.code(404).send({ error: "Execution not found" });
    // The server resolves the conversation from the task, so a result is
    // always filed under the chat that started it.
    return { conversationId: conversationForTask(req.user.id, execution.task_id) };
  });
}

function publicTask(r: Row): Record<string, unknown> {
  let steps: unknown = [];
  let progress: unknown = {};
  let files: unknown = [];
  try {
    steps = JSON.parse(String(r.steps_json ?? "[]"));
  } catch {}
  try {
    progress = JSON.parse(String(r.progress_json ?? "{}"));
  } catch {}
  try {
    files = JSON.parse(String(r.files_json ?? "[]"));
  } catch {}
  return {
    taskId: String(r.task_id),
    originDevice: String(r.origin_device ?? ""),
    execDevice: r.exec_device ? String(r.exec_device) : null,
    destination: String(r.destination),
    title: String(r.title),
    status: String(r.status),
    steps,
    progress,
    resultSummary: String(r.result_summary ?? ""),
    error: String(r.error ?? ""),
    files,
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  };
}

function publicConversation(r: ConversationRow): Record<string, unknown> {
  return {
    conversationId: r.conversation_id,
    workerId: r.worker_id,
    title: r.title,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function publicExecution(r: ExecutionRow): Record<string, unknown> {
  return {
    executionId: r.execution_id,
    taskId: r.task_id,
    conversationId: r.conversation_id,
    workerId: r.worker_id,
    applicationId: r.application_id,
    status: r.status,
    lastSeq: r.last_seq,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function publicEvent(r: ExecutionEventRow): Record<string, unknown> {
  let payload: unknown = {};
  try {
    payload = JSON.parse(r.payload_json);
  } catch {
    payload = {};
  }
  return {
    eventId: r.event_id,
    executionId: r.execution_id,
    taskId: r.task_id,
    conversationId: r.conversation_id,
    seq: r.seq,
    eventType: r.event_type,
    payload,
    createdAt: r.created_at,
  };
}
