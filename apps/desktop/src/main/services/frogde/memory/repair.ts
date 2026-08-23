import { ToolResult, PlanStep, RepairAction } from "../agent/types";
import { toolRegistry } from "../tools";

export interface RepairStrategy {
  name: string;
  description: string;
  applicableErrors: string[];
  apply: (step: PlanStep, error: string, context: RepairContext) => Promise<RepairAction>;
}

export interface RepairContext {
  projectRoot: string;
  step: PlanStep;
  error: string;
  toolResult: any;
  attempt: number;
  maxRetries: number;
  sessionData: {
    previousSteps: any[];
    observations: any[];
    verifications: any[];
  };
}

export interface DiagnosisResult {
  rootCause: string;
  category: "syntax" | "runtime" | "dependency" | "configuration" | "permission" | "network" | "logic" | "unknown";
  severity: "low" | "medium" | "high" | "critical";
  suggestedFixes: SuggestedFix[];
}

export interface SuggestedFix {
  type: "retry" | "modify_args" | "alternative_tool" | "add_step" | "modify_code" | "install_dependency" | "fix_config" | "permission" | "escalate";
  description: string;
  confidence: number;
  action?: RepairAction;
  codeChanges?: CodeChange[];
}

export interface CodeChange {
  file: string;
  type: "add" | "modify" | "delete";
  content?: string;
  line?: number;
  description: string;
}

export class SelfRepairEngine {
  private strategies: Map<string, RepairStrategy> = new Map();
  private diagnosisCache: Map<string, DiagnosisResult> = new Map();

  constructor() {
    this.registerDefaultStrategies();
  }

  private registerDefaultStrategies(): void {
    this.registerStrategy({
      name: "syntax_error",
      description: "Fix syntax errors in code",
      applicableErrors: ["SyntaxError", "Unexpected token", "Expected", "Unexpected end of input", "unterminated"],
      apply: async (step, error, context) => {
        const diagnosis = await this.diagnose(error, context);
        if (diagnosis.category === "syntax") {
          return {
            id: `repair_${Date.now()}`,
            failedStepId: step.id,
            action: "modify_code",
            description: `Fix syntax error: ${diagnosis.rootCause}`,
            newArguments: { ...step.arguments },
          };
        }
        return { id: `repair_${Date.now()}`, failedStepId: step.id, action: "retry", description: "Retry with syntax fix" };
      },
    });

    this.registerStrategy({
      name: "dependency_missing",
      description: "Handle missing dependencies",
      applicableErrors: ["Cannot find module", "Module not found", "ENOENT", "Missing dependency", "Package not found"],
      apply: async (step, error, context) => {
        return {
          id: `repair_${Date.now()}`,
          failedStepId: step.id,
          action: "install_dependency",
          description: "Install missing dependencies",
          newArguments: { ...step.arguments, command: "npm install" },
        };
      },
    });

    this.registerStrategy({
      name: "permission_denied",
      description: "Handle permission errors",
      applicableErrors: ["EACCES", "EPERM", "Permission denied", "Access denied", "Unauthorized", "Forbidden"],
      apply: async (step, error, context) => {
        return {
          id: `repair_${Date.now()}`,
          failedStepId: step.id,
          action: "permission",
          description: "Request permission or run with elevated privileges",
        };
      },
    });

    this.registerStrategy({
      name: "network_timeout",
      description: "Handle network timeouts",
      applicableErrors: ["timeout", "ETIMEDOUT", "ECONNREFUSED", "ENOTFOUND", "network error", "connection refused"],
      apply: async (step, error, context) => {
        return {
          id: `repair_${Date.now()}`,
          failedStepId: step.id,
          action: "retry",
          description: "Retry with longer timeout",
          newArguments: { ...step.arguments, timeout: (step.arguments.timeout || 30000) * 2 },
        };
      },
    });

    this.registerStrategy({
      name: "command_not_found",
      description: "Handle missing commands",
      applicableErrors: ["command not found", "ENOENT: command", "not recognized as an internal command"],
      apply: async (step, error, context) => {
        return {
          id: `repair_${Date.now()}`,
          failedStepId: step.id,
          action: "install_dependency",
          description: "Install required CLI tool",
        };
      },
    });

    this.registerStrategy({
      name: "file_not_found",
      description: "Handle missing files",
      applicableErrors: ["ENOENT: no such file", "File not found", "does not exist", "Cannot read file"],
      apply: async (step, error, context) => {
        return {
          id: `repair_${Date.now()}`,
          failedStepId: step.id,
          action: "modify_args",
          description: "Adjust file path or create missing file",
        };
      },
    });

    this.registerStrategy({
      name: "build_failure",
      description: "Handle build failures",
      applicableErrors: ["build failed", "compilation failed", "TypeScript error", "ESLint error", "build error"],
      apply: async (step, error, context) => {
        return {
          id: `repair_${Date.now()}`,
          failedStepId: step.id,
          action: "add_step",
          description: "Add type-checking and linting steps before build",
          newArguments: { ...step.arguments, command: "npm run build 2>&1 | head -50" },
        };
      },
    });

    this.registerStrategy({
      name: "test_failure",
      description: "Handle test failures",
      applicableErrors: ["test failed", "assertion failed", "expect", "Test failed", "FAIL"],
      apply: async (step, error, context) => {
        return {
          id: `repair_${Date.now()}`,
          failedStepId: step.id,
          action: "debug",
          description: "Run tests in verbose mode to diagnose",
          newArguments: { ...step.arguments, command: step.arguments.command?.replace("test", "test --reporter=verbose") || "npm test -- --reporter=verbose" },
        };
      },
    });

    this.registerStrategy({
      name: "git_conflict",
      description: "Handle git conflicts",
      applicableErrors: ["conflict", "merge conflict", "CONFLICT", "unmerged"],
      apply: async (step, error, context) => {
        return {
          id: `repair_${Date.now()}`,
          failedStepId: step.id,
          action: "add_step",
          description: "Resolve merge conflicts before proceeding",
          newArguments: { ...step.arguments, command: "git status" },
        };
      },
    });
  }

