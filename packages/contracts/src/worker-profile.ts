import { z } from "zod";

/* ── Bot customization: the schema half of the worker profile ─────────────
 *
 * The same profile the user edits in Settings must reach the agent that runs
 * the task, so the model lives here (shared contracts) instead of inside the
 * renderer: the main process persists it and the bridge consumes it.
 */

export const WorkerTemplateSchema = z.enum(["coding", "research", "browser", "designer", "qa", "custom"]);
export type WorkerTemplate = z.infer<typeof WorkerTemplateSchema>;

export const WORKER_TEMPLATES: ReadonlyArray<{ id: WorkerTemplate; name: string; description: string }> = [
  { id: "coding", name: "Coding", description: "Write, edit, debug code" },
  { id: "research", name: "Research", description: "Research the web" },
  { id: "browser", name: "Browser", description: "Operate websites" },
  { id: "designer", name: "Designer", description: "UI structure + tokens" },
  { id: "qa", name: "QA", description: "Verify builds + report" },
  { id: "custom", name: "Custom", description: "Describe the role" },
];

export const WorkerToneSchema = z.enum(["concise", "warm", "formal", "direct"]);
export type WorkerTone = z.infer<typeof WorkerToneSchema>;

export const WorkerReasoningSchema = z.enum(["off", "low", "medium", "high"]);
export type WorkerReasoning = z.infer<typeof WorkerReasoningSchema>;

export const WorkerIdentitySettingsSchema = z.object({
  name: z.string(),
  /** The subtitle under the name (OpenBot's `title`). May be empty. */
  title: z.string().default(""),
  role: z.string(),
  description: z.string(),
  emoji: z.string(),
  /** Pinned to the top of the worker list (OpenBot's `pinned`). */
  pinned: z.boolean().default(false),
  /** Hidden from the worker list (OpenBot's `hidden`). */
  hidden: z.boolean().default(false),
});

export const WorkerAppearanceSettingsSchema = z.object({
  primary: z.string(),
  accent: z.string(),
  glow: z.boolean(),
  useInChat: z.boolean(),
  useInBoard: z.boolean(),
  showAvatar: z.boolean(),
  /** Uploaded or generated avatar image (data URL). Null = use the face. */
  avatarDataUrl: z.string().nullable().default(null),
  /** Avatar style: a shipped face, the uploaded photo, or the seed-drawn orb. */
  avatarStyle: z.enum(["face", "photo", "orb"]).default("face"),
  /** The seed the orb colour is drawn from. Never the name, so renaming a
   *  worker keeps its colour (OpenBot's `avatarSeed`). */
  avatarSeed: z.string().default(""),
  /** Grok's shape customization: the same identity with or without its face. */
  faceVariant: z.boolean().default(true),
});

export const WorkerPersonalitySettingsSchema = z.object({
  instructions: z.string(),
  tone: WorkerToneSchema,
  behavior: z.string(),
});

export const WorkerIntelligenceSettingsSchema = z.object({
  model: z.string(),
  reasoning: WorkerReasoningSchema,
});

export const WorkerCapabilitiesSettingsSchema = z.object({
  browser: z.boolean(),
  filesystem: z.boolean(),
  terminal: z.boolean(),
  mcp: z.boolean(),
  apps: z.boolean(),
  desktop: z.boolean(),
});

export const WorkerPermissionsSettingsSchema = z.object({
  readFiles: z.boolean(),
  writeFiles: z.boolean(),
  requireApproval: z.boolean(),
  spendLimitUsd: z.number().nullable(),
});

export const WorkerProfileSchema = z.object({
  identity: WorkerIdentitySettingsSchema,
  appearance: WorkerAppearanceSettingsSchema,
  personality: WorkerPersonalitySettingsSchema,
  intelligence: WorkerIntelligenceSettingsSchema,
  capabilities: WorkerCapabilitiesSettingsSchema,
  permissions: WorkerPermissionsSettingsSchema,
  updatedAt: z.number(),
});

export type WorkerProfile = z.infer<typeof WorkerProfileSchema>;

export interface WorkerBase {
  id: string;
  name: string;
  face: string;
  template: string;
}

/* ── defaults + merge ──────────────────────────────────────────────────── */

const TEMPLATE_EMOJI: Record<string, string> = {
  coding: "\u{1F4BB}",
  research: "\u{1F50D}",
  browser: "\u{1F310}",
  designer: "\u{1F3A8}",
  qa: "\u{1F6E1}\u{FE0F}",
  custom: "\u2726",
};

