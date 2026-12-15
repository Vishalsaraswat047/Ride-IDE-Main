import { z } from "zod";

export const TaskRoleSchema = z.enum(["planning", "coding", "creative", "recovery", "chat"]);
export type TaskRole = z.infer<typeof TaskRoleSchema>;

export const TaskStateSchema = z.enum([
  "queued",
  "planning",
  "coding",
  "executing",
  "verifying",
  "recovering",
  "completed",
  "partially_completed",
  "failed",
  "cancelled",
]);
export type TaskState = z.infer<typeof TaskStateSchema>;

export const ExecutionModeSchema = z.enum(["code_first", "windows_ui", "hybrid", "api"]);
export type ExecutionMode = z.infer<typeof ExecutionModeSchema>;

export const TaskFailureKindSchema = z.enum([
  "model_provider",
  "authentication",
  "rate_limit",
  "network",
  "timeout",
  "invalid_model_output",
  "compiler_error",
  "missing_dependency",
  "application_crash",
  "browser_automation",
  "windows_ui",
  "integration_api",
  "verification",
  "resource_exhaustion",
  "cancelled",
  "unsupported_capability",
  "unknown",
]);
export type TaskFailureKind = z.infer<typeof TaskFailureKindSchema>;

export const TaskStepSchema = z.object({
  id: z.string(),
  title: z.string(),
  status: z.enum(["pending", "active", "completed", "failed", "skipped"]),
  mode: ExecutionModeSchema.optional(),
  files: z.array(z.string()).default([]),
  output: z.string().optional(),
  error: z.string().optional(),
});
export type TaskStep = z.infer<typeof TaskStepSchema>;

export const ExpectedFileSchema = z.object({
  path: z.string(),
  language: z.string().optional(),
  minBytes: z.number().int().nonnegative().default(1),
  mustContain: z.array(z.string()).default([]),
});
export type ExpectedFile = z.infer<typeof ExpectedFileSchema>;

export const TaskTraceEventSchema = z.object({
  at: z.number().int(),
  state: TaskStateSchema,
  role: TaskRoleSchema.optional(),
  model: z.string().optional(),
  message: z.string(),
  attempt: z.number().int().nonnegative().optional(),
  error: z.string().optional(),
  durationMs: z.number().int().nonnegative().optional(),
});
export type TaskTraceEvent = z.infer<typeof TaskTraceEventSchema>;

export const TaskPlanSchema = z.object({
  deliverable: z.string(),
  mode: ExecutionModeSchema,
  targetApplication: z.string().optional(),
  steps: z.array(TaskStepSchema).default([]),
  expectedFiles: z.array(ExpectedFileSchema).default([]),
  verification: z.array(z.string()).default([]),
  notes: z.string().optional(),
});
export type TaskPlan = z.infer<typeof TaskPlanSchema>;

export const TaskSnapshotSchema = z.object({
  id: z.string(),
  title: z.string(),
  prompt: z.string(),
  state: TaskStateSchema,
  mode: ExecutionModeSchema.optional(),
  role: TaskRoleSchema.optional(),
  model: z.string().optional(),
  targetApplication: z.string().optional(),
  currentOperation: z.string().optional(),
  steps: z.array(TaskStepSchema).default([]),
  files: z.array(z.string()).default([]),
  outputs: z.array(z.string()).default([]),
  plan: TaskPlanSchema.optional(),
  trace: z.array(TaskTraceEventSchema).default([]),
  attempt: z.number().int().nonnegative().default(0),
  repaired: z.boolean().default(false),
  fallbackActive: z.boolean().default(false),
  error: z.string().optional(),
  createdAt: z.number().int(),
  updatedAt: z.number().int(),
  startedAt: z.number().int().optional(),
  finishedAt: z.number().int().optional(),
});
export type TaskSnapshot = z.infer<typeof TaskSnapshotSchema>;

export const ModelGatewayUsageSchema = z.object({
  inputTokens: z.number().int().nonnegative().default(0),
  outputTokens: z.number().int().nonnegative().default(0),
  totalTokens: z.number().int().nonnegative().default(0),
});
export type ModelGatewayUsage = z.infer<typeof ModelGatewayUsageSchema>;

export const ModelGatewayRecordSchema = z.object({
  at: z.number().int(),
  role: TaskRoleSchema,
  model: z.string(),
  ok: z.boolean(),
  status: z.number().int().optional(),
  latencyMs: z.number().int().nonnegative(),
  attempt: z.number().int().nonnegative().default(0),
  usage: ModelGatewayUsageSchema.optional(),
  error: z.string().optional(),
  fallback: z.boolean().default(false),
});
export type ModelGatewayRecord = z.infer<typeof ModelGatewayRecordSchema>;
