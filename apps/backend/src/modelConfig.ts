//! Runtime model configuration published to every client.
//!
//! The Master Panel owns `model_policy` / `model_catalog` in the shared
//! `ride.db` and is the only writer. This module makes the *backend* serve the
//! same facts, because Slash Mobile polls `{backend}/api/config/models` — not
//! the panel's address. Before this route existed the phone got a 404 on every
//! boot, silently fell back to compiled-in model ids, and never received
//! `disableThinking`, so the Master Panel's model switches had no effect on
//! any phone.

import type { FastifyInstance } from "fastify";
import { db, type Row } from "./db.js";

/** The slot names a client may ask for a model id for. */
const SLOTS = ["reasoning", "coding", "creative", "vision", "embedding"] as const;

/** Plans restricted to the free model pool. */
const FREE_ONLY_PLANS = new Set(["free", "trial", "student"]);

/** Used when the operator has never published anything. */
const DEFAULT_SLOTS: Record<string, string> = {
  reasoning: "nvidia/nemotron-3-ultra-550b-a55b:free",
  coding: "nvidia/nemotron-3-ultra-550b-a55b:free",
  // Creative deliverables are authored by the same MiniMax brain as code.
  creative: "minimaxai/minimax-m3.1-flash",
};

interface PolicyRow {
  slots: Record<string, Record<string, string>>;
  fallbacks: Record<string, string[]>;
  disableThinking: string[];
  version: number;
}

interface CatalogRow {
  id: string;
  provider: string;
  slot: string;
  free: boolean;
  tier: number;
  label: string;
}

function parseJson<T>(raw: unknown, fallback: T): T {
  if (raw == null) return fallback;
  try {
    return JSON.parse(String(raw)) as T;
  } catch {
    return fallback;
  }
}

/**
 * Read the published policy. Failure is not fatal: a database without the
 * tables (a fresh install, a test harness) serves the compiled defaults rather
 * than returning an error to a client that is only asking which model to use.
 */
function readPolicy(): PolicyRow {
  try {
    const row = db.prepare("SELECT * FROM model_policy WHERE id = 1").get() as Row | undefined;
    if (!row) {
      return { slots: {}, fallbacks: {}, disableThinking: [], version: 1 };
    }
    return {
      slots: parseJson(row.slots, {}),
      fallbacks: parseJson(row.fallbacks, {}),
      disableThinking: parseJson<string[]>(row.disable_thinking, []),
      version: Number(row.published_version ?? 1),
    };
  } catch {
    return { slots: {}, fallbacks: {}, disableThinking: [], version: 1 };
  }
}

function readCatalog(): CatalogRow[] {
  try {
    const rows = db
      .prepare(
        "SELECT id, provider, slot, free, tier, label FROM model_catalog WHERE enabled = 1",
      )
      .all() as Row[];
    return rows.map((r) => ({
      id: String(r.id),
      provider: String(r.provider ?? "nvidia"),
      slot: String(r.slot ?? "reasoning"),
      free: Number(r.free ?? 0) === 1,
      tier: Number(r.tier ?? 3),
      label: String(r.label ?? r.id),
    }));
  } catch {
    return [];
  }
}

/**
 * Resolve the concrete assignment for one plan.
 *
 * Inheritance runs down the tiers from paid to free, never the reverse: a paid
 * plan must not inherit a model the operator only published for free users.
 */
function resolveForPlan(plan: string | undefined) {
  const planId = String(plan ?? "free").trim().toLowerCase() || "free";
  const policy = readPolicy();
  const models = readCatalog();
  const freeOnly = FREE_ONLY_PLANS.has(planId);
  const allowed = (m: CatalogRow): boolean => !freeOnly || m.free;

  const inheritOrder = planId === "free" ? ["free"] : [planId, "pro", "team", "enterprise", "free"];

  const slots: Record<string, string> = {};
  for (const slot of SLOTS) {
    let chosen = policy.slots[planId]?.[slot];
    if (!chosen) {
      for (const p of inheritOrder) {
        const candidate = policy.slots[p]?.[slot];
        if (candidate) {
          chosen = candidate;
          break;
        }
      }
    }
    if (!chosen) chosen = DEFAULT_SLOTS[slot] ?? "";
    // Never hand back a model this plan may not use.
    const inPool = models.find((m) => m.id === chosen && m.slot === slot);
    if (inPool && !allowed(inPool)) {
      chosen = models.find((m) => m.slot === slot && allowed(m))?.id ?? chosen;
    }
    if (chosen) slots[slot] = chosen;
  }

  const fallbacks: Record<string, string[]> = {};
  for (const [slot, chain] of Object.entries(policy.fallbacks ?? {})) {
    const kept = (chain ?? []).filter((id) => {
      const m = models.find((x) => x.id === id);
      return Boolean(m && allowed(m));
    });
    if (kept.length) fallbacks[slot] = kept;
  }

  const available = models
    .filter(allowed)
    .sort((a, b) => b.tier - a.tier || a.id.localeCompare(b.id))
    .map((m) => ({
      id: m.id,
      provider: m.provider,
      label: m.label,
      slot: m.slot,
      free: m.free,
      tier: m.tier,
    }));

  return {
    version: policy.version,
    slots,
    fallbacks,
    disableThinking: policy.disableThinking.filter((id) => models.some((m) => m.id === id)),
    available,
    defaults: {
      reasoning: slots.reasoning ?? "",
      coding: slots.coding ?? "",
      creative: slots.creative ?? "",
    },
  };
}

export async function registerModelConfigRoutes(app: FastifyInstance): Promise<void> {
  /**
   * Public (no session): model *ids* are not secret and the credentials stay
   * server-side. An unchanged `?since=` version answers 304 so an idle phone
   * costs one tiny response.
   */
  app.get("/api/config/models", async (req, reply) => {
    const q = req.query as Record<string, unknown>;
    const plan = String(q.plan ?? "free");
    const since = Number(q.since ?? 0);
    const { version } = readPolicy();
    const etag = `"models-${version}-${plan}"`;
    reply.header("ETag", etag);
    reply.header("Cache-Control", "no-cache");
    if (Number.isFinite(since) && since > 0 && since === version) {
      return reply.code(304).send();
    }
    if (String(req.headers["if-none-match"] ?? "") === etag) {
      return reply.code(304).send();
    }
    return resolveForPlan(plan);
  });
}
