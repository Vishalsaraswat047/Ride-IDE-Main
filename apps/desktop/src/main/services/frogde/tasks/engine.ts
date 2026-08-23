import { FrogdeAgent, AgentRuntimeConfig, AgentGoal } from "../agent/runtime";
import type { AgentSession, AgentState, AgentGoal as AgentGoalType, AgentCheckpoint } from "../agent/types";

export type TaskStatus = "pending" | "running" | "paused" | "completed" | "failed" | "cancelled";

export interface Task {
  id: string;
  name: string;
  description: string;
  goal: AgentGoalType;
  status: TaskStatus;
  progress: number;
  currentStep: string;
  totalSteps: number;
  createdAt: number;
  updatedAt: number;
  startedAt?: number;
  completedAt?: number;
  error?: string;
  session?: AgentSession;
  checkpoints: AgentCheckpoint[];
  tags?: string[];
  priority: "low" | "normal" | "high" | "critical";
  metadata?: Record<string, unknown>;
}

export interface TaskEngineConfig {
  maxConcurrentTasks: number;
  defaultTimeout: number;
  checkpointInterval: number;
  persistTasks: boolean;
  onTaskStatusChange?: (task: Task) => void;
  onTaskProgress?: (task: Task, progress: number) => void;
  onTaskComplete?: (task: Task) => void;
  onTaskError?: (task: Task, error: Error) => void;
}

export class TaskEngine {
  private tasks = new Map<string, Task>();
  private runningTasks = new Map<string, { agent: ReturnType<typeof import("../agent/runtime").createAgent>; abortController: AbortController }>();
  private config: TaskEngineConfig;
  private taskQueue: string[] = [];
  private isProcessing = false;

  constructor(config: Partial<TaskEngineConfig> = {}) {
    this.config = {
      maxConcurrentTasks: config.maxConcurrentTasks || 3,
      defaultTimeout: config.defaultTimeout || 3600000,
      checkpointInterval: config.checkpointInterval || 30000,
      persistTasks: config.persistTasks ?? true,
      onTaskStatusChange: config.onTaskStatusChange,
      onTaskProgress: config.onTaskProgress,
      onTaskComplete: config.onTaskComplete,
      onTaskError: config.onTaskError,
    };
  }

