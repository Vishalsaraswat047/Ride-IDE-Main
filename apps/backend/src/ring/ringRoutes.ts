//! OpenSlash Virtual Ring — localhost hardware simulator bridge.
//!
//! The ring never talks to OpenRouter/ElevenLabs/third parties directly:
//! device-authenticated requests land here, the Brain is Nemotron 3 Ultra
//! (free) via OpenRouter (server env key), tools execute through OpenSlash
//! Connect's executor, and every command lands in the SAME slash_tasks /
//! slash_threads rows the mobile app already reads. Consequential actions
//! stop at `waiting_for_approval` until decided through
//! POST /api/ring/tasks/:id/approval. A physical ring later swaps only
//! the browser adapter — these contracts stay identical.

import { createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { db, genId, now, randToken, type Row } from "../db.js";
import { getDevice, hashLinkToken, newTaskId } from "../slash/slashDb.js";
import { sendToDevice } from "../slash/slashRelay.js";
import { decideApproval, readApproval, requestApproval } from "../slash/slashTaskOutputs.js";
import { executeAction } from "../connect/executor.js";
import { CATALOG_ACTIONS } from "../connect/manifests.js";

void (() => {
  db.exec(`
  CREATE TABLE IF NOT EXISTS slash_notifications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    title TEXT NOT NULL DEFAULT '',
    body TEXT NOT NULL DEFAULT '',
    task_id TEXT NOT NULL DEFAULT '',
    device_id TEXT NOT NULL DEFAULT '',
    read_at INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_slash_notifications_user ON slash_notifications(user_id, created_at);
  CREATE TABLE IF NOT EXISTS slash_push_tokens (
    user_id TEXT NOT NULL,
    device_id TEXT NOT NULL,
    token TEXT NOT NULL,
    platform TEXT NOT NULL DEFAULT 'android',
    updated_at INTEGER NOT NULL,
    PRIMARY KEY(user_id, device_id)
  );
  `);
})();

const DEFAULT_MODEL = "nvidia/nemotron-3-ultra-550b-a55b:free";

function modelId(): string {
  return String(process.env.OPENROUTER_MODEL_ID ?? "").trim() || DEFAULT_MODEL;
}

function openRouterKey(): string {
  return String(process.env.OPENROUTER_API_KEY ?? "").trim();
}

function elevenKey(): string {
  return String(process.env.ELEVENLABS_API_KEY ?? "").trim();
}

function devUserId(): string {
  return String(process.env.RING_DEV_USER_ID ?? "").trim();
}

function devSecretOk(req: FastifyRequest): boolean {
  const secret = String(process.env.RING_DEV_SECRET ?? "").trim();
  if (!secret) return false;
  return String(req.headers["x-ring-dev-secret"] ?? "") === secret;
}

interface RingAuth {
  userId: string;
  deviceId: string;
}

function deviceAuth(req: FastifyRequest, reply: FastifyReply): RingAuth | null {
  const deviceId = String(req.headers["x-ring-device"] ?? "");
  const token = String(req.headers["x-ring-token"] ?? "");
  if (deviceId && token) {
    const dev = getDevice(deviceId);
    if (dev && dev.authorized && dev.link_token_hash === hashLinkToken(token)) {
      return { userId: String(dev.user_id), deviceId };
    }
  }
  void reply.code(401).send({ error: "ring device not authenticated" });
  return null;
}

// ── catalog helpers ────────────────────────────────────────────────────────

interface ToolCall {
  appId: string;
  actionId: string;
  args: Record<string, unknown>;
}

function catalogIndex(): { lines: string[]; valid: Set<string>; consequential: Set<string> } {
  const lines: string[] = [];
  const valid = new Set<string>();
  const consequential = new Set<string>();
  for (const [appId, entry] of Object.entries(CATALOG_ACTIONS)) {
    for (const a of entry.actions) {
      const id = `${appId}.${a.id}`;
      valid.add(id);
      lines.push(`${id} (${a.method} ${a.path})`);
      if (
        a.method.toUpperCase() !== "GET" ||
        /\b(send|post|delete|trash|create|book|order|pay|publish|update|write|patch|put)\b/i.test(a.id)
      ) {
        consequential.add(id);
      }
    }
  }
  return { lines, valid, consequential };
}

// ── shared-store helpers (same rows mobile/desktop already read) ──────────

function insertTask(
  userId: string,
  originDeviceId: string,
  title: string,
  status: string,
  steps: unknown[],
): string {
  const taskId = newTaskId();
  const stamp = now();
  db.prepare(
    "INSERT INTO slash_tasks (task_id, user_id, origin_device, exec_device, destination, title, status, steps_json, progress_json, result_summary, error, files_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, '{}', '', '', '[]', ?, ?)",
  ).run(
    taskId,
    userId,
    originDeviceId,
    null,
    "cloud",
    title.slice(0, 500),
    status,
    JSON.stringify(steps).slice(0, 64_000),
    stamp,
    stamp,
  );
  return taskId;
}

function updateTask(
  taskId: string,
  userId: string,
  status: string,
  resultSummary?: string,
  error?: string,
): void {
  db.prepare(
    "UPDATE slash_tasks SET status = ?, result_summary = COALESCE(?, result_summary), error = COALESCE(?, error), updated_at = ? WHERE task_id = ? AND user_id = ?",
  ).run(status, resultSummary ?? null, error ?? null, now(), taskId, userId);
}

interface ThreadMsg {
  role: string;
  text: string;
}

function readThreadMessages(userId: string, threadId: string): ThreadMsg[] {
  try {
    const row = db
      .prepare("SELECT messages_json FROM slash_threads WHERE thread_id = ? AND user_id = ?")
      .get(threadId, userId) as Row | undefined;
    if (!row) return [];
    const parsed = JSON.parse(String(row.messages_json ?? "[]")) as Array<Record<string, unknown>>;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((m) => ({
        role: String(m.role ?? "user"),
        text: String(m.content ?? ""),
      }))
      .filter((m) => m.text.trim() !== "");
  } catch {
    return [];
  }
}

function appendThread(
  userId: string,
  deviceId: string,
  threadId: string,
  title: string,
  msgs: ThreadMsg[],
): void {
  const existing = readThreadMessages(userId, threadId);
  const arr: Array<Record<string, unknown>> = existing.map((m) => ({
    id: genId("msg"),
    role: m.role,
    content: m.text,
    at: now(),
  }));
  for (const m of msgs) {
    arr.push({ id: genId("msg"), role: m.role, content: m.text, at: now() });
  }
  const stamp = now();
  db.prepare(
    "INSERT INTO slash_threads (thread_id, user_id, device_id, title, messages_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(thread_id) DO UPDATE SET title = excluded.title, messages_json = excluded.messages_json, updated_at = excluded.updated_at",
  ).run(
    threadId,
    userId,
    deviceId,
    title.slice(0, 160),
    JSON.stringify(arr.slice(-200)).slice(0, 200_000),
    stamp,
    stamp,
  );
}

function fanout(userId: string, exceptDeviceId: string, msg: Record<string, unknown>): void {
  try {
    const devs = db
      .prepare("SELECT device_id FROM slash_devices WHERE user_id = ? AND authorized = 1")
      .all(userId) as Row[];
    for (const d of devs) {
      const id = String(d.device_id);
      if (id !== exceptDeviceId) sendToDevice(id, msg);
    }
  } catch {
    /* fanout is best-effort; task rows are the source of truth */
  }
}

interface NotifyArgs {
  kind: string;
  title: string;
  body: string;
  taskId?: string;
}

/** Persisted notification (survives offline devices) + live WS fanout. */
function notify(userId: string, exceptDeviceId: string, n: NotifyArgs): void {
  try {
    const id = genId("ntf");
    const stamp = now();
    db.prepare(
      "INSERT INTO slash_notifications (id, user_id, kind, title, body, task_id, device_id, read_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)",
    ).run(id, userId, n.kind, n.title.slice(0, 200), n.body.slice(0, 500), n.taskId ?? "", exceptDeviceId, stamp);
    fanout(userId, exceptDeviceId, {
      type: "notification",
      notification: { id, kind: n.kind, title: n.title, body: n.body, taskId: n.taskId ?? "", at: stamp },
    });
  } catch {
    /* notifications never break the command path */
  }
}

function publicRingTask(row: Row): Record<string, unknown> {
  return {
    taskId: String(row.task_id),
    title: String(row.title ?? ""),
    status: String(row.status ?? ""),
    destination: String(row.destination ?? ""),
    originDevice: String(row.origin_device ?? ""),
    resultSummary: String(row.result_summary ?? ""),
    error: String(row.error ?? ""),
    createdAt: Number(row.created_at ?? 0),
    updatedAt: Number(row.updated_at ?? 0),
  };
}

// ── Brain (Nemotron 3 Ultra free via OpenRouter, server-side only) ───────

const IDEM = new Map<string, { at: number; resp: Record<string, unknown> }>();

async function brainTurn(
  transcript: string,
  history: ThreadMsg[],
): Promise<{ reply: string; tool: ToolCall | null }> {
  const key = openRouterKey();
  if (!key) throw new Error("openrouter_not_configured");
  const { lines, valid } = catalogIndex();
  const system = [
    "You are the OpenSlash Brain. The user wears a smart ring and spoke a command.",
    "Understand the intent and reply naturally in 1-3 short sentences.",
    "If the request needs a connected app action, also emit ONE tool call.",
    "Available OpenSlash Connect actions (appId.actionId):",
    ...lines.slice(0, 220),
    "Reply with ONLY a JSON object, no fences, no commentary outside it:",
    '{"reply":"your spoken reply","tool":null}',
    'or {"reply":"confirming what you will do","tool":{"appId":"gmail","actionId":"send_message","args":{...}}}',
    "Tool args must contain only values the user stated or that you can derive from the conversation. Never invent recipients, amounts or passwords.",
    "If sending/publishing/deleting/booking/payment is involved, still emit the tool; the user will approve it before it runs.",
  ].join("\n");
  const messages = [
    { role: "system", content: system },
    ...history.slice(-6).map((m) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: m.text.slice(0, 2000),
    })),
    { role: "user", content: transcript },
  ];
  const call = async (withJsonMode: boolean): Promise<{ reply: string; tool: ToolCall | null }> => {
    const body: Record<string, unknown> = {
      model: modelId(),
      messages,
      max_tokens: 1200,
      temperature: 0.2,
    };
    if (withJsonMode) body.response_format = { type: "json_object" };
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(45_000),
    });
    if (!res.ok) throw new Error(`openrouter_http_${res.status}`);
    const data = (await res.json().catch(() => ({}))) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = String(data.choices?.[0]?.message?.content ?? "");
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start < 0 || end <= start) throw new Error("brain_unparseable_response");
    const parsed = JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>;
    const reply = String(parsed.reply ?? "").trim();
    let tool: ToolCall | null = null;
    const t = parsed.tool as Record<string, unknown> | null | undefined;
    if (t && typeof t === "object") {
      let appId = String(t.appId ?? "").trim();
      let actionId = String(t.actionId ?? "").trim();
      if (appId && actionId.includes(".")) {
        const [head, ...rest] = actionId.split(".");
        if (!appId && head) appId = head;
        if (actionId.startsWith(`${appId}.`)) actionId = actionId.slice(appId.length + 1);
      }
      const args =
        t.args && typeof t.args === "object" && !Array.isArray(t.args)
          ? (t.args as Record<string, unknown>)
          : {};
      if (appId && actionId && valid.has(`${appId}.${actionId}`)) {
        tool = { appId, actionId, args };
      }
    }
    return { reply: reply || (tool ? "Working on it." : "I can help with that — tell me a bit more."), tool };
  };
  try {
    return await call(true);
  } catch (e) {
    // One retry without json mode / after a transport hiccup (planning
    // calls are safe to retry: nothing has executed yet).
    const msg = String((e as Error)?.message ?? e);
    if (msg.includes("openrouter_http_4")) {
      await new Promise((r) => setTimeout(r, 800));
      return call(false);
    }
    await new Promise((r) => setTimeout(r, 800));
    return call(false);
  }
}

