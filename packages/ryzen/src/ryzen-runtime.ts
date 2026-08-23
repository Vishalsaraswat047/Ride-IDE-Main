import { EventEmitter } from "node:events";
import { randomUUID } from "node:crypto";
import { type TaskGraph, type TaskNode, type TaskState, type Goal, type Skill, type SkillRegistry, type Observation, type ValidationResult, type RecoveryAction, type Checkpoint, type ActionLogEntry, type ActionLog, type RyzenConfig, type RiskLevel, type EscalationLevel, type ToolExecutor, TaskGraphSchema, TaskNodeSchema, TaskStateSchema, CheckpointSchema, ActionLogEntrySchema } from "./types";
import { createTaskCompiler, TaskCompiler } from "./task-compiler";
import { createSkillRegistry, SkillRegistryManager } from "./skill-registry";

export { SkillRegistryManager };
export interface RyzenRuntimeOptions {
  skillRegistry?: SkillRegistryManager;
  taskCompiler?: TaskCompiler;
  config?: Partial<RyzenConfig>;
  toolExecutor: ToolExecutor;
  observationEngine: ObservationEngine;
  validationEngine: ValidationEngine;
  recoveryEngine: RecoveryEngine;
  memoryManager: MemoryManager;
  permissionManager: PermissionManager;
  logger?: (entry: ActionLogEntry) => void;
}

export interface ObservationEngine {
  observe(task: TaskNode, spec: { source: string; query: string; expected?: unknown }): Promise<Observation>;
}

export interface ValidationEngine {
  validate(task: TaskNode, observation: Observation, rules: TaskNode["validationRules"]): Promise<ValidationResult>;
}

export interface RecoveryEngine {
  recover(task: TaskNode, validation: ValidationResult, attempt: number): Promise<RecoveryAction>;
}

export interface MemoryManager {
  get(layer: "task" | "project" | "user" | "workflow" | "skill", key: string): Promise<unknown>;
  set(layer: "task" | "project" | "user" | "workflow" | "skill", key: string, value: unknown): Promise<void>;
  delete(layer: "task" | "project" | "user" | "workflow" | "skill", key: string): Promise<void>;
  list(layer: "task" | "project" | "user" | "workflow" | "skill"): Promise<string[]>;
}

export interface PermissionManager {
  checkPermission(tool: string, riskLevel: RiskLevel, context?: string): Promise<"allow" | "deny" | "ask">;
  requestConfirmation(request: { tool: string; action: string; riskLevel: RiskLevel; summary: string }): Promise<"allow-once" | "always" | "deny">;
}

export interface RyzenRuntimeEvents {
  "task:started": (task: TaskNode) => void;
  "task:completed": (task: TaskNode, result: unknown) => void;
  "task:failed": (task: TaskNode, error: string) => void;
  "task:retrying": (task: TaskNode, attempt: number) => void;
  "graph:started": (graph: TaskGraph) => void;
  "graph:completed": (graph: TaskGraph) => void;
  "graph:failed": (graph: TaskGraph, error: string) => void;
  "graph:paused": (graph: TaskGraph) => void;
  "checkpoint:created": (checkpoint: Checkpoint) => void;
  "observation:made": (observation: Observation) => void;
  "validation:completed": (validation: ValidationResult) => void;
  "recovery:initiated": (action: RecoveryAction) => void;
  "log": (entry: ActionLogEntry) => void;
}

export class RyzenRuntime extends EventEmitter {
  private options: Required<RyzenRuntimeOptions>;
  private currentGraph: TaskGraph | null = null;
  private currentState: TaskState | null = null;
  private actionLog: ActionLog;
  private abortController: AbortController | null = null;
  private paused = false;

