import { db, Row, now } from "./db.js";
import { resolveEntitlements } from "./entitlement.js";

export interface FeatureFlag {
  key: string;
  enabled: boolean;
  rollout: string;
  description: string;
  config: Record<string, unknown>;
  created_at: number;
  updated_at: number;
}

export function listFlags(): FeatureFlag[] {
  return (db.prepare("SELECT * FROM feature_flags ORDER BY key").all() as Row[]).map(r => ({
    key: String(r.key),
    enabled: Boolean(r.enabled),
    rollout: String(r.rollout),
    description: String(r.description ?? ""),
    config: JSON.parse(String(r.config ?? "{}")),
    created_at: Number(r.created_at),
    updated_at: Number(r.updated_at),
  }));
}

export function getFlag(key: string): FeatureFlag | null {
  const r = db.prepare("SELECT * FROM feature_flags WHERE key = ?").get(key) as Row | undefined;
  if (!r) return null;
  return {
    key: String(r.key),
    enabled: Boolean(r.enabled),
    rollout: String(r.rollout),
    description: String(r.description ?? ""),
    config: JSON.parse(String(r.config ?? "{}")),
    created_at: Number(r.created_at),
    updated_at: Number(r.updated_at),
  };
}

export function setFlag(key: string, enabled: boolean, rollout = "all", config: Record<string, unknown> = {}): FeatureFlag {
  const ts = now();
  db.prepare("INSERT INTO feature_flags (key, enabled, rollout, description, config, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(key) DO UPDATE SET enabled=excluded.enabled, rollout=excluded.rollout, config=excluded.config, updated_at=excluded.updated_at")
    .run(key, enabled ? 1 : 0, rollout, getFlag(key)?.description ?? "", JSON.stringify(config), ts, ts);
  return getFlag(key)!;
}

export function isFlagEnabledForUser(key: string, userId: string): boolean {
  const flag = getFlag(key);
  if (!flag) return false;
  if (!flag.enabled) return false;
  if (flag.rollout === "all") return true;
  if (flag.rollout === "none") return false;
  const ent = resolveEntitlements(userId);
  // rollout values are plan ids
  if (flag.rollout === ent.plan) return true;
  // developer rollout includes team/enterprise
  if (flag.rollout === "developer" && ["developer","team","enterprise","student"].includes(ent.plan)) return true;
  if (flag.rollout === "team" && ["team","enterprise"].includes(ent.plan)) return true;
  return false;
}

export function flagsForUser(userId: string): Record<string, boolean> {
  const all = listFlags();
  const out: Record<string, boolean> = {};
  for (const f of all) out[f.key] = isFlagEnabledForUser(f.key, userId);
  return out;
}
