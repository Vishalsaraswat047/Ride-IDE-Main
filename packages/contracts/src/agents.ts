/**
 * Dynamic Multi-Agent Worker System — Phase 1 data model.
 *
 * Vocabulary (fixed for every later phase):
 *
 *   Worker  — the persistent identity the user creates ("Alex", "Nova").
 *             Holds a name, face, role, capabilities and instructions.
 *   Agent   — one execution instance of a Worker for one Task. It owns a
 *             model, an execution lane and a context. Agents are ephemeral.
 *   Task    — a unit of work. The supervisor decomposes a goal into Tasks,
 *             wires dependencies and assigns each Task to an Agent.
 *   Artifact— a deliverable produced by a Task (file, image, dataset, …).
 *   BrowserSession — a single browser session with an exclusive owner, so two
 *             agents can never drive the same page at once.
 *   WorkerEvent — the append-only event log the UI streams (agent, task and
 *             artifact lifecycle, usage, errors).
 *   UsageRecord — token/credit usage attributed to one agent, task and worker.
 *
 * Hard limits:
 *   MAX_WORKERS           20 — the roster ceiling.
 *   MAX_CONCURRENT_AGENTS 20 — live agents across the whole workspace.
 *   MAX_AGENTS_PER_WORKER 20 — a single worker can never exceed the global cap.
 */

import { z } from "zod";

export const MAX_WORKERS = 20;
export const MAX_CONCURRENT_AGENTS = 20;
export const MAX_AGENTS_PER_WORKER = MAX_CONCURRENT_AGENTS;

export const WorkerIdSchema = z.string().min(1).max(64);
export const AgentIdSchema = z.string().min(1).max(64);
export const TaskIdSchema = z.string().min(1).max(64);
export const ArtifactIdSchema = z.string().min(1).max(64);
export const BrowserSessionIdSchema = z.string().min(1).max(64);
export const WorkerEventIdSchema = z.string().min(1).max(64);
export const UsageRecordIdSchema = z.string().min(1).max(64);

/** Unix epoch milliseconds. Contracts never carry Date objects. */
export const EpochMsSchema = z.number().int().nonnegative();

// ─── Enumerations ────────────────────────────────────────────────────────────

export const WorkerRoleSchema = z.enum([
  "supervisor",
  "planner",
  "researcher",
  "coder",
  "browser",
  "designer",
  "qa",
  "writer",
  "custom",
]);
export type WorkerRole = z.infer<typeof WorkerRoleSchema>;

export const WorkerCapabilitySchema = z.enum([
  "plan",
  "code",
  "browser",
  "desktop",
  "design",
  "research",
  "verify",
  "communicate",
]);
export type WorkerCapability = z.infer<typeof WorkerCapabilitySchema>;

/**
 * The execution lane chosen before work starts. Mirrors @ride/agent-bridge:
 *   browser            → whole task to Stagehand (Browser Use fallback)
 *   application_script → coding model writes a script Slash runs
 *   application_ui     → desktop worker drives the Windows app (UIA/WinApp)
 *   hybrid             → script first, UI for the visual finish
 */
export const ExecutionLaneSchema = z.enum([
  "browser",
  "application_script",
  "application_ui",
  "hybrid",
]);
export type ExecutionLane = z.infer<typeof ExecutionLaneSchema>;

/** Status shared by workers and agents. */
export const WorkerStatusSchema = z.enum([
  "idle",
  "queued",
  "starting",
  "working",
  "waiting",
  "paused",
  "completed",
  "failed",
  "cancelled",
]);
export type WorkerStatus = z.infer<typeof WorkerStatusSchema>;

export const AgentTaskStateSchema = z.enum([
  "queued",
  "ready",
  "running",
  "blocked",
  "review",
  "completed",
  "failed",
  "cancelled",
]);
export type AgentTaskState = z.infer<typeof AgentTaskStateSchema>;

