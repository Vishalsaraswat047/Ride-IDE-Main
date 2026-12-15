/**
 * Task-based credit accounting.
 *
 * Rules (locked with the product spec):
 *  - Chat is always free (0 credits).
 *  - A task is charged ONCE, based on its type — not per model call.
 *  - Retries and model/browser fallbacks within the same task never re-charge.
 *  - Unused credits refresh monthly; they do not roll over.
 *  - Long tasks must be estimated up front and reconciled at completion.
 *  - No silent overage: spending is refused when the balance is insufficient.
 */
import { db, Row, now, genId, transact } from "./db.js";
import { getLimits } from "./entitlement.js";
import { getStudentStatus, getComposioKey } from "./student.js";
import { periodKey as periodFor, nextPeriodStart as nextRefreshAt } from "./period.js";

export type TaskType =
  | "chat"
  | "coding"
  | "website"
  | "reasoning"
  | "browser_simple"
  | "browser_complex"
  | "composio_simple"
  | "composio_complex"
  | "app_update"
  | "booking"
  | "image"
  | "blender"
  | "unity"
  | "cad"
  | "mobile_ui"
  | "full_app";

export type Payer = "slash" | "student";

/** Credit cost bands per task type. Billing uses the low end to estimate. */
export const TASK_CREDIT_COSTS: Record<TaskType, { min: number; max: number; label: string }> = {
  chat: { min: 0, max: 0, label: "Chat / light text" },
  coding: { min: 5, max: 10, label: "Code generation / edits" },
  website: { min: 10, max: 20, label: "Website build" },
  reasoning: { min: 10, max: 35, label: "Complex reasoning" },
  browser_simple: { min: 10, max: 15, label: "Simple browser task" },
  browser_complex: { min: 20, max: 35, label: "Complex browser task" },
  composio_simple: { min: 5, max: 10, label: "Simple app action" },
  composio_complex: { min: 15, max: 25, label: "Multi-step app workflow" },
  app_update: { min: 10, max: 15, label: "Email / app update" },
  booking: { min: 15, max: 30, label: "Flight / hotel booking" },
  image: { min: 0, max: 0, label: "Image generation" },
  blender: { min: 100, max: 300, label: "Blender project" },
  unity: { min: 100, max: 300, label: "Unity project" },
  cad: { min: 100, max: 300, label: "CAD project" },
  mobile_ui: { min: 10, max: 25, label: "Phone app automation" },
  full_app: { min: 200, max: 500, label: "Full app / game build" },
};

export interface CreditBalance {
  period: string;
  allowance: number;
  used: number;
  remaining: number;
  monthlyRefreshAt: number;
}

export interface SpendResult {
  ok: boolean;
  charged: number;
  balance: CreditBalance;
  alreadyCharged?: boolean;
  error?: string;
}

function monthlyAllowance(userId: string): number {
  const limits = getLimits(userId);
  return Number(limits.credits ?? 10_000);
}

/**
 * Get the live account, rolling the period if the month changed. The allowance
 * follows the current plan so upgrades apply immediately, while granted
 * bonuses (`credit_accounts.bonus`) survive plan changes and refreshes.
 */
export function getCreditBalance(userId: string): CreditBalance {
  const period = periodFor();
  const planAllowance = monthlyAllowance(userId);
  const ts = now();
  let row = db.prepare("SELECT * FROM credit_accounts WHERE user_id = ?").get(userId) as Row | undefined;
  if (!row) {
    db.prepare("INSERT INTO credit_accounts (user_id, period, allowance, used, bonus, updated_at) VALUES (?, ?, ?, 0, 0, ?)")
      .run(userId, period, planAllowance, ts);
    row = db.prepare("SELECT * FROM credit_accounts WHERE user_id = ?").get(userId) as Row;
  } else {
    const rollover = String(row.period) !== period;
    const bonus = Number(row.bonus ?? 0);
    const allowance = planAllowance + bonus;
    if (rollover || Number(row.allowance) !== allowance) {
      db.prepare("UPDATE credit_accounts SET period = ?, allowance = ?, used = ?, bonus = ?, updated_at = ? WHERE user_id = ?")
        .run(period, allowance, rollover ? 0 : Number(row.used), bonus, ts, userId);
      row = db.prepare("SELECT * FROM credit_accounts WHERE user_id = ?").get(userId) as Row;
    }
  }
  const used = Number(row.used);
  const allowance = Number(row.allowance);
  return {
    period: String(row.period),
    allowance,
    used,
    remaining: Math.max(0, allowance - used),
    monthlyRefreshAt: nextRefreshAt(),
  };
}