function resolveWebDir(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    join(here, "web"),
    join(here, "..", "src", "ring", "web"),
    join(here, "..", "..", "src", "ring", "web"),
    join(process.cwd(), "src", "ring", "web"),
  ];
  return candidates.find((p) => existsSync(join(p, "index.html"))) || join(here, "web");
}

export async function registerRingRoutes(app: FastifyInstance): Promise<void> {
  // ── Health / discovery ────────────────────────────────────────────────
  app.get("/ring/health", async () => ({
    ok: true,
    model: modelId(),
    openrouterConfigured: Boolean(openRouterKey()),
    elevenlabsConfigured: Boolean(elevenKey()),
    devUserConfigured: Boolean(devUserId()),
    devSecretConfigured: Boolean(String(process.env.RING_DEV_SECRET ?? "").trim()),
  }));

  // ── Device registration (local simulator dev secret) ──────────────────
  app.post("/api/ring/devices/register", async (req, reply) => {
    if (!devSecretOk(req)) {
      return reply.code(401).send({ error: "ring dev secret missing or invalid (local simulator only)" });
    }
    const userId = devUserId();
    if (!userId) return reply.code(503).send({ error: "ring_dev_user_not_configured" });
    const body = (req.body ?? {}) as { name?: string; deviceId?: string };
    const name = String(body.name ?? "OpenSlash Ring (virtual)").slice(0, 80);
    const linkToken = randToken(32);
    const stamp = now();
    let deviceId = String(body.deviceId ?? "");
    const existing = deviceId ? getDevice(deviceId) : undefined;
    if (existing && String(existing.user_id) === userId) {
      db.prepare(
        "UPDATE slash_devices SET name = ?, link_token_hash = ?, authorized = 1, last_seen = ? WHERE device_id = ?",
      ).run(name, hashLinkToken(linkToken), stamp, deviceId);
    } else {
      deviceId = genId("dev");
      db.prepare(
        "INSERT INTO slash_devices (device_id, user_id, platform, name, app_version, link_token_hash, online, last_seen, authorized, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?, 1, ?)",
      ).run(deviceId, userId, "ring", name, "ring-sim-1", hashLinkToken(linkToken), stamp, stamp);
    }
    return { deviceId, linkToken, platform: "ring", userId };
  });

  // ── Voice transcription (ElevenLabs Scribe, server env key) ───────────
  app.post("/api/ring/transcribe", async (req, reply) => {
    const auth = deviceAuth(req, reply);
    if (!auth) return;
    const apiKey = elevenKey();
    if (!apiKey) return reply.code(503).send({ error: "elevenlabs_not_configured" });
    const body = (req.body ?? {}) as { audioBase64?: string; mimeType?: string; languageCode?: string };
    const b64 = String(body.audioBase64 ?? "");
    if (!b64 || b64.length > 14_000_000) {
      return reply.code(400).send({ error: "audioBase64 required (max ~10MB audio)" });
    }
    let bytes: Buffer;
    try {
      bytes = Buffer.from(b64, "base64");
    } catch {
      return reply.code(400).send({ error: "invalid audioBase64" });
    }
    const form = new FormData();
    form.append("file", new Blob([bytes], { type: String(body.mimeType ?? "audio/webm") }), "audio.webm");
    form.append("model_id", "scribe_v1");
    const lang = String(body.languageCode ?? "").trim();
    if (lang) form.append("language_code", lang.slice(0, 16));
    let res: Response;
    try {
      res = await fetch("https://api.elevenlabs.io/v1/speech-to-text", {
        method: "POST",
        headers: { "xi-api-key": apiKey, Accept: "application/json" },
        body: form,
        signal: AbortSignal.timeout(60_000),
      });
    } catch {
      return reply.code(502).send({ error: "elevenlabs_unreachable" });
    }
    const data = (await res.json().catch(() => ({}))) as { text?: string; language_code?: string };
    if (!res.ok) return reply.code(502).send({ error: `elevenlabs_http_${res.status}` });
    return { ok: true, provider: "elevenlabs", text: String(data.text ?? ""), language: data.language_code ?? null };
  });

  // ── Voice generation (ElevenLabs TTS, server env key) ─────────────────
  app.post("/api/ring/tts", async (req, reply) => {
    const auth = deviceAuth(req, reply);
    if (!auth) return;
    const apiKey = elevenKey();
    if (!apiKey) return reply.code(503).send({ error: "elevenlabs_not_configured" });
    const body = (req.body ?? {}) as { text?: string; voiceId?: string };
    const text = String(body.text ?? "").trim().slice(0, 2500);
    if (!text) return reply.code(400).send({ error: "text required" });
    const voiceId =
      String(body.voiceId ?? "").trim() ||
      String(process.env.ELEVENLABS_VOICE_ID ?? "").trim() ||
      "21m00Tcm4TlvDq8ikWAM";
    let res: Response;
    try {
      res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
        method: "POST",
        headers: {
          "xi-api-key": apiKey,
          Accept: "audio/mpeg",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          text,
          model_id: "eleven_multilingual_v2",
          voice_settings: { stability: 0.5, similarity_boost: 0.75 },
        }),
        signal: AbortSignal.timeout(60_000),
      });
    } catch {
      return reply.code(502).send({ error: "elevenlabs_unreachable" });
    }
    if (!res.ok) {
      const detail = (await res.text().catch(() => "")).slice(0, 300);
      return reply.code(502).send({ error: `elevenlabs_tts_http_${res.status}`, detail });
    }
    const buf = Buffer.from(await res.arrayBuffer());
    return reply.type("audio/mpeg").send(buf);
  });

  // ── Brain command ─────────────────────────────────────────────────────
  app.post("/api/ring/command", async (req, reply) => {
    const auth = deviceAuth(req, reply);
    if (!auth) return;
    const body = (req.body ?? {}) as {
      transcript?: string;
      threadId?: string;
      conversationId?: string;
      idempotencyKey?: string;
    };
    const transcript = String(body.transcript ?? "").trim().slice(0, 4000);
    if (!transcript) return reply.code(400).send({ error: "transcript required" });
    const idem = String(body.idempotencyKey ?? "").trim();
    if (idem) {
      const hit = IDEM.get(idem);
      if (hit && Date.now() - hit.at < 600_000) return { ...hit.resp, deduped: true };
    }
    const threadId = String(body.threadId ?? body.conversationId ?? genId("thd")).slice(0, 80);
    const title = transcript.slice(0, 120);
    const history = readThreadMessages(auth.userId, threadId);
    let brain: { reply: string; tool: ToolCall | null };
    try {
      brain = await brainTurn(transcript, history);
    } catch (e) {
      return reply
        .code(502)
        .send({ error: "brain_failed", detail: String((e as Error)?.message ?? e).slice(0, 200) });
    }
    appendThread(auth.userId, auth.deviceId, threadId, title, [
      { role: "user", text: transcript },
      { role: "assistant", text: brain.reply },
    ]);
    const { consequential } = catalogIndex();
    const isCons = brain.tool
      ? consequential.has(`${brain.tool.appId}.${brain.tool.actionId}`)
      : false;
    const steps = [
      { step: "understand", status: "done" },
      { step: "plan", status: "done", tool: brain.tool },
    ];
    const taskId = insertTask(
      auth.userId,
      auth.deviceId,
      title,
      brain.tool && isCons ? "waiting_for_approval" : "running",
      steps,
    );

    let replyText = brain.reply;
    let state = "completed";
    let resultSummary = "";
    if (brain.tool && isCons) {
      requestApproval(auth.userId, taskId, {
        action: brain.tool.actionId,
        target: `${brain.tool.appId}.${brain.tool.actionId}`,
        scope: JSON.stringify(brain.tool.args).slice(0, 200),
      });
      state = "waiting_for_approval";
      replyText = brain.reply || "That action needs your approval before it runs.";
      notify(auth.userId, auth.deviceId, {
        kind: "approval_required",
        title: "Approval required",
        body: `${brain.tool.appId}.${brain.tool.actionId} — review before it runs`,
        taskId,
      });
    } else if (brain.tool) {
      const exec = await executeAction({
        userId: auth.userId,
        appId: brain.tool.appId,
        actionId: brain.tool.actionId,
        input: brain.tool.args,
        idempotencyKey: idem || taskId,
      });
      if (exec.success) {
        state = "completed";
        resultSummary = `${brain.tool.appId}.${brain.tool.actionId} done`;
      } else {
        state = "failed";
        const emsg = exec.error ? `${exec.error.code}: ${exec.error.message}` : "execution failed";
        updateTask(taskId, auth.userId, "failed", "", emsg);
        replyText = brain.reply
          ? `${brain.reply} (but the action failed: ${emsg})`
          : `That didn't work: ${emsg}`;
        notify(auth.userId, auth.deviceId, {
          kind: "task_failed",
          title: "Task failed",
          body: emsg,
          taskId,
        });
        if (emsg.includes("NOT_CONNECTED")) {
          notify(auth.userId, auth.deviceId, {
            kind: "integration_expired",
            title: "Integration needs reconnect",
            body: `${brain.tool.appId} is not connected for this account — reconnect it in Connectors.`,
            taskId,
          });
        }
      }
    } else {
      // No cloud tool: hand open-ended work to the OpenSlash desktop app
      // when one is online (its Slash Link receiver executes the mission
      // and reports back over the relay); otherwise the conversational
      // reply completes the task here.
      const desktop = db
        .prepare(
          "SELECT device_id FROM slash_devices WHERE user_id = ? AND platform = 'desktop' AND online = 1 AND authorized = 1 ORDER BY last_seen DESC LIMIT 1",
        )
        .get(auth.userId) as Row | undefined;
      if (desktop) {
        const delivered = sendToDevice(String(desktop.device_id), {
          type: "task.request",
          taskId,
          title: transcript,
          destination: "desktop",
          at: now(),
        });
        if (delivered) {
          state = "running";
          replyText = `${brain.reply ? brain.reply + " " : ""}Sent to your OpenSlash desktop to perform it — progress shows here and on mobile.`;
          notify(auth.userId, auth.deviceId, {
            kind: "task_running",
            title: "Task running on desktop",
            body: title,
            taskId,
          });
        }
      }
    }
    if (state === "completed") {
      updateTask(taskId, auth.userId, "completed", resultSummary || replyText, "");
      if (brain.tool) {
        notify(auth.userId, auth.deviceId, {
          kind: "task_completed",
          title: "Task completed",
          body: resultSummary || title,
          taskId,
        });
      }
    }
    fanout(auth.userId, auth.deviceId, {
      type: "task.update",
      taskId,
      threadId,
      status: state,
      title,
      at: now(),
    });
    const resp: Record<string, unknown> = {
      taskId,
      threadId,
      replyText,
      state,
      approvalRequired: state === "waiting_for_approval",
      tool: brain.tool,
    };
    if (idem) {
      IDEM.set(idem, { at: Date.now(), resp });
      if (IDEM.size > 500) {
        const oldest = IDEM.keys().next().value;
        if (oldest) IDEM.delete(oldest);
      }
    }
    return resp;
  });

  // ── Tasks (same rows the mobile app reads) ────────────────────────────
  app.get("/api/ring/tasks", async (req, reply) => {
    const auth = deviceAuth(req, reply);
    if (!auth) return;
    const q = req.query as { limit?: string };
    const limit = Math.min(100, Math.max(1, Number(q.limit ?? 50)));
    const rows = db
      .prepare("SELECT * FROM slash_tasks WHERE user_id = ? ORDER BY updated_at DESC LIMIT ?")
      .all(auth.userId, limit) as Row[];
    return { tasks: rows.map(publicRingTask) };
  });

  app.get("/api/ring/tasks/:id", async (req, reply) => {
    const auth = deviceAuth(req, reply);
    if (!auth) return;
    const { id } = req.params as { id: string };
    const row = db
      .prepare("SELECT * FROM slash_tasks WHERE task_id = ? AND user_id = ?")
      .get(id, auth.userId) as Row | undefined;
    if (!row) return reply.code(404).send({ error: "Task not found" });
    const approval = readApproval(auth.userId, id) ?? null;
    return { task: publicRingTask(row), approval };
  });

  app.post("/api/ring/tasks/:id/approval", async (req, reply) => {
    const auth = deviceAuth(req, reply);
    if (!auth) return;
    const { id } = req.params as { id: string };
    const body = (req.body ?? {}) as { allow?: boolean };
    const row = db
      .prepare("SELECT * FROM slash_tasks WHERE task_id = ? AND user_id = ?")
      .get(id, auth.userId) as Row | undefined;
    if (!row) return reply.code(404).send({ error: "Task not found" });
    let steps: Array<Record<string, unknown>> = [];
    try {
      steps = JSON.parse(String(row.steps_json ?? "[]")) as Array<Record<string, unknown>>;
    } catch {
      steps = [];
    }
    const tool = (steps.find((s) => s.tool)?.tool ?? null) as ToolCall | null;
    if (!tool) return reply.code(400).send({ error: "task has no pending tool action" });
    const result = decideApproval(auth.userId, id, {
      actionId: tool.actionId,
      allow: body.allow === true,
      target: `${tool.appId}.${tool.actionId}`,
      provider: tool.appId,
      environment: "live",
    });
    if (result.decision === "blocked") {
      updateTask(id, auth.userId, "failed", "", result.reason);
      notify(auth.userId, auth.deviceId, {
        kind: "task_failed",
        title: "Approval blocked",
        body: result.reason,
        taskId: id,
      });
      return reply.code(403).send({ error: result.reason, granted: false, approval: result.approval });
    }
    if (!result.granted) {
      updateTask(id, auth.userId, "cancelled", "", "denied by user");
      fanout(auth.userId, auth.deviceId, {
        type: "task.update",
        taskId: id,
        status: "cancelled",
        at: now(),
      });
      notify(auth.userId, auth.deviceId, {
        kind: "task_failed",
        title: "Action denied",
        body: "Denied — nothing was sent or changed.",
        taskId: id,
      });
      return { ok: true, granted: false, state: "cancelled", replyText: "Denied — nothing was sent or changed." };
    }
    const exec = await executeAction({
      userId: auth.userId,
      appId: tool.appId,
      actionId: tool.actionId,
      input: tool.args,
      idempotencyKey: id,
      approved: true,
    });
    if (exec.success) {
      updateTask(id, auth.userId, "completed", `${tool.appId}.${tool.actionId} done`, "");
      fanout(auth.userId, auth.deviceId, {
        type: "task.update",
        taskId: id,
        status: "completed",
        at: now(),
      });
      notify(auth.userId, auth.deviceId, {
        kind: "task_completed",
        title: "Task completed",
        body: `${tool.appId}.${tool.actionId} done`,
        taskId: id,
      });
      return {
        ok: true,
        granted: true,
        state: "completed",
        replyText: "Approved and done.",
        result: exec.result ?? null,
      };
    }
    const emsg = exec.error ? `${exec.error.code}: ${exec.error.message}` : "execution failed";
    updateTask(id, auth.userId, "failed", "", emsg);
    fanout(auth.userId, auth.deviceId, {
      type: "task.update",
      taskId: id,
      status: "failed",
      at: now(),
    });
    notify(auth.userId, auth.deviceId, {
      kind: "task_failed",
      title: "Task failed",
      body: emsg,
      taskId: id,
    });
    if (emsg.includes("NOT_CONNECTED")) {
      notify(auth.userId, auth.deviceId, {
        kind: "integration_expired",
        title: "Integration needs reconnect",
        body: `${tool.appId} is not connected for this account — reconnect it in Connectors.`,
        taskId: id,
      });
    }
    return { ok: true, granted: true, state: "failed", replyText: `Approved, but the action failed: ${emsg}` };
  });

  // ── Notifications (persisted; mobile reads these even when closed) ────
  app.get("/api/ring/notifications", async (req, reply) => {
    const auth = deviceAuth(req, reply);
    if (!auth) return;
    const q = req.query as { limit?: string };
    const limit = Math.min(100, Math.max(1, Number(q.limit ?? 50)));
    const rows = db
      .prepare(
        "SELECT id, kind, title, body, task_id, device_id, read_at, created_at FROM slash_notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ?",
      )
      .all(auth.userId, limit) as Row[];
    return {
      notifications: rows.map((r) => ({
        id: String(r.id),
        kind: String(r.kind ?? ""),
        title: String(r.title ?? ""),
        body: String(r.body ?? ""),
        taskId: String(r.task_id ?? ""),
        deviceId: String(r.device_id ?? ""),
        read: Number(r.read_at ?? 0) > 0,
        createdAt: Number(r.created_at ?? 0),
      })),
      unread: rows.filter((r) => Number(r.read_at ?? 0) === 0).length,
    };
  });

  app.post("/api/ring/notifications/read", async (req, reply) => {
    const auth = deviceAuth(req, reply);
    if (!auth) return;
    const body = (req.body ?? {}) as { id?: string };
    const stamp = now();
    if (body.id) {
      db.prepare(
        "UPDATE slash_notifications SET read_at = ? WHERE id = ? AND user_id = ?",
      ).run(stamp, String(body.id), auth.userId);
    } else {
      db.prepare(
        "UPDATE slash_notifications SET read_at = ? WHERE user_id = ? AND read_at = 0",
      ).run(stamp, auth.userId);
    }
    return { ok: true };
  });

  // Push token registration (mobile). Delivery uses FCM when server
  // credentials are configured (FCM_SERVER_KEY); until then notifications
  // still persist here and arrive live over the relay / on next sync —
  // never silently dropped.
  app.post("/api/ring/devices/push-token", async (req, reply) => {
    const auth = deviceAuth(req, reply);
    if (!auth) return;
    const body = (req.body ?? {}) as { token?: string; platform?: string };
    const token = String(body.token ?? "").trim();
    if (!token) return reply.code(400).send({ error: "token required" });
    db.prepare(
      "INSERT INTO slash_push_tokens (user_id, device_id, token, platform, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(user_id, device_id) DO UPDATE SET token = excluded.token, platform = excluded.platform, updated_at = excluded.updated_at",
    ).run(
      auth.userId,
      auth.deviceId,
      token.slice(0, 512),
      String(body.platform ?? "android").slice(0, 32),
      now(),
    );
    return {
      ok: true,
      fcmConfigured: Boolean(String(process.env.FCM_SERVER_KEY ?? "").trim()),
    };
  });

  // Ring-disconnect sweep: a ring whose relay socket died goes stale in
  // slash_devices (relay touches last_seen on close); notify once.
  const sweep = setInterval(() => {
    try {
      const stale = db
        .prepare(
          "SELECT device_id, user_id FROM slash_devices WHERE platform = 'ring' AND authorized = 1 AND last_seen < ?",
        )
        .all(now() - 120_000) as Row[];
      for (const d of stale) {
        const recent = db
          .prepare(
            "SELECT 1 FROM slash_notifications WHERE user_id = ? AND kind = 'ring_disconnected' AND device_id = ? AND created_at > ? LIMIT 1",
          )
          .get(String(d.user_id), String(d.device_id), now() - 600_000);
        if (!recent) {
          notify(String(d.user_id), String(d.device_id), {
            kind: "ring_disconnected",
            title: "Ring disconnected",
            body: "Your virtual ring connection was interrupted.",
          });
        }
      }
    } catch {
      /* sweep is best-effort */
    }
  }, 60_000);
  sweep.unref?.();

  // ── Simulator pages (served by this backend; no separate stack) ───────
  const webDir = resolveWebDir();
  const serve = (file: string, type: string) => async (_req: FastifyRequest, reply: FastifyReply) => {
    const p = join(webDir, file);
    if (!existsSync(p)) return reply.code(404).send({ error: "ring web asset missing" });
    return reply.type(type).send(readFileSync(p, "utf8"));
  };
  app.get("/ring", serve("index.html", "text/html"));
  app.get("/ring/app.js", serve("app.js", "application/javascript"));
  app.get("/ring/style.css", serve("style.css", "text/css"));
  app.get("/ring/config", async () => ({
    model: modelId(),
    // Local-simulator dev secret is injected only outside production so a
    // fresh clone works at localhost without manual setup. Production
    // must use a real Supabase session instead (see ring README note in
    // the dev panel).
    devSecret:
      process.env.NODE_ENV === "production"
        ? ""
        : String(process.env.RING_DEV_SECRET ?? "").trim(),
    openrouterConfigured: Boolean(openRouterKey()),
    elevenlabsConfigured: Boolean(elevenKey()),
  }));

  // Keep the random import referenced for token generation parity with
  // slashRoutes (randToken is the shared helper; this guards tree-shaking
  // surprises in bundlers — harmless at runtime).
  void randomBytes;
  void createHash;
}
