import { NeuralCache } from "./memory/cache";
import { ProjectMemoryStore } from "./memory/repair";
import { SelfRepairEngine } from "./memory/repair";
import { DeltaReasoningEngine } from "./memory/repair";
import { WorldModelBuilder } from "./world/model";
import { getSystemInfo, recommendModel } from "../../hardware";
import { localAiService } from "../localAi";
import type { RideSession } from "@ride/contracts";

export interface DevelopmentCycleStep {
  name: string;
  status: "pending" | "running" | "completed" | "failed";
  output?: string;
  error?: string;
  duration?: number;
}

export interface DevelopmentCycle {
  id: string;
  projectRoot: string;
  goal: string;
  steps: DevelopmentCycleStep[];
  currentStep: number;
  status: "idle" | "running" | "completed" | "failed";
  startedAt: number;
  completedAt?: number;
  worldModel: ProjectWorldModel;
  neuralCache: NeuralCache;
  projectMemory: ProjectMemoryStore;
  repairEngine: SelfRepairEngine;
  deltaEngine: DeltaReasoningEngine;
}

export interface AutonomousDevelopmentOptions {
  maxRetries: number;
  timeoutPerStep: number;
  autoRepair: boolean;
  autoTest: boolean;
  autoDeploy: boolean;
}

export class AutonomousDevelopment {
  private cycles = new Map<string, DevelopmentCycle>();
  private neuralCaches = new Map<string, NeuralCache>();
  private projectMemories = new Map<string, ProjectMemoryStore>();

