export { FrogdeAgent, createAgent, AgentRuntimeConfig, AgentSession, AgentGoal, AgentPlan, PlanStep, AgentState, ToolCall, ToolResult, Observation, VerificationResult, RepairAction, AgentCheckpoint, AgentCapabilities, DEFAULT_CAPABILITIES } from "./agent/runtime";
export * from "./agent/types";

export { toolRegistry } from "./tools";
export * from "./tools/registry";
export * from "./tools/files";
export * from "./tools/terminal";
export * from "./tools/git";
export * from "./tools/deploy";
export * from "./tools/browser";
export * from "./tools/system";

export { SkillRegistry, skillRegistry, Skill, SkillName, SkillContext, ProjectAnalysis, SkillMatch, SkillContext as SkillContextType } from "./skills/registry";
export { CapabilityRouter, capabilityRouter, CapabilityGraph, ExecutionPlan, ExecutionStep } from "./skills/router";

export { AutonomousDevelopment, createAutonomousDevelopment } from "./autonomous";
export * from "./autonomous";

export { AutonomousTesting, createAutonomousTesting } from "./testing";
export * from "./testing";

export { WorldModelBuilder, createWorldModel, ProjectWorldModel, FileStructure, FileInfo, ArchitectureInfo, ComponentInfo, RouteInfo, DatabaseInfo, EnvironmentInfo, GitInfo } from "./world/model";

export { NeuralCache, ProjectMemoryStore, ProjectMemory, NeuralCacheEntry, WorkflowCacheEntry, ProjectMemoryStore, DecisionRecord, SolutionRecord, PatternRecord, WorkflowCacheEntry, createNeuralCache, createProjectMemory } from "./memory/cache";
export { SelfRepairEngine, DeltaReasoningEngine, SelfRepairEngine as RepairEngine, DeltaReasoningEngine as ReasoningEngine, RepairStrategy, RepairContext, DiagnosisResult, SuggestedFix, CodeChange, SelfRepairEngine as RepairEngineType, DeltaReasoningEngine as ReasoningEngineType, RepairStrategy as RepairStrategyType, RepairContext as RepairContextType, DiagnosisResult as DiagnosisResultType, SuggestedFix as SuggestedFixType, CodeChange as CodeChangeType, DeltaPlan, PlannedChange, createSelfRepairEngine, createDeltaReasoningEngine } from "./memory/repair";

export type {
  ToolDefinition,
  ToolContext,
  ToolResult,
  ToolName,
  ToolCall,
  AgentState,
  AgentGoal,
  PlanStep,
  AgentPlan,
  AgentSession,
  Observation,
  VerificationResult,
  RepairAction,
  AgentCheckpoint,
  AgentCapabilities,
} from "./agent/types";

export type {
  ToolDefinition as ToolDefinitionType,
  ToolContext as ToolContextType,
  ToolResult as ToolResultType,
  ToolName as ToolNameType,
  ToolCall as ToolCallType,
  AgentState as AgentStateType,
  AgentGoal as AgentGoalType,
  PlanStep as PlanStepType,
  AgentPlan as AgentPlanType,
  AgentSession as AgentSessionType,
  Observation as ObservationType,
  VerificationResult as VerificationResultType,
  RepairAction as RepairActionType,
  AgentCheckpoint as AgentCheckpointType,
  AgentCapabilities as AgentCapabilitiesType,
} from "./agent/types";

export type {
  Skill,
  SkillName,
  SkillContext,
  ProjectAnalysis,
  SkillMatch,
  SkillContext as SkillContextType,
} from "./skills/registry";

export type {
  CapabilityGraph,
  ExecutionPlan,
  ExecutionStep,
} from "./skills/router";

export type {
  Task,
  TaskStatus,
  TaskEngineConfig,
} from "./tasks/engine";

export type {
  ProjectWorldModel,
  FileStructure,
  FileInfo,
  ArchitectureInfo,
  ComponentInfo,
  RouteInfo,
  DatabaseInfo,
  EnvironmentInfo,
  GitInfo,
  DependencyInfo,
  FileInfo,
  ArchitectureLayer,
  ModuleInfo,
  DataFlow,
  ComponentProp,
  RouteParam,
  DatabaseSchema,
  TableInfo,
  ColumnInfo,
  IndexInfo,
  ConstraintInfo,
  RelationshipInfo,
  ModelInfo,
  ModelField,
  ModelRelation,
  MigrationInfo,
  EnvVar,
  ConfigFile,
  GitCommit,
} from "./world/model";

export type {
  NeuralCacheEntry,
  WorkflowCacheEntry,
  CachedStep,
  ProjectMemory,
  DecisionRecord,
  SolutionRecord,
  PatternRecord,
  DecisionRecord as DecisionRecordType,
  SolutionRecord as SolutionRecordType,
  PatternRecord as PatternRecordType,
  WorkflowCacheEntry as WorkflowCacheEntryType,
} from "./memory/cache";

export type {
  RepairStrategy,
  RepairContext,
  DiagnosisResult,
  SuggestedFix,
  CodeChange,
  DeltaPlan,
  PlannedChange,
} from "./memory/repair";