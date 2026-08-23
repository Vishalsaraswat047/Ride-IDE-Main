import { z } from "zod";

export const RiskLevelSchema = z.enum(["low", "medium", "high", "critical"]);
export type RiskLevel = z.infer<typeof RiskLevelSchema>;

export const TaskStatusSchema = z.enum(["pending", "running", "completed", "failed", "cancelled", "paused", "retrying"]);
export type TaskStatus = z.infer<typeof TaskStatusSchema>;

export const ToolCategorySchema = z.enum(["browser", "computer", "ride", "terminal", "api", "file", "memory", "skill", "web"]);
export type ToolCategory = z.infer<typeof ToolCategorySchema>;

export const ObservationSourceSchema = z.enum(["dom", "accessibility", "vision", "ocr", "ide", "api", "terminal", "filesystem"]);
export type ObservationSource = z.infer<typeof ObservationSourceSchema>;

export const EscalationLevelSchema = z.enum(["deterministic", "api", "local_model", "frodge", "ryzen"]);
export type EscalationLevel = z.infer<typeof EscalationLevelSchema>;

export const GoalSchema = z.object({
  id: z.string(),
  rawInput: z.string(),
  structured: z.object({
    intent: z.string(),
    entities: z.array(z.object({
      type: z.string(),
      value: z.string(),
      confidence: z.number().min(0).max(1),
    })).default([]),
    constraints: z.array(z.string()).default([]),
    successCriteria: z.array(z.string()).default([]),
    requiredTools: z.array(ToolCategorySchema).default([]),
    requiresConfirmation: z.boolean().default(false),
    riskLevel: RiskLevelSchema.default("low"),
    estimatedSteps: z.number().int().min(1).default(1),
    metadata: z.record(z.unknown()).default({}),
  }),
  createdAt: z.number(),
  updatedAt: z.number(),
});

export type Goal = z.infer<typeof GoalSchema>;

export const TaskNodeSchema = z.object({
  id: z.string(),
  goalId: z.string(),
  name: z.string(),
  description: z.string(),
  skill: z.string(),
  action: z.string(),
  inputs: z.record(z.unknown()).default({}),
  expectedOutput: z.unknown().optional(),
  dependencies: z.array(z.string()).default([]),
  status: TaskStatusSchema.default("pending"),
  result: z.unknown().optional(),
  error: z.string().optional(),
  retries: z.number().int().default(0),
  maxRetries: z.number().int().default(3),
  checkpoint: z.boolean().default(false),
  escalationLevel: EscalationLevelSchema.default("deterministic"),
  observationSpec: z.object({
    source: ObservationSourceSchema,
    query: z.string(),
    expected: z.unknown().optional(),
  }).optional(),
  validationRules: z.array(z.object({
    type: z.enum(["equals", "contains", "matches", "custom"]),
    expected: z.unknown(),
    tolerance: z.number().optional(),
  })).default([]),
  startedAt: z.number().optional(),
  completedAt: z.number().optional(),
  metadata: z.record(z.unknown()).default({}),
});

export type TaskNode = z.infer<typeof TaskNodeSchema>;

export const ObservationSchema = z.object({
  id: z.string(),
  taskId: z.string(),
  source: ObservationSourceSchema,
  timestamp: z.number(),
  data: z.unknown(),
  expected: z.unknown().optional(),
  match: z.boolean().optional(),
  confidence: z.number().min(0).max(1).default(1),
  metadata: z.record(z.unknown()).default({}),
});

export type Observation = z.infer<typeof ObservationSchema>;

export const CheckpointSchema = z.object({
  id: z.string(),
  graphId: z.string(),
  nodeId: z.string(),
  name: z.string(),
  state: z.record(z.unknown()),
  taskStates: z.record(TaskStatusSchema),
  observations: z.array(ObservationSchema).default([]),
  timestamp: z.number(),
  metadata: z.record(z.unknown()).default({}),
});

export type Checkpoint = z.infer<typeof CheckpointSchema>;

export const TaskGraphSchema = z.object({
  id: z.string(),
  goalId: z.string(),
  nodes: z.array(TaskNodeSchema),
  edges: z.array(z.object({
    from: z.string(),
    to: z.string(),
    type: z.enum(["sequential", "parallel", "conditional"]).default("sequential"),
    condition: z.string().optional(),
  })).default([]),
  entryPoints: z.array(z.string()).default([]),
  exitPoints: z.array(z.string()).default([]),
  status: TaskStatusSchema.default("pending"),
  currentNode: z.string().optional(),
  checkpoints: z.array(CheckpointSchema).default([]),
  createdAt: z.number(),
  updatedAt: z.number(),
  metadata: z.record(z.unknown()).default({}),
});

