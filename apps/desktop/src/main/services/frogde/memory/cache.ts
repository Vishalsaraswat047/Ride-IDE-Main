import { readFile, writeFile, mkdir, readdir, unlink } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";

export interface NeuralCacheEntry {
  id: string;
  key: string;
  taskType: string;
  goal: string;
  plan: unknown;
  tools: string[];
  result: unknown;
  success: boolean;
  timestamp: number;
  usageCount: number;
  lastUsed: number;
  projectFingerprint: string;
  tags: string[];
  metadata?: Record<string, unknown>;
}

export interface WorkflowCacheEntry {
  id: string;
  name: string;
  description: string;
  steps: CachedStep[];
  triggers: string[];
  successRate: number;
  usageCount: number;
  lastUsed: number;
  createdAt: number;
  tags: string[];
}

export interface CachedStep {
  skill: string;
  tools: string[];
  description: string;
  expectedDuration: number;
  typicalErrors: string[];
}

export interface ProjectMemory {
  projectRoot: string;
  architecture: {
    pattern: string;
    keyFiles: string[];
    conventions: Record<string, string>;
  };
  decisions: DecisionRecord[];
  workflows: WorkflowCacheEntry[];
  solutions: SolutionRecord[];
  patterns: PatternRecord[];
  lastUpdated: number;
}

export interface DecisionRecord {
  id: string;
  timestamp: number;
  context: string;
  decision: string;
  reasoning: string;
  outcome?: "success" | "failure" | "pending";
  tags: string[];
}

export interface SolutionRecord {
  id: string;
  problem: string;
  solution: string;
  code?: string;
  files: string[];
  tags: string[];
  successRate: number;
  usageCount: number;
  lastUsed: number;
}

export interface PatternRecord {
  id: string;
  name: string;
  description: string;
  pattern: string;
  usageCount: number;
  successRate: number;
  tags: string[];
}

const CACHE_DIR = ".frogde/cache";
const MEMORY_DIR = ".frogde/memory";

export class NeuralCache {
  private cacheDir: string;
  private memoryDir: string;
  private index: Map<string, NeuralCacheEntry> = new Map();
  private workflowIndex: Map<string, WorkflowCacheEntry> = new Map();
  private initialized = false;

  constructor(projectRoot: string) {
    this.cacheDir = join(projectRoot, CACHE_DIR);
    this.memoryDir = join(projectRoot, MEMORY_DIR);
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;
    await mkdir(this.cacheDir, { recursive: true });
    await mkdir(this.memoryDir, { recursive: true });
    await this.loadIndex();
    this.initialized = true;
  }

  private async loadIndex(): Promise<void> {
    try {
      const files = await readdir(this.cacheDir);
      for (const file of files) {
        if (file.endsWith(".json") && !file.startsWith("workflow_")) {
          try {
            const content = await readFile(join(this.cacheDir, file), "utf-8");
            const entry = JSON.parse(content) as NeuralCacheEntry;
            this.index.set(entry.key, entry);
          } catch { }
        } else if (file.startsWith("workflow_") && file.endsWith(".json")) {
          try {
            const content = await readFile(join(this.cacheDir, file), "utf-8");
            const entry = JSON.parse(content) as WorkflowCacheEntry;
            this.workflowIndex.set(entry.id, entry);
          } catch { }
        }
      }
    } catch { }
  }

  private generateKey(goal: string, projectFingerprint: string): string {
    return createHash("sha256").update(`${goal}|${projectFingerprint}`).digest("hex").slice(0, 32);
  }

  private generateProjectFingerprint(projectRoot: string): string {
    return createHash("sha256").update(projectRoot).digest("hex").slice(0, 16);
  }

  async get(goal: string, projectRoot: string): Promise<NeuralCacheEntry | null> {
    await this.initialize();
    const fingerprint = this.generateProjectFingerprint(projectRoot);
    const key = this.generateKey(goal, fingerprint);
    const entry = this.index.get(key);
    if (entry) {
      entry.usageCount++;
      entry.lastUsed = Date.now();
      await this.saveEntry(entry);
    }
    return entry || null;
  }

