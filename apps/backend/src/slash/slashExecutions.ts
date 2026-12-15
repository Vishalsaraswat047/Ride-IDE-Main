//! Execution ownership: conversations, executions and the event log.
//!
//! Before this, a task result could be attached to whichever conversation was
//! open when it finished, because nothing recorded WHERE a task came from.
//! That is how a Blinkit cart request in one chat displayed a "Call Mammi"
//! result from another.
//!
//! The rule enforced here: a task belongs to exactly one user, one
//! conversation and one execution, and an event may only be appended if it
//! belongs to that same triplet. Ownership is decided by the server from the
//! stored row, never taken from the incoming payload's word for it.

import { createHash } from "node:crypto";
import { db, genId, now, type Row } from "../db.js";

void (() => {
  db.exec(`
  -- One conversation. A worker id is NOT a conversation id: two chats with
  -- Nova must stay isolated, so the conversation is its own entity.
  CREATE TABLE IF NOT EXISTS slash_conversations (
    conversation_id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    worker_id TEXT NOT NULL,
    title TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_slash_conv_user
    ON slash_conversations(user_id, updated_at);

  -- One execution attempt of one task inside one conversation. A retry is a
  -- new execution, so events from an old attempt can never be mistaken for
  -- progress on the new one.
  CREATE TABLE IF NOT EXISTS slash_executions (
    execution_id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    conversation_id TEXT NOT NULL,
    worker_id TEXT NOT NULL,
    application_id TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending',
    idempotency_key TEXT NOT NULL,
    last_seq INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    UNIQUE(user_id, idempotency_key),
    FOREIGN KEY(conversation_id) REFERENCES slash_conversations(conversation_id)
      ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_slash_exec_conv
    ON slash_executions(user_id, conversation_id, updated_at);

  -- The append-only execution event log.
  --
  -- (execution_id, seq) is unique, so a replayed or duplicated event cannot
  -- be stored twice. event_id is unique per user for the same reason.
  CREATE TABLE IF NOT EXISTS slash_execution_events (
    event_id TEXT PRIMARY KEY,
    execution_id TEXT NOT NULL,
    task_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    conversation_id TEXT NOT NULL,
    seq INTEGER NOT NULL,
    event_type TEXT NOT NULL,
    payload_json TEXT NOT NULL DEFAULT '{}',
    created_at INTEGER NOT NULL,
    UNIQUE(user_id, event_id),
    UNIQUE(execution_id, seq),
    FOREIGN KEY(execution_id) REFERENCES slash_executions(execution_id)
      ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_slash_events_exec
    ON slash_execution_events(execution_id, seq);
  `);
})();

/** The canonical statuses a task may report. Mirrors the client enum. */
export const EXECUTION_STATUSES = [
  "pending",
  "understanding",
  "needs_clarification",
  "planning",
  "ready",
  "executing",
  "waiting_for_external_app",
  "waiting_for_approval",
  "verifying",
  "completed",
  "partially_completed",
  "unverified",
  "failed",
  "cancelled",
] as const;

export type ExecutionStatus = (typeof EXECUTION_STATUSES)[number];

const TERMINAL: ReadonlySet<string> = new Set([
  "completed",
  "partially_completed",
  "unverified",
  "failed",
  "cancelled",
]);

/**
 * Which statuses may follow which.
 *
 * The two that matter: nothing reaches "completed" except from "verifying"
 * (so a run cannot declare success without a check), and "verifying" may end
 * "unverified" instead of being forced into "failed".
 */
const TRANSITIONS: Record<ExecutionStatus, readonly ExecutionStatus[]> = {
  pending: ["understanding", "needs_clarification", "cancelled", "failed"],
  understanding: ["needs_clarification", "planning", "ready", "cancelled", "failed"],
  needs_clarification: ["understanding", "planning", "cancelled"],
  planning: ["ready", "executing", "waiting_for_approval", "cancelled", "failed"],
  ready: ["executing", "waiting_for_approval", "cancelled"],
  executing: [
    "verifying",
    "waiting_for_external_app",
    "waiting_for_approval",
    "partially_completed",
    "failed",
    "cancelled",
  ],
  waiting_for_external_app: ["verifying", "executing", "unverified", "failed", "cancelled"],
  waiting_for_approval: ["executing", "cancelled", "failed"],
  verifying: ["completed", "partially_completed", "unverified", "failed"],
  completed: [],
  partially_completed: [],
  unverified: [],
  failed: [],
  cancelled: [],
};

export function isExecutionStatus(v: unknown): v is ExecutionStatus {
  return typeof v === "string" && (EXECUTION_STATUSES as readonly string[]).includes(v);
}

export function isTerminalStatus(s: string): boolean {
  return TERMINAL.has(s);
}

export function canTransition(from: string, to: string): boolean {
  if (from === to) return true;
  // A terminal state is final; a late event must not reopen it.
  if (TERMINAL.has(from)) return false;
  if (!isExecutionStatus(from) || !isExecutionStatus(to)) return false;
  return TRANSITIONS[from].includes(to);
}

export interface ConversationRow {
  conversation_id: string;
  user_id: string;
  worker_id: string;
  title: string;
  created_at: number;
  updated_at: number;
}