  constructor(options: RyzenRuntimeOptions) {
    super();
    this.options = {
      skillRegistry: options.skillRegistry || createSkillRegistry(),
      taskCompiler: options.taskCompiler || createTaskCompiler({ skillRegistry: options.skillRegistry?.getRegistry() || createSkillRegistry().getRegistry(), capabilityGraph: { capabilities: [], edges: [] } }),
      config: {
        maxConcurrentTasks: 3,
        defaultMaxRetries: 3,
        checkpointInterval: 5,
        observationTimeout: 5000,
        validationTimeout: 3000,
        recoveryMaxAttempts: 3,
        escalationThreshold: 2,
        memory: {
          taskTtl: 3600000,
          projectTtl: 86400000,
          userTtl: 2592000000,
          workflowMaxEntries: 100,
          skillMaxEntries: 50,
        },
        security: {
          defaultRiskLevel: "medium",
          requireConfirmationFor: ["high", "critical"],
          sandboxMode: false,
          allowedDomains: [],
          blockedDomains: [],
        },
        performance: {
          enableBatching: true,
          batchSize: 100,
          enableCaching: true,
          cacheTtl: 300000,
          cpuOptimization: true,
        },
        ...options.config,
      },
      toolExecutor: options.toolExecutor,
      observationEngine: options.observationEngine,
      validationEngine: options.validationEngine,
      recoveryEngine: options.recoveryEngine,
      memoryManager: options.memoryManager,
      permissionManager: options.permissionManager,
      logger: options.logger || ((entry) => this.emit("log", entry)),
    };

    this.actionLog = {
      graphId: "",
      entries: [],
      startedAt: Date.now(),
      updatedAt: Date.now(),
    };
  }

