import { NeuralCache } from "./memory/cache";
import { ProjectMemoryStore } from "./memory/repair";
import { SelfRepairEngine } from "./memory/repair";
import { DeltaReasoningEngine } from "./memory/repair";
import { WorldModelBuilder } from "./world/model";
import { getSystemInfo, recommendModel } from "../../hardware";
import { localAiService } from "../localAi";
import type { RideSession } from "@ride/contracts";

export interface TestResult {
  id: string;
  name: string;
  status: "pass" | "fail" | "skip" | "error";
  duration: number;
  output: string;
  error?: string;
  file?: string;
  line?: number;
}

export interface TestingCycle {
  id: string;
  projectRoot: string;
  goal: string;
  testResults: TestResult[];
  currentTest: number;
  status: "idle" | "running" | "completed" | "failed";
  startedAt: number;
  completedAt?: number;
  worldModel: ProjectWorldModel;
  neuralCache: NeuralCache;
  projectMemory: ProjectMemoryStore;
  repairEngine: SelfRepairEngine;
  deltaEngine: DeltaReasoningEngine;
}

export interface TestingOptions {
  testCommand?: string;
  testFramework?: "vitest" | "jest" | "pytest" | "none";
  autoFix: boolean;
  maxAutoFixAttempts: number;
  coverage: boolean;
}

export class AutonomousTesting {
  private cycles = new Map<string, TestingCycle>();
  private neuralCaches = new Map<string, NeuralCache>();
  private projectMemories = new Map<string, ProjectMemoryStore>();