  createTask(goal: AgentGoalType, options: Partial<Task> = {}): Task {
    const task: Task = {
      id: `task_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      name: options.name || goal.description.slice(0, 50),
      description: goal.description,
      goal,
      status: "pending",
      progress: 0,
      currentStep: "Queued",
      totalSteps: 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      checkpoints: [],
      tags: options.tags || [],
      priority: options.priority || "normal",
      metadata: options.metadata || {},
    };

    this.tasks.set(task.id, task);
    this.taskQueue.push(task.id);
    this.processQueue();

    return task;
  }

  getTask(id: string): Task | undefined {
    return this.tasks.get(id);
  }

  getAllTasks(): Task[] {
    return Array.from(this.tasks.values());
  }

  getTasksByStatus(status: TaskStatus): Task[] {
    return Array.from(this.tasks.values()).filter((t) => t.status === status);
  }

  async startTask(id: string, config: AgentRuntimeConfig): Promise<Task | undefined> {
    const task = this.tasks.get(id);
    if (!task) return undefined;
    if (task.status === "running") return task;

    if (this.runningTasks.size >= this.config.maxConcurrentTasks) {
      this.taskQueue.push(id);
      return task;
    }

    task.status = "running";
    task.startedAt = Date.now();
    task.currentStep = "Initializing...";
    this.updateTask(task);

    const abortController = new AbortController();
    const agent = new (await import("../agent/runtime")).FrogdeAgent(config);

    agent.config.onStateChange = (state, session) => {
      task.status = state === "completed" ? "completed" : state === "failed" ? "failed" : "running";
      task.session = session;
      task.totalSteps = session.plan?.steps.length || 0;
      task.currentStep = session.plan?.steps[session.plan?.currentStepIndex || 0]?.description || "Processing...";
      task.progress = session.plan ? (session.plan.currentStepIndex / session.plan.steps.length) * 100 : 0;
      task.updatedAt = Date.now();
      this.updateTask(task);
    };

    agent.config.onStepComplete = (step) => {
      if (task.session?.plan) {
        task.progress = ((task.session.plan.currentStepIndex + 1) / task.session.plan.steps.length) * 100;
        task.currentStep = step.description;
        task.updatedAt = Date.now();
        this.updateTask(task);
      }
    };

    agent.config.onError = (error) => {
      task.status = "failed";
      task.error = error.message;
      task.completedAt = Date.now();
      task.updatedAt = Date.now();
      this.updateTask(task);
      this.config.onTaskError?.(task, error);
      this.cleanupTask(id);
    };

    this.runningTasks.set(id, { agent, abortController });

    try {
      await agent.setGoal(task.goal);
      await agent.execute();

      if (agent.getState() === "completed") {
        task.status = "completed";
        task.progress = 100;
        task.currentStep = "Completed";
        task.completedAt = Date.now();
      } else if (agent.getState() === "failed") {
        task.status = "failed";
        task.error = agent.getSession().error;
      }
    } catch (error) {
      task.status = "failed";
      task.error = error instanceof Error ? error.message : String(error);
    }

    task.completedAt = task.completedAt || Date.now();
    task.updatedAt = Date.now();
    this.updateTask(task);
    this.cleanupTask(id);
    this.processQueue();

    return task;
  }

  pauseTask(id: string): boolean {
    const running = this.runningTasks.get(id);
    if (!running) return false;

    running.abortController.abort();
    running.agent.pause();

    const task = this.tasks.get(id);
    if (task) {
      task.status = "paused";
      task.updatedAt = Date.now();
      this.updateTask(task);
    }

    return true;
  }

  resumeTask(id: string, config: AgentRuntimeConfig): boolean {
    const task = this.tasks.get(id);
    if (!task || task.status !== "paused") return false;

    this.taskQueue.unshift(id);
    return this.startTask(id, config) !== undefined;
  }

  cancelTask(id: string): boolean {
    const running = this.runningTasks.get(id);
    if (running) {
      running.abortController.abort();
      running.agent.stop();
      this.cleanupTask(id);
    }

    const task = this.tasks.get(id);
    if (task && (task.status === "pending" || task.status === "running" || task.status === "paused")) {
      task.status = "cancelled";
      task.updatedAt = Date.now();
      this.updateTask(task);
      return true;
    }

    return false;
  }

  retryTask(id: string, config: AgentRuntimeConfig): boolean {
    const task = this.tasks.get(id);
    if (!task || (task.status !== "failed" && task.status !== "cancelled")) return false;

    task.status = "pending";
    task.error = undefined;
    task.progress = 0;
    task.currentStep = "Retrying...";
    task.updatedAt = Date.now();
    this.updateTask(task);

    this.taskQueue.push(id);
    this.processQueue();

    return true;
  }

  private async processQueue(): Promise<void> {
    if (this.isProcessing || this.taskQueue.length === 0) return;
    if (this.runningTasks.size >= this.config.maxConcurrentTasks) return;

    this.isProcessing = true;

    while (this.taskQueue.length > 0 && this.runningTasks.size < this.config.maxConcurrentTasks) {
      const taskId = this.taskQueue.shift();
      if (!taskId) continue;

      const task = this.tasks.get(taskId);
      if (!task || task.status !== "pending") continue;

      await this.startTask(taskId, {
        projectRoot: task.metadata?.projectRoot as string || process.cwd(),
        userId: task.metadata?.userId as string || "system",
        accountTier: task.metadata?.accountTier as "student" | "developer" | "team" | "enterprise" || "developer",
        permissions: task.metadata?.permissions as Record<string, "allow" | "deny" | "ask"> || {},
      });
    }

    this.isProcessing = false;
  }

  private updateTask(task: Task): void {
    this.tasks.set(task.id, task);
    this.config.onTaskStatusChange?.(task);
    if (task.status === "running" || task.status === "paused") {
      this.config.onTaskProgress?.(task, task.progress);
    }
    if (task.status === "completed") {
      this.config.onTaskComplete?.(task);
    }
  }

  private cleanupTask(id: string): void {
    this.runningTasks.delete(id);
  }

  getRunningCount(): number {
    return this.runningTasks.size;
  }

  getQueuedCount(): number {
    return this.taskQueue.length;
  }

  clearCompleted(): number {
    let count = 0;
    for (const [id, task] of this.tasks) {
      if (task.status === "completed" || task.status === "cancelled" || task.status === "failed") {
        this.tasks.delete(id);
        count++;
      }
    }
    return count;
  }
}

export const taskEngine = new TaskEngine();