export const AgentTaskPrioritySchema = z.enum(["low", "normal", "high", "critical"]);
export type AgentTaskPriority = z.infer<typeof AgentTaskPrioritySchema>;

export const AgentArtifactKindSchema = z.enum([
  "file",
  "image",
  "video",
  "audio",
  "document",
  "dataset",
  "webpage",
  "other",
]);
export type AgentArtifactKind = z.infer<typeof AgentArtifactKindSchema>;

export const BrowserSessionStateSchema = z.enum([
  "idle",
  "opening",
  "active",
  "paused",
  "closed",
  "failed",
]);
export type BrowserSessionState = z.infer<typeof BrowserSessionStateSchema>;

export const WorkerEventTypeSchema = z.enum([
  "worker.created",
  "worker.updated",
  "worker.status",
  "agent.created",
  "agent.status",
  "agent.message",
  "agent.tool",
  "agent.result",
  "agent.error",
  "task.created",
  "task.assigned",
  "task.status",
  "task.dependency",
  "artifact.created",
  "browser.session",
  "usage",
  "plan.created",
  "system.note",
]);
export type WorkerEventType = z.infer<typeof WorkerEventTypeSchema>;

// ─── Usage ───────────────────────────────────────────────────────────────────

export const AgentUsageSchema = z.object({
  inputTokens: z.number().int().nonnegative().default(0),
  outputTokens: z.number().int().nonnegative().default(0),
  cachedInputTokens: z.number().int().nonnegative().default(0),
  reasoningTokens: z.number().int().nonnegative().default(0),
  totalTokens: z.number().int().nonnegative().default(0),
  /** Slash Credits charged for this work. */
  credits: z.number().nonnegative().default(0),
  /** Upstream provider cost in micro-dollars (1e-6 USD). */
  costMicros: z.number().int().nonnegative().default(0),
  estimated: z.boolean().default(false),
});
export type AgentUsage = z.infer<typeof AgentUsageSchema>;

export const EMPTY_AGENT_USAGE: AgentUsage = Object.freeze({
  inputTokens: 0,
  outputTokens: 0,
  cachedInputTokens: 0,
  reasoningTokens: 0,
  totalTokens: 0,
  credits: 0,
  costMicros: 0,
  estimated: false,
} as AgentUsage);

export const AgentUsageRecordSchema = z.object({
  id: UsageRecordIdSchema,
  workerId: WorkerIdSchema.optional(),
  agentId: AgentIdSchema.optional(),
  taskId: TaskIdSchema.optional(),
  provider: z.string().min(1).max(80),
  model: z.string().min(1).max(160),
  usage: AgentUsageSchema,
  createdAt: EpochMsSchema,
});
export type AgentUsageRecord = z.infer<typeof AgentUsageRecordSchema>;

// ─── Worker ──────────────────────────────────────────────────────────────────

export const WorkerSchema = z.object({
  id: WorkerIdSchema,
  name: z.string().min(1).max(40),
  /** Face asset id (renderer maps it to an image). */
  face: z.string().min(1).max(64),
  role: WorkerRoleSchema.default("custom"),
  capabilities: z.array(WorkerCapabilitySchema).default([]),
  status: WorkerStatusSchema.default("idle"),
  /** Free-form role instructions injected into this worker's agents. */
  instructions: z.string().max(4000).optional(),
  maxConcurrentAgents: z.number().int().min(1).max(MAX_AGENTS_PER_WORKER).default(1),
  createdAt: EpochMsSchema,
  updatedAt: EpochMsSchema,
  metadata: z.record(z.string(), z.unknown()).default({}),
});
export type Worker = z.infer<typeof WorkerSchema>;

// ─── Agent run ───────────────────────────────────────────────────────────────

