/** A durable job is keyed by account + request key, not by a browser or socket.
 * Workers may retry planning and reads. An ambiguous external write is never
 * resubmitted after a crash; only a persisted provider receipt can finish it. */
import { createHash } from "node:crypto";
import { redactSecrets } from "@ride/contracts";
import type { FastifyReply } from "fastify";
import { db, genId, now, type Row } from "../db.js";
import { executeAction, type ExecuteResponse } from "../connect/executor.js";
import { CATALOG_ACTIONS } from "../connect/manifests.js";
import { newTaskId } from "../slash/slashDb.js";
import { decideApproval, readApproval, requestApproval, APPROVAL_TTL } from "../slash/slashTaskOutputs.js";
import { ringCloudMirrorTask } from "./ringCloud.js";

export interface ToolCall {
  appId: string;
  actionId: string;
  args: Record<string, unknown>;
}
export interface Source { title: string; url: string }
interface Plan {
  tool: ToolCall | null;
  reply: string;
  sources: Source[];
  needsTool: boolean;
}
export interface Progress {
  originalRequest: string;
  threadId: string;
  timeline: Array<{ status: string; at: number }>;
  verified: boolean;
  appId?: string;
  actionId?: string;
  args?: Record<string, unknown>;
  result?: unknown;
  approvalId?: string;
  expiresAt?: number;
  decision?: string;
  sources?: Source[];
  executionId?: string;
  errorCode?: string;
}
interface Identity { userId: string; deviceId: string }
interface Job extends Identity {
  id: string;
  progress: Progress;
}
interface Events {
  plan: (userId: string, threadId: string, text: string) => Promise<Plan>;
  update: (userId: string, deviceId: string, msg: Record<string, unknown>) => void;
  notify: (userId: string, deviceId: string, n: { taskId: string; title: string; body: string; kind: string }) => void;
  thread: (userId: string, deviceId: string, threadId: string, title: string, msgs: Array<{ role: string; text: string }>) => void;
}

db.exec(`
  CREATE TABLE IF NOT EXISTS slash_ring_jobs (
    task_id TEXT PRIMARY KEY REFERENCES slash_tasks(task_id) ON DELETE CASCADE,
    user_id TEXT NOT NULL,
    request_key TEXT NOT NULL,
    request_hash TEXT NOT NULL,
    phase TEXT NOT NULL,
    lease_until INTEGER NOT NULL DEFAULT 0,
    UNIQUE(user_id, request_key)
  );
  CREATE INDEX IF NOT EXISTS idx_ring_jobs_pending ON slash_ring_jobs(phase,lease_until);
`);

