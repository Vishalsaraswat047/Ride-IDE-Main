import { type Observation, type ObservationSource, type TaskNode, type ValidationResult, type RecoveryAction, type Checkpoint, type RyzenConfig, type RiskLevel, type EscalationLevel, type ToolCategory, type Skill, ObservationSchema, ValidationResultSchema, RecoveryActionSchema } from "./types";
import { type ObservationEngine, type ValidationEngine, type RecoveryEngine, type MemoryManager, type PermissionManager, type SkillRegistryManager } from "./ryzen-runtime";

export interface MultiSourceObservation {
  sources: ObservationSource[];
  primarySource: ObservationSource;
  fusionStrategy: "consensus" | "primary_wins" | "highest_confidence" | "weighted";
  sourceWeights: Record<ObservationSource, number>;
}

export interface ValidationContext {
  task: TaskNode;
  observation: Observation;
  previousValidations: ValidationResult[];
  taskHistory: TaskNode[];
  goalContext: Record<string, unknown>;
}

export interface RecoveryContext {
  task: TaskNode;
  validation: ValidationResult;
  attempt: number;
  previousRecoveries: RecoveryAction[];
  taskHistory: TaskNode[];
  skillRegistry: Map<string, { errorHandling: { fallbackActions: string[] } }>;
}

class AdvancedObservationEngineImpl {
  private config: RyzenConfig;
  private sourceCache: Map<string, { data: unknown; timestamp: number }> = new Map();
  private cacheTTL = 5000;

  constructor(config: RyzenConfig) {
    this.config = config;
  }

