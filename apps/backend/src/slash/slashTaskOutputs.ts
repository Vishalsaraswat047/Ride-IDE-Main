/**
 * The typed task output: one card per task, persisted by task id.
 *
 * The card is permanent typed configuration — the renderer kind, the field
 * set, the action set and the permission policy come from the shared
 * registry in `@ride/contracts`, never from the model's wording. The
 * backend owns three things the UI cannot own:
 *
 *  1. the stored card (so the phone, the desktop and a reload show the
 *     same thing),
 *  2. the approval record (silence is never approval, and a changed action
 *     needs a fresh review), and
 *  3. the live-payment hard block (a purchase endpoint is never called —
 *     not even after the user clicked Allow).
 */

import {
  approvalMustBeRenewed,
  assertLivePaymentBlocked,
  maskPaymentMethod,
  redactSecrets,
  resolveSchemaById,
  resolveSchemaByTitle,
  type ApprovalFingerprint,
  type TaskCardStatus,
  type TaskLifecycleState,
  type TaskOutputEnvelope,
  type TaskOutputSchema,
} from "@ride/contracts";
import { randomUUID } from "node:crypto";
import { db, genId, now, type Row } from "../db.js";

const TASK_CARD_STATUSES: readonly string[] = [
  "running",
  "waiting_for_you",
  "needs_login",
  "needs_permission",
  "ready_for_review",
  "completed",
  "failed",
  "blocked",
  "unavailable",
];

const TASK_LIFECYCLE_STATES: readonly string[] = [
  "draft",
  "waiting_for_user",
  "executing",
  "ready_for_review",
  "action_authorized",
  "verifying",
  "completed",
  "failed",
  "blocked",
];

const APPROVAL_DECISIONS = ["pending", "allowed", "denied", "blocked"] as const;
export const APPROVAL_TTL = 15 * 60_000;
export type ApprovalDecision = (typeof APPROVAL_DECISIONS)[number];

export interface StoredApproval {
  id: string;
  taskId: string;
  userId: string;
  actionId: string;
  target: string;
  payloadSummary: string;
  fingerprint: string;
  decision: ApprovalDecision;
  stale: boolean;
  providerCalls: number;
  requestedAt: number;
  resolvedAt: number;
}

export interface ApprovalResult {
  granted: boolean;
  decision: ApprovalDecision;
  stale: boolean;
  providerCalls: number;
  reason: string;
  approval: StoredApproval;
}

/**
 * The review's exact material details. Stored as JSON so a later decision
 * is compared against the real values instead of the display summary.
 * Older rows hold the flattened fingerprint; read those defensively.
 */
function storedFingerprint(stored: StoredApproval): ApprovalFingerprint {
  try {
    const parsed = JSON.parse(stored.fingerprint) as ApprovalFingerprint;
    if (parsed && typeof parsed === "object" && typeof parsed.action === "string") return parsed;
  } catch {
    // not JSON - a legacy flattened fingerprint
  }
  return {
    action: stored.actionId,
    target: stored.target,
    amount: stored.payloadSummary,
  };
}

/** An omitted or blank field means "the value that was reviewed". */
function reviewed<T extends string | undefined>(input: T, previous: string | undefined): string | undefined {
  return typeof input === "string" && input.trim() ? input : previous;
}

function rowToApproval(row: Row): StoredApproval {
  return {
    id: String(row.id),
    taskId: String(row.task_id),
    userId: String(row.user_id),
    actionId: String(row.action_id),
    target: String(row.target ?? ""),
    payloadSummary: String(row.payload_summary ?? ""),
    fingerprint: String(row.fingerprint ?? ""),
    decision: (APPROVAL_DECISIONS as readonly string[]).includes(String(row.decision))
      ? (String(row.decision) as ApprovalDecision)
      : "pending",
    stale: Number(row.stale) === 1,
    providerCalls: Number(row.provider_calls ?? 0),
    requestedAt: Number(row.requested_at ?? 0),
    resolvedAt: Number(row.resolved_at ?? 0),
  };
}

/**
 * The schema for a task. The schema id wins; the title is the fallback for
 * a task whose title is a custom phrasing of a catalog entry.
 */
export function schemaForTask(schemaId?: string, title?: string, targetApp?: string): TaskOutputSchema | undefined {
  if (schemaId) {
    const byId = resolveSchemaById(schemaId);
    if (byId) return byId;
  }
  if (title) {
    const byTitle = resolveSchemaByTitle(title, targetApp);
    if (byTitle) return byTitle;
  }
  return undefined;
}

/**
 * Strip anything secret out of the card before it is stored, and mask the
 * payment method down to its brand and last four digits.
 */
export function sanitizeEnvelope(envelope: TaskOutputEnvelope): TaskOutputEnvelope {
  const redacted = redactSecrets(envelope) as TaskOutputEnvelope;
  const data = redacted.data as { kind: string; value: Record<string, unknown> };
  if (data && typeof data.value === "object" && data.value) {
    const paymentMethod = data.value.paymentMethod;
    if (typeof paymentMethod === "string" && paymentMethod.trim()) {
      data.value.paymentMethod = maskPaymentMethod(paymentMethod);
    }
  }
  return redacted;
}