export const AgentRunSchema = z.object({
  id: AgentIdSchema,
  workerId: WorkerIdSchema,
  taskId: TaskIdSchema.optional(),
  /** Supervisor/spawning agent, when this agent was delegated. */
  parentAgentId: AgentIdSchema.optional(),
  lane: ExecutionLaneSchema,
  status: WorkerStatusSchema.default("queued"),
  model: z.string().max(160).optional(),
  /** Model session id, so the transcript can be re-attached. */
  sessionId: z.string().max(160).optional(),
  currentStep: z.string().max(500).optional(),
  usage: AgentUsageSchema.default(EMPTY_AGENT_USAGE),
  createdAt: EpochMsSchema,
  updatedAt: EpochMsSchema,
  startedAt: EpochMsSchema.optional(),
  finishedAt: EpochMsSchema.optional(),
  error: z.string().max(4000).optional(),
  metadata: z.record(z.string(), z.unknown()).default({}),
});
export type AgentRun = z.infer<typeof AgentRunSchema>;

// ─── Task ────────────────────────────────────────────────────────────────────

export const AgentTaskResultSchema = z.object({
  ok: z.boolean(),
  summary: z.string().default(""),
  /** Human-readable verification evidence (page state, file exists, tests). */
  evidence: z.array(z.string()).default([]),
  artifactIds: z.array(ArtifactIdSchema).default([]),
  /** Honest outcome: verified, partial or failed. */
  outcome: z.enum(["verified", "partial", "failed"]).default("failed"),
});
export type AgentTaskResult = z.infer<typeof AgentTaskResultSchema>;

export const AgentTaskSchema = z.object({
  id: TaskIdSchema,
  goal: z.string().min(1).max(8000),
  title: z.string().max(160).optional(),
  state: AgentTaskStateSchema.default("queued"),
  lane: ExecutionLaneSchema,
  priority: AgentTaskPrioritySchema.default("normal"),
  /** Tasks that must complete before this one becomes ready. */
  dependsOn: z.array(TaskIdSchema).default([]),
  assignedWorkerId: WorkerIdSchema.optional(),
  assignedAgentId: AgentIdSchema.optional(),
  /** Structured inputs (URLs, file paths, constraints). */
  inputs: z.record(z.string(), z.unknown()).default({}),
  /** What this task promises to produce (paths or descriptions). */
  expectedOutputs: z.array(z.string()).default([]),
  result: AgentTaskResultSchema.optional(),
  attempts: z.number().int().nonnegative().default(0),
  createdAt: EpochMsSchema,
  updatedAt: EpochMsSchema,
  startedAt: EpochMsSchema.optional(),
  finishedAt: EpochMsSchema.optional(),
  error: z.string().max(4000).optional(),
  metadata: z.record(z.string(), z.unknown()).default({}),
});
export type AgentTask = z.infer<typeof AgentTaskSchema>;

// ─── Artifact ────────────────────────────────────────────────────────────────

export const AgentArtifactSchema = z.object({
  id: ArtifactIdSchema,
  taskId: TaskIdSchema,
  workerId: WorkerIdSchema.optional(),
  agentId: AgentIdSchema.optional(),
  kind: AgentArtifactKindSchema,
  name: z.string().min(1).max(260),
  /** Local path when the artifact lives on disk. */
  path: z.string().max(4096).optional(),
  /** Remote URL when the artifact is a page or downloaded resource. */
  url: z.string().max(4096).optional(),
  mimeType: z.string().max(160).optional(),
  bytes: z.number().int().nonnegative().optional(),
  sha256: z.string().length(64).optional(),
  /** Inline preview (base64 data URL) for images that must show in chat. */
  previewDataUrl: z.string().optional(),
  createdAt: EpochMsSchema,
  metadata: z.record(z.string(), z.unknown()).default({}),
});
export type AgentArtifact = z.infer<typeof AgentArtifactSchema>;

// ─── Browser session ─────────────────────────────────────────────────────────

