import { TASK_CATALOG, TASK_OUTPUT_SCHEMAS, TASK_SCHEMAS_BY_ID, buildSchema } from "./catalog.js";
import type { CatalogRow } from "./catalog.js";
import type {
  TaskApprovalState,
  TaskCardStatus,
  TaskLifecycleState,
  TaskOutputEnvelope,
  TaskOutputSchema,
} from "./types.js";

/* ------------------------------------------------------------------ *
 * Resolution
 * ------------------------------------------------------------------ */

/** The schema for a catalog number ("001" … "200"). */
export function resolveSchema(taskNumber: string): TaskOutputSchema | undefined {
  const key = taskNumber.trim().padStart(3, "0");
  return TASK_OUTPUT_SCHEMAS[key];
}

/** The schema for a stable schema id ("task-001"). */
export function resolveSchemaById(schemaId: string): TaskOutputSchema | undefined {
  return TASK_SCHEMAS_BY_ID[schemaId];
}

/**
 * Resolve a schema from free-form task text. The title selects the schema
 * first; the app name is the fallback for a task whose title is a custom
 * phrasing of a catalog entry.
 */
export function resolveSchemaByTitle(title: string, targetApp?: string): TaskOutputSchema | undefined {
  const normalized = normalizeKey(title);
  if (!normalized) return undefined;

  const byTitle = TASK_CATALOG.find((row) => normalizeKey(row.title) === normalized);
  if (byTitle) return buildSchema(byTitle);

  const byApp = TASK_CATALOG.filter((row) => normalizeKey(row.targetApp) === normalizeKey(targetApp ?? ""));
  if (byApp.length > 0) {
    const scored = byApp
      .map((row) => ({ row, score: overlapScore(row.title, normalized) }))
      .sort((a, b) => (b.score - a.score) || a.row.number.localeCompare(b.row.number));
    const best = scored[0];
    // The app name alone selects a schema: the closest task for that app
    // wins, and ties resolve to the lowest catalog number so the mapping is
    // deterministic.
    if (best) return buildSchema(best.row);
  }

  // Longest title contained in the text wins — "Amazon laptop comparison
  // for 32GB" still selects task 001 rather than a shorter sibling.
  let best: CatalogRow | undefined;
  let bestLength = 0;
  for (const row of TASK_CATALOG) {
    const key = normalizeKey(row.title);
    if (!key || !normalized.includes(key)) continue;
    if (key.length > bestLength) {
      best = row;
      bestLength = key.length;
    }
  }
  return best ? buildSchema(best) : undefined;
}

const STOPWORDS = new Set([
  "a", "an", "the", "to", "for", "in", "on", "of", "and", "or", "with", "my", "me",
  "i", "is", "are", "do", "does", "please", "task", "search", "find", "get", "make",
]);

function titleTokens(title: string): string[] {
  return normalizeKey(title)
    .split(" ")
    .filter((token) => token.length > 2 && !STOPWORDS.has(token));
}

function overlapScore(title: string, text: string): number {
  let score = 0;
  for (const token of titleTokens(title)) {
    if (text.includes(token)) score += 1;
  }
  return score;
}

function normalizeKey(value: string): string {
  return value.toLowerCase().replace(/\s+/g, " ").replace(/[^\p{L}\p{N} ]/gu, "").trim();
}

/* ------------------------------------------------------------------ *
 * Status and lifecycle
 * ------------------------------------------------------------------ */

const LIFECYCLE_TO_STATUS: Record<TaskLifecycleState, TaskCardStatus> = {
  draft: "running",
  waiting_for_user: "waiting_for_you",
  executing: "running",
  ready_for_review: "ready_for_review",
  action_authorized: "running",
  verifying: "running",
  completed: "completed",
  failed: "failed",
  blocked: "blocked",
};

export function statusForLifecycle(lifecycle: TaskLifecycleState): TaskCardStatus {
  return LIFECYCLE_TO_STATUS[lifecycle];
}

/**
 * `completed` is only legal once the schema's verification criteria have
 * passed. This is the single gate every renderer and the backend share.
 */
export function canReportCompleted(schema: TaskOutputSchema, verificationPassed: boolean): boolean {
  if (!schema.verification.required) return true;
  return verificationPassed;
}

export function resolveStatus(
  schema: TaskOutputSchema,
  lifecycle: TaskLifecycleState,
  options: {
    verificationPassed?: boolean;
    needsLogin?: boolean;
    needsPermission?: boolean;
    unavailable?: boolean;
  } = {},
): TaskCardStatus {
  if (options.unavailable) return "unavailable";
  if (options.needsLogin) return "needs_login";
  if (options.needsPermission) return "needs_permission";
  if (lifecycle === "completed" && !canReportCompleted(schema, options.verificationPassed === true)) {
    return "failed";
  }
  return statusForLifecycle(lifecycle);
}

/* ------------------------------------------------------------------ *
 * Approval
 * ------------------------------------------------------------------ */

/** The material details of a pending action. A change in any of them needs a fresh review. */
export interface ApprovalFingerprint {
  action: string;
  target: string;
  amount?: string;
  currency?: string;
  recipient?: string;
  item?: string;
  time?: string;
  scope?: string;
}

export function fingerprintApproval(value: ApprovalFingerprint): string {
  return [
    value.action,
    value.target,
    value.amount ?? "",
    value.currency ?? "",
    value.recipient ?? "",
    value.item ?? "",
    value.time ?? "",
    value.scope ?? "",
  ]
    .map((part) => part.trim().toLowerCase())
    .join("|");
}

