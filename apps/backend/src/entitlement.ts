import { db, Row, now, genId } from "./db.js";
import { getStudentStatus } from "./student.js";
import { listTeamsForUser, getMembership } from "./teams/index.js";

export type PlanId = "basic" | "starter" | "developer" | "power" | "student" | "team" | "enterprise";

export interface EntitlementMap {
  // core
  "code.basic": boolean;
  "code.advanced": boolean;
  "debugging": boolean;
  "website_gen": boolean;
  "app_gen": boolean;
  "frog": boolean;
  "frog.advanced": boolean;
  "ryzen": boolean;
  "browser_agent": boolean;
  "team_features": boolean;
  "advanced_models": boolean;
  // Developer = former Pro — 24 professional caps (no separate Developer-Pro tier)
  "ryzen.advanced": boolean;        // complex planning, repo-level, multi-file, auto debug/test/recovery
  "models.premium": boolean;        // premium reasoning/coding/debug models, auto routing
  "context.large": boolean;         // entire repo, 1000s files, deps, arch, docs
  "debugging.advanced": boolean;    // root cause → fix → test → regression → verify
  "vision": boolean;                // screenshot/UI inspect, responsive, spacing
  "ui_builder": boolean;            // screenshot → React/Next/Tailwind components
  "app_builder": boolean;           // full-stack frontend+backend+db+auth+API+tests
  "testing.auto": boolean;
  "priority_execution": boolean;
  "cloud_agents": boolean;          // continues after RIDE closed
  "background_tasks": boolean;
  "git.superpowers": boolean;
  "security.analysis": boolean;
  "perf.optimization": boolean;
  "docs.auto": boolean;
  "custom_instructions": boolean;   // project-level AI prefs
  "project_knowledge": boolean;     // Project Brain
  "search.advanced": boolean;       // semantic
  "multi_agent": boolean;           // planner → code/debug/test → verify
  "model_routing.advanced": boolean;
  "deployment.advanced": boolean;   // preview envs, rollback, custom domains
  "dashboard.pro": boolean;
  "hostinger": boolean;             // Hostinger deploy — Students only per request
  [k: string]: boolean;
}

export interface LimitsMap {
  ai_prompts: number;
  frog_runs: number;
  ryzen_runs: number;
  website_gens: number;
  app_gens: number;
  cloud_tasks: number;
  background_tasks: number;
  deployment_previews: number;
  [k: string]: number;
}

export interface ResolvedEntitlement {
  userId: string;
  plan: PlanId;
  subscriptionStatus: string;
  entitlements: EntitlementMap;
  limits: LimitsMap;
  student: ReturnType<typeof getStudentStatus>;
  teamIds: string[];
  etag: string;
  updatedAt: number;
}

const PRO_ENTS: Omit<EntitlementMap, "code.basic"|"code.advanced"|"debugging"|"website_gen"|"app_gen"|"frog"|"frog.advanced"|"ryzen"|"browser_agent"|"team_features"|"advanced_models"|"hostinger"> = {
  "ryzen.advanced": true, "models.premium": true, "context.large": true, "debugging.advanced": true,
  vision: true, ui_builder: true, app_builder: true, "testing.auto": true, priority_execution: true,
  cloud_agents: true, background_tasks: true, "git.superpowers": true, "security.analysis": true,
  "perf.optimization": true, "docs.auto": true, custom_instructions: true, project_knowledge: true,
  "search.advanced": true, multi_agent: true, "model_routing.advanced": true, "deployment.advanced": true, "dashboard.pro": true,
};