export const BrowserSessionSchema = z.object({
  id: BrowserSessionIdSchema,
  state: BrowserSessionStateSchema.default("idle"),
  url: z.string().max(4096).optional(),
  title: z.string().max(500).optional(),
  /** Exclusive owner. A session with an owner cannot be reused by another agent. */
  ownerAgentId: AgentIdSchema.optional(),
  ownerWorkerId: WorkerIdSchema.optional(),
  taskId: TaskIdSchema.optional(),
  tabId: z.string().max(160).optional(),
  /** Hidden backend browser CDP port when one is running. */
  cdpPort: z.number().int().min(1).max(65535).optional(),
  createdAt: EpochMsSchema,
  lastActiveAt: EpochMsSchema,
  closedAt: EpochMsSchema.optional(),
  error: z.string().max(4000).optional(),
  metadata: z.record(z.string(), z.unknown()).default({}),
});
export type BrowserSession = z.infer<typeof BrowserSessionSchema>;

// ─── Event log ───────────────────────────────────────────────────────────────

export const WorkerEventSchema = z.object({
  id: WorkerEventIdSchema,
  /** Monotonic per-workspace sequence used to detect gaps on reconnect. */
  seq: z.number().int().nonnegative(),
  type: WorkerEventTypeSchema,
  at: EpochMsSchema,
  workerId: WorkerIdSchema.optional(),
  agentId: AgentIdSchema.optional(),
  taskId: TaskIdSchema.optional(),
  artifactId: ArtifactIdSchema.optional(),
  browserSessionId: BrowserSessionIdSchema.optional(),
  /** Short human-readable line for the live rail. */
  message: z.string().max(2000).optional(),
  data: z.record(z.string(), z.unknown()).optional(),
});
export type WorkerEvent = z.infer<typeof WorkerEventSchema>;

// ─── Supervisor plan ─────────────────────────────────────────────────────────

export const SupervisorAssignmentSchema = z.object({
  taskId: TaskIdSchema,
  workerId: WorkerIdSchema,
  agentId: AgentIdSchema.optional(),
  lane: ExecutionLaneSchema,
  reason: z.string().max(1000).optional(),
});
export type SupervisorAssignment = z.infer<typeof SupervisorAssignmentSchema>;

export const SupervisorPlanSchema = z.object({
  id: z.string().min(1).max(64),
  goal: z.string().min(1).max(8000),
  createdAt: EpochMsSchema,
  tasks: z.array(AgentTaskSchema).default([]),
  assignments: z.array(SupervisorAssignmentSchema).default([]),
  notes: z.string().max(8000).optional(),
});
export type SupervisorPlan = z.infer<typeof SupervisorPlanSchema>;

// ─── Roster snapshot (persistence + UI) ──────────────────────────────────────

export const WorkerRosterSchema = z.object({
  workers: z.array(WorkerSchema).default([]),
  agents: z.array(AgentRunSchema).default([]),
  tasks: z.array(AgentTaskSchema).default([]),
  artifacts: z.array(AgentArtifactSchema).default([]),
  browserSessions: z.array(BrowserSessionSchema).default([]),
  updatedAt: EpochMsSchema,
});
export type WorkerRoster = z.infer<typeof WorkerRosterSchema>;

export function emptyRoster(now: number): WorkerRoster {
  return { workers: [], agents: [], tasks: [], artifacts: [], browserSessions: [], updatedAt: now };
}

// ─── Invariants / helpers ────────────────────────────────────────────────────

export interface CapacityCheck {
  allowed: boolean;
  limit: number;
  current: number;
  error?: string;
}

/** Roster ceiling: at most MAX_WORKERS worker identities. */
export function checkWorkerCapacity(currentWorkers: number): CapacityCheck {
  return {
    allowed: currentWorkers < MAX_WORKERS,
    limit: MAX_WORKERS,
    current: currentWorkers,
    error:
      currentWorkers >= MAX_WORKERS
        ? `Worker limit reached (${MAX_WORKERS}). Remove a worker before adding another.`
        : undefined,
  };
}