export type TaskGraph = z.infer<typeof TaskGraphSchema>;

export const SkillSchema = z.object({
  name: z.string(),
  description: z.string(),
  category: ToolCategorySchema,
  version: z.string().default("1.0.0"),
  inputs: z.record(z.object({
    type: z.string(),
    description: z.string(),
    required: z.boolean().default(false),
    default: z.unknown().optional(),
    enum: z.array(z.string()).optional(),
  })).default({}),
  actions: z.array(z.object({
    name: z.string(),
    description: z.string(),
    parameters: z.record(z.unknown()).default({}),
    returns: z.object({
      type: z.string(),
      description: z.string(),
    }).optional(),
  })).default([]),
  tools: z.array(z.string()).default([]),
  permissions: z.array(z.object({
    tool: z.string(),
    riskLevel: RiskLevelSchema,
    requiresConfirmation: z.boolean().default(true),
  })).default([]),
  validation: z.object({
    preConditions: z.array(z.string()).default([]),
    postConditions: z.array(z.string()).default([]),
  }).default({ preConditions: [], postConditions: [] }),
  errorHandling: z.object({
    retryableErrors: z.array(z.string()).default([]),
    fallbackActions: z.array(z.string()).default([]),
    escalation: EscalationLevelSchema.default("deterministic"),
  }).default({ retryableErrors: [], fallbackActions: [], escalation: "deterministic" }),
  outputSchema: z.record(z.unknown()).default({}),
  metadata: z.record(z.unknown()).default({}),
});

export type Skill = z.infer<typeof SkillSchema>;

export const SkillRegistrySchema = z.object({
  skills: z.array(SkillSchema).default([]),
  categories: z.record(z.array(z.string())).default({}),
  version: z.string().default("1.0.0"),
});

export type SkillRegistry = z.infer<typeof SkillRegistrySchema>;

export const ValidationResultSchema = z.object({
  passed: z.boolean(),
  taskId: z.string(),
  observations: z.array(ObservationSchema).default([]),
  failures: z.array(z.object({
    rule: z.string(),
    expected: z.unknown(),
    actual: z.unknown(),
    severity: RiskLevelSchema,
  })).default([]),
  timestamp: z.number(),
  metadata: z.record(z.unknown()).default({}),
});

export type ValidationResult = z.infer<typeof ValidationResultSchema>;

export const RecoveryActionSchema = z.object({
  type: z.enum(["retry", "alternative", "escalate", "abort", "human"]),
  reason: z.string(),
  targetNodeId: z.string().optional(),
  alternativeAction: z.string().optional(),
  escalationLevel: EscalationLevelSchema.optional(),
  metadata: z.record(z.unknown()).default({}),
});

export type RecoveryAction = z.infer<typeof RecoveryActionSchema>;

export const TaskStateSchema = z.object({
  taskId: z.string(),
  graphId: z.string(),
  status: TaskStatusSchema,
  currentStep: z.number().int().default(0),
  completedSteps: z.number().int().default(0),
  failedSteps: z.number().int().default(0),
  activeTool: z.string().optional(),
  activeSkill: z.string().optional(),
  checkpoint: z.string().optional(),
  checkpoints: z.array(CheckpointSchema).default([]),
  memory: z.object({
    task: z.record(z.unknown()).default({}),
    project: z.record(z.unknown()).default({}),
    user: z.record(z.unknown()).default({}),
    workflow: z.array(z.record(z.unknown())).default([]),
    skill: z.record(z.unknown()).default({}),
  }).default({}),
  createdAt: z.number(),
  updatedAt: z.number(),
});

export type TaskState = z.infer<typeof TaskStateSchema>;

export const CapabilitySchema = z.object({
  name: z.string(),
  description: z.string(),
  requiredSkills: z.array(z.string()).default([]),
  requiredTools: z.array(ToolCategorySchema).default([]),
  estimatedComplexity: z.enum(["trivial", "simple", "moderate", "complex", "very_complex"]).default("simple"),
  expertModel: z.string().optional(),
});

export type Capability = z.infer<typeof CapabilitySchema>;

export const CapabilityGraphSchema = z.object({
  capabilities: z.array(CapabilitySchema).default([]),
  edges: z.array(z.object({
    from: z.string(),
    to: z.string(),
    type: z.enum(["requires", "enhances", "alternative"]).default("requires"),
  })).default([]),
});

