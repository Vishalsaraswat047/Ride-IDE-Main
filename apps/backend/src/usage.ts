import { db, Row, now } from "./db.js";
import { getLimits, resolveEntitlements } from "./entitlement.js";
import { periodKey } from "./period.js";

export type UsageKind = "ai_prompts" | "frog_runs" | "ryzen_runs" | "website_gens" | "app_gens" | "deployments";

export { periodKey };

export interface UsageRecord {
  userId: string;
  period: string;
  ai_prompts: number;
  frog_runs: number;
  ryzen_runs: number;
  website_gens: number;
  app_gens: number;
  deployments: number;
}

export function getUsage(userId: string, period = periodKey()): UsageRecord {
  let row = db.prepare("SELECT * FROM usage_counters WHERE user_id = ? AND period = ?").get(userId, period) as Row | undefined;
  if (!row) {
    const ts = now();
    db.prepare("INSERT OR IGNORE INTO usage_counters (user_id, period, ai_prompts, frog_runs, ryzen_runs, website_gens, app_gens, deployments, created_at, updated_at) VALUES (?, ?, 0,0,0,0,0,0, ?, ?)")
      .run(userId, period, ts, ts);
    row = db.prepare("SELECT * FROM usage_counters WHERE user_id = ? AND period = ?").get(userId, period) as Row | undefined;
  }
  return {
    userId,
    period,
    ai_prompts: Number((row as Row).ai_prompts ?? 0),
    frog_runs: Number((row as Row).frog_runs ?? 0),
    ryzen_runs: Number((row as Row).ryzen_runs ?? 0),
    website_gens: Number((row as Row).website_gens ?? 0),
    app_gens: Number((row as Row).app_gens ?? 0),
    deployments: Number((row as Row).deployments ?? 0),
  };
}

export interface UsageCheck {
  allowed: boolean;
  reason?: string;
  limit: number;
  used: number;
  remaining: number;
  upgradePlan?: string;
}

export function checkUsage(userId: string, kind: UsageKind): UsageCheck {
  const limits = getLimits(userId) as unknown as Record<string, number>;
  const usage = getUsage(userId) as unknown as Record<string, number>;
  const limit = Number(limits[kind] ?? 0);
  const used = Number(usage[kind] ?? 0);
  // 0 limit means not allowed at all for that plan (e.g. ryzen on basic)
  if (limit === 0) {
    return { allowed: false, reason: `${kind} not included in your plan`, limit, used, remaining: 0, upgradePlan: "developer" };
  }
  if (used >= limit) {
    return { allowed: false, reason: `Monthly ${kind} limit reached (${used}/${limit})`, limit, used, remaining: 0, upgradePlan: "developer" };
  }
  return { allowed: true, limit, used, remaining: limit - used };
}

export function recordUsage(userId: string, kind: UsageKind, amount = 1): UsageRecord {
  const period = periodKey();
  getUsage(userId, period); // ensure row
  const col = kind; // validated
  db.prepare(`UPDATE usage_counters SET ${col} = ${col} + ?, updated_at = ? WHERE user_id = ? AND period = ?`).run(amount, now(), userId, period);
  return getUsage(userId, period);
}

export function usageSummary(userId: string): { period: string; limits: ReturnType<typeof getLimits>; usage: UsageRecord; checks: Record<UsageKind, UsageCheck> } {
  const limits = getLimits(userId);
  const usage = getUsage(userId);
  const kinds: UsageKind[] = ["ai_prompts","frog_runs","ryzen_runs","website_gens","app_gens","deployments"];
  const checks: Record<string, UsageCheck> = {};
  for (const k of kinds) checks[k] = checkUsage(userId, k);
  return { period: usage.period, limits, usage, checks: checks as Record<UsageKind, UsageCheck> };
}

// Middleware helper for routes: throws 402 if not allowed
export function assertCanUse(userId: string, capability: string, usageKind?: UsageKind): { ok: boolean; error?: string; status?: number; check?: UsageCheck } {
  const ent = resolveEntitlements(userId);
  if (capability && !(ent.entitlements as Record<string,boolean>)[capability]) {
    return { ok: false, error: `${capability} requires ${ent.plan === "basic" ? "Developer" : "higher"} plan`, status: 403 };
  }
  if (usageKind) {
    const c = checkUsage(userId, usageKind);
    if (!c.allowed) return { ok: false, error: c.reason, status: 402, check: c };
  }
  return { ok: true };
}