  async executeGoal(goal: Goal): Promise<{ success: boolean; graph: TaskGraph; state: TaskState; error?: string }> {
    this.abortController = new AbortController();
    this.paused = false;

    const graph = this.options.taskCompiler.compile(goal);
    this.currentGraph = graph;
    this.actionLog = {
      graphId: graph.id,
      entries: [],
      startedAt: Date.now(),
      updatedAt: Date.now(),
    };

    this.currentState = {
      taskId: randomUUID(),
      graphId: graph.id,
      status: "running",
      currentStep: 0,
      completedSteps: 0,
      failedSteps: 0,
      checkpoints: [],
      memory: {
        task: {},
        project: {},
        user: {},
        workflow: [],
        skill: {},
      },
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    this.emit("graph:started", graph);

    try {
      const result = await this.executeGraph(graph);
      this.emit("graph:completed", graph);
      return { success: true, graph, state: this.currentState };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.emit("graph:failed", graph, message);
      return { success: false, graph, state: this.currentState!, error: message };
    } finally {
      this.currentGraph = null;
      this.currentState = null;
    }
  }

  private async executeGraph(graph: TaskGraph): Promise<void> {
    const completedNodes = new Set<string>();
    const runningNodes = new Map<string, Promise<void>>();

    while (true) {
      if (this.abortController?.signal.aborted ?? false) {
        throw new Error("Execution aborted");
      }

      while (this.paused) {
        await this.waitForResume();
        if (this.abortController?.signal.aborted ?? false) throw new Error("Execution aborted");
      }

      const runnableNodes = this.options.taskCompiler.getNextRunnableNodes(graph, completedNodes);

      if (runnableNodes.length === 0) {
        if (runningNodes.size === 0) {
          const allCompleted = graph.nodes.every((n) => n.status === "completed");
          if (allCompleted) break;
          const hasFailed = graph.nodes.some((n) => n.status === "failed");
          if (hasFailed) throw new Error("Graph has failed tasks");
          break;
        }
        await this.waitForAnyRunning(runningNodes);
        continue;
      }

      for (const node of runnableNodes) {
        if (runningNodes.size >= (this.options.config.maxConcurrentTasks ?? 3)) break;
        if (this.abortController?.signal.aborted === true) throw new Error("Execution aborted");

        const promise = this.executeNode(graph, node, completedNodes);
        runningNodes.set(node.id, promise);
      }

      if (runningNodes.size > 0) {
        await this.waitForAnyRunning(runningNodes);
      }
    }
  }

  private async executeNode(graph: TaskGraph, node: TaskNode, completedNodes: Set<string>): Promise<void> {
    this.emit("task:started", node);
    this.logAction({
      id: randomUUID(),
      graphId: graph.id,
      taskId: node.id,
      timestamp: Date.now(),
      action: node.action,
      tool: node.skill,
      skill: node.skill,
      input: node.inputs,
      status: "started",
      metadata: {},
    });

    graph = this.options.taskCompiler.updateGraphStatus(graph, node.id, "running");
    this.currentGraph = graph;

    try {
      const permission = await this.options.permissionManager.checkPermission(node.skill, this.getNodeRiskLevel(node));
      if (permission === "deny") {
        throw new Error(`Permission denied for ${node.skill}`);
      }
      if (permission === "ask") {
        const decision = await this.options.permissionManager.requestConfirmation({
          tool: node.skill,
          action: node.action,
          riskLevel: this.getNodeRiskLevel(node),
          summary: `Execute ${node.action} using ${node.skill}: ${node.description}`,
        });
        if (decision === "deny") throw new Error(`User denied ${node.skill}.${node.action}`);
      }

      let attempt = 0;
      const maxRetries = node.maxRetries ?? this.options.config.defaultMaxRetries ?? 3;

      while (attempt <= maxRetries) {
        if (attempt > 0) {
          this.emit("task:retrying", node, attempt);
          this.logAction({
            id: randomUUID(),
            graphId: graph.id,
            taskId: node.id,
            timestamp: Date.now(),
            action: node.action,
            tool: node.skill,
            skill: node.skill,
            input: node.inputs,
            status: "retrying",
            metadata: { attempt },
          });
        }

        const result = await this.options.toolExecutor.execute(node.skill, node.action, node.inputs);

        if (!result.success) {
          attempt++;
          if (attempt > maxRetries) {
            throw new Error(result.error || "Tool execution failed");
          }
          await this.sleep(1000 * attempt);
          continue;
        }

        let observation: Observation | undefined;
        if (node.observationSpec) {
          observation = await this.options.observationEngine.observe(node, node.observationSpec);
          this.emit("observation:made", observation);
        }

        let validation: ValidationResult | undefined;
        if (node.validationRules.length > 0 && observation) {
          validation = await this.options.validationEngine.validate(node, observation, node.validationRules);
          this.emit("validation:completed", validation);

          if (!validation.passed) {
            const recovery = await this.options.recoveryEngine.recover(node, validation, attempt);
            this.emit("recovery:initiated", recovery);
            await this.handleRecovery(graph, node, recovery, completedNodes);
            attempt++;
            continue;
          }
        }

        graph = this.options.taskCompiler.updateGraphStatus(graph, node.id, "completed", result.output);
        this.currentGraph = graph;

        completedNodes.add(node.id);
        this.currentState!.completedSteps++;
        this.currentState!.currentStep++;

        this.logAction({
          id: randomUUID(),
          graphId: graph.id,
          taskId: node.id,
          timestamp: Date.now(),
          action: node.action,
          tool: node.skill,
          skill: node.skill,
          input: node.inputs,
          output: result.output,
          status: "completed",
          observation,
          validation,
          duration: Date.now() - (node.startedAt ?? Date.now()),
          metadata: {},
        });

        this.emit("task:completed", node, result.output);

        if (node.checkpoint) {
          await this.createCheckpoint(graph, node);
        }

        break;
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      graph = this.options.taskCompiler.updateGraphStatus(graph, node.id, "failed", undefined, message);
      this.currentGraph = graph;

      this.currentState!.failedSteps++;

      this.logAction({
        id: randomUUID(),
        graphId: graph.id,
        taskId: node.id,
        timestamp: Date.now(),
        action: node.action,
        tool: node.skill,
        skill: node.skill,
        input: node.inputs,
        output: { error: message },
        status: "failed",
        duration: Date.now() - (node.startedAt ?? Date.now()),
        metadata: {},
      });

      this.emit("task:failed", node, message);
      throw error;
    } finally {
      this.currentState!.updatedAt = Date.now();
    }
  }

  private async handleRecovery(graph: TaskGraph, node: TaskNode, recovery: RecoveryAction, completedNodes: Set<string>): Promise<void> {
    switch (recovery.type) {
      case "retry":
        return;
      case "alternative":
        if (recovery.alternativeAction && recovery.targetNodeId) {
          const altNode = graph.nodes.find((n) => n.id === recovery.targetNodeId);
          if (altNode) {
            altNode.action = recovery.alternativeAction;
          }
        }
        return;
      case "escalate":
        if (recovery.escalationLevel) {
          node.escalationLevel = recovery.escalationLevel;
        }
        return;
      case "abort":
        throw new Error(`Recovery aborted: ${recovery.reason}`);
      case "human":
        throw new Error(`Human intervention required: ${recovery.reason}`);
    }
  }

  private async createCheckpoint(graph: TaskGraph, node: TaskNode): Promise<void> {
    const checkpoint: Checkpoint = {
      id: randomUUID(),
      graphId: graph.id,
      nodeId: node.id,
      name: `checkpoint_${node.name}`,
      state: { ...this.currentState!.memory.task },
      taskStates: Object.fromEntries(graph.nodes.map((n) => [n.id, n.status])),
      observations: [],
      timestamp: Date.now(),
      metadata: {},
    };

    CheckpointSchema.parse(checkpoint);

    graph.checkpoints.push(checkpoint);
    this.currentState!.checkpoints.push(checkpoint);
    this.currentGraph = graph;

    this.emit("checkpoint:created", checkpoint);
  }

  private getNodeRiskLevel(node: TaskNode): RiskLevel {
    const skill = this.options.skillRegistry.getSkill(node.skill);
    const perm = skill?.permissions.find((p) => p.tool === node.skill);
    return perm?.riskLevel ?? "medium";
  }

  private logAction(entry: ActionLogEntry): void {
    ActionLogEntrySchema.parse(entry);
    this.actionLog.entries.push(entry);
    this.actionLog.updatedAt = Date.now();
    this.options.logger(entry);
  }

  private async waitForAnyRunning(runningNodes: Map<string, Promise<void>>): Promise<void> {
    const promises = Array.from(runningNodes.entries()).map(([id, promise]) =>
      promise.then(() => id).catch((err) => ({ id, error: err }))
    );
    const results = await Promise.allSettled(promises);
    for (const result of results) {
      if (result.status === "fulfilled") {
        if (typeof result.value === "string") {
          runningNodes.delete(result.value);
        } else if (result.value.error) {
          runningNodes.delete(result.value.id);
          throw result.value.error;
        }
      } else {
        runningNodes.delete((result.reason as any)?.id || "");
      }
    }
  }

  private async waitForResume(): Promise<void> {
    return new Promise((resolve) => {
      const check = setInterval(() => {
        if (!this.paused) {
          clearInterval(check);
          resolve();
        }
      }, 100);
    });
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  pause(): void {
    this.paused = true;
    if (this.currentGraph) {
      this.emit("graph:paused", this.currentGraph);
    }
  }

  resume(): void {
    this.paused = false;
  }

  abort(): void {
    this.abortController?.abort();
  }

  getCurrentGraph(): TaskGraph | null {
    return this.currentGraph;
  }

  getCurrentState(): TaskState | null {
    return this.currentState;
  }

  getActionLog(): ActionLog {
    return this.actionLog;
  }

  async resumeFromCheckpoint(checkpointId: string): Promise<{ success: boolean; graph: TaskGraph; state: TaskState }> {
    if (!this.currentGraph || !this.currentState) {
      throw new Error("No active execution to resume");
    }

    const checkpoint = this.currentGraph.checkpoints.find((c) => c.id === checkpointId);
    if (!checkpoint) {
      throw new Error(`Checkpoint ${checkpointId} not found`);
    }

    this.currentState.memory.task = checkpoint.state;
    this.currentState.checkpoint = checkpointId;

    for (const node of this.currentGraph.nodes) {
      const savedStatus = checkpoint.taskStates[node.id];
      if (savedStatus) {
        node.status = savedStatus;
        if (savedStatus === "completed") {
          this.currentState.completedSteps++;
        } else if (savedStatus === "failed") {
          this.currentState.failedSteps++;
        }
      }
    }

    return this.executeGoal({
      id: this.currentGraph.goalId,
      rawInput: "",
      structured: { 
        intent: "", 
        entities: [], 
        constraints: [], 
        successCriteria: [], 
        requiredTools: [], 
        requiresConfirmation: false, 
        riskLevel: "low", 
        estimatedSteps: 1,
        metadata: {},
      },
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  }
}

export function createRyzenRuntime(options: RyzenRuntimeOptions): RyzenRuntime {
  return new RyzenRuntime(options);
}