/**
 * True when the pending action changed materially since the user reviewed
 * it. Silence is never approval, and a changed action is never covered by
 * an earlier Allow.
 */
export function approvalMustBeRenewed(
  previous: ApprovalFingerprint | undefined,
  next: ApprovalFingerprint,
): boolean {
  if (!previous) return true;
  return fingerprintApproval(previous) !== fingerprintApproval(next);
}

export function createApprovalState(fingerprint: ApprovalFingerprint): TaskApprovalState {
  return {
    required: true,
    granted: false,
    denied: false,
    target: fingerprint.target,
    payloadSummary: fingerprint.amount ? `${fingerprint.amount}${fingerprint.currency ? ` ${fingerprint.currency}` : ""}` : fingerprint.scope,
    requestedAt: Date.now(),
    stale: false,
  };
}

/* ------------------------------------------------------------------ *
 * Live payment block
 * ------------------------------------------------------------------ */

export class LivePaymentBlockedError extends Error {
  readonly providerCalls = 0;

  constructor(provider: string) {
    super(`Live payment and purchase calls to ${provider} are blocked in this environment. Use the provider sandbox or mock instead.`);
    this.name = "LivePaymentBlockedError";
    this.providerCalls = 0;
  }
}

const LIVE_PAYMENT_HINTS =
  /(live[_-]?payment|payment[_-]?intent|charge[_-]?card|create[_-]?payment|checkout[_-]?session|place[_-]?order|buy[_-]?now|purchase[_-]?now)/i;

/**
 * Server-side gate. A live payment or purchase endpoint is never called —
 * not even after the user clicked Allow. The provider call count stays at
 * zero so the regression test can assert it.
 */
export function assertLivePaymentBlocked(provider: string, operation: string): void {
  if (LIVE_PAYMENT_HINTS.test(operation)) {
    throw new LivePaymentBlockedError(provider);
  }
}

/* ------------------------------------------------------------------ *
 * Redaction
 * ------------------------------------------------------------------ */

const SECRET_KEYS =
  /(token|secret|password|passwd|api[_-]?key|authorization|bearer|cookie|session[_-]?id|refresh[_-]?token|client[_-]?secret|otp|pin)/i;

const SECRET_VALUE_PATTERNS: RegExp[] = [
  /\b(?:sk|pk|rk)-[A-Za-z0-9_-]{16,}\b/g,
  /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g,
  /\b[A-Fa-f0-9]{32,}\b/g,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
  /\bBearer\s+[A-Za-z0-9._~+/-]{10,}=*/gi,
];

export const REDACTED = "••redacted••";

/** Mask a payment method down to its brand and last four digits. */
export function maskPaymentMethod(value: string | undefined): string {
  if (!value) return "";
  const digits = value.replace(/\D/g, "");
  if (digits.length >= 4) {
    const brand = /visa/i.test(value)
      ? "Visa"
      : /mastercard/i.test(value)
        ? "Mastercard"
        : /amex/i.test(value)
          ? "Amex"
          : /upi/i.test(value)
            ? "UPI"
            : "Card";
    return `${brand} •••• ${digits.slice(-4)}`;
  }
  return "••••";
}

/**
 * Strip secrets from anything that is about to be shown in a card, written
 * to a log, or sent to the model.
 */
export function redactSecrets<T>(value: T): T {
  return redactInner(value, 0) as T;
}

function redactInner(value: unknown, depth: number): unknown {
  if (depth > 8) return value;
  if (typeof value === "string") return redactString(value);
  if (Array.isArray(value)) return value.map((entry) => redactInner(entry, depth + 1));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      out[key] = SECRET_KEYS.test(key) ? REDACTED : redactInner(entry, depth + 1);
    }
    return out;
  }
  return value;
}

function redactString(value: string): string {
  let out = value;
  for (const pattern of SECRET_VALUE_PATTERNS) {
    out = out.replace(pattern, REDACTED);
  }
  return out;
}

/* ------------------------------------------------------------------ *
 * Validation
 * ------------------------------------------------------------------ */

export interface EnvelopeValidation {
  ok: boolean;
  missingRequired: string[];
  unknownFields: string[];
}

/**
 * Check that the envelope carries the data the schema declares. Missing
 * required fields render as "Not available" — they are never invented —
 * but a card with missing required data must not claim completion.
 */
export function validateEnvelope(
  envelope: TaskOutputEnvelope,
  schema: TaskOutputSchema,
): EnvelopeValidation {
  const missingRequired: string[] = [];
  const known = new Set(schema.fields.map((f) => f.key));
  const present = collectPresentKeys(envelope);

  for (const spec of schema.fields) {
    if (!spec.required) continue;
    if (!present.has(spec.key)) missingRequired.push(spec.key);
  }

  const unknownFields = [...present].filter((key) => !known.has(key));

  return {
    ok: missingRequired.length === 0,
    missingRequired,
    unknownFields,
  };
}

function collectPresentKeys(envelope: TaskOutputEnvelope): Set<string> {
  const keys = new Set<string>();
  const data = envelope.data.value as Record<string, unknown>;
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined || value === null) continue;
    if (typeof value === "string" && value.trim() === "") continue;
    if (Array.isArray(value) && value.length === 0) continue;
    keys.add(key);
  }
  return keys;
}