export function estimateTaskCredits(taskType: TaskType, opts: { complexity?: "low" | "normal" | "high" } = {}): { min: number; max: number; recommended: number; label: string } {
  const band = TASK_CREDIT_COSTS[taskType] ?? TASK_CREDIT_COSTS.chat;
  const factor = opts.complexity === "high" ? 1 : opts.complexity === "low" ? 0.25 : 0.5;
  const recommended = Math.round(band.min + (band.max - band.min) * factor);
  return { min: band.min, max: band.max, recommended, label: band.label };
}

/** Idempotency: one charge per task id, regardless of retries/fallbacks. */
function findTaskCharge(userId: string, taskId: string): Row | null {
  return (db.prepare("SELECT * FROM credit_ledger WHERE user_id = ? AND task_id = ? AND kind = 'task' LIMIT 1")
    .get(userId, taskId) as Row | undefined) ?? null;
}

export interface SpendInput {
  userId: string;
  taskType: TaskType;
  taskId: string;
  credits?: number;
  payer?: Payer;
  provider?: string;
  meta?: Record<string, unknown>;
}

/**
 * Debit credits for a completed task. If the same taskId was already charged,
 * returns the original charge instead of charging again.
 *
 * The debit and its ledger row are written in one transaction, and the debit
 * itself is a conditional update (`used + charge <= allowance`), so two
 * concurrent spends can never overdraw the balance or leave a charge without
 * a matching ledger row.
 */
export function spendTaskCredits(input: SpendInput): SpendResult {
  const balanceBefore = getCreditBalance(input.userId);
  const existing = findTaskCharge(input.userId, input.taskId);
  if (existing) {
    return { ok: true, charged: Math.abs(Number(existing.credits)), balance: balanceBefore, alreadyCharged: true };
  }

  const band = TASK_CREDIT_COSTS[input.taskType] ?? TASK_CREDIT_COSTS.chat;
  const requested = input.credits ?? band.max;
  const charge = Math.max(0, Math.min(Math.round(requested), band.max === 0 ? 0 : Math.max(band.max, Math.round(requested))));

  if (charge === 0) {
    const ts = now();
    db.prepare("INSERT INTO credit_ledger (id, user_id, kind, task_type, task_id, credits, balance_after, payer, provider, meta, created_at) VALUES (?, ?, 'task', ?, ?, 0, ?, ?, ?, ?, ?)")
      .run(genId("cl"), input.userId, input.taskType, input.taskId, balanceBefore.remaining, input.payer ?? "slash", input.provider ?? "none", JSON.stringify(input.meta ?? {}), ts);
    return { ok: true, charged: 0, balance: balanceBefore };
  }

  if (balanceBefore.remaining < charge) {
    return { ok: false, charged: 0, balance: balanceBefore, error: `Not enough credits: need ${charge}, have ${balanceBefore.remaining}.` };
  }

  const ts = now();
  let charged = false;
  charged = transact(() => {
    const updated = db
      .prepare("UPDATE credit_accounts SET used = used + ?, updated_at = ? WHERE user_id = ? AND used + ? <= allowance")
      .run(charge, ts, input.userId, charge);
    if (updated.changes !== 1) return false;
    const account = db.prepare("SELECT * FROM credit_accounts WHERE user_id = ?").get(input.userId) as Row;
    const balanceAfter = Math.max(0, Number(account.allowance ?? 0) - Number(account.used ?? 0));
    db.prepare("INSERT INTO credit_ledger (id, user_id, kind, task_type, task_id, credits, balance_after, payer, provider, meta, created_at) VALUES (?, ?, 'task', ?, ?, ?, ?, ?, ?, ?, ?)")
      .run(genId("cl"), input.userId, input.taskType, input.taskId, -charge, balanceAfter, input.payer ?? "slash", input.provider ?? "none", JSON.stringify(input.meta ?? {}), ts);
    return true;
  });
  if (!charged) {
    const balance = getCreditBalance(input.userId);
    return {
      ok: false,
      charged: 0,
      balance,
      error: `Not enough credits: need ${charge}, have ${balance.remaining}.`,
    };
  }
  return { ok: true, charged: charge, balance: getCreditBalance(input.userId) };
}