  async set(entry: Omit<NeuralCacheEntry, "id" | "timestamp" | "usageCount" | "lastUsed" | "projectFingerprint"> & { projectRoot: string }): Promise<void> {
    await this.initialize();
    const fingerprint = this.generateProjectFingerprint(entry.projectRoot);
    const key = this.generateKey(entry.goal, fingerprint);
    const now = Date.now();
    const entry: NeuralCacheEntry = {
      id: `cache_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      key,
      taskType: entry.taskType,
      goal: entry.goal,
      plan: entry.plan,
      tools: entry.tools,
      result: entry.result,
      success: entry.success,
      timestamp: now,
      usageCount: 1,
      lastUsed: now,
      projectFingerprint: fingerprint,
      tags: entry.tags || [],
      metadata: entry.metadata,
    };
    this.index.set(key, entry);
    await this.saveEntry(entry);
  }

  private async saveEntry(entry: NeuralCacheEntry): Promise<void> {
    const fileName = `${entry.id}.json`;
    await writeFile(join(this.cacheDir, fileName), JSON.stringify(entry, null, 2));
  }

  async getWorkflow(name: string): Promise<WorkflowCacheEntry | null> {
    await this.initialize();
    for (const entry of this.workflowIndex.values()) {
      if (entry.name === name) {
        entry.usageCount++;
        entry.lastUsed = Date.now();
        await this.saveWorkflow(entry);
        return entry;
      }
    }
    return null;
  }

  async setWorkflow(entry: Omit<WorkflowCacheEntry, "id" | "createdAt" | "usageCount" | "lastUsed" | "successRate">): Promise<void> {
    await this.initialize();
    const entry: WorkflowCacheEntry = {
      id: `workflow_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      name: entry.name,
      description: entry.description,
      steps: entry.steps,
      triggers: entry.triggers,
      successRate: 1.0,
      usageCount: 1,
      lastUsed: Date.now(),
      createdAt: Date.now(),
      tags: entry.tags || [],
    };
    this.workflowIndex.set(entry.id, entry);
    await this.saveWorkflow(entry);
  }

  private async saveWorkflow(entry: WorkflowCacheEntry): Promise<void> {
    await writeFile(join(this.cacheDir, `workflow_${entry.id}.json`), JSON.stringify(entry, null, 2));
  }

  async findSimilar(goal: string, projectRoot: string, threshold = 0.7): Promise<NeuralCacheEntry[]> {
    await this.initialize();
    const fingerprint = this.generateProjectFingerprint(projectRoot);
    const results: NeuralCacheEntry[] = [];

    for (const entry of this.index.values()) {
      if (entry.projectFingerprint !== fingerprint) continue;
      const similarity = this.calculateSimilarity(entry.goal, goal);
      if (similarity >= threshold) {
        results.push(entry);
      }
    }

    return results.sort((a, b) => b.usageCount - a.usageCount);
  }

  private calculateSimilarity(a: string, b: string): number {
    const aWords = new Set(a.toLowerCase().split(/\s+/).filter(w => w.length > 3));
    const bWords = new Set(b.toLowerCase().split(/\s+/).filter(w => w.length > 3));
    const intersection = new Set([...aWords].filter(x => bWords.has(x)));
    const union = new Set([...aWords, ...bWords]);
    return intersection.size / union.size;
  }

  async getStats(): Promise<{ entries: number; workflows: number; totalUsage: number; hitRate: number }> {
    await this.initialize();
    let totalUsage = 0;
    for (const entry of this.index.values()) {
      totalUsage += entry.usageCount;
    }
    return {
      entries: this.index.size,
      workflows: this.workflowIndex.size,
      totalUsage,
      hitRate: this.index.size > 0 ? totalUsage / this.index.size : 0,
    };
  }

  async clearOldEntries(maxAge = 30 * 24 * 60 * 60 * 1000): Promise<number> {
    await this.initialize();
    const cutoff = Date.now() - maxAge;
    let deleted = 0;

    for (const [key, entry] of this.index.entries()) {
      if (entry.lastUsed < cutoff) {
        this.index.delete(key);
        try {
          await unlink(join(this.cacheDir, `${entry.id}.json`));
          deleted++;
        } catch { }
      }
    }
    return deleted;
  }
}

export class ProjectMemoryStore {
  private memoryDir: string;
  private memory: ProjectMemory | null = null;
  private projectRoot: string;
  private initialized = false;

  constructor(projectRoot: string) {
    this.projectRoot = projectRoot;
    this.memoryDir = join(projectRoot, MEMORY_DIR);
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;
    await mkdir(this.memoryDir, { recursive: true });
    await this.load();
    this.initialized = true;
  }

  private async load(): Promise<void> {
    try {
      const content = await readFile(join(this.memoryDir, "memory.json"), "utf-8");
      this.memory = JSON.parse(content) as ProjectMemory;
    } catch {
      this.memory = {
        projectRoot: this.projectRoot,
        architecture: { pattern: "unknown", keyFiles: [], conventions: {} },
        decisions: [],
        workflows: [],
        solutions: [],
        patterns: [],
        lastUpdated: Date.now(),
      };
    }
  }