/** Store the typed card for a task. The last write wins. */
export function persistTaskOutput(userId: string, taskId: string, envelope: TaskOutputEnvelope): TaskOutputEnvelope {
  const clean = sanitizeEnvelope(envelope);
  const stamp = now();
  db.prepare(
    `INSERT INTO slash_task_outputs (task_id, user_id, schema_id, kind, status, lifecycle, payload_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(task_id) DO UPDATE SET
       user_id = excluded.user_id,
       schema_id = excluded.schema_id,
       kind = excluded.kind,
       status = excluded.status,
       lifecycle = excluded.lifecycle,
       payload_json = excluded.payload_json,
       updated_at = excluded.updated_at`,
  ).run(
    taskId,
    userId,
    clean.schemaId,
    clean.kind,
    clean.status,
    clean.lifecycle,
    JSON.stringify(clean),
    stamp,
  );
  return clean;
}

/** The stored card for a task, or undefined. */
export function readTaskOutput(userId: string, taskId: string): TaskOutputEnvelope | undefined {
  const row = db
    .prepare("SELECT payload_json FROM slash_task_outputs WHERE task_id = ? AND user_id = ?")
    .get(taskId, userId) as Row | undefined;
  if (!row) return undefined;
  try {
    return JSON.parse(String(row.payload_json)) as TaskOutputEnvelope;
  } catch {
    return undefined;
  }
}

/** Every stored card of an account, newest first. */
export function listTaskOutputs(userId: string, limit = 50): TaskOutputEnvelope[] {
  const rows = db
    .prepare("SELECT payload_json FROM slash_task_outputs WHERE user_id = ? ORDER BY updated_at DESC LIMIT ?")
    .all(userId, Math.min(200, Math.max(1, limit))) as Row[];
  const out: TaskOutputEnvelope[] = [];
  for (const row of rows) {
    try {
      out.push(JSON.parse(String(row.payload_json)) as TaskOutputEnvelope);
    } catch {
      continue;
    }
  }
  return out;
}

/** The pending or resolved approval of a task. */
export function readApproval(userId: string, taskId: string): StoredApproval | undefined {
  const row = db
    .prepare("SELECT * FROM slash_task_approvals WHERE task_id = ? AND user_id = ? ORDER BY requested_at DESC, rowid DESC LIMIT 1")
    .get(taskId, userId) as Row | undefined;
  return row ? rowToApproval(row) : undefined;
}

/**
 * The live-payment hard block.
 *
 * A purchase-shaped action is only ever allowed against a sandbox or a mock
 * provider. A live purchase is refused HERE, on the server, so the provider
 * is never called and the provider call count stays at zero — even when the
 * user already clicked Allow.
 */
export function livePaymentBlockReason(
  schema: TaskOutputSchema | undefined,
  actionId: string,
  environment: string,
): string | undefined {
  const purchaseScoped =
    schema?.kind === "cart" || schema?.permissions.approvalScope === "purchase";
  if (!purchaseScoped) return undefined;
  const env = environment.trim().toLowerCase();
  if (env === "sandbox" || env === "mock" || env === "test") return undefined;
  return "Live payment and purchase calls are blocked in this environment. Use the provider sandbox or mock instead.";
}

/** Record a pending approval so a later decision can be checked against it. */
export function requestApproval(
  userId: string,
  taskId: string,
  fingerprint: ApprovalFingerprint,
): StoredApproval {
  const id = "apr-" + randomUUID();
  const stamp = now();
  db.prepare(
    `INSERT INTO slash_task_approvals
       (id, task_id, user_id, action_id, target, payload_summary, fingerprint, decision, stale, provider_calls, requested_at, resolved_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', 0, 0, ?, 0)`,
  ).run(
    id,
    taskId,
    userId,
    fingerprint.action,
    fingerprint.target,
    fingerprint.amount ? `${fingerprint.amount}${fingerprint.currency ? ` ${fingerprint.currency}` : ""}` : (fingerprint.scope ?? ""),
    JSON.stringify(fingerprint),
    stamp,
  );
  return readApproval(userId, taskId) as StoredApproval;
}

export interface DecideApprovalInput {
  actionId: string;
  allow: boolean;
  target?: string;
  amount?: string;
  currency?: string;
  recipient?: string;
  item?: string;
  time?: string;
  scope?: string;
  /** The provider the action would call. */
  provider?: string;
  /** "sandbox" | "mock" | "live". */
  environment?: string;
}

/**
 * Decide a pending approval.
 *
 * Three rules, all enforced here and never in the UI:
 *  - a live payment is blocked, so the provider is never called;
 *  - an action whose material details changed since the review needs a new
 *    review, so an earlier Allow never covers it; and
 *  - a Deny keeps the task open instead of ending it.
 */