  registerStrategy(strategy: RepairStrategy): void {
    this.strategies.set(strategy.name, strategy);
  }

  async diagnose(error: string, context: RepairContext): Promise<DiagnosisResult> {
    const cacheKey = createHash("sha256").update(error).digest("hex").slice(0, 16);
    if (this.diagnosisCache.has(cacheKey)) {
      return this.diagnosisCache.get(cacheKey)!;
    }

    const result = this.analyzeError(error, context);
    this.diagnosisCache.set(cacheKey, result);
    return result;
  }

  private analyzeError(error: string, context: RepairContext): DiagnosisResult {
    const errorLower = error.toLowerCase();
    const applicableStrategies: string[] = [];

    for (const [name, strategy] of this.strategies.entries()) {
      for (const pattern of strategy.applicableErrors) {
        if (errorLower.includes(pattern.toLowerCase())) {
          applicableStrategies.push(name);
        }
      }
    }

    let category: DiagnosisResult["category"] = "unknown";
    let severity: DiagnosisResult["severity"] = "medium";

    if (applicableStrategies.includes("syntax_error")) { category = "syntax"; severity = "high"; }
    else if (applicableStrategies.includes("dependency_missing")) { category = "dependency"; severity = "high"; }
    else if (applicableStrategies.includes("permission_denied")) { category = "permission"; severity = "high"; }
    else if (applicableStrategies.includes("network_timeout")) { category = "network"; severity = "medium"; }
    else if (applicableStrategies.includes("command_not_found")) { category = "configuration"; severity = "high"; }
    else if (applicableStrategies.includes("file_not_found")) { category = "configuration"; severity = "medium"; }
    else if (applicableStrategies.includes("build_failure")) { category = "configuration"; severity = "high"; }
    else if (applicableStrategies.includes("test_failure")) { category = "runtime"; severity = "medium"; }
    else if (applicableStrategies.includes("git_conflict")) { category = "configuration"; severity = "medium"; }

    const suggestedFixes: SuggestedFix[] = [];

    for (const strategyName of applicableStrategies) {
      const strategy = this.strategies.get(strategyName);
      if (strategy) {
        suggestedFixes.push({
          type: strategy.applicableErrors[0].includes("retry") ? "retry" : "modify_args",
          description: strategy.description,
          confidence: 0.8,
        });
      }
    }

    if (suggestedFixes.length === 0) {
      suggestedFixes.push({
        type: "retry",
        description: "Retry with modified parameters",
        confidence: 0.3,
      });
    }

    return {
      rootCause: applicableStrategies[0] || "Unknown error",
      category,
      severity,
      suggestedFixes,
    };
  }

