import { AgentSession, AgentGoal, AgentPlan, PlanStep, AgentState, ToolCall, ToolResult, Observation, VerificationResult, RepairAction, AgentCheckpoint, AgentCapabilities, DEFAULT_CAPABILITIES } from "./types";
import { toolRegistry } from "../tools";
import type { ToolCall as ToolCallType, ToolResult as ToolResultType, ToolName, ToolContext, AgentCapabilities as AgentCapabilitiesType } from "./types";

export interface AgentRuntimeConfig {
  projectRoot: string;
  userId: string;
  accountTier: "student" | "developer" | "team" | "enterprise";
  permissions: Record<string, "allow" | "deny" | "ask">;
  onStateChange?: (state: AgentState, session: AgentSession) => void;
  onStepComplete?: (step: PlanStep, result: ToolResultType) => void;
  onObservation?: (observation: Observation) => void;
  onVerification?: (verification: VerificationResult) => void;
  onRepair?: (repair: RepairAction) => void;
  onError?: (error: Error, session: AgentSession) => void;
}

export class FrogdeAgent {
  private session: AgentSession;
  private config: AgentRuntimeConfig;
  private capabilities: AgentCapabilitiesType;
  private abortController: AbortController | null = null;
  private isRunning = false;

  constructor(config: AgentRuntimeConfig) {
    this.config = config;
    this.capabilities = DEFAULT_CAPABILITIES[config.accountTier] || DEFAULT_CAPABILITIES.student;

    this.session = {
      id: `session_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      userId: config.userId,
      projectRoot: config.projectRoot,
      goal: { id: "", description: "", priority: "normal", createdAt: 0, updatedAt: 0 },
      plan: null,
      state: "idle",
      observations: [],
      verifications: [],
      repairs: [],
      toolCalls: [],
      toolResults: [],
      startedAt: Date.now(),
      updatedAt: Date.now(),
      checkpoints: [],
    };
  }

  getSession(): AgentSession {
    return { ...this.session };
  }

  getState(): AgentState {
    return this.session.state;
  }

  async setGoal(goal: AgentGoal): Promise<void> {
    this.session.goal = { ...goal, id: goal.id || `goal_${Date.now()}`, createdAt: Date.now(), updatedAt: Date.now() };
    this.session.state = "planning";
    this.config.onStateChange?.("planning", this.session);
    await this.plan();
  }

  async plan(): Promise<void> {
    if (!this.session.goal) throw new Error("No goal set");

    this.session.state = "planning";
    this.config.onStateChange?.("planning", this.session);

    const plan = await this.generatePlan(this.session.goal);
    this.session.plan = plan;
    this.session.updatedAt = Date.now();
    this.config.onStateChange?.("planning", this.session);
  }

  private async generatePlan(goal: AgentGoal): Promise<AgentPlan> {
    const steps = await this.decomposeGoal(goal);
    return {
      id: `plan_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      goalId: goal.id,
      steps,
      status: "active",
      currentStepIndex: 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  }

  private async decomposeGoal(goal: AgentGoal): Promise<PlanStep[]> {
    const prompt = this.buildPlanningPrompt(goal);
    const availableTools = toolRegistry.getAvailableTools(this.capabilities);

    const planSteps: PlanStep[] = this.parsePlanFromPrompt(prompt, availableTools);

    return planSteps.map((step, index) => ({
      ...step,
      id: `step_${Date.now()}_${index}_${Math.random().toString(36).slice(2)}`,
      status: "pending",
      retryCount: 0,
      maxRetries: this.capabilities.maxRetriesPerStep,
    }));
  }

  private buildPlanningPrompt(goal: AgentGoal): string {
    const availableTools = toolRegistry.getAvailableTools(this.capabilities);
    const toolDescriptions = availableTools.map((name) => {
      const tool = toolRegistry.get(name);
      return tool ? `- ${name}: ${tool.description}` : `- ${name}: (no description)`;
    }).join("\n");

    return `
You are FROGDE, an autonomous software development agent. Create a step-by-step plan to achieve the following goal:

GOAL: ${goal.description}
PRIORITY: ${goal.priority}
CONSTRAINTS: ${goal.constraints?.join(", ") || "none"}
SUCCESS CRITERIA: ${goal.successCriteria?.join(", ") || "Goal completed successfully"}

AVAILABLE TOOLS:
${toolDescriptions}

Create a detailed plan with specific steps. Each step should specify:
1. Tool to use
2. Arguments for the tool
3. Expected outcome
4. Verification criteria

Output as JSON array of steps.
    `.trim();
  }

  private parsePlanFromPrompt(prompt: string, availableTools: string[]): PlanStep[] {
    const steps: PlanStep[] = [];

    if (prompt.includes("website") || prompt.includes("web app")) {
      steps.push(
        { id: "", description: "Analyze project requirements and create project structure", tool: "files.list", arguments: { path: "", recursive: true }, expectedOutcome: "Understand existing project structure", verificationCriteria: "Project structure understood" },
        { id: "", description: "Create project specification", tool: "files.write", arguments: { path: "SPEC.md", content: "# Project Specification\n\nCreated by FROGDE" }, expectedOutcome: "SPEC.md created", verificationCriteria: "SPEC.md exists" },
        { id: "", description: "Initialize project with package.json", tool: "files.write", arguments: { path: "package.json", content: JSON.stringify({ name: "project", version: "1.0.0", scripts: { dev: "vite", build: "vite build" }, dependencies: { react: "^18", "react-dom": "^18" }, devDependencies: { vite: "^5", typescript: "^5" } }, null, 2) }, expectedOutcome: "package.json created", verificationCriteria: "package.json exists" },
        { id: "", description: "Install dependencies", tool: "terminal.run", arguments: { command: "npm install" }, expectedOutcome: "Dependencies installed", verificationCriteria: "node_modules exists" },
        { id: "", description: "Create main application files", tool: "files.write", arguments: { path: "src/main.tsx", content: "import React from 'react'\nimport ReactDOM from 'react-dom/client'\nimport App from './App'\nReactDOM.createRoot(document.getElementById('root')!).render(<App />)" }, expectedOutcome: "main.tsx created" },
        { id: "", description: "Create App component", tool: "files.write", arguments: { path: "src/App.tsx", content: "export default function App() { return <h1>Hello from FROGDE</h1> }" }, expectedOutcome: "App.tsx created" },
        { id: "", description: "Create index.html", tool: "files.write", arguments: { path: "index.html", content: "<!DOCTYPE html><html><head><title>FROGDE Project</title></head><body><div id='root'></div><script type='module' src='/src/main.tsx'></script></body></html>" }, expectedOutcome: "index.html created" },
        { id: "", description: "Build project", tool: "terminal.run", arguments: { command: "npm run build" }, expectedOutcome: "Build successful" },
      );
    } else {
      steps.push(
        { id: "", description: "Analyze goal and determine approach", tool: "files.list", arguments: { path: "", recursive: true }, expectedOutcome: "Project structure analyzed", verificationCriteria: "Understanding of project" },
      );
    }

    return steps.slice(0, this.capabilities.maxStepsPerPlan);
  }

  async execute(): Promise<void> {
    if (!this.session.plan) throw new Error("No plan to execute");
    if (this.isRunning) throw new Error("Agent already running");

    this.isRunning = true;
    this.abortController = new AbortController();
    this.session.state = "executing";
    this.config.onStateChange?.("executing", this.session);

    try {
      while (this.session.plan && this.session.plan.currentStepIndex < this.session.plan.steps.length) {
        if (this.abortController?.signal.aborted) break;

        const step = this.session.plan.steps[this.session.plan.currentStepIndex];
        step.status = "running";
        step.startedAt = Date.now();
        this.session.updatedAt = Date.now();

        await this.executeStep(step);

        if (this.abortController?.signal.aborted) break;

        await this.observe(step);
        await this.verify(step);

        if (this.abortController?.signal.aborted) break;

        if (step.status === "failed") {
          await this.repair(step);
          if (step.status === "failed") {
            this.session.state = "failed";
            this.config.onStateChange?.("failed", this.session);
            break;
          }
        }

        this.session.plan.currentStepIndex++;
        this.session.plan.updatedAt = Date.now();
        this.createCheckpoint();
      }

      if (this.session.plan && this.session.plan.currentStepIndex >= this.session.plan.steps.length) {
        this.session.plan.status = "completed";
        this.session.state = "completed";
        this.session.completedAt = Date.now();
      }
    } catch (error) {
      this.session.state = "failed";
      this.session.error = error instanceof Error ? error.message : String(error);
      this.config.onError?.(error instanceof Error ? error : new Error(String(error)), this.session);
    } finally {
      this.isRunning = false;
      this.session.updatedAt = Date.now();
      this.config.onStateChange?.(this.session.state, this.session);
    }
  }

  private async executeStep(step: PlanStep): Promise<void> {
    const toolContext: ToolContext = {
      projectRoot: this.config.projectRoot,
      sessionId: this.session.id,
      userId: this.config.userId,
      accountTier: this.config.accountTier,
      permissions: this.config.permissions,
      getFileContent: async (path: string) => {
        const { readFile } = await import("node:fs/promises");
        return readFile(require("node:path").join(this.config.projectRoot, path), "utf-8");
      },
      writeFileContent: async (path: string, content: string) => {
        const { writeFile, mkdir } = await import("node:fs/promises");
        const { dirname } = await import("node:path");
        await mkdir(require("node:path").dirname(require("node:path").join(this.config.projectRoot, path)), { recursive: true });
        await writeFile(require("node:path").join(this.config.projectRoot, path), content);
      },
      listFiles: async (path: string) => {
        const { readdir } = await import("node:fs/promises");
        return readdir(require("node:path").join(this.config.projectRoot, path));
      },
      runTerminal: async (cmd: string, cwd?: string) => {
        const { execAsync } = await import("../tools/terminal");
        return execAsync(cmd, { cwd: cwd || this.config.projectRoot });
      },
    };

    const toolCall: ToolCallType = {
      id: `call_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      tool: step.tool,
      arguments: step.arguments,
      timestamp: Date.now(),
    };

    this.session.toolCalls.push(toolCall);

    const result = await toolRegistry.execute(step.tool, step.arguments, toolContext);
    result.callId = toolCall.id;

    this.session.toolResults.push(result);
    step.result = result;
    step.completedAt = Date.now();
    step.status = result.success ? "completed" : "failed";

    this.config.onStepComplete?.(step, result);
  }

  private async observe(step: PlanStep): Promise<void> {
    if (!step.result) return;

    const observation: Observation = {
      id: `obs_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      stepId: step.id,
      toolResult: step.result,
      matchesExpected: step.result.success,
      deviations: step.result.success ? [] : [step.result.error || "Tool execution failed"],
      timestamp: Date.now(),
      analysis: step.result.success ? "Step completed successfully" : `Step failed: ${step.result.error}`,
    };

    this.session.observations.push(observation);
    this.config.onObservation?.(observation);
  }

  private async verify(step: PlanStep): Promise<void> {
    if (!step.result) return;

    let passed = step.result.success;
    const issues: string[] = [];
    const evidence: string[] = [];

    if (step.verificationCriteria && step.result) {
      if (!step.result.success) {
        passed = false;
        issues.push(`Step failed: ${step.result.error}`);
      } else {
        evidence.push("Tool executed successfully");
      }
    }

    const verification: VerificationResult = {
      stepId: step.id,
      passed,
      evidence,
      issues,
      confidence: passed ? 0.9 : 0.1,
    };

    this.session.verifications.push(verification);
    this.config.onVerification?.(verification);

    if (!passed) {
      step.status = "failed";
    }
  }

  private async repair(step: PlanStep): Promise<void> {
    if (step.retryCount >= step.maxRetries) {
      const repair: RepairAction = {
        id: `repair_${Date.now()}`,
        failedStepId: step.id,
        action: "escalate",
        description: `Max retries (${step.maxRetries}) exceeded for step ${step.id}`,
      };
      this.session.repairs.push(repair);
      this.config.onRepair?.(repair);
      return;
    }

    const repair: RepairAction = {
      id: `repair_${Date.now()}`,
      failedStepId: step.id,
      action: "retry",
      description: `Retrying step ${step.id} (attempt ${step.retryCount + 1}/${step.maxRetries})`,
    };

    this.session.repairs.push(repair);
    this.config.onRepair?.(repair);

    step.retryCount++;
    step.status = "pending";
    await this.executeStep(step);
    await this.observe(step);
    await this.verify(step);
  }

  private createCheckpoint(): void {
    const checkpoint: AgentCheckpoint = {
      id: `checkpoint_${Date.now()}`,
      sessionId: this.session.id,
      stepIndex: this.session.plan?.currentStepIndex || 0,
      stateSnapshot: {
        state: this.session.state,
        plan: this.session.plan ? { ...this.session.plan } : null,
        observations: [...this.session.observations],
        verifications: [...this.session.verifications],
        toolCalls: [...this.session.toolCalls],
        toolResults: [...this.session.toolResults],
      },
      createdAt: Date.now(),
    };

    this.session.checkpoints.push(checkpoint);
  }

  pause(): void {
    this.abortController?.abort();
    this.session.state = "paused";
    this.config.onStateChange?.("paused", this.session);
  }

  resume(): void {
    if (this.session.state === "paused") {
      this.abortController = new AbortController();
      this.execute();
    }
  }

  stop(): void {
    this.abortController?.abort();
    this.session.state = "failed";
    this.session.error = "Stopped by user";
    this.config.onStateChange?.("failed", this.session);
    this.isRunning = false;
  }

  getCapabilities(): AgentCapabilitiesType {
    return this.capabilities;
  }

  getAvailableTools(): string[] {
    return toolRegistry.getAvailableTools(this.capabilities);
  }
}

export function createAgent(config: AgentRuntimeConfig): FrogdeAgent {
  return new FrogdeAgent(config);
}