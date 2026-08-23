export type ToolName =
  | "files.read"
  | "files.write"
  | "files.delete"
  | "files.list"
  | "files.search"
  | "terminal.run"
  | "terminal.read"
  | "terminal.kill"
  | "browser.open"
  | "browser.navigate"
  | "browser.click"
  | "browser.type"
  | "browser.scroll"
  | "browser.extract"
  | "browser.screenshot"
  | "browser.wait"
  | "browser.close"
  | "github.getRepo"
  | "github.listFiles"
  | "github.readFile"
  | "github.createBranch"
  | "github.commit"
  | "github.push"
  | "github.createPR"
  | "github.getIssues"
  | "github.createIssue"
  | "github.updateIssue"
  | "github.getPR"
  | "github.mergePR"
  | "deploy.build"
  | "deploy.deploy"
  | "deploy.status"
  | "deploy.logs"
  | "system.exec"
  | "system.openApp"
  | "system.switchApp"
  | "system.click"
  | "system.type"
  | "system.scroll"
  | "system.keypress"
  | "system.screenshot"
  | "system.accessibilityTree";

export interface ToolCall {
  id: string;
  tool: ToolName;
  arguments: Record<string, unknown>;
  timestamp: number;
}

export interface ToolResult {
  callId: string;
  success: boolean;
  data?: unknown;
  error?: string;
  durationMs: number;
  metadata?: Record<string, unknown>;
}

export interface ToolDefinition {
  name: ToolName;
  description: string;
  schema: {
    type: "object";
    properties: Record<string, { type: string; description: string; enum?: string[] }>;
    required: string[];
  };
  execute: (args: Record<string, unknown>, context: ToolContext) => Promise<ToolResult>;
  requiredPermissions?: string[];
  category: "files" | "terminal" | "browser" | "github" | "deploy" | "system" | "computer";
}

export interface ToolContext {
  projectRoot: string;
  sessionId: string;
  userId: string;
  accountTier: "student" | "developer" | "team" | "enterprise";
  permissions: Record<string, "allow" | "deny" | "ask">;
  getFileContent: (path: string) => Promise<string>;
  writeFileContent: (path: string, content: string) => Promise<void>;
  listFiles: (path: string) => Promise<string[]>;
  runTerminal: (cmd: string, cwd?: string) => Promise<{ stdout: string; stderr: string; code: number }>;
}

export type AgentState = "idle" | "planning" | "executing" | "observing" | "verifying" | "repairing" | "completed" | "failed" | "paused";

export interface AgentGoal {
  id: string;
  description: string;
  priority: "low" | "normal" | "high" | "critical";
  constraints?: string[];
  successCriteria?: string[];
  metadata?: Record<string, unknown>;
  createdAt: number;
  updatedAt: number;
}

export interface PlanStep {
  id: string;
  description: string;
  tool: ToolName;
  arguments: Record<string, unknown>;
  expectedOutcome: string;
  verificationCriteria?: string;
  dependencies?: string[];
  status: "pending" | "running" | "completed" | "failed" | "skipped";
  result?: ToolResult;
  startedAt?: number;
  completedAt?: number;
  retryCount: number;
  maxRetries: number;
}

export interface AgentPlan {
  id: string;
  goalId: string;
  steps: PlanStep[];
  status: "draft" | "active" | "completed" | "failed" | "cancelled";
  currentStepIndex: number;
  createdAt: number;
  updatedAt: number;
  metadata?: Record<string, unknown>;
}

export interface Observation {
  id: string;
  stepId: string;
  toolResult: ToolResult;
  matchesExpected: boolean;
  deviations?: string[];
  timestamp: number;
  analysis?: string;
}

export interface VerificationResult {
  stepId: string;
  passed: boolean;
  evidence: string[];
  issues: string[];
  suggestedFix?: string;
  confidence: number;
}

export interface RepairAction {
  id: string;
  failedStepId: string;
  action: "retry" | "alternative_tool" | "modify_args" | "skip" | "escalate";
  description: string;
  newArguments?: Record<string, unknown>;
  alternativeTool?: ToolName;
}

export interface AgentSession {
  id: string;
  userId: string;
  projectRoot: string;
  goal: AgentGoal;
  plan: AgentPlan | null;
  state: AgentState;
  observations: Observation[];
  verifications: VerificationResult[];
  repairs: RepairAction[];
  toolCalls: ToolCall[];
  toolResults: ToolResult[];
  startedAt: number;
  updatedAt: number;
  completedAt?: number;
  error?: string;
  checkpoints: AgentCheckpoint[];
}

export interface AgentCheckpoint {
  id: string;
  sessionId: string;
  stepIndex: number;
  stateSnapshot: Partial<AgentSession>;
  createdAt: number;
  label?: string;
}

export interface AgentCapabilities {
  canUseBrowser: boolean;
  canUseComputer: boolean;
  canUseGitHub: boolean;
  canDeploy: boolean;
  canRunLongTasks: boolean;
  canAutonomousWorkflows: boolean;
  maxConcurrentSteps: number;
  maxStepsPerPlan: number;
  maxRetriesPerStep: number;
}

export const DEFAULT_CAPABILITIES: Record<string, AgentCapabilities> = {
  student: {
    canUseBrowser: false,
    canUseComputer: false,
    canUseGitHub: false,
    canDeploy: false,
    canRunLongTasks: false,
    canAutonomousWorkflows: false,
    maxConcurrentSteps: 1,
    maxStepsPerPlan: 10,
    maxRetriesPerStep: 1,
  },
  developer: {
    canUseBrowser: true,
    canUseComputer: true,
    canUseGitHub: true,
    canDeploy: true,
    canRunLongTasks: true,
    canAutonomousWorkflows: true,
    maxConcurrentSteps: 3,
    maxStepsPerPlan: 50,
    maxRetriesPerStep: 3,
  },
  team: {
    canUseBrowser: true,
    canUseComputer: true,
    canUseGitHub: true,
    canDeploy: true,
    canRunLongTasks: true,
    canAutonomousWorkflows: true,
    maxConcurrentSteps: 5,
    maxStepsPerPlan: 100,
    maxRetriesPerStep: 5,
  },
  enterprise: {
    canUseBrowser: true,
    canUseComputer: true,
    canUseGitHub: true,
    canDeploy: true,
    canRunLongTasks: true,
    canAutonomousWorkflows: true,
    maxConcurrentSteps: 10,
    maxStepsPerPlan: 200,
    maxRetriesPerStep: 10,
  },
};