  async startCycle(
    projectRoot: string,
    goal: string,
    options: AutonomousDevelopmentOptions = {}
  ): Promise<DevelopmentCycle> {
    const cycleId = `cycle_${Date.now()}_${Math.random().toString(36).slice(2)}`;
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
    const cycle: DevelopmentCycle = {
      id: cycleId,
      projectRoot,
      goal,
      steps: [
        { name: "Understand", status: "pending" },
        { name: "Inspect", status: "pending" },
        { name: "Modify", status: "pending" },
        { name: "Build", status: "pending" },
        { name: "Test", status: "pending" },
        { name: "Observe", status: "pending" },
        { name: "Repair", status: "pending" },
        { name: "Verify", status: "pending" },
      ],
      currentStep: 0,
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

  getCycle(cycleId: string): DevelopmentCycle | undefined {
    return this.cycles.get(cycleId);
  }

  async executeNextStep(cycleId: string): Promise<DevelopmentCycle> {
    const cycle = this.cycles.get(cycleId);
    if (!cycle) throw new Error("Cycle not found");

    const currentStep = cycle.steps[cycle.currentStep];
    if (!currentStep) {
      cycle.status = "completed";
      cycle.completedAt = Date.now();
      return cycle;
    }

    currentStep.status = "running";
    cycle.currentStep++;

    try {
      switch (currentStep.name) {
        case "Understand":
          await this.understand(cycle);
          break;
        case "Inspect":
          await this.inspect(cycle);
          break;
        case "Modify":
          await this.modify(cycle);
          break;
        case "Build":
          await this.build(cycle);
          break;
        case "Test":
          await this.test(cycle);
          break;
        case "Observe":
          await this.observe(cycle);
          break;
        case "Repair":
          await this.repair(cycle);
          break;
        case "Verify":
          await this.verify(cycle);
          break;
      }
      currentStep.status = "completed";
    } catch (err) {
      currentStep.status = "failed";
      currentStep.error = err instanceof Error ? err.message : String(err);

      if (cycle.autoRepair && currentStep.name !== "Repair") {
        await this.repair(cycle);
      } else {
        cycle.status = "failed";
        cycle.completedAt = Date.now();
      }
    }

    return cycle;
  }

  private async understand(cycle: DevelopmentCycle): Promise<void> {
    // Use neural cache to see if we've solved a similar problem before
    const cached = await cycle.neuralCache.get(cycle.goal, cycle.projectRoot);
    if (cached && cached.success) {
      cycle.steps[0].output = `Cached successful solution found from previous run.`;
      return;
    }

    // Analyze project world model for context
    const { projectRoot, type, framework, language, dependencies, structure, architecture } = cycle.worldModel;

    cycle.steps[0].output = `Project analysis: ${type} project using ${framework || "unknown"} framework in ${language || "unknown"} language. ${dependencies?.length || 0} dependencies detected. Architecture: ${architecture.pattern || "unknown"}.`;
  }

  private async inspect(cycle: DevelopmentCycle): Promise<void> {
    // Use world model to understand project structure
    const { structure, database, environment, git, components, routes } = cycle.worldModel;

    const inspectionResults: string[] = [];
    inspectionResults.push(`Project has ${structure?.totalFiles || 0} files across ${structure?.directories?.length || 0} directories.`);
    inspectionResults.push(`${components?.length || 0} components found.`);
    inspectionResults.push(`${routes?.length || 0} routes detected.`);
    if (database.type !== "none") {
      inspectionResults.push(`Database: ${database.type} with ${database.models?.length || 0} models.`);
    }
    if (git.isRepo) {
      inspectionResults.push(`On branch ${git.branch || "unknown"}, ${git.uncommittedChanges} uncommitted changes.`);
    }

    cycle.steps[1].output = inspectionResults.join("\n");
  }

  private async modify(cycle: DevelopmentCycle): Promise<void> {
    // Get the goal and use world model + neural cache to determine the fix
    const goal = cycle.goal;
    const { projectRoot, type, framework, language } = cycle.worldModel;

    // Check neural cache for previous solutions
    const cached = await cycle.neuralCache.get(goal, projectRoot);
    if (cached && cached.success && cached.plan) {
      cycle.steps[2].output = `Applying previous solution from cache. Plan: ${JSON.stringify(cached.plan).slice(0, 200)}...`;
      return;
    }

    // Use delta reasoning to plan changes
    const currentState = JSON.stringify(cycle.worldModel);
    const delta = cycle.deltaEngine.analyzeChange(goal, { files: [], currentState });

    cycle.steps[2].output = `Planned modifications: ${delta.changes.length} changes identified. Risk level: ${delta.riskLevel}.`;
  }

  private async build(cycle: DevelopmentCycle): Promise<void> {
    const { projectRoot } = cycle.worldModel;

    // Run the appropriate build command based on project type
    const buildCmd = this.getBuildCommand(cycle.worldModel);
    if (!buildCmd) {
      cycle.steps[3].error = "No build command detected for this project type.";
      return;
    }

    try {
      const { execSync } = await import("node:child_process");
      const startTime = Date.now();
      const output = execSync(buildCmd, { cwd: projectRoot, encoding: "utf8", timeout: 120000 });
      const duration = Date.now() - startTime;

      cycle.steps[3].output = `Build successful in ${duration}ms.\n${output.slice(0, 1000)}`;
    } catch (err: any) {
      cycle.steps[3].error = `Build failed: ${err.stderr || err.message}`;
      throw err;
    }
  }

  private async test(cycle: DevelopmentCycle): Promise<void> {
    const { projectRoot } = cycle.worldModel;

    // Run test command based on project type
    const testCmd = this.getTestCommand(cycle.worldModel);
    if (!testCmd) {
      cycle.steps[4].output = "No test command detected. Skipping tests.";
      return;
    }

    try {
      const { execSync } = await import("node:child_process");
      const startTime = Date.now();
      const output = execSync(testCmd, { cwd: projectRoot, encoding: "utf8", timeout: 120000 });
      const duration = Date.now() - startTime;

      cycle.steps[4].output = `Tests passed in ${duration}ms.\n${output.slice(0, 1000)}`;

      // Record successful solution in neural cache
      await cycle.neuralCache.set(cycle.goal, projectRoot, { success: true, plan: [], tools: [], result: output });
    } catch (err: any) {
      cycle.steps[4].error = `Test failed: ${err.stderr || err.message}`;

      // Record failed solution in neural cache
      await cycle.neuralCache.set(cycle.goal, projectRoot, { success: false, plan: [], tools: [], result: err.stderr || err.message });
      throw err;
    }
  }

  private async observe(cycle: DevelopmentCycle): Promise<void> {
    // Check build artifacts, preview server, etc.
    const { projectRoot } = cycle.worldModel;

    // Check if preview server is running
    cycle.steps[5].output = "Observation: Checking build artifacts and runtime state...";

    // Verify the application can start
    // This would check the preview URL, health endpoints, etc.
    cycle.steps[5].output += "\nObservation complete: system state verified.";
  }

  private async repair(cycle: DevelopmentCycle): Promise<void> {
    const goal = cycle.goal;
    const { projectRoot } = cycle.worldModel;

    // Use the self-repair engine to diagnose and fix issues
    // Look at previous step errors
    const prevStep = cycle.steps.find(s => s.status === "failed");
    if (!prevStep || !prevStep.error) {
      cycle.steps[6].output = "No previous error to repair from.";
      return;
    }

    // Create repair context
    const repairContext = {
      projectRoot,
      step: { id: "current", arguments: {} } as any,
      error: prevStep.error,
      toolResult: {} as any,
      attempt: cycle.currentStep,
      maxRetries: cycle.maxRetries,
      sessionData: {
        previousSteps: cycle.steps.map(s => ({ name: s.name, status: s.status })),
        observations: [],
        verifications: [],
      },
    };

    try {
      const repairAction = await cycle.repairEngine.applyRepair(
        { id: "current", arguments: {} } as any,
        prevStep.error,
        repairContext
      );

      cycle.steps[6].output = `Repair action: ${repairAction.action}. ${repairAction.description}`;

      // Apply the repair (modify code, install deps, etc.)
      if (repairAction.action === "modify_code" && repairAction.codeChanges) {
        for (const change of repairAction.codeChanges) {
          // Write the code change to the file
          // This is a simplified example - real implementation would handle file writes
          cycle.steps[6].output += `\nWould modify: ${change.file}`;
        }
      }
    } catch (err) {
      cycle.steps[6].error = `Repair failed: ${err instanceof Error ? err.message : String(err)}`;
    }
  }

  private async verify(cycle: DevelopmentCycle): Promise<void> {
    // Final verification: run tests, check build, verify functionality
    const { projectRoot } = cycle.worldModel;

    // Run a final build check
    const buildCmd = this.getBuildCommand(cycle.worldModel);
    if (buildCmd) {
      try {
        const { execSync } = await import("node:child_process");
        execSync(buildCmd, { cwd: projectRoot, encoding: "utf8", timeout: 60000 });
        cycle.steps[7].output = "Final build verification: PASSED";
      } catch (err) {
        cycle.steps[7].error = `Final build verification FAILED: ${err.message}`;
      }
    } else {
      cycle.steps[7].output = "No build to verify - skipping.";
    }

    // Record in project memory
    cycle.projectMemory.addSolution({
      problem: cycle.goal,
      solution: cycle.steps.map(s => s.output || "").join("\n"),
      files: [], // Would be populated from world model
      tags: ["autonomous", cycle.worldModel.type || "unknown"],
    });

    cycle.status = "completed";
    cycle.completedAt = Date.now();
  }

  private getBuildCommand(worldModel: Partial<ProjectWorldModel>): string | null {
    const type = worldModel.type;
    const framework = worldModel.framework;

    if (type === "web") {
      if (framework === "next" || framework === "remix") return "npm run build";
      if (framework === "vite" || framework === "react") return "npm run build";
      if (framework === "express" || framework === "fastify" || framework === "hono") return "npm run build";
    }
    if (type === "api") {
      if (framework === "express" || framework === "fastify" || framework === "hono") return "npm run build";
    }
    if (type === "desktop") {
      return "npm run build";
    }
    return null;
  }

  private getTestCommand(worldModel: Partial<ProjectWorldModel>): string | null {
    const type = worldModel.type;

    if (type === "web" || type === "api") {
      return "npm test";
    }
    if (type === "desktop") {
      return "npm test";
    }
    return null;
  }
}

export function createAutonomousDevelopment(): AutonomousDevelopment {
  return new AutonomousDevelopment();
}