function inTransaction<T>(run: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = run();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const actionLabel = (tool: ToolCall) =>
  CATALOG_ACTIONS[tool.appId]?.actions.find(a => a.id === tool.actionId)?.name ?? tool.actionId.replaceAll("_", " ");
const appLabel = (id: string) => ({"gmail":"Gmail","google_calendar":"Google Calendar","google_drive":"Google Drive",
  "google_sheets":"Google Sheets","github":"GitHub","microsoft-outlook":"Outlook"} as Record<string, string>)[id]
  ?? id.charAt(0).toUpperCase() + id.slice(1).replaceAll("_", " ");

function parse(raw: unknown, fallback: unknown) {
  try { return JSON.parse(String(raw)) ?? fallback; } catch { return fallback; }
}

export function publicRingTask(row: Row) {
  const progress = parse(row.progress_json, {}) as Partial<Progress>;
  return {
    taskId: String(row.task_id), title: String(row.title ?? ""), status: String(row.status),
    destination: String(row.destination), originDevice: String(row.origin_device ?? ""),
    execDevice: row.exec_device || null, resultSummary: String(row.result_summary ?? ""),
    error: String(row.error ?? ""), createdAt: Number(row.created_at), updatedAt: Number(row.updated_at),
    progress, steps: parse(row.steps_json, []), files: parse(row.files_json, []),
    appId: progress.appId, actionId: progress.actionId,
    approvalId: row.status === "waiting_for_approval" ? progress.approvalId : undefined,
  };
}

function readJob(userId: string, id: string) {
  return db.prepare(`SELECT t.*, j.phase, j.lease_until FROM slash_tasks t JOIN slash_ring_jobs j
    ON t.task_id=j.task_id AND t.user_id=j.user_id WHERE t.task_id=? AND t.user_id=?`).get(id, userId) as Row | undefined;
}

function jobFrom(row: Row): Job {
  return { id: String(row.task_id), deviceId: String(row.origin_device), userId: String(row.user_id),
    progress: JSON.parse(String(row.progress_json)) as Progress };
}

function response(job: Job) {
  const task = publicRingTask(readJob(job.userId, job.id)!);
  const p = task.progress;
  return {
    task, taskId: job.id, threadId: p.threadId, state: task.status, approvalId: task.approvalId,
    replyText: task.error || task.resultSummary || "Working on your request.",
    approvalRequired: task.status === "waiting_for_approval",
    tool: p.appId ? { appId: p.appId, actionId: p.actionId, args: p.args } : null,
    sources: p.sources ?? [], webUsed: Boolean(p.sources?.length),
  };
}

// The reviewed message stays readable. Build wire-format Gmail MIME only at
// dispatch; do not accept hidden recipients, raw payloads or injected headers.
function gmailInput(args: Record<string, unknown>) {
  const { to, subject = "", body } = args;
  if (Object.keys(args).some(k => !["to","subject","body"].includes(k))
    || typeof to !== "string" || !/^[^\s@,<>;]+@[^\s@,<>;]+\.[^\s@,<>;]+$/.test(to)
    || typeof subject !== "string" || /[\r\n]/.test(subject)
    || typeof body !== "string" || !body.trim()) return null;
  const mime = ["To: " + to, "Subject: =?UTF-8?B?" + Buffer.from(subject).toString("base64") + "?=",
    "MIME-Version: 1.0", "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64",
    "", Buffer.from(body).toString("base64").match(/.{1,76}/g)!.join("\r\n")].join("\r\n");
  return { raw: Buffer.from(mime).toString("base64url") };
}

function isConfirmed(tool: ToolCall, result: ExecuteResponse): boolean {
  if (!result.success || result.result == null) return false;
  const data = result.result as Record<string, unknown>;
  if (data.ok === false || data.error || data.success === false || data._truncated === true) return false;
  if (tool.appId === "gmail" && tool.actionId === "send_message") return !!data.id;
  if (tool.appId === "google_calendar" && /^(create|update)_event$/.test(tool.actionId)) {
    return !!data.id && data.status !== "cancelled";
  }
  if (tool.appId === "slack" && tool.actionId === "post_message") return data.ok === true && !!data.ts;
  if (tool.appId === "telegram" && tool.actionId === "send_message") {
    return data.ok === true && !!(data.result as {message_id?: number} | undefined)?.message_id;
  }
  return result.status === "completed" || result.status === "replay";
}

function safeReceipt(value: unknown) {
  const safe = redactSecrets(value);
  const encoded = JSON.stringify(safe);
  if (encoded && encoded.length <= 48_000) return safe;
  // Never truncate in the middle of JSON or persist multi-MB binary attachments.
  if (Array.isArray(safe)) return { count: safe.length, preview: safe.slice(0, 3).map(v => JSON.stringify(v).slice(0, 500)) };
  const record = safe as Record<string, unknown>;
  return { id: String(record?.id ?? "").slice(0, 200), truncated: true };
}

const LEASE = 240_000;
export function createRingJobs(events: Events) {
  function save(job: Job, phase: string, status: string, summary = "", error = "") {
    const { id, userId, progress } = job;
    const stamp = now();
    progress.timeline.push({ status: phase === "done" ? status : phase, at: stamp });
    const steps = progress.timeline.map(item => ({step:item.status, at:item.at}));
    db.prepare(`UPDATE slash_tasks SET status=?, result_summary=?, error=?, steps_json=?, progress_json=?, updated_at=?
      WHERE task_id=? AND user_id=?`).run(status, summary, error, JSON.stringify(steps), JSON.stringify(progress), stamp, id, userId);
    db.prepare("UPDATE slash_ring_jobs SET phase=?, lease_until=? WHERE task_id=? AND user_id=?")
      .run(phase, phase === "waiting_for_approval" ? progress.expiresAt! : stamp + LEASE, id, userId);
  }

  function announce(job: Job, kind?: string, title?: string) {
    const { userId, deviceId, id } = job;
    const { task, threadId, replyText } = response(job);
    void ringCloudMirrorTask(userId, id);
    events.update(userId, "", { type: "task.update", taskId: id, title: task.title, threadId, status: task.status, at: task.updatedAt });
    if (!kind || !title) return;
    events.notify(userId, deviceId, { kind, title, body: replyText, taskId: id });
    const messages = [{ role: "assistant", text: replyText }];
    if (!job.progress.decision) messages.unshift({ role: "user", text: job.progress.originalRequest });
    events.thread(userId, deviceId, job.progress.threadId, task.title, messages);
  }

  function fail(job: Job, message: string, code: string) {
    job.progress.errorCode = code;
    job.progress.verified = false;
    inTransaction(() => save(job, "done", "failed", "", message));
    announce(job, "task_failed", "Task needs attention");
  }

  function complete(job: Job, tool: ToolCall, receipt: ExecuteResponse) {
    job.progress.executionId = receipt.execution_id;
    if (!receipt.success) {
      const code = receipt.error?.code ?? "UNVERIFIED";
      const app = appLabel(tool.appId);
      const message = code === "NOT_CONNECTED" ? "Connect " + app + " to continue."
        : code.startsWith("AUTH_") ? "Reconnect " + app + " to continue."
        : code === "VALIDATION_ERROR" ? "Check the details in your request and try again."
        : "Your action could not be confirmed by " + app + ". Check the app before trying again.";
      return fail(job, message, code);
    }
    inTransaction(() => save(job, "verifying", "running"));
    if (!isConfirmed(tool, receipt)) return fail(job, "The app did not confirm the result. Check it before retrying.", "UNVERIFIED");
    job.progress.result = safeReceipt(receipt.result);
    job.progress.verified = true;
    const summary = appLabel(tool.appId) + " confirmed: " + actionLabel(tool) + ".";
    inTransaction(() => save(job, "done", "completed", summary));
    announce(job, "task_completed", "Task completed");
  }

  async function dispatch(job: Job, tool: ToolCall, approved: boolean) {
    const input = tool.appId === "gmail" && tool.actionId === "send_message" ? gmailInput(tool.args) : tool.args;
    if (!input) return fail(job, "Include the recipient’s email address and message.", "VALIDATION_ERROR");
    const result = await executeAction({
      userId: job.userId, appId: tool.appId, actionId: tool.actionId, input, approved,
      idempotencyKey: "ring:" + job.id,
    });
    complete(job, tool, result);
  }

  async function run(job: Job) {
    const p = job.progress;
    try {
      const plan = await events.plan(job.userId, p.threadId, p.originalRequest);
      p.sources = plan.sources;
      p.timeline.push({ status: "planned", at: now() });
      const tool = plan.tool;
      if (!tool) {
        if (plan.needsTool) {
          return fail(job, "I couldn’t find a supported action for this request. Nothing was sent or changed.", "UNSUPPORTED_ACTION");
        }
        inTransaction(() => save(job, "done", "completed", plan.reply));
        return announce(job, "task_completed", "Answer ready");
      }
      const action = CATALOG_ACTIONS[tool.appId]?.actions.find(a => a.id === tool.actionId);
      if (!action) return fail(job, "This action isn’t available yet.", "UNSUPPORTED_ACTION");
      // Only store and dispatch an action the user can actually review.
      const args = redactSecrets(tool.args) as Record<string, unknown>;
      if (JSON.stringify(args) !== JSON.stringify(tool.args) || JSON.stringify(args).length > 16_000) {
        return fail(job, "Remove credentials or sensitive account details from your request.", "VALIDATION_ERROR");
      }
      Object.assign(p, { appId: tool.appId, actionId: tool.actionId, args });
      if (tool.appId === "gmail" && tool.actionId === "send_message" && !gmailInput(args)) {
        return fail(job, "Include the recipient’s email address and message.", "VALIDATION_ERROR");
      }
      if (action.method !== "GET") {
        inTransaction(() => {
          const approval = requestApproval(job.userId, job.id, {
            action: tool.actionId, target: tool.appId + "." + tool.actionId, scope: hash(args),
          });
          p.approvalId = approval.id;
          p.expiresAt = approval.requestedAt + APPROVAL_TTL;
          save(job, "waiting_for_approval", "waiting_for_approval",
            "Review " + actionLabel(tool).toLowerCase() + " in " + appLabel(tool.appId) + ". Nothing has run yet.");
        });
        return announce(job, "approval_required", "Approval required");
      }
      inTransaction(() => save(job, "reading", "running"));
      await dispatch(job, tool, false);
    } catch {
      if (readJob(job.userId, job.id)?.phase !== "done") {
        fail(job, "OpenSlash couldn’t finish this request. Please try again.", "REQUEST_FAILED");
      }
    }
  }

  async function command(auth: Identity, body: Record<string, unknown>, reply: FastifyReply) {
    const text = String(body.transcript ?? "").trim();
    if (!text || text.length > 4000) return reply.code(400).send({ error: "Use a request of 1–4000 characters." });
    const key = String(body.idempotencyKey ?? "").trim() || genId("req");
    const thread = String(body.threadId ?? body.conversationId ?? "").trim();
    if (key.length > 200 || thread.length > 100) return reply.code(400).send({ error: "Request or thread id too long." });
    const signature = hash([text,thread]);
    const result = inTransaction(() => {
      const old = db.prepare("SELECT * FROM slash_ring_jobs WHERE user_id=? AND request_key=?")
        .get(auth.userId, key) as Row | undefined;
      if (old) {
        if (old.request_hash !== signature) return null;
        return { reused: true, job: jobFrom(readJob(auth.userId,String(old.task_id))!) };
      }
      const threadId = thread || genId("thd");
      const owner = db.prepare("SELECT user_id FROM slash_threads WHERE thread_id=?").get(threadId) as Row | undefined;
      if (owner && owner.user_id !== auth.userId) return null;
      const stamp = now();
      const safeText = String(redactSecrets(text));
      const title = safeText.slice(0, 500);
      if (!owner) db.prepare(`INSERT INTO slash_threads (thread_id,user_id,device_id,title,created_at,updated_at)
        VALUES (?,?,?,?,?,?)`).run(threadId,auth.userId,auth.deviceId,title.slice(0,160),stamp,stamp);
      const job: Job = { ...auth, id: newTaskId(), progress: {
        originalRequest: safeText, threadId, timeline: [{ status: "received", at: stamp }], verified: false,
      } };
      db.prepare(`INSERT INTO slash_tasks (task_id,user_id,origin_device,destination,title,status,created_at,updated_at)
        VALUES (?,?,?,'cloud',?,'queued',?,?)`).run(job.id,auth.userId,auth.deviceId,title,stamp,stamp);
      db.prepare("INSERT INTO slash_ring_jobs (task_id,user_id,request_key,request_hash,phase) VALUES (?,?,?,?,'queued')")
        .run(job.id,auth.userId,key,signature);
      save(job,"planning","running");
      return { reused: false, job };
    });
    if (!result) return reply.code(409).send({ error: "This request or conversation id is already in use." });
    if (!result.reused) {
      announce(result.job);
      await run(result.job);
    }
    return { ...response(result.job), deduped: result.reused };
  }

  async function decide(auth: Identity, id: string, body: Record<string, unknown>, reply: FastifyReply) {
    if (typeof body.allow !== "boolean" || typeof body.approvalId !== "string") {
      return reply.code(400).send({ error: "An explicit decision and approval id are required." });
    }
    const claim = inTransaction(() => {
      const row = readJob(auth.userId, id);
      if (!row) return { error: "Task not found.", status: 404 };
      const job = jobFrom(row);
      const p = job.progress;
      const pending = readApproval(auth.userId, id);
      if (row.phase !== "waiting_for_approval" || row.status !== row.phase || !pending || pending.decision !== "pending"
        || !p.appId || !p.actionId || !p.args || !p.approvalId || pending.id !== body.approvalId || pending.id !== p.approvalId) {
        return { error: "This approval is no longer pending.", status: 409 };
      }
      const tool = { appId: p.appId, actionId: p.actionId, args: p.args };
      const decision = decideApproval(auth.userId, id, {
        actionId: tool.actionId, allow: body.allow === true, provider: tool.appId, environment: "live",
        target: tool.appId + "." + tool.actionId, scope: hash(tool.args),
      });
      p.decision = decision.decision;
      delete p.approvalId;
      if (decision.granted) save(job, "executing", "running");
      else if (decision.decision === "denied") save(job, "done", "cancelled", "Cancelled. Nothing was sent or changed.");
      else save(job, "done", "failed", "", decision.reason);
      return { job, tool, decision };
    });
    if ("error" in claim) return reply.code(claim.status!).send({ error: claim.error });
    const { job, tool, decision } = claim;
    if (decision.granted) {
      announce(job);
      try { await dispatch(job, tool, true); }
      catch {
        if (readJob(job.userId, job.id)?.phase !== "done") {
          fail(job, "Confirmation unavailable. Check the app before trying again.", "UNVERIFIED");
        }
      }
    } else {
      const denied = decision.decision === "denied";
      announce(job, denied ? "task_cancelled" : "task_failed", denied ? "Task cancelled" : "Approval unavailable");
      if (!denied) return reply.code(decision.stale ? 409 : 403).send({ ...response(job), granted: false, error: decision.reason });
    }
    return { ...response(job), ok: true, granted: decision.granted, result: job.progress.result };
  }

  async function recover() {
    const expired = db.prepare("SELECT * FROM slash_ring_jobs WHERE phase != 'done' AND lease_until <= ? ORDER BY lease_until LIMIT 20")
      .all(now()) as Row[];
    for (const row of expired) {
      const claim = db.prepare("UPDATE slash_ring_jobs SET lease_until=? WHERE task_id=? AND phase=? AND lease_until<=?")
        .run(now()+LEASE, String(row.task_id), String(row.phase), now());
      if (!claim.changes) continue;
      const job = jobFrom(readJob(String(row.user_id), String(row.task_id))!);
      if (row.phase === "planning" || row.phase === "queued") { await run(job); continue; }
      const p = job.progress;
      if (row.phase === "waiting_for_approval") {
        p.decision = "expired";
        delete p.approvalId;
        db.prepare("UPDATE slash_task_approvals SET stale=1,decision='blocked',resolved_at=? WHERE task_id=? AND user_id=? AND decision='pending'")
          .run(now(),job.id,job.userId);
        fail(job, "Approval expired. Submit a fresh request to review it again.", "APPROVAL_EXPIRED");
        continue;
      }
      const tool = { appId:p.appId!, actionId:p.actionId!, args:p.args! };
      const saved = db.prepare("SELECT result FROM connect_execution_jobs WHERE user_id=? AND idempotency_key=? AND status='completed'")
        .get(job.userId, "ring:" + job.id) as Row | undefined;
      const receipt = parse(saved?.result, null) as ExecuteResponse | null;
      if (receipt) complete(job, tool, receipt);
      else if (row.phase === "reading") await dispatch(job, tool, false);
      else fail(job, "The app did not confirm this action before disconnecting. Check the app before retrying.", "UNVERIFIED");
    }
  }

  return { command, decide, recover };
}