  async applyRepair(step: PlanStep, error: string, context: RepairContext): Promise<RepairAction> {
    const diagnosis = await this.diagnose(error, context);

    for (const fix of diagnosis.suggestedFixes) {
      if (fix.confidence > 0.5) {
        return {
          id: `repair_${Date.now()}`,
          failedStepId: step.id,
          action: fix.type as RepairAction["action"],
          description: fix.description,
          newArguments: fix.action?.newArguments,
          alternativeTool: fix.action?.alternativeTool,
        };
      }
    }

    return {
      id: `repair_${Date.now()}`,
      failedStepId: step.id,
      action: "retry",
      description: "Retry with default strategy",
    };
  }

  async attemptAutoFix(step: PlanStep, error: string, context: RepairContext): Promise<{ success: boolean; changes: CodeChange[] }> {
    const diagnosis = await this.diagnose(error, context);
    const changes: CodeChange[] = [];

    for (const fix of diagnosis.suggestedFixes) {
      if (fix.codeChanges) {
        for (const change of fix.codeChanges) {
          changes.push(change);
        }
      }
    }

    return { success: changes.length > 0, changes };
  }
}

export class DeltaReasoningEngine {
  private projectRoot: string;

  constructor(projectRoot: string) {
    this.projectRoot = projectRoot;
  }

  async analyzeChange(request: string, context: { files: string[]; currentState: any }): Promise<DeltaPlan> {
    const affectedFiles = await this.identifyAffectedFiles(request, context.files);
    const changes = await this.planChanges(request, affectedFiles, context.currentState);

    return {
      affectedFiles,
      changes,
      reasoning: `Identified ${affectedFiles.length} files to modify based on: ${request}`,
      riskLevel: this.assessRisk(changes),
      estimatedDuration: this.estimateDuration(changes),
    };
  }

  private async identifyAffectedFiles(request: string, allFiles: string[]): Promise<string[]> {
    const requestLower = request.toLowerCase();
    const affected: string[] = [];

    const keywords: Record<string, string[]> = {
      sidebar: ["sidebar", "layout", "navigation", "drawer", "aside"],
      header: ["header", "navbar", "topbar", "top-bar"],
      footer: ["footer", "bottom"],
      auth: ["auth", "login", "signin", "signup", "register", "password"],
      api: ["api", "endpoint", "route", "controller", "handler"],
      database: ["database", "model", "schema", "migration", "entity"],
      ui: ["component", "button", "form", "input", "modal", "dialog", "card"],
      styling: ["style", "css", "tailwind", "class", "className", "theme"],
      routing: ["route", "router", "path", "redirect", "navigate"],
      state: ["state", "store", "context", "reducer", "dispatch", "action"],
      auth: ["auth", "login", "token", "session", "user", "permission"],
    };

    const requestLower = request.toLowerCase();
    for (const [category, keywords] of Object.entries(keywords)) {
      for (const keyword of keywords) {
        if (requestLower.includes(keyword)) {
          // Find files related to this category
          // In a real implementation, this would use the project world model
        }
      }
    }

    return affected;
  }

  private async planChanges(request: string, affectedFiles: string[], currentState: any): Promise<PlannedChange[]> {
    const changes: PlannedChange[] = [];

    for (const file of affectedFiles) {
      changes.push({
        file,
        type: "modify",
        description: `Modify ${file} based on: ${request}`,
        priority: "high",
      });
    }

    return changes;
  }

  private assessRisk(changes: PlannedChange[]): "low" | "medium" | "high" {
    if (changes.length > 10) return "high";
    if (changes.length > 5) return "medium";
    return "low";
  }

  private estimateDuration(changes: PlannedChange[]): number {
    return changes.length * 5000; // 5 seconds per file estimate
  }
}

export interface DeltaPlan {
  affectedFiles: string[];
  changes: PlannedChange[];
  reasoning: string;
  riskLevel: "low" | "medium" | "high";
  estimatedDuration: number;
}

export interface PlannedChange {
  file: string;
  type: "add" | "modify" | "delete";
  description: string;
  priority: "low" | "medium" | "high";
  estimatedLines?: number;
}

export function createSelfRepairEngine(): SelfRepairEngine {
  return new SelfRepairEngine();
}

export function createDeltaReasoningEngine(projectRoot: string): DeltaReasoningEngine {
  return new DeltaReasoningEngine(projectRoot);
}