export interface ExecutionRow {
  execution_id: string;
  task_id: string;
  user_id: string;
  conversation_id: string;
  worker_id: string;
  application_id: string;
  status: string;
  idempotency_key: string;
  last_seq: number;
  created_at: number;
  updated_at: number;
}

export interface ExecutionEventRow {
  event_id: string;
  execution_id: string;
  task_id: string;
  user_id: string;
  conversation_id: string;
  seq: number;
  event_type: string;
  payload_json: string;
  created_at: number;
}

/** Create a conversation. The worker is recorded but never used as its key. */
export function createConversation(
  userId: string,
  workerId: string,
  title = "",
): ConversationRow {
  const row: ConversationRow = {
    conversation_id: genId("conv"),
    user_id: userId,
    worker_id: workerId,
    title,
    created_at: now(),
    updated_at: now(),
  };
  db.prepare(
    `INSERT INTO slash_conversations
       (conversation_id, user_id, worker_id, title, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(
    row.conversation_id,
    row.user_id,
    row.worker_id,
    row.title,
    row.created_at,
    row.updated_at,
  );
  return row;
}

export function getConversation(
  userId: string,
  conversationId: string,
): ConversationRow | undefined {
  // Scoped by user on the read path too, so one account can never address
  // another account's conversation by guessing an id.
  const r = db
    .prepare(
      `SELECT * FROM slash_conversations
        WHERE conversation_id = ? AND user_id = ?`,
    )
    .get(conversationId, userId) as Row | undefined;
  return r as ConversationRow | undefined;
}

export function listConversations(userId: string, limit = 50): ConversationRow[] {
  return db
    .prepare(
      `SELECT * FROM slash_conversations
        WHERE user_id = ? ORDER BY updated_at DESC LIMIT ?`,
    )
    .all(userId, limit) as unknown as ConversationRow[];
}

export interface OpenExecutionInput {
  taskId: string;
  conversationId: string;
  workerId: string;
  applicationId?: string;
  /** Retrying the same action with the same key must not start a second run. */
  idempotencyKey?: string;
}

export type OpenExecutionResult =
  | { ok: true; execution: ExecutionRow; reused: boolean }
  | { ok: false; reason: string; code: "conversation_not_found" | "conflict" };

/**
 * Open an execution for a task inside its conversation.
 *
 * The conversation must already belong to this user. A retry carrying the
 * same idempotency key returns the existing execution instead of starting a
 * duplicate, so a dropped connection cannot fork a task in two.
 */
export function openExecution(
  userId: string,
  input: OpenExecutionInput,
): OpenExecutionResult {
  const conv = getConversation(userId, input.conversationId);
  if (!conv) {
    return {
      ok: false,
      code: "conversation_not_found",
      reason: "That conversation does not belong to this account.",
    };
  }

  // The conversation owns the worker. A caller cannot move a task into a
  // conversation by asserting a different worker id.
  const workerId = conv.worker_id || input.workerId;

  const key =
    input.idempotencyKey?.trim() ||
    createHash("sha256")
      .update(`${userId}\u0000${input.conversationId}\u0000${input.taskId}`)
      .digest("hex");

  const existing = db
    .prepare(
      `SELECT * FROM slash_executions
        WHERE user_id = ? AND idempotency_key = ?`,
    )
    .get(userId, key) as Row | undefined;

  if (existing) {
    const row = existing as unknown as ExecutionRow;
    // Same key but a different conversation or task is a real conflict, not
    // a retry: refuse rather than silently returning another chat's run.
    if (
      row.conversation_id !== input.conversationId ||
      row.task_id !== input.taskId
    ) {
      return {
        ok: false,
        code: "conflict",
        reason: "That idempotency key already belongs to a different task.",
      };
    }
    return { ok: true, execution: row, reused: true };
  }

  const row: ExecutionRow = {
    execution_id: genId("exec"),
    task_id: input.taskId,
    user_id: userId,
    conversation_id: input.conversationId,
    worker_id: workerId,
    application_id: input.applicationId ?? "",
    status: "pending",
    idempotency_key: key,
    last_seq: 0,
    created_at: now(),
    updated_at: now(),
  };

  db.prepare(
    `INSERT INTO slash_executions
       (execution_id, task_id, user_id, conversation_id, worker_id,
        application_id, status, idempotency_key, last_seq, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    row.execution_id,
    row.task_id,
    row.user_id,
    row.conversation_id,
    row.worker_id,
    row.application_id,
    row.status,
    row.idempotency_key,
    0,
    row.created_at,
    row.updated_at,
  );

  return { ok: true, execution: row, reused: false };
}

export function getExecution(
  userId: string,
  executionId: string,
): ExecutionRow | undefined {
  return db
    .prepare(
      `SELECT * FROM slash_executions
        WHERE execution_id = ? AND user_id = ?`,
    )
    .get(executionId, userId) as ExecutionRow | undefined;
}

export function listExecutionsInConversation(
  userId: string,
  conversationId: string,
): ExecutionRow[] {
  return db
    .prepare(
      `SELECT * FROM slash_executions
        WHERE user_id = ? AND conversation_id = ?
        ORDER BY created_at ASC`,
    )
    .all(userId, conversationId) as unknown as ExecutionRow[];
}

export interface AppendEventInput {
  executionId: string;
  eventId?: string;
  eventType: string;
  status?: string;
  payload?: unknown;
  /** Reported ordering, if the executor sends one. */
  seq?: number;
}

export type AppendEventResult =
  | { ok: true; event: ExecutionEventRow; duplicate: boolean }
  | {
      ok: false;
      code: "execution_not_found" | "bad_status" | "illegal_transition" | "empty_type";
      reason: string;
    };

/**
 * Append one execution event.
 *
 * The server decides ownership from its own execution row: the payload is
 * never trusted to state which conversation or user it belongs to. Duplicate
 * events are absorbed by the unique constraints rather than rejected with an
 * error, because a retried delivery is normal after a reconnect.
 */
export function appendEvent(
  userId: string,
  input: AppendEventInput,
): AppendEventResult {
  const execution = getExecution(userId, input.executionId);
  if (!execution) {
    // Covers both "no such execution" and "someone else's execution".
    return {
      ok: false,
      code: "execution_not_found",
      reason: "That execution does not belong to this account.",
    };
  }

  const eventType = input.eventType?.trim();
  if (!eventType) {
    return { ok: false, code: "empty_type", reason: "An event needs a type." };
  }

  const eventId = input.eventId?.trim() || genId("evt");

  // Duplicate delivery: already stored, so report success without appending.
  const byEventId = db
    .prepare(
      `SELECT * FROM slash_execution_events WHERE user_id = ? AND event_id = ?`,
    )
    .get(userId, eventId) as ExecutionEventRow | undefined;
  if (byEventId) {
    if (byEventId.execution_id !== execution.execution_id) {
      return {
        ok: false,
        code: "execution_not_found",
        reason: "That event id belongs to a different execution.",
      };
    }
    return { ok: true, event: byEventId, duplicate: true };
  }

  let status = execution.status;
  if (input.status !== undefined) {
    if (!isExecutionStatus(input.status)) {
      return {
        ok: false,
        code: "bad_status",
        reason: `Unknown status '${String(input.status)}'.`,
      };
    }
    if (!canTransition(execution.status, input.status)) {
      return {
        ok: false,
        code: "illegal_transition",
        reason: `A task cannot go from '${execution.status}' to '${input.status}'.`,
      };
    }
    status = input.status;
  }

  // Ordering is assigned by the server so a late or out-of-order delivery
  // cannot rewind the sequence. Any explicit seq below the current head is
  // stored after it rather than trusted.
  const nextSeq = execution.last_seq + 1;

  const row: ExecutionEventRow = {
    event_id: eventId,
    execution_id: execution.execution_id,
    task_id: execution.task_id,
    user_id: userId,
    conversation_id: execution.conversation_id,
    seq: nextSeq,
    event_type: eventType,
    payload_json: JSON.stringify(input.payload ?? {}),
    created_at: now(),
  };

  db.prepare(
    `INSERT INTO slash_execution_events
       (event_id, execution_id, task_id, user_id, conversation_id, seq,
        event_type, payload_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    row.event_id,
    row.execution_id,
    row.task_id,
    row.user_id,
    row.conversation_id,
    row.seq,
    row.event_type,
    row.payload_json,
    row.created_at,
  );

  db.prepare(
    `UPDATE slash_executions
        SET status = ?, last_seq = ?, updated_at = ?
      WHERE execution_id = ? AND user_id = ?`,
  ).run(status, nextSeq, now(), execution.execution_id, userId);

  touchConversation(userId, execution.conversation_id);

  return { ok: true, event: row, duplicate: false };
}

/** Events in append order. A client replays from its last seen seq. */
export function listEvents(
  userId: string,
  executionId: string,
  afterSeq = 0,
): ExecutionEventRow[] {
  const execution = getExecution(userId, executionId);
  if (!execution) return [];
  return db
    .prepare(
      `SELECT * FROM slash_execution_events
        WHERE execution_id = ? AND user_id = ? AND seq > ?
        ORDER BY seq ASC`,
    )
    .all(executionId, userId, afterSeq) as unknown as ExecutionEventRow[];
}

function touchConversation(userId: string, conversationId: string): void {
  db.prepare(
    `UPDATE slash_conversations SET updated_at = ? WHERE conversation_id = ? AND user_id = ?`,
  ).run(now(), conversationId, userId);
}

/**
 * The conversation a task's result belongs to, resolved from storage.
 *
 * This is what a result-mirroring endpoint must call before writing a card,
 * so the card is filed under its originating conversation rather than
 * whichever one the caller names.
 */
export function conversationForTask(
  userId: string,
  taskId: string,
): string | null {
  const r = db
    .prepare(
      `SELECT conversation_id FROM slash_executions
        WHERE user_id = ? AND task_id = ?
        ORDER BY created_at DESC LIMIT 1`,
    )
    .get(userId, taskId) as Row | undefined;
  return (r?.conversation_id as string | undefined) ?? null;
}