const TEMPLATE_INSTRUCTIONS: Record<string, string> = {
  coding:
    "You write, edit and debug code. Read the surrounding code before changing it, keep edits minimal, and verify your work by running it.",
  research:
    "You are a careful research specialist. Investigate, verify claims against real sources, and present structured findings with citations.",
  browser:
    "You operate websites on the user's behalf. Describe what you see, act deliberately, and never submit a form the user did not ask for.",
  designer:
    "You design interface structure and design tokens. Prefer restraint, clear hierarchy and accessible contrast over decoration.",
  qa: "You verify builds and report honestly. Test the real result, list what passed, and say plainly what you could not check.",
  custom: "You are a general OpenSlash worker. Do the task the user describes, and say when something is outside your tools.",
};

function templateCapabilities(template: string): z.infer<typeof WorkerCapabilitiesSettingsSchema> {
  switch (template) {
    case "coding":
      return { browser: false, filesystem: true, terminal: true, mcp: true, apps: false, desktop: false };
    case "research":
      return { browser: true, filesystem: true, terminal: false, mcp: false, apps: false, desktop: false };
    case "browser":
      return { browser: true, filesystem: false, terminal: false, mcp: false, apps: false, desktop: true };
    case "designer":
      return { browser: true, filesystem: true, terminal: false, mcp: false, apps: false, desktop: false };
    case "qa":
      return { browser: true, filesystem: true, terminal: true, mcp: false, apps: false, desktop: false };
    default:
      return { browser: false, filesystem: true, terminal: false, mcp: false, apps: false, desktop: false };
  }
}

export function normalizeWorkerIdColor(id: string): string {
  const key = String(id ?? "");
  let hash = 2166136261;
  for (let i = 0; i < key.length; i += 1) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const palette = ["#4F46E5", "#2563EB", "#0EA5E9", "#0891B2", "#059669", "#B45309", "#C2410C", "#BE123C"];
  return palette[Math.abs(hash) % palette.length]!;
}

export function defaultWorkerProfile(base: WorkerBase): WorkerProfile {
  const template = WORKER_TEMPLATES.find((t) => t.id === base.template) ?? WORKER_TEMPLATES[WORKER_TEMPLATES.length - 1]!;
  const primary =
    base.id === "nova" ? "#C2410C" : base.id === "alex" ? "#475569" : normalizeWorkerIdColor(base.id);
  return {
identity: {
      name: base.name,
      title: "",
      role: template.name === "Custom" ? "Worker" : `${template.name} worker`,
      description: template.description,
      emoji: TEMPLATE_EMOJI[base.template] ?? "✦",
      pinned: false,
      hidden: false,
    },
    appearance: {
      primary,
      accent: primary,
      glow: true,
      useInChat: true,
      useInBoard: true,
      showAvatar: true,
      avatarDataUrl: null,
      avatarStyle: "face",
      avatarSeed: "",
      faceVariant: true,
    },
    personality: {
      instructions: TEMPLATE_INSTRUCTIONS[base.template] ?? TEMPLATE_INSTRUCTIONS.custom!,
      tone: "concise",
      behavior: "Ask only when a decision is genuinely the user's. Report what actually happened.",
    },
    intelligence: { model: "", reasoning: "medium" },
    capabilities: templateCapabilities(base.template),
    permissions: { readFiles: true, writeFiles: true, requireApproval: true, spendLimitUsd: null },
    updatedAt: 0,
  };
}

export function mergeWorkerProfile(base: WorkerProfile, patch: Partial<WorkerProfile> | null | undefined): WorkerProfile {
  if (!patch) return base;
  const section = <K extends keyof WorkerProfile>(key: K): WorkerProfile[K] => {
    const fallback = base[key];
    const next = patch[key];
    if (!next || typeof next !== "object") return fallback;
    return { ...(fallback as object), ...(next as object) } as WorkerProfile[K];
  };
  const merged: WorkerProfile = {
    identity: section("identity"),
    appearance: section("appearance"),
    personality: section("personality"),
    intelligence: section("intelligence"),
    capabilities: section("capabilities"),
    permissions: section("permissions"),
    updatedAt: typeof patch.updatedAt === "number" ? patch.updatedAt : base.updatedAt,
  };
  merged.appearance.accent = merged.appearance.accent || base.appearance.accent;
  merged.identity.name = (merged.identity.name || base.identity.name).slice(0, 40);
  return merged;
}

/* ── the prompt frame ─────────────────────────────────────────────────────
 *
 * Customization only counts when it changes behaviour. This block is the one
 * place the editable profile becomes agent instructions: identity, tone,
 * behavior rules and the hard capability/permission limits for this worker.
 */

const TONE_GUIDANCE: Record<WorkerTone, string> = {
  concise: "Answer concisely. Lead with the outcome, then only the detail that decision needs.",
  warm: "Be warm and professional. Plain language, no filler.",
  formal: "Use a formal register. No slang, no contractions.",
  direct: "Be direct. State what you will do, do it, report the result.",
};