const PLAN_ENTITLEMENTS: Record<PlanId, EntitlementMap> = {
  basic: {
    "code.basic": true, "code.advanced": false, debugging: true, website_gen: true, app_gen: false,
    frog: true, "frog.advanced": false, ryzen: false, browser_agent: false, team_features: false, advanced_models: false,
    "ryzen.advanced": false, "models.premium": false, "context.large": false, "debugging.advanced": false,
    vision: false, ui_builder: false, app_builder: false, "testing.auto": false, priority_execution: false,
    cloud_agents: false, background_tasks: false, "git.superpowers": false, "security.analysis": false,
    "perf.optimization": false, "docs.auto": false, custom_instructions: false, project_knowledge: false,
    "search.advanced": false, multi_agent: false, "model_routing.advanced": false, "deployment.advanced": false, "dashboard.pro": false,
    hostinger: false,
  },
  // Starter — everyday coding/browser/email, no multi-agent or app builder.
  starter: {
    "code.basic": true, "code.advanced": true, debugging: true, website_gen: true, app_gen: false,
    frog: true, "frog.advanced": false, ryzen: true, browser_agent: true, team_features: false, advanced_models: false,
    "ryzen.advanced": false, "models.premium": false, "context.large": false, "debugging.advanced": false,
    vision: false, ui_builder: false, app_builder: false, "testing.auto": false, priority_execution: false,
    cloud_agents: false, background_tasks: true, "git.superpowers": false, "security.analysis": false,
    "perf.optimization": false, "docs.auto": false, custom_instructions: false, project_knowledge: false,
    "search.advanced": false, multi_agent: false, "model_routing.advanced": false, "deployment.advanced": false, "dashboard.pro": false,
    hostinger: false,
  },
  // Developer = Pro (₹799). Includes former Pro caps — no separate Developer-Pro tier.
  developer: {
    "code.basic": true, "code.advanced": true, debugging: true, website_gen: true, app_gen: true,
    frog: true, "frog.advanced": true, ryzen: true, browser_agent: true, team_features: false, advanced_models: true,
    ...PRO_ENTS, hostinger: false, // Hostinger reserved for Students (user request)
  } as EntitlementMap,
  // Student trial = Power for 30 days (India only, requires own Composio key).
  power: {
    "code.basic": true, "code.advanced": true, debugging: true, website_gen: true, app_gen: true,
    frog: true, "frog.advanced": true, ryzen: true, browser_agent: true, team_features: false, advanced_models: true,
    ...PRO_ENTS, hostinger: false,
  } as EntitlementMap,
  student: {
    "code.basic": true, "code.advanced": true, debugging: true, website_gen: true, app_gen: true,
    frog: true, "frog.advanced": true, ryzen: true, browser_agent: true, team_features: false, advanced_models: true,
    // Students get most caps + exclusive Hostinger deploy
    "ryzen.advanced": true, "models.premium": true, "context.large": true, "debugging.advanced": true,
    vision: true, ui_builder: true, app_builder: true, "testing.auto": true, priority_execution: false,
    cloud_agents: false, background_tasks: true, "git.superpowers": true, "security.analysis": true,
    "perf.optimization": true, "docs.auto": true, custom_instructions: true, project_knowledge: true,
    "search.advanced": true, multi_agent: true, "model_routing.advanced": true, "deployment.advanced": false, "dashboard.pro": true,
    hostinger: true,
  },
  team: {
    "code.basic": true, "code.advanced": true, debugging: true, website_gen: true, app_gen: true,
    frog: true, "frog.advanced": true, ryzen: true, browser_agent: true, team_features: true, advanced_models: true,
    ...PRO_ENTS, hostinger: false,
  } as EntitlementMap,
  enterprise: {
    "code.basic": true, "code.advanced": true, debugging: true, website_gen: true, app_gen: true,
    frog: true, "frog.advanced": true, ryzen: true, browser_agent: true, team_features: true, advanced_models: true,
    ...PRO_ENTS, hostinger: false,
  } as EntitlementMap,
};

const PLAN_LIMITS: Record<PlanId, LimitsMap> = {
  basic: { ai_prompts: 200, frog_runs: 100, ryzen_runs: 0, website_gens: 5, app_gens: 0, cloud_tasks: 0, background_tasks: 0, deployment_previews: 2, credits: 10000 },
  starter: { ai_prompts: 1000, frog_runs: 600, ryzen_runs: 200, website_gens: 20, app_gens: 5, cloud_tasks: 0, background_tasks: 2, deployment_previews: 5, credits: 1000 },
  developer: { ai_prompts: 5000, frog_runs: 2500, ryzen_runs: 1000, website_gens: 100, app_gens: 50, cloud_tasks: 10, background_tasks: 20, deployment_previews: 20, credits: 3500 }, // Pro ₹799/mo
  power: { ai_prompts: 10000, frog_runs: 5000, ryzen_runs: 2500, website_gens: 200, app_gens: 100, cloud_tasks: 25, background_tasks: 50, deployment_previews: 50, credits: 10000 },
  student: { ai_prompts: 5000, frog_runs: 2500, ryzen_runs: 1000, website_gens: 100, app_gens: 50, cloud_tasks: 10, background_tasks: 20, deployment_previews: 20, credits: 10000 },
  team: { ai_prompts: 8000, frog_runs: 4000, ryzen_runs: 2000, website_gens: 200, app_gens: 100, cloud_tasks: 25, background_tasks: 50, deployment_previews: 50, credits: 10000 },
  enterprise: { ai_prompts: 50000, frog_runs: 25000, ryzen_runs: 10000, website_gens: 1000, app_gens: 500, cloud_tasks: 100, background_tasks: 200, deployment_previews: 200, credits: 10000 },
};

function etagFor(payload: unknown): string {
  const s = JSON.stringify(payload);
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return Math.abs(h).toString(36);
}

export function getPlanRow(planId: string): Row | null {
  return db.prepare("SELECT * FROM plans WHERE id = ?").get(planId) as Row | undefined ?? null;
}

