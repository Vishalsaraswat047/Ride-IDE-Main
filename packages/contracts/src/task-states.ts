import { z } from "zod";

/**
 * Unified task state machine — the ONE lifecycle every lane reports through.
 *
 * Grok and OpenBot both publish a task lifecycle the user can watch
 * (understanding → planning → executing → verifying → completed, with waiting,
 * approval, recovering and failure in between). OpenSlash had three partial
 * models (contracts ExecutionState, contracts AgentTaskState, the browser
 * controller's states). This module is the superset: one state list, one legal
 * transition table, and the rule that a task may only report `completed` from
 * `verifying` with evidence — never from mid-flight.
 *
 * Pure functions only, so the Brain, the router, the UI and the tests share
 * exactly one definition.
 */

export const ExecutionStateSchema = z.enum([
  "idle",
  "understanding",
  "planning",
  "ready",
  "executing",
  "observing",
  "waiting",
  "approval_required",
  "recovering",
  "verifying",
  "completed",
  "failed",
  "paused",
  "cancelled",
]);
export type ExecutionState = z.infer<typeof ExecutionStateSchema>;

export const TASK_STATES: readonly ExecutionState[] = [
  "idle",
  "understanding",
  "planning",
  "ready",
  "executing",
  "observing",
  "waiting",
  "approval_required",
  "recovering",
  "verifying",
  "completed",
  "failed",
  "paused",
  "cancelled",
];

/** States that are still moving work; everything else is settled. */
export const ACTIVE_STATES: ReadonlySet<ExecutionState> = new Set<ExecutionState>([
  "understanding",
  "planning",
  "ready",
  "executing",
  "observing",
  "waiting",
  "approval_required",
  "recovering",
  "verifying",
]);

export const TERMINAL_STATES: ReadonlySet<ExecutionState> = new Set<ExecutionState>([
  "completed",
  "failed",
  "cancelled",
]);

/** Legal transitions. `null` = never (a settled task cannot revive). */
export const LEGAL_TRANSITIONS: Record<ExecutionState, readonly ExecutionState[]> = {
  idle: ["understanding", "cancelled"],
  understanding: ["planning", "approval_required", "waiting", "failed", "cancelled"],
  planning: ["ready", "approval_required", "executing", "failed", "cancelled"],
  ready: ["executing", "approval_required", "waiting", "paused", "cancelled"],
  executing: ["observing", "waiting", "approval_required", "recovering", "verifying", "completed", "failed", "paused", "cancelled"],
  observing: ["executing", "recovering", "verifying", "waiting", "approval_required", "failed", "paused", "cancelled"],
  waiting: ["executing", "observing", "approval_required", "recovering", "failed", "cancelled"],
  approval_required: ["executing", "observing", "waiting", "failed", "cancelled"],
  recovering: ["executing", "observing", "planning", "approval_required", "failed", "cancelled"],
  verifying: ["completed", "failed", "recovering", "executing", "cancelled"],
  completed: [],
  failed: [],
  paused: ["executing", "observing", "ready", "cancelled"],
  cancelled: [],
};

export function isTaskState(value: unknown): value is ExecutionState {
  return typeof value === "string" && (TASK_STATES as readonly string[]).includes(value);
}

export function canTransition(from: ExecutionState, to: ExecutionState): boolean {
  return LEGAL_TRANSITIONS[from].includes(to);
}

export function isActive(state: ExecutionState): boolean {
  return ACTIVE_STATES.has(state);
}

export function isTerminal(state: ExecutionState): boolean {
  return TERMINAL_STATES.has(state);
}

/**
 * The completion gate: `completed` is only reachable from `verifying` with
 * evidence. A task that produced files but was never verified reports
 * `failed`, not `completed` — the honest-outcome rule the artifact pipeline
 * already follows, now enforced at the state-machine level.
 */
export function completionAllowed(state: ExecutionState, evidence: { verified: boolean; verifiedSteps: number; totalSteps: number }): boolean {
  if (state !== "verifying") return false;
  if (!evidence.verified) return false;
  if (evidence.totalSteps > 0 && evidence.verifiedSteps < evidence.totalSteps) return false;
  return true;
}

/**
 * What to do when a step fails. Maps the task-engine's failure kinds onto
 * recovery strategies, so recovery is a decision the Brain makes, not a
 * guess the executor improvises.
 */
export type RecoveryStrategy = "retry" | "reobserve" | "switch_strategy" | "replan" | "ask_user" | "fail";

export function recoveryStrategy(
  kind: string,
  attempts: number,
  maxAttempts = 3,
): RecoveryStrategy {
  // The user must decide — money, sending, deleting, or a wall the agent
  // cannot see past. Never auto-recover these.
  if (/approval|denied|forbidden|payment|permission|consent|captcha|sign-?in/i.test(kind)) {
    return "ask_user";
  }
  // The page or window changed under us, or something unexpected appeared:
  // look again before touching anything.
  if (/stale|moved|not.?found|disappear|changed|element|dialog|unexpected|popup|modal|banner|overlay/i.test(kind)) {
    return attempts >= maxAttempts ? "switch_strategy" : "reobserve";
  }
  // A mechanism failed, not the goal: another strategy can usually do it.
  if (/timeout|refused|unavailable|transport|browser|engine|crash|network|download|upload|export|import/i.test(kind)) {
    return attempts >= maxAttempts ? "replan" : "switch_strategy";
  }
  if (attempts >= maxAttempts) return "fail";
  return "retry";
}