const CAPABILITY_LABELS: Record<keyof WorkerCapabilities, string> = {
  browser: "browser automation",
  filesystem: "file access",
  terminal: "terminal commands",
  mcp: "MCP tools",
  apps: "application APIs",
  desktop: "desktop computer-use",
};

export interface WorkerCapabilities {
  browser: boolean;
  filesystem: boolean;
  terminal: boolean;
  mcp: boolean;
  apps: boolean;
  desktop: boolean;
}

export function workerSystemPrompt(profile: WorkerProfile | null | undefined): string {
  if (!profile) return "";
  const p = profile;
  const allowed = (Object.keys(CAPABILITY_LABELS) as Array<keyof WorkerCapabilities>).filter((k) => p.capabilities?.[k]);
  const denied = (Object.keys(CAPABILITY_LABELS) as Array<keyof WorkerCapabilities>).filter((k) => !p.capabilities?.[k]);
  const lines: string[] = [];
  lines.push(`<worker-identity>`);
  lines.push(`You are ${p.identity.name}${p.identity.role ? `, the ${p.identity.role}` : ""}.`);
  if (p.identity.description) lines.push(`Role: ${p.identity.description}`);
  lines.push(`</worker-identity>`);
  lines.push(`<worker-customization>`);
  if (p.personality.instructions?.trim()) lines.push(p.personality.instructions.trim());
  if (p.personality.behavior?.trim()) lines.push(`Behavior rules: ${p.personality.behavior.trim()}`);
  lines.push(`Communication style: ${TONE_GUIDANCE[p.personality.tone] ?? TONE_GUIDANCE.concise}`);
  lines.push(`</worker-customization>`);
  lines.push(`<worker-limits>`);
  lines.push(
    `Capabilities this worker may use: ${allowed.length ? allowed.map((k) => CAPABILITY_LABELS[k]).join(", ") : "none"}.`,
  );
  if (denied.length) {
    lines.push(
      `Capabilities this worker may NOT use: ${denied.map((k) => CAPABILITY_LABELS[k]).join(", ")}. Refuse such steps instead of attempting them.`,
    );
  }
  lines.push(
    `File writes: ${p.permissions.writeFiles ? "permitted" : "NOT permitted"}; reads: ${p.permissions.readFiles ? "permitted" : "NOT permitted"}; consequential actions: ${p.permissions.requireApproval ? "ask the user first" : "you may proceed without asking"}.`,
  );
  if (typeof p.permissions.spendLimitUsd === "number") {
    lines.push(`Spend limit: do not take any paid action that would exceed $${p.permissions.spendLimitUsd}.`);
  }
  lines.push(`</worker-limits>`);
  return lines.filter(Boolean).join("\n");
}

/* ── capability gates ─────────────────────────────────────────────────────
 *
 * A gate is a durable { isOn } flag for one execution lane. Gates fail
 * closed: a missing or off gate means the capability is not advertised and a
 * direct call is refused, so turning something off cannot strand a task
 * mid-run.
 */

export const CapabilityGateNameSchema = z.enum([
  "computerUse",
  "meetings",
  "browser",
  "messages",
  "egressTunnel",
]);
export type CapabilityGateName = z.infer<typeof CapabilityGateNameSchema>;

export const CAPABILITY_GATE_NAMES: readonly CapabilityGateName[] = [
  "computerUse",
  "meetings",
  "browser",
  "messages",
  "egressTunnel",
];

export const CapabilityGateSchema = z.object({ isOn: z.boolean() });
export type CapabilityGate = z.infer<typeof CapabilityGateSchema>;

export const CapabilityGatesSchema = z.record(CapabilityGateNameSchema, CapabilityGateSchema);

export const DEFAULT_CAPABILITY_GATES: Record<CapabilityGateName, CapabilityGate> = {
  computerUse: { isOn: false },
  meetings: { isOn: true },
  browser: { isOn: true },
  messages: { isOn: false },
  egressTunnel: { isOn: false },
};

export function isCapabilityEnabled(
  gates: Partial<Record<CapabilityGateName, CapabilityGate>> | null | undefined,
  name: CapabilityGateName,
): boolean {
  const gate = gates?.[name];
  if (gate) return gate.isOn === true;
  return DEFAULT_CAPABILITY_GATES[name].isOn === true;
}

export function capabilityRefusal(name: CapabilityGateName): string {
  const label: Record<CapabilityGateName, string> = {
    computerUse: "Desktop computer use",
    meetings: "Meeting participation",
    browser: "Browser execution",
    messages: "Messaging tools",
    egressTunnel: "Network egress tunnel",
  };
  return `${label[name]} is turned off in OpenSlash settings (capability gate). Ask the user to enable it, then retry.`;
}