/** Global ceiling: at most MAX_CONCURRENT_AGENTS live agent runs. */
export function checkAgentCapacity(liveAgents: number): CapacityCheck {
  return {
    allowed: liveAgents < MAX_CONCURRENT_AGENTS,
    limit: MAX_CONCURRENT_AGENTS,
    current: liveAgents,
    error:
      liveAgents >= MAX_CONCURRENT_AGENTS
        ? `Agent limit reached (${MAX_CONCURRENT_AGENTS} live agents). Wait for a task to finish.`
        : undefined,
  };
}

/** A worker can never exceed its own concurrency budget or the global cap. */
export function checkWorkerAgentCapacity(worker: Worker, liveForWorker: number, liveTotal: number): CapacityCheck {
  const perWorker = Math.min(worker.maxConcurrentAgents, MAX_AGENTS_PER_WORKER);
  if (liveForWorker >= perWorker) {
    return {
      allowed: false,
      limit: perWorker,
      current: liveForWorker,
      error: `${worker.name} already has ${liveForWorker} agent(s) running (limit ${perWorker}).`,
    };
  }
  return checkAgentCapacity(liveTotal);
}

/** Legal task state transitions. Anything else is a programming error. */
export const AGENT_TASK_TRANSITIONS: Record<AgentTaskState, readonly AgentTaskState[]> = {
  queued: ["ready", "cancelled"],
  ready: ["running", "blocked", "cancelled"],
  running: ["review", "completed", "failed", "blocked", "cancelled"],
  blocked: ["ready", "failed", "cancelled"],
  review: ["completed", "failed", "running"],
  completed: [],
  failed: ["ready", "cancelled"],
  cancelled: [],
};

export function canTransitionTask(from: AgentTaskState, to: AgentTaskState): boolean {
  return AGENT_TASK_TRANSITIONS[from].includes(to);
}

/**
 * A queued task is ready once every dependency is completed. Tasks with a
 * failed or cancelled dependency stay blocked (never silently skipped).
 */
export function isTaskReady(task: AgentTask, stateById: ReadonlyMap<string, AgentTaskState>): boolean {
  if (task.state !== "queued" && task.state !== "blocked") return false;
  return task.dependsOn.every((id) => stateById.get(id) === "completed");
}

/** True when the agent status consumes a live slot. */
export const LIVE_AGENT_STATUSES: ReadonlySet<WorkerStatus> = new Set<WorkerStatus>([
  "queued",
  "starting",
  "working",
  "waiting",
  "paused",
]);

export function isAgentLive(agent: Pick<AgentRun, "status">): boolean {
  return LIVE_AGENT_STATUSES.has(agent.status);
}

/**
 * A browser session is exclusive: it may be claimed only when it has no live
 * owner, or when the caller already owns it.
 */
export function canClaimBrowserSession(session: BrowserSession, agentId: string): boolean {
  if (session.state === "closed" || session.state === "failed") return false;
  if (!session.ownerAgentId) return true;
  return session.ownerAgentId === agentId;
}

/** Add usage records together without losing the estimated flag semantics. */
export function sumAgentUsage(items: readonly AgentUsage[]): AgentUsage {
  return items.reduce<AgentUsage>(
    (acc, u) => ({
      inputTokens: acc.inputTokens + u.inputTokens,
      outputTokens: acc.outputTokens + u.outputTokens,
      cachedInputTokens: acc.cachedInputTokens + u.cachedInputTokens,
      reasoningTokens: acc.reasoningTokens + u.reasoningTokens,
      totalTokens: acc.totalTokens + u.totalTokens,
      credits: acc.credits + u.credits,
      costMicros: acc.costMicros + u.costMicros,
      estimated: acc.estimated || u.estimated,
    }),
    { ...EMPTY_AGENT_USAGE },
  );
}