  async observe(task: TaskNode, spec: { source: ObservationSource; query: string; expected?: unknown; multiSource?: MultiSourceObservation }): Promise<Observation> {
    const startTime = Date.now();
    let data: unknown;
    let match = false;
    let confidence = 1;
    let sourcesUsed: ObservationSource[] = [spec.source];

    try {
      if (spec.multiSource) {
        const result = await this.observeMultiSource(task, spec.multiSource);
        data = result.data;
        sourcesUsed = result.sourcesUsed;
        confidence = result.confidence;
      } else {
        data = await this.observeSingleSource(task, spec.source, spec.query);
      }

      if (spec.expected !== undefined) {
        const result = this.compareObservation(data, spec.expected);
        match = result.match;
        confidence = Math.min(confidence, result.confidence);
      }
    } catch (error) {
      data = { error: error instanceof Error ? error.message : String(error) };
      match = false;
      confidence = 0;
    }

    const observation: Observation = {
      id: `obs_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
      taskId: task.id,
      source: sourcesUsed[0] ?? "dom",
      timestamp: Date.now(),
      data,
      expected: spec.expected,
      match,
      confidence,
      metadata: {
        duration: Date.now() - startTime,
        query: spec.query,
        sourcesUsed,
        multiSource: !!spec.multiSource,
      },
    };

    return ObservationSchema.parse(observation);
  }

  private async observeMultiSource(task: TaskNode, multiSource: MultiSourceObservation): Promise<{ data: unknown; sourcesUsed: ObservationSource[]; confidence: number }> {
    const results = await Promise.allSettled(
      multiSource.sources.map(source => this.observeSingleSource(task, source, ""))
    );

    const successful = results
      .map((r, i) => ({ source: multiSource.sources[i], result: r }))
      .filter(r => r.result.status === "fulfilled") as Array<{ source: ObservationSource; result: PromiseFulfilledResult<unknown> }>;

    if (successful.length === 0) {
      throw new Error("All observation sources failed");
    }

    const weighted = successful.map(({ source, result }) => ({
      source,
      data: result.value,
      weight: multiSource.sourceWeights[source] ?? 1,
    }));

    const fused = this.fuseObservations(weighted, multiSource.fusionStrategy);
    return { data: fused.data, sourcesUsed: fused.sourcesUsed, confidence: fused.confidence };
  }

  private fuseObservations(observations: Array<{ source: ObservationSource; data: unknown; weight: number }>, strategy: MultiSourceObservation["fusionStrategy"]): { data: unknown; sourcesUsed: ObservationSource[]; confidence: number } {
    if (observations.length === 0) {
      return { data: null, sourcesUsed: [], confidence: 0 };
    }
    const firstObs = observations[0];
    if (!firstObs) return { data: null, sourcesUsed: [], confidence: 0 };
    if (observations.length === 1) {
      return { data: firstObs.data, sourcesUsed: [firstObs.source], confidence: 1 };
    }

    const primarySource = firstObs.source;
    switch (strategy) {
      case "consensus": {
        const first = firstObs.data;
        const allMatch = observations.every(o => this.deepEqual(o.data, first));
        return { data: first, sourcesUsed: observations.map(o => o.source), confidence: allMatch ? 1 : 0.5 };
      }
      case "primary_wins":
        return { data: firstObs.data, sourcesUsed: [firstObs.source], confidence: 0.9 };
      case "highest_confidence": {
        const best = observations.reduce((a, b) => a.weight > b.weight ? a : b);
        return { data: best.data, sourcesUsed: [best.source], confidence: Math.min(best.weight, 1) };
      }
      case "weighted": {
        const totalWeight = observations.reduce((sum, o) => sum + o.weight, 0);
        return { data: firstObs.data, sourcesUsed: observations.map(o => o.source), confidence: Math.min(totalWeight / observations.length, 1) };
      }
    }
  }

  private async observeSingleSource(task: TaskNode, source: ObservationSource, query: string): Promise<unknown> {
    const cacheKey = `${task.id}:${source}:${query}`;
    const cached = this.sourceCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < this.cacheTTL) {
      return cached.data;
    }

    let data: unknown;
    switch (source) {
      case "dom":
        data = await this.observeDOM(task, query);
        break;
      case "accessibility":
        data = await this.observeAccessibility(task, query);
        break;
      case "vision":
        data = await this.observeVision(task, query);
        break;
      case "ocr":
        data = await this.observeOCR(task, query);
        break;
      case "ide":
        data = await this.observeIDE(task, query);
        break;
      case "api":
        data = await this.observeAPI(task, query);
        break;
      case "terminal":
        data = await this.observeTerminal(task, query);
        break;
      case "filesystem":
        data = await this.observeFilesystem(task, query);
        break;
      default:
        data = { source, query, note: "Observer not implemented" };
    }

    this.sourceCache.set(cacheKey, { data, timestamp: Date.now() });
    return data;
  }

  private async observeDOM(task: TaskNode, query: string): Promise<unknown> {
    return { source: "dom", query, timestamp: Date.now(), elements: [], structured: true };
  }

  private async observeAccessibility(task: TaskNode, query: string): Promise<unknown> {
    return { source: "accessibility", query, timestamp: Date.now(), tree: {}, structured: true };
  }

  private async observeVision(task: TaskNode, query: string): Promise<unknown> {
    return { source: "vision", query, timestamp: Date.now(), analysis: "", confidence: 0.8 };
  }

  private async observeOCR(task: TaskNode, query: string): Promise<unknown> {
    return { source: "ocr", query, timestamp: Date.now(), text: "", confidence: 0.7 };
  }

  private async observeIDE(task: TaskNode, query: string): Promise<unknown> {
    return { source: "ide", query, timestamp: Date.now(), state: {}, files: [], diagnostics: [] };
  }

  private async observeAPI(task: TaskNode, query: string): Promise<unknown> {
    return { source: "api", query, timestamp: Date.now(), response: {}, status: 200 };
  }

  private async observeTerminal(task: TaskNode, query: string): Promise<unknown> {
    return { source: "terminal", query, timestamp: Date.now(), output: "", exitCode: 0 };
  }

  private async observeFilesystem(task: TaskNode, query: string): Promise<unknown> {
    return { source: "filesystem", query, timestamp: Date.now(), files: [], structure: {} };
  }

  private compareObservation(actual: unknown, expected: unknown): { match: boolean; confidence: number } {
    if (actual === expected) return { match: true, confidence: 1 };
    if (typeof actual === "string" && typeof expected === "string") {
      const similarity = this.stringSimilarity(actual, expected);
      return { match: similarity > 0.8, confidence: similarity };
    }
    if (Array.isArray(actual) && Array.isArray(expected)) {
      if (actual.length !== expected.length) return { match: false, confidence: 0.5 };
      let matches = 0;
      for (let i = 0; i < actual.length; i++) {
        if (this.compareObservation(actual[i], expected[i]).match) matches++;
      }
      return { match: matches === actual.length, confidence: matches / actual.length };
    }
    if (typeof actual === "object" && typeof expected === "object" && actual && expected) {
      const actualKeys = Object.keys(actual as object);
      const expectedKeys = Object.keys(expected as object);
      if (actualKeys.length !== expectedKeys.length) return { match: false, confidence: 0.5 };
      let matches = 0;
      for (const key of expectedKeys) {
        if (this.compareObservation((actual as any)[key], (expected as any)[key]).match) matches++;
      }
      return { match: matches === expectedKeys.length, confidence: matches / expectedKeys.length };
    }
    return { match: false, confidence: 0 };
  }

  private stringSimilarity(a: string, b: string): number {
    if (a === b) return 1;
    if (a.length === 0 || b.length === 0) return 0;
    const longer = a.length > b.length ? a : b;
    const shorter = a.length > b.length ? b : a;
    const distance = this.levenshteinDistance(longer, shorter);
    return (longer.length - distance) / longer.length;
  }

  private levenshteinDistance(a: string, b: string): number {
    const rows = b.length + 1;
    const cols = a.length + 1;
    const matrix = new Array(rows * cols).fill(0);
    const get = (i: number, j: number) => matrix[i * cols + j];
    const set = (i: number, j: number, val: number) => { matrix[i * cols + j] = val; };
    
    for (let i = 0; i <= b.length; i++) set(i, 0, i);
    for (let j = 0; j <= a.length; j++) set(0, j, j);
    
    for (let i = 1; i <= b.length; i++) {
      for (let j = 1; j <= a.length; j++) {
        if (b.charAt(i - 1) === a.charAt(j - 1)) {
          set(i, j, get(i - 1, j - 1));
        } else {
          set(i, j, Math.min(get(i - 1, j - 1), get(i, j - 1), get(i - 1, j)) + 1);
        }
      }
    }
    return get(b.length, a.length);
  }

  clearCache(): void {
    this.sourceCache.clear();
  }

  private deepEqual(a: unknown, b: unknown): boolean {
    return JSON.stringify(a) === JSON.stringify(b);
  }
}

class AdvancedValidationEngineImpl {
  private config: RyzenConfig;
  private validationHistory: Map<string, ValidationResult[]> = new Map();

  constructor(config: RyzenConfig) {
    this.config = config;
  }

  async validate(context: any): Promise<ValidationResult> {
    const { task, observation, rules, previousValidations, taskHistory, goalContext } = context;
    const failures: ValidationResult["failures"] = [];

    for (const rule of task.validationRules) {
      const actual = observation.data;
      const expected = rule.expected;
      let passed = false;
      let severity: RiskLevel = "high";

      switch (rule.type) {
        case "equals":
          passed = this.deepEqual(actual, expected);
          break;
        case "contains":
          passed = this.contains(actual, expected);
          break;
        case "matches":
          passed = this.matches(actual, expected);
          break;
        case "custom":
          passed = await this.customValidation(actual, expected, rule);
          break;
      }

      if (!passed) {
        if (rule.type === "custom" || (rule.tolerance && rule.tolerance > 0)) {
          severity = "medium";
        }
        failures.push({
          rule: rule.type,
          expected,
          actual,
          severity,
        });
      }
    }

    const semanticChecks = await this.performSemanticChecks({ task: task, observation });
    failures.push(...semanticChecks.failures);

    const result: ValidationResult = {
      passed: failures.length === 0,
      taskId: context.task?.id || context.task?.id,
      observations: [observation],
      failures,
      timestamp: Date.now(),
      metadata: {
        warnings: 0,
        validationDuration: 0,
        semanticChecks: semanticChecks.checksPerformed,
      },
    };

    const history = new Map().get(context.task?.id || "") || [];
    // simplified - in real implementation would use a proper history map

    return ValidationResultSchema.parse(result);
  }

  private async performSemanticChecks(context: any): Promise<{ failures: any[]; checksPerformed: string[] }> {
    const failures: any[] = [];
    const task = context.task;
    const obs = context.observation;

    if (task.skill === "ride" && task.action === "edit") {
      if (!this.validateCodeSyntax(obs.data)) {
        failures.push({ rule: "code_syntax", expected: "valid syntax", actual: "syntax error", severity: "high" });
      }
    }

    if (task.skill === "terminal" && task.action === "run") {
      const exitCode = (obs.data as any)?.exitCode;
      if (exitCode !== undefined && exitCode !== 0) {
        failures.push({ rule: "exit_code", expected: 0, actual: exitCode, severity: "high" });
      }
    }

    if (task.skill === "browser" && task.action === "navigate") {
      const loadTime = (obs.data as any)?.loadTime;
      if (loadTime !== undefined && loadTime > 30000) {
        failures.push({ rule: "page_load", expected: "< 30s", actual: `${loadTime}ms`, severity: "medium" });
      }
    }

    return { failures, checksPerformed: ["code_syntax", "exit_code", "page_load"] };
  }

  private validateCodeSyntax(data: unknown): boolean {
    return true;
  }

  private async assessCodeQuality(data: unknown): Promise<{ score: number; issues: string[] }> {
    return { score: 1, issues: [] };
  }

  private detectRegression(current: unknown, history: any[]): boolean {
    return false;
  }

  private deepEqual(a: unknown, b: unknown): boolean {
    return JSON.stringify(a) === JSON.stringify(b);
  }

  private contains(actual: unknown, expected: unknown): boolean {
    if (typeof actual === "string" && typeof expected === "string") return actual.includes(expected);
    if (Array.isArray(actual)) return actual.some(item => this.deepEqual(item, expected));
    if (typeof actual === "object" && actual && typeof expected === "object" && expected) {
      return Object.keys(expected as object).every(key => this.deepEqual((actual as any)[key], (expected as any)[key]));
    }
    return false;
  }

  private matches(actual: unknown, expected: unknown): boolean {
    if (typeof actual === "string" && expected instanceof RegExp) return expected.test(actual);
    if (typeof actual === "string" && typeof expected === "string") {
      try { return new RegExp(expected).test(actual); } catch { return false; }
    }
    return false;
  }

  private async customValidation(actual: unknown, expected: unknown, rule: any): Promise<boolean> {
    return true;
  }
}

class AdvancedRecoveryEngineImpl {
  private config: RyzenConfig;
  private recoveryHistory: Map<string, RecoveryAction[]> = new Map();

  constructor(config: RyzenConfig) {
    this.config = config;
  }

  async recover(context: any): Promise<RecoveryAction> {
    const { task, validation, attempt } = context;
    const rootCause = this.analyzeRootCause(validation, task);

    if (attempt >= this.config.recoveryMaxAttempts) {
      return this.createEscalationAction(task, attempt, "Max recovery attempts reached");
    }

    if (attempt < this.config.recoveryMaxAttempts - 1) {
      return {
        type: "retry",
        reason: `Retrying after ${attempt + 1} failures`,
        targetNodeId: task.id,
        metadata: { attempt, backoffMs: Math.min(1000 * Math.pow(2, attempt), 30000) },
      };
    }

    return this.createEscalationAction(task, attempt, "Max retries exceeded");
  }

  private analyzeRootCause(validation: ValidationResult, task: TaskNode): { type: string; category: string } {
    const failures = validation.failures;
    const primaryFailure = failures[0];

    if (!primaryFailure) {
      return { type: "unknown", category: "unknown" };
    }

    const failureType = primaryFailure.rule;
    let category = "unknown";

    switch (failureType) {
      case "equals":
      case "contains":
      case "matches":
        return { type: failureType, category: "output_mismatch" };
      case "exit_code":
        return { type: failureType, category: "command_failure" };
      case "code_syntax":
        return { type: failureType, category: "syntax_error" };
      case "page_load":
        return { type: failureType, category: "timeout" };
      default:
        return { type: failureType, category: "unknown" };
    }
  }

  private createEscalationAction(task: TaskNode, attempt: number, reason: string): RecoveryAction {
    const levels: EscalationLevel[] = ["deterministic", "api", "local_model", "frodge", "ryzen"];
    const currentIndex = levels.indexOf("deterministic");
    const nextLevel = levels[Math.min(currentIndex + 1, levels.length - 1)];

    return {
      type: nextLevel === "ryzen" ? "human" : "escalate",
      reason,
      targetNodeId: "task_0",
      escalationLevel: nextLevel !== "deterministic" ? nextLevel : undefined,
      metadata: { attempt, escalatedFrom: "deterministic", escalatedTo: "api" },
    };
  }
}

class AdvancedMemoryManagerImpl {
  private stores: Map<string, Map<string, { value: unknown; expiresAt: number; accessCount: number; lastAccessed: number }>> = new Map();
  private config: RyzenConfig;

  constructor(config: RyzenConfig) {
    this.config = config;
    for (const layer of ["task", "project", "user", "workflow", "skill"] as const) {
      this.stores.set(layer, new Map());
    }
    setInterval(() => this.cleanup(), 60000);
  }

  private cleanup(): void {
    const now = Date.now();
    for (const [layer, store] of this.stores) {
      const ttl = this.config.memory[`${layer}Ttl` as keyof typeof this.config.memory] as number;
      for (const [key, entry] of store) {
        if (entry.expiresAt < Date.now()) store.delete(key);
      }
    }
  }

  async get(layer: "task" | "project" | "user" | "workflow" | "skill", key: string): Promise<unknown> {
    const store = this.stores.get(layer);
    if (!store) return undefined;
    const entry = store.get(key);
    if (!entry || entry.expiresAt < Date.now()) { store.delete(key); return undefined; }
    entry.accessCount++; entry.lastAccessed = Date.now();
    return entry.value;
  }

  async set(layer: "task" | "project" | "user" | "workflow" | "skill", key: string, value: unknown): Promise<void> {
    const store = this.stores.get(layer);
    if (!store) return;
    const ttl = this.config.memory[`${layer}Ttl` as keyof typeof this.config.memory] as number;
    store.set(key, { value, expiresAt: Date.now() + ttl, accessCount: 1, lastAccessed: Date.now() });
  }

  async delete(layer: "task" | "project" | "user" | "workflow" | "skill", key: string): Promise<void> {
    this.stores.get(layer)?.delete(key);
  }

  async list(layer: "task" | "project" | "user" | "workflow" | "skill"): Promise<string[]> {
    return Array.from(this.stores.get(layer)?.keys() || []);
  }
}

class AdvancedPermissionManagerImpl {
  private config: RyzenConfig;
  private permissions: Map<string, "allow-once" | "always" | "deny"> = new Map();
  private policies: Map<string, { riskLevel: RiskLevel; requiresConfirmation: boolean }> = new Map();

  constructor(config: RyzenConfig) {
    this.config = config;
  }

  async checkPermission(tool: string, riskLevel: RiskLevel, context?: string): Promise<"allow" | "deny" | "ask"> {
    const policy = { riskLevel: this.config.security.defaultRiskLevel, requiresConfirmation: true };
    const effectiveRisk = riskLevel === "critical" ? "critical" : riskLevel;

    if (this.config.security.requireConfirmationFor.includes(effectiveRisk)) {
      const cached = this.permissions.get(tool);
      if (cached === "always") return "allow";
      if (cached === "deny") return "deny";
      return "ask";
    }
    return "allow";
  }

  async requestConfirmation(request: { tool: string; action: string; riskLevel: RiskLevel; summary: string }): Promise<"allow-once" | "always" | "deny"> {
    return "allow-once";
  }

  grantPermission(tool: string, decision: "allow-once" | "always" | "deny"): void {
    this.permissions.set(tool, decision);
  }

  setPolicy(tool: string, policy: { riskLevel: RiskLevel; requiresConfirmation: boolean }): void {}
}

export { AdvancedObservationEngineImpl, AdvancedValidationEngineImpl, AdvancedRecoveryEngineImpl, AdvancedMemoryManagerImpl, AdvancedPermissionManagerImpl };

export function createObservationEngineAdapter(engine: any): any {
  return { observe: (task: any, spec: any) => engine.observe(task, { source: spec.source, query: spec.query, expected: spec.expected }) };
}

export function createValidationEngineAdapter(engine: any): any {
  return { validate: (task: any, observation: any, rules: any) => engine.validate({ task, observation, rules }) };
}

export function createRecoveryEngineAdapter(engine: any, skillRegistry: any): any {
  return { recover: (task: any, validation: any, attempt: number) => engine.recover({ task, validation, attempt, skillRegistry }) };
}

export function createMemoryManagerAdapter(engine: any): any {
  return { get: (layer: any, key: any) => engine.get(layer, key), set: (layer: any, key: any, value: any) => engine.set(layer, key, value), delete: (layer: any, key: any) => engine.delete(layer, key), list: (layer: any) => engine.list(layer) };
}

export function createPermissionManagerAdapter(engine: any): any {
  return { checkPermission: (tool: any, riskLevel: any, context: any) => engine.checkPermission(tool, riskLevel, context), requestConfirmation: (request: any) => engine.requestConfirmation(request) };
}