  async save(): Promise<void> {
    if (!this.memory) return;
    this.memory.lastUpdated = Date.now();
    await writeFile(join(this.memoryDir, "memory.json"), JSON.stringify(this.memory, null, 2));
  }

  getMemory(): ProjectMemory | null {
    return this.memory;
  }

  addDecision(decision: Omit<DecisionRecord, "id" | "timestamp">): DecisionRecord {
    if (!this.memory) throw new Error("Memory not initialized");
    const record: DecisionRecord = {
      ...decision,
      id: `decision_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      timestamp: Date.now(),
    };
    this.memory.decisions.push(record);
    this.save();
    return record;
  }

  addSolution(solution: Omit<SolutionRecord, "id" | "successRate" | "usageCount" | "lastUsed">): SolutionRecord {
    if (!this.memory) throw new Error("Memory not initialized");
    const record: SolutionRecord = {
      ...solution,
      id: `solution_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      successRate: 1.0,
      usageCount: 1,
      lastUsed: Date.now(),
    };
    this.memory.solutions.push(record);
    this.save();
    return record;
  }

  addPattern(pattern: Omit<PatternRecord, "id" | "usageCount" | "successRate">): PatternRecord {
    if (!this.memory) throw new Error("Memory not initialized");
    const record: PatternRecord = {
      ...pattern,
      id: `pattern_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      usageCount: 1,
      successRate: 1.0,
    };
    this.memory.patterns.push(record);
    this.save();
    return record;
  }

  addWorkflow(workflow: Omit<WorkflowCacheEntry, "id" | "createdAt" | "usageCount" | "lastUsed" | "successRate">): WorkflowCacheEntry {
    if (!this.memory) throw new Error("Memory not initialized");
    const record: WorkflowCacheEntry = {
      ...workflow,
      id: `workflow_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      successRate: 1.0,
      usageCount: 1,
      lastUsed: Date.now(),
      createdAt: Date.now(),
    };
    this.memory.workflows.push(record);
    this.save();
    return record;
  }

  findSolutions(problem: string, tags?: string[]): { solution: SolutionRecord; similarity: number }[] {
    if (!this.memory) return [];
    const results: { solution: SolutionRecord; similarity: number }[] = [];
    const problemWords = new Set(problem.toLowerCase().split(/\s+/).filter(w => w.length > 3));

    for (const sol of this.memory!.solutions) {
      if (tags && tags.length > 0 && !tags.some(t => sol.tags.includes(t))) continue;
      const solWords = new Set(sol.problem.toLowerCase().split(/\s+/).filter(w => w.length > 3));
      const intersection = new Set([...problemWords].filter(x => solWords.has(x)));
      const union = new Set([...problemWords, ...solWords]);
      const similarity = intersection.size / union.size;
      if (similarity > 0.3) {
        results.push({ solution: sol, similarity });
      }
    }
    return results.sort((a, b) => b.similarity - a.similarity);
  }

  getDecisions(tags?: string[]): DecisionRecord[] {
    if (!this.memory) return [];
    return this.memory.decisions.filter(d => !tags || tags.some(t => d.tags.includes(t)));
  }

  getPatterns(tags?: string[]): PatternRecord[] {
    if (!this.memory) return [];
    return this.memory.patterns.filter(p => !tags || tags.some(t => p.tags.includes(t)));
  }

  getWorkflows(triggers?: string[]): WorkflowCacheEntry[] {
    if (!this.memory) return [];
    return this.memory.workflows.filter(w => !triggers || triggers.some(t => w.triggers.includes(t)));
  }

  async saveWorkflowResult(workflowId: string, success: boolean): Promise<void> {
    if (!this.memory) return;
    const workflow = this.memory.workflows.find(w => w.id === workflowId);
    if (workflow) {
      const total = workflow.usageCount + 1;
      workflow.successRate = (workflow.successRate * workflow.usageCount + (success ? 1 : 0)) / total;
      workflow.usageCount = total;
      workflow.lastUsed = Date.now();
      await this.save();
    }
  }
}

export function createNeuralCache(projectRoot: string): NeuralCache {
  return new NeuralCache(projectRoot);
}

export function createProjectMemory(projectRoot: string): ProjectMemoryStore {
  return new ProjectMemoryStore(projectRoot);
}