/** Undo a task charge (task failed before delivering value). Idempotent. */
export function refundTaskCredits(userId: string, taskId: string, reason = "task_failed"): SpendResult {
  const charge = findTaskCharge(userId, taskId);
  const balance = getCreditBalance(userId);
  if (!charge) return { ok: true, charged: 0, balance };
  const already = db.prepare("SELECT 1 FROM credit_ledger WHERE user_id = ? AND task_id = ? AND kind = 'refund' LIMIT 1").get(userId, taskId);
  if (already) return { ok: true, charged: 0, balance };
  const amount = Math.abs(Number(charge.credits));
  if (amount === 0) return { ok: true, charged: 0, balance };
  const ts = now();
  transact(() => {
    db.prepare("UPDATE credit_accounts SET used = MAX(0, used - ?), updated_at = ? WHERE user_id = ?").run(amount, ts, userId);
    db.prepare("INSERT INTO credit_ledger (id, user_id, kind, task_type, task_id, credits, balance_after, payer, provider, meta, created_at) VALUES (?, ?, 'refund', ?, ?, ?, ?, 'slash', 'none', ?, ?)")
      .run(genId("cl"), userId, charge.task_type ? String(charge.task_type) : null, taskId, amount, balance.remaining + amount, JSON.stringify({ reason }), ts);
  });
  return { ok: true, charged: -amount, balance: getCreditBalance(userId) };
}

/** Add credits (support gesture, compensation, or admin grant). */
export function grantCredits(userId: string, credits: number, reason: string): CreditBalance {
  const amount = Math.max(0, Math.round(credits));
  const balance = getCreditBalance(userId);
  if (amount === 0) return balance;
  const ts = now();
  transact(() => {
    db.prepare("UPDATE credit_accounts SET bonus = bonus + ?, allowance = allowance + ?, updated_at = ? WHERE user_id = ?")
      .run(amount, amount, ts, userId);
    db.prepare("INSERT INTO credit_ledger (id, user_id, kind, task_type, task_id, credits, balance_after, payer, provider, meta, created_at) VALUES (?, ?, 'grant', NULL, NULL, ?, ?, 'slash', 'none', ?, ?)")
      .run(genId("cl"), userId, amount, balance.remaining + amount, JSON.stringify({ reason }), ts);
  });
  return getCreditBalance(userId);
}

/**
 * Who pays the upstream API for this call?
 *  - Composio: student's own key when connected, otherwise Slash.
 *  - Duffel: Slash during an active student trial (subsidised), otherwise the
 *    user's own entitlement.
 */
export function resolvePayer(userId: string, provider: "composio" | "duffel"): Payer {
  if (provider === "composio") return getComposioKey(userId) ? "student" : "slash";
  const student = getStudentStatus(userId);
  return student.trialActive ? "slash" : "student";
}

export function recordApiUsage(input: {
  userId: string;
  provider: "composio" | "duffel";
  payer?: Payer;
  units?: number;
  taskId?: string;
  detail?: string;
}): void {
  const payer = input.payer ?? resolvePayer(input.userId, input.provider);
  db.prepare("INSERT INTO api_usage (id, user_id, provider, payer, units, task_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .run(genId("au"), input.userId, input.provider, payer, input.units ?? 1, input.taskId ?? null, input.detail ?? "", now());
  if (input.provider === "duffel") {
    const period = periodFor();
    const row = db.prepare("SELECT * FROM duffel_quotas WHERE user_id = ?").get(input.userId) as Row | undefined;
    if (!row || String(row.period) !== period) {
      db.prepare("INSERT OR REPLACE INTO duffel_quotas (user_id, searches, bookings, period, updated_at) VALUES (?, 0, 0, ?, ?)")
        .run(input.userId, period, now());
    }
    const column = (input.detail ?? "").startsWith("booking") ? "bookings" : "searches";
    db.prepare(`UPDATE duffel_quotas SET ${column} = ${column} + 1, updated_at = ? WHERE user_id = ?`).run(now(), input.userId);
  }
}

/** Hard caps for Slash-subsidised Duffel usage during the student trial. */
export const DUFFEL_TRIAL_LIMITS = { searchesPerMonth: 40, bookingsPerMonth: 3 } as const;

export function duffelSubsidyAvailable(userId: string, kind: "search" | "booking"): { ok: boolean; error?: string } {
  const student = getStudentStatus(userId);
  if (!student.trialActive) return { ok: false, error: "Duffel subsidy requires an active student trial." };
  const row = db.prepare("SELECT * FROM duffel_quotas WHERE user_id = ?").get(userId) as Row | undefined;
  if (!row || String(row.period) !== periodFor()) return { ok: true };
  const used = Number(kind === "booking" ? row.bookings : row.searches);
  const cap = kind === "booking" ? DUFFEL_TRIAL_LIMITS.bookingsPerMonth : DUFFEL_TRIAL_LIMITS.searchesPerMonth;
  if (used >= cap) return { ok: false, error: `Student ${kind} limit reached for this month (${cap}).` };
  return { ok: true };
}

export function recentLedger(userId: string, limit = 50): Row[] {
  return db.prepare("SELECT * FROM credit_ledger WHERE user_id = ? ORDER BY created_at DESC LIMIT ?")
    .all(userId, Math.max(1, Math.min(limit, 200))) as Row[];
}