export type CapabilityGraph = z.infer<typeof CapabilityGraphSchema>;

export const ActionLogEntrySchema = z.object({
  id: z.string(),
  graphId: z.string(),
  taskId: z.string().optional(),
  timestamp: z.number(),
  action: z.string(),
  tool: z.string().optional(),
  skill: z.string().optional(),
  input: z.unknown().optional(),
  output: z.unknown().optional(),
  status: z.enum(["started", "completed", "failed", "retrying"]),
  observation: ObservationSchema.optional(),
  validation: ValidationResultSchema.optional(),
  recovery: RecoveryActionSchema.optional(),
  duration: z.number().optional(),
  metadata: z.record(z.unknown()).default({}),
});

export type ActionLogEntry = z.infer<typeof ActionLogEntrySchema>;

export const ActionLogSchema = z.object({
  graphId: z.string(),
  entries: z.array(ActionLogEntrySchema).default([]),
  startedAt: z.number(),
  updatedAt: z.number(),
});

export type ActionLog = z.infer<typeof ActionLogSchema>;

export const PermissionPolicySchema = z.object({
  tool: z.string(),
  riskLevel: RiskLevelSchema,
  requiresConfirmation: z.boolean(),
  allowedContexts: z.array(z.string()).default([]),
  deniedContexts: z.array(z.string()).default([]),
  maxRetries: z.number().int().default(3),
  timeout: z.number().int().default(30000),
});

export type PermissionPolicy = z.infer<typeof PermissionPolicySchema>;

export const PermissionDecisionSchema = z.object({
  requestId: z.string(),
  tool: z.string(),
  decision: z.enum(["allow-once", "always", "deny"]),
  timestamp: z.number(),
  context: z.string().optional(),
});

export type PermissionDecision = z.infer<typeof PermissionDecisionSchema>;

export const RyzenConfigSchema = z.object({
  maxConcurrentTasks: z.number().int().default(3),
  defaultMaxRetries: z.number().int().default(3),
  checkpointInterval: z.number().int().default(5),
  observationTimeout: z.number().int().default(5000),
  validationTimeout: z.number().int().default(3000),
  recoveryMaxAttempts: z.number().int().default(3),
  escalationThreshold: z.number().default(2),
  memory: z.object({
    taskTtl: z.number().int().default(3600000),
    projectTtl: z.number().int().default(86400000),
    userTtl: z.number().int().default(2592000000),
    workflowMaxEntries: z.number().int().default(100),
    skillMaxEntries: z.number().int().default(50),
  }).default({}),
  security: z.object({
    defaultRiskLevel: RiskLevelSchema.default("medium"),
    requireConfirmationFor: z.array(RiskLevelSchema).default(["high", "critical"]),
    sandboxMode: z.boolean().default(false),
    allowedDomains: z.array(z.string()).default([]),
    blockedDomains: z.array(z.string()).default([]),
  }).default({}),
  performance: z.object({
    enableBatching: z.boolean().default(true),
    batchSize: z.number().int().default(100),
    enableCaching: z.boolean().default(true),
    cacheTtl: z.number().int().default(300000),
    cpuOptimization: z.boolean().default(true),
  }).default({}),
});

export type RyzenConfig = z.infer<typeof RyzenConfigSchema>;

export interface RyzenContext {
  goal: Goal;
  graph: TaskGraph;
  state: TaskState;
  registry: SkillRegistry;
  capabilityGraph: CapabilityGraph;
  config: RyzenConfig;
  actionLog: ActionLog;
}

export interface ToolExecutor {
  execute(skill: string, action: string, inputs: Record<string, unknown>): Promise<{ success: boolean; output?: unknown; error?: string }>;
}

export type { Goal as RyzenGoal, TaskNode as RyzenTaskNode, TaskGraph as RyzenTaskGraph, Skill as RyzenSkill, SkillRegistry as RyzenSkillRegistry, Observation as RyzenObservation, ValidationResult as RyzenValidationResult, RecoveryAction as RyzenRecoveryAction, Checkpoint as RyzenCheckpoint, TaskState as RyzenTaskState, Capability as RyzenCapability, CapabilityGraph as RyzenCapabilityGraph, ActionLogEntry as RyzenActionLogEntry, ActionLog as RyzenActionLog, PermissionPolicy as RyzenPermissionPolicy, PermissionDecision as RyzenPermissionDecision, RyzenConfig as RyzenConfigType, RyzenContext as RyzenContextType };