  async startCycle(
    projectRoot: string,
    goal: string,
    options: TestingOptions = {}
  ): Promise<TestingCycle> {
    const cycleId = `test_cycle_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const worldModelBuilder = new WorldModelBuilder(projectRoot);
    await worldModelBuilder.analyze();
    await worldModelBuilder.persist();

    const neuralCache = new NeuralCache(projectRoot);
    await neuralCache.initialize();

    const projectMemory = new ProjectMemoryStore(projectRoot);
    await projectMemory.initialize();

    const repairEngine = new SelfRepairEngine();
    const deltaEngine = new DeltaReasoningEngine(projectRoot);

    const worldModel = worldModelBuilder.getModel();

    // Detect test framework
    const testFramework = this.detectTestFramework(worldModel) || options.testFramework || "vitest";

    const cycle: TestingCycle = {
      id: cycleId,
      projectRoot,
      goal,
      testResults: [],
      currentTest: 0,
      status: "running",
      startedAt: Date.now(),
      worldModel,
      neuralCache,
      projectMemory,
      repairEngine,
      deltaEngine,
    };

    this.cycles.set(cycleId, cycle);
    this.neuralCaches.set(projectRoot, neuralCache);
    this.projectMemories.set(projectRoot, projectMemory);

    return cycle;
  }

  getCycle(cycleId: string): TestingCycle | undefined {
    return this.cycles.get(cycleId);
  }

  async executeNextTest(cycle: TestingCycle): Promise<TestingCycle> {
    if (cycle.currentTest >= cycle.testResults.length) {
      cycle.status = "completed";
      cycle.completedAt = Date.now();
      return cycle;
    }

    const test = cycle.testResults[cycle.currentTest];
    test.status = "running";
    cycle.currentTest++;

    try {
      const result = await this.runTest(cycle, test);
      test.status = result.status;
      test.output = result.output;
      test.error = result.error;
      test.duration = result.duration;
      test.file = result.file;
      test.line = result.line;

      // If test failed and auto-fix is enabled, attempt repair
      if (result.status === "fail" && cycle.autoFix && cycle.maxAutoFixAttempts > 0) {
        await this.attemptAutoFix(cycle, test);
      }

      // Record in neural cache
      await cycle.neuralCache.set(`test_${cycle.goal}`, projectRoot, {
        success: result.status === "pass",
        plan: [],
        tools: [],
        result: result.output,
      });

      // Record in project memory
      cycle.projectMemory.addSolution({
        problem: test.name,
        solution: result.output || result.error || "No output",
        tags: ["testing", result.status],
      });
    } catch (err) {
      test.status = "error";
      test.error = err instanceof Error ? err.message : String(err);
      test.output = test.error;
      test.duration = 0;
    }

    return cycle;
  }

  private detectTestFramework(worldModel: ProjectWorldModel): "vitest" | "jest" | "pytest" | "none" | undefined {
    const deps = worldModel.dependencies || [];
    const depNames = deps.map(d => d.name.toLowerCase());

    if (deps.some(d => d.name.toLowerCase() === "vitest")) return "vitest";
    if (deps.some(d => d.name.toLowerCase() === "jest")) return "jest";
    if (deps.some(d => d.name.toLowerCase().includes("pytest"))) return "pytest";

    // Check package.json scripts
    const pkgPath = join(worldModel.projectRoot, "package.json");
    try {
      const { execSync } = await import("node:child_process");
      const scripts = execSync("node -e \"const p = require('./package.json'); console.log(Object.keys(p.scripts || {}).join('\\\\n'))\"", { cwd: worldModel.projectRoot, encoding: "utf8" });
      if (scripts.includes("test:vitest")) return "vitest";
      if (scripts.includes("test:jest")) return "jest";
    } catch {
      // ignore
    }

    return undefined;
  }

  private async runTest(cycle: TestingCycle, test: TestResult): Promise<{ status: string; output: string; error?: string; duration: number }> {
    const projectRoot = cycle.projectRoot;
    const testFramework = this.detectTestFramework(cycle.worldModel) || "vitest";

    const testCmd = this.getTestCommand(testFramework, projectRoot);
    if (!testCmd) {
      return { status: "error", output: "No test command available", duration: 0 };
    }

    try {
      const { execSync } = await import("node:child_process");
      const startTime = Date.now();
      const output = execSync(testCmd, { cwd: projectRoot, encoding: "utf8", timeout: 120000 });
      const duration = Date.now() - startTime;

      return { status: "pass", output, duration };
    } catch (err: any) {
      return { status: "fail", output: err.stdout || err.stderr || err.message, error: err.message, duration: 0 };
    }
  }

  private getTestCommand(framework: string, projectRoot: string): string | null {
    switch (framework) {
      case "vitest":
        return "npx vitest run";
      case "jest":
        return "npx jest";
      case "pytest":
        return "python -m pytest";
      default:
        return null;
    }
  }

  private async attemptAutoFix(cycle: TestingCycle, failedTest: TestResult): Promise<void> {
    const projectRoot = cycle.projectRoot;
    const testName = failedTest.name;

    // Use delta reasoning to understand what changed
    const { projectRoot: pr } = cycle.worldModel;
    const delta = cycle.deltaEngine.analyzeChange(testName, { files: [], currentState: JSON.stringify(cycle.worldModel) });

    // Use self-repair engine to diagnose
    const repairContext = {
      projectRoot,
      step: { id: "test-fix", arguments: {} } as any,
      error: failedTest.error || "Test failed",
      toolResult: {} as any,
      attempt: cycle.currentTest,
      maxRetries: cycle.maxAutoFixAttempts,
      sessionData: {
        previousSteps: [],
        observations: [],
        verifications: [],
      },
    };

    try {
      const repairAction = await cycle.repairEngine.diagnose(failedTest.error || "Test failed", repairContext);

      // Apply appropriate fix based on diagnosis
      cycle.steps?.forEach ? "" : "";

      // Record the attempt
      await cycle.projectMemory.addSolution({
        problem: testName,
        solution: `Attempted fix: ${repairAction.rootCause}`,
        tags: ["auto-fix", "failed"],
      });
    } catch (err) {
      // Log the repair attempt failure
    }
  }
}

export function createAutonomousTesting(): AutonomousTesting {
  return new AutonomousTesting();
}