export function decideApproval(
  userId: string,
  taskId: string,
  input: DecideApprovalInput,
): ApprovalResult {
  const stored = readApproval(userId, taskId);
  const envelope = readTaskOutput(userId, taskId);
  const schema = envelope ? schemaForTask(envelope.schemaId, envelope.title, envelope.targetApp) : undefined;

  const previous = stored ? storedFingerprint(stored) : undefined;
  if (stored && (stored.decision !== "pending" || stored.stale || now() - stored.requestedAt >= APPROVAL_TTL)) {
    return {
      granted: false, decision: "blocked", stale: true, providerCalls: 0, approval: stored,
      reason: "This approval expired or was already decided. Please request a new review.",
    };
  }
  const next: ApprovalFingerprint = {
    action: input.actionId,
    target: reviewed(input.target, previous?.target ?? stored?.target ?? "") ?? "",
    amount: reviewed(input.amount, previous?.amount),
    currency: reviewed(input.currency, previous?.currency),
    recipient: reviewed(input.recipient, previous?.recipient),
    item: reviewed(input.item, previous?.item),
    time: reviewed(input.time, previous?.time),
    scope: reviewed(input.scope, previous?.scope),
  };

  const provider = input.provider || envelope?.targetApp || "the provider";
  const environment = input.environment ?? "live";

  if (!stored) {
    const approval = recordDecision(userId, taskId, next, "blocked", 0);
    return { granted: false, decision: "blocked", stale: true, providerCalls: 0, approval, reason: "No pending approval." };
  }
  if (!input.allow) {
    const approval = recordDecision(userId, taskId, previous!, "denied", 0, stored);
    return { granted: false, decision: "denied", stale: false, providerCalls: 0, approval, reason: "Denied." };
  }

  const blockedReason = livePaymentBlockReason(schema, input.actionId, environment);
  if (blockedReason) {
    const approval = recordDecision(userId, taskId, next, "blocked", 0, stored);
    return {
      granted: false,
      decision: "blocked",
      stale: approval.stale,
      providerCalls: 0,
      reason: blockedReason,
      approval,
    };
  }

  // The operation string is checked too: a purchase-shaped operation never
  // reaches a provider, whatever it is called.
  try {
    assertLivePaymentBlocked(provider, `${input.actionId} ${next.target} ${next.amount ?? ""}`);
  } catch (error) {
    const approval = recordDecision(userId, taskId, next, "blocked", 0, stored);
    return {
      granted: false,
      decision: "blocked",
      stale: approval.stale,
      providerCalls: 0,
      reason: error instanceof Error ? error.message : "Live payment blocked.",
      approval,
    };
  }

  if (stored && stored.decision === "pending" && stored.fingerprint) {
    if (approvalMustBeRenewed(previous, next)) {
      const approval = recordDecision(userId, taskId, next, "pending", 0, stored);
      return {
        granted: false,
        decision: "pending",
        stale: true,
        providerCalls: 0,
        reason: "The action changed since it was reviewed. Review it again before it runs.",
        approval,
      };
    }
  }

  const approval = recordDecision(userId, taskId, next, "allowed", 0, stored);
  return {
    granted: true,
    decision: "allowed",
    stale: approval.stale,
    providerCalls: 0,
    reason: "Approved for exactly this action.",
    approval,
  };
}

function recordDecision(
  userId: string,
  taskId: string,
  fingerprint: ApprovalFingerprint,
  decision: ApprovalDecision,
  providerCalls: number,
  previous?: StoredApproval,
): StoredApproval {
  const id = previous?.id ?? genId("apr");
  const stamp = now();
  if (previous) {
    db.prepare(
      `UPDATE slash_task_approvals
       SET action_id = ?, target = ?, payload_summary = ?, fingerprint = ?, decision = ?, stale = ?, provider_calls = ?, resolved_at = ?
       WHERE id = ? AND user_id = ?`,
    ).run(
      fingerprint.action,
      fingerprint.target,
      fingerprint.amount ? `${fingerprint.amount}${fingerprint.currency ? ` ${fingerprint.currency}` : ""}` : (fingerprint.scope ?? ""),
      JSON.stringify(fingerprint),
      decision,
      decision === "pending" ? 1 : 0,
      providerCalls,
      stamp,
      id,
      userId,
    );
  } else {
    db.prepare(
      `INSERT INTO slash_task_approvals
         (id, task_id, user_id, action_id, target, payload_summary, fingerprint, decision, stale, provider_calls, requested_at, resolved_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
    ).run(
      id,
      taskId,
      userId,
      fingerprint.action,
      fingerprint.target,
      fingerprint.amount ? `${fingerprint.amount}${fingerprint.currency ? ` ${fingerprint.currency}` : ""}` : (fingerprint.scope ?? ""),
      JSON.stringify(fingerprint),
      decision,
      providerCalls,
      stamp,
      stamp,
    );
  }
  return readApproval(userId, taskId) as StoredApproval;
}

/** The status values the stored card may carry. */
export function isTaskCardStatus(value: unknown): value is TaskCardStatus {
  return typeof value === "string" && TASK_CARD_STATUSES.includes(value);
}

/** The lifecycle values the stored card may carry. */
export function isTaskLifecycleState(value: unknown): value is TaskLifecycleState {
  return typeof value === "string" && TASK_LIFECYCLE_STATES.includes(value);
}