export function ensureSubscription(userId: string): Row {
  let sub = db.prepare("SELECT * FROM subscriptions WHERE user_id = ?").get(userId) as Row | undefined;
  if (sub) return sub;
  const id = `sub-${userId}`;
  const ts = now();
  db.prepare("INSERT INTO subscriptions (id, user_id, plan, status, billing_cycle, current_period_start, current_period_end, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .run(id, userId, "basic", "active", "monthly", ts, ts + 30*24*60*60*1000, ts, ts);
  sub = db.prepare("SELECT * FROM subscriptions WHERE user_id = ?").get(userId) as Row | undefined;
  return sub!;
}

export function setUserPlan(userId: string, plan: PlanId, opts: { status?: string; subscriptionId?: string; teamId?: string } = {}): Row {
  ensureSubscription(userId);
  const ts = now();
  db.prepare("UPDATE subscriptions SET plan = ?, status = COALESCE(?, status), subscription_id = COALESCE(?, subscription_id), team_id = COALESCE(?, team_id), updated_at = ? WHERE user_id = ?")
    .run(plan, opts.status ?? null, opts.subscriptionId ?? null, opts.teamId ?? null, ts, userId);
  // bust cached entitlement so next resolve recomputes
  db.prepare("DELETE FROM user_entitlements WHERE user_id = ?").run(userId);
  return db.prepare("SELECT * FROM subscriptions WHERE user_id = ?").get(userId) as Row;
}

export function resolveEntitlements(userId: string): ResolvedEntitlement {
  const student = getStudentStatus(userId);
  // Check cache valid for 60s — but never serve a stale student trial.
  const cached = db.prepare("SELECT * FROM user_entitlements WHERE user_id = ?").get(userId) as Row | undefined;
  const staleTrial = Boolean(cached && String(cached.plan) === "student" && !student.trialActive);
  if (cached && !staleTrial && Number(cached.updated_at) > now() - 60_000) {
    try {
      // limits are persisted inside the entitlements JSON as `_limits`
      // (the cache table has no separate limits column).
      const parsed = JSON.parse(String(cached.entitlements)) as Record<string, unknown>;
      const { _limits, ...cachedEnts } = parsed;
      const planId = String(cached.plan) as PlanId;
      return {
        userId,
        plan: planId,
        subscriptionStatus: "active",
        entitlements: cachedEnts as unknown as EntitlementMap,
        limits: (_limits ?? PLAN_LIMITS[planId] ?? PLAN_LIMITS.basic) as LimitsMap,
        student,
        teamIds: [],
        etag: String(cached.etag),
        updatedAt: Number(cached.updated_at),
      };
    } catch {}
  }

  const sub = ensureSubscription(userId);
  let plan = String(sub.plan) as PlanId;

  // Verified Indian students get Power for a 30-day trial. Verification alone
  // is not enough: the trial must be running (setup complete, window open).
  if (student.verified && student.trialActive && plan === "basic") plan = "student";

  // Team membership upgrades to team if user has active team
  const teams = listTeamsForUser(userId) as Array<{ id: string }>;
  const hasActiveTeam = teams.some(t => {
    const m = getMembership(t.id, userId) as Row | null;
    return m && String((m as any).status) === "active";
  });
  if (hasActiveTeam && (plan === "basic" || plan === "student")) {
    // Keep student limits if verified student, but grant team_features
    if (plan === "student") plan = "student"; // student keeps; team_features merged below
    else plan = "team";
  }

  // Source plan entitlements from DB if custom, else fallback to hardcoded map
  let entitlements: EntitlementMap;
  let limits: LimitsMap;
  const planRow = getPlanRow(plan);
  if (planRow) {
    try { entitlements = JSON.parse(String(planRow.entitlements)); } catch { entitlements = PLAN_ENTITLEMENTS[plan]; }
    try { limits = JSON.parse(String(planRow.limits)); } catch { limits = PLAN_LIMITS[plan]; }
  } else {
    entitlements = PLAN_ENTITLEMENTS[plan] ?? PLAN_ENTITLEMENTS.basic;
    limits = PLAN_LIMITS[plan] ?? PLAN_LIMITS.basic;
  }

  // Merge team_features if member of team
  if (hasActiveTeam) entitlements = { ...entitlements, team_features: true };

  // Apply per-order overrides (e.g. extra deployment credits don't change boolean map, so no-op)
  // If the verification or the 30-day trial lapsed, fall back to Basic — never auto-charge.
  if (plan === "student" && !student.trialActive) {
    plan = "basic";
    entitlements = PLAN_ENTITLEMENTS.basic;
    limits = PLAN_LIMITS.basic;
  }

  const payload = { plan, entitlements, limits, student: student.verified };
  const etag = etagFor(payload);
  const ts = now();
  db.prepare("INSERT OR REPLACE INTO user_entitlements (user_id, entitlements, plan, updated_at, etag) VALUES (?, ?, ?, ?, ?)")
    .run(userId, JSON.stringify(entitlements), plan, ts, etag);
  // store limits in same row via JSON column abuse: keep entitlements row, add limits retrieval fallback
  // Also persist limits as extra field via separate update if column missing -> use entitlements JSON extended
  try {
    db.prepare("UPDATE user_entitlements SET entitlements = ? WHERE user_id = ?")
      .run(JSON.stringify({ ...entitlements, _limits: limits }), userId);
  } catch {}

  return {
    userId,
    plan,
    subscriptionStatus: String(sub.status),
    entitlements,
    limits,
    student,
    teamIds: teams.map(t => t.id),
    etag,
    updatedAt: ts,
  };
}

export function canUse(userId: string, capability: keyof EntitlementMap): boolean {
  const r = resolveEntitlements(userId);
  return !!r.entitlements[capability];
}

export function getLimits(userId: string): LimitsMap {
  return resolveEntitlements(userId).limits;
}
