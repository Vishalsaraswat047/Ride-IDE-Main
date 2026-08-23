import { EventEmitter } from "events";
import { randomUUID } from "crypto";
import { 
  BenchmarkEngine, BenchmarkConfig, BenchmarkRun, TestCase, TestResult, 
  BenchmarkStatus, TaskStatus, ModelType, BenchmarkSuite, TestCaseSchema,
  BenchmarkRunSchema, TestResultSchema, EnvironmentSnapshot,
  BenchmarkRunSchema
} from "../specs/types";
import { FROGDE_TEST_CASES } from "./frodge-benchmark";
import { RYZEN_TEST_CASES } from "./ryzen-benchmark";

export interface BenchmarkRunnerOptions {
  frodgeEndpoint?: string;
  ryzenEndpoint?: string;
  artifactPath: string;
  databasePath: string;
  maxConcurrency?: number;
  defaultTimeout: number;
  enableMetrics: boolean;
  metricsInterval: number;
  retryFailed: boolean;
  maxRetries: number;
}

export class BenchmarkRunner extends EventEmitter {
  private options: Required<BenchmarkRunnerOptions>;
  private currentRun: BenchmarkRun | null = null;
  private abortController: AbortController | null = null;
  private testQueue: TestCase[] = [];
  private runningTests: Map<string, Promise<TestResult>> = new Map();
  private metricsCollector: MetricsCollector;

  constructor(options: BenchmarkRunnerOptions) {
    super();
    this.options = {
      frodgeEndpoint: options.frodgeEndpoint,
      ryzenEndpoint: options.ryzenEndpoint,
      artifactPath: options.artifactPath,
      databasePath: options.databasePath,
      maxConcurrency: options.maxConcurrency || 3,
      defaultTimeout: options.defaultTimeout || 600000,
      enableMetrics: options.enableMetrics ?? true,
      metricsInterval: options.metricsInterval || 5000,
      retryFailed: options.retryFailed ?? true,
      maxRetries: options.maxRetries || 3,
    };
    this.metricsCollector = new MetricsCollector(this.options.metricsInterval);
  }

  async initialize(config: BenchmarkConfig): Promise<void> {
    // Initialize database, artifact storage, metrics collection
    this.emit("initialized", { config });
  }

  async runBenchmark(suiteId: string, modelType: "frodge" | "ryzen" | "frodge-ryzen", modelVersion: string): Promise<BenchmarkRun> {
    const suite = this.getSuite(suiteId);
    if (!suite) {
      throw new Error(`Suite ${suiteId} not found`);
    }

    const testCases = this.filterTestCases(suite.testCases, modelType);
    
    const run: BenchmarkRun = {
      id: randomUUID(),
      name: `${suite.name} - ${modelType} - ${modelVersion}`,
      description: suite.description,
      modelType: modelType as any,
      modelVersion,
      categories: [...new Set(testCases.map(tc => tc.category))],
      status: "running",
      startedAt: Date.now(),
      testCases: testCases.map(tc => tc.id),
      results: [],
      summary: {
        total: testCases.length,
        passed: 0,
        failed: 0,
        timeout: 0,
        skipped: 0,
        error: 0,
        successRate: 0,
        avgDuration: 0,
        medianDuration: 0,
        p90Duration: 0,
        totalTestsPassed: 0,
        totalTestsFailed: 0,
      },
      environment: await this.captureEnvironment(),
      metadata: { suiteId, suiteVersion: suite.version },
    };

    this.currentRun = run;
    this.abortController = new AbortController();
    this.metricsCollector.start();

    this.emit("benchmark:started", { run });

    try {
      await this.executeTestCases(run, testCases, modelType);
      
      run.status = "completed";
      run.completedAt = Date.now();
      run.duration = run.completedAt - run.startedAt;
      this.calculateSummary(run);
      
      await this.saveRun(run);
      this.metricsCollector.stop();
      
      this.emit("benchmark:completed", { run });
      return run;
    } catch (error) {
      run.status = "failed";
      run.completedAt = Date.now();
      run.duration = run.completedAt! - run.startedAt;
      this.emit("benchmark:failed", { run, error });
      throw error;
    } finally {
      this.currentRun = null;
      this.metricsCollector.stop();
    }
  }

  private getSuite(suiteId: string): BenchmarkSuite | null {
    if (suiteId === "frodge-benchmark-v1") {
      return { ...FROGDE_BENCHMARK_SUITE, testCases: FROGDE_TEST_CASES };
    }
    if (suiteId === "ryzen-benchmark-v1") {
      return { ...RYZEN_BENCHMARK_SUITE, testCases: RYZEN_TEST_CASES };
    }
    return null;
  }

  private filterTestCases(testCases: TestCase[], modelType: string): TestCase[] {
    if (modelType === "frodge-ryzen") return testCases;
    return testCases.filter(tc => {
      if (modelType === "frodge") return !tc.id.startsWith("ryzen-");
      if (modelType === "ryzen") return !tc.id.startsWith("frodge-");
      return true;
    });
  }

  private async executeTestCases(run: BenchmarkRun, testCases: TestCase[], modelType: string): Promise<void> {
    this.testQueue = [...testCases];
    
    while (this.testQueue.length > 0 || this.runningTests.size > 0) {
      if (this.abortController?.signal.aborted) {
        throw new Error("Benchmark aborted");
      }

      // Start new tests up to concurrency limit
      while (this.runningTests.size < this.options.maxConcurrency && this.testQueue.length > 0) {
        const testCase = this.testQueue.shift()!;
        const promise = this.executeTestCase(testCase, modelType);
        this.runningTests.set(testCase.id, promise);
      }

      if (this.runningTests.size > 0) {
        await this.waitForAnyCompletion();
      }
    }
  }

  private async executeTestCase(testCase: TestCase, modelType: string): Promise<TestResult> {
    const startTime = Date.now();
    let attempt = 0;
    let lastError: Error | null = null;

    while (attempt <= this.options.maxRetries) {
      if (this.abortController?.signal.aborted) {
        throw new Error("Benchmark aborted");
      }

      try {
        this.emit("test:started", { testCaseId: testCase.id, attempt });
        
        const result = await this.runTestWithTimeout(testCase, modelType);
        
        if (result.status === "passed" || attempt === this.options.maxRetries) {
          this.emit("test:completed", { testCaseId: testCase.id, result, attempt });
          return { ...result, duration: Date.now() - startTime };
        }
        
        // Retry on failure
        attempt++;
        if (attempt <= this.options.maxRetries && this.options.retryFailed) {
          this.emit("test:retrying", { testCaseId: testCase.id, attempt, error: result.error });
          await this.sleep(1000 * attempt);
        }
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        attempt++;
        if (attempt <= this.options.maxRetries && this.options.retryFailed) {
          await this.sleep(1000 * attempt);
        }
      }
    }

    // All retries exhausted
    const result: TestResult = {
      testCaseId: testCase.id,
      status: "failed",
      startedAt: startTime,
      completedAt: Date.now(),
      duration: Date.now() - startTime,
      output: "",
      error: lastError?.message || "Max retries exceeded",
      metrics: {},
      artifacts: [],
    };
    
    this.emit("test:failed", { testCaseId: testCase.id, error: lastError?.message });
    return { ...result, duration: Date.now() - startTime };
  }

  private async runTestWithTimeout(testCase: TestCase, modelType: string): Promise<TestResult> {
    const timeout = testCase.timeout || this.options.defaultTimeout;
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
      const result = await this.executeTestCase(testCase, modelType, controller.signal);
      clearTimeout(timeoutId);
      return result;
    } catch (error) {
      clearTimeout(timeoutId);
      if (error instanceof Error && error.name === "AbortError") {
        return {
          testCaseId: testCase.id,
          status: "timeout",
          startedAt: Date.now(),
          completedAt: Date.now(),
          duration: timeout,
          output: "",
          error: `Test timed out after ${timeout}ms`,
          metrics: {},
          artifacts: [],
        };
      }
      throw error;
    }
  }

  private async executeTestCase(testCase: TestCase, modelType: string, signal: AbortSignal): Promise<TestResult> {
    const startTime = Date.now();
    
    // In a real implementation, this would call the actual FROGDE/RYZEN API
    // For now, we simulate the execution
    const result = await this.simulateTestExecution(testCase, modelType, signal);
    
    return {
      ...result,
      testCaseId: testCase.id,
      duration: Date.now() - startTime,
    };
  }

  private async simulateTestExecution(testCase: TestCase, modelType: string, signal: AbortSignal): Promise<Omit<TestResult, "testCaseId">> {
    // Simulate test execution based on test case
    // In real implementation, this would call FROGDE/RYZEN APIs
    
    const modelEndpoint = modelType === "frodge" ? this.options.frodgeEndpoint : this.options.ryzenEndpoint;
    
    if (!modelEndpoint) {
      // Simulate test execution for development
      await this.sleep(Math.random() * 5000 + 1000);
      
      const passed = Math.random() > 0.2; // 80% pass rate for simulation
      
      return {
        status: passed ? "passed" : "failed",
        startedAt: Date.now(),
        completedAt: Date.now(),
        output: passed ? "Test completed successfully" : "Simulated failure",
        error: passed ? undefined : "Simulated test failure",
        metrics: {
          testsPassed: passed ? 1 : 0,
          testsFailed: passed ? 0 : 1,
          testsTotal: 1,
          coverage: Math.random() * 30 + 70,
          compilationSuccess: true,
          runtimeSuccess: passed,
          functionalCorrectness: passed ? 1 : 0,
        },
        artifacts: [],
      };
    }

    // Real implementation would call model endpoint
    // const response = await fetch(`${modelEndpoint}/v1/agent`, { ... });
    // return parseResponse(response);
    
    throw new Error("Model endpoint not configured");
  }

  private async waitForAnyCompletion(): Promise<void> {
    const promises = Array.from(this.runningTests.entries()).map(([id, promise]) => 
      promise.then(result => ({ id, result })).catch(error => ({ id, error }))
    );
    
    const completed = await Promise.race(promises);
    
    if (completed.error) {
      throw completed.error;
    }
    
    this.runningTests.delete(completed.id);
    this.currentRun!.results.push(completed.result);
    this.updateSummary(this.currentRun!);
    this.emit("test:done", { testCaseId: completed.id, result: completed.result });
  }

  private calculateSummary(run: BenchmarkRun): void {
    const results = run.results;
    const durations = results.filter(r => r.duration).map(r => r.duration!).sort((a, b) => a - b);
    
    run.summary = {
      total: results.length,
      passed: results.filter(r => r.status === "passed").length,
      failed: results.filter(r => r.status === "failed").length,
      timeout: results.filter(r => r.status === "timeout").length,
      skipped: results.filter(r => r.status === "skipped").length,
      error: results.filter(r => r.status === "error").length,
      successRate: results.length > 0 ? results.filter(r => r.status === "passed").length / results.length : 0,
      avgDuration: durations.length > 0 ? durations.reduce((a, b) => a + b, 0) / durations.length : 0,
      medianDuration: durations.length > 0 ? durations[Math.floor(durations.length / 2)] : 0,
      p90Duration: durations.length > 0 ? durations[Math.floor(durations.length * 0.9)] : 0,
      totalTestsPassed: results.reduce((sum, r) => sum + (r.metrics?.testsPassed || 0), 0),
      totalTestsFailed: results.reduce((sum, r) => sum + (r.metrics?.testsFailed || 0), 0),
    };
  }

  private updateSummary(run: BenchmarkRun): void {
    this.calculateSummary(run);
    this.emit("summary:updated", { summary: run.summary });
  }

  private async captureEnvironment(): Promise<EnvironmentSnapshot> {
    return {
      id: randomUUID(),
      timestamp: Date.now(),
      os: process.platform,
      cpu: process.cpuUsage().user.toString(),
      ram: `${Math.round(process.memoryUsage().heapUsed / 1024 / 1024)}MB`,
      nodeVersion: process.version,
      rideVersion: "0.1.0",
      frodgeVersion: "0.1.0",
      ryzenVersion: "0.1.0",
      modelConfig: {},
    };
  }

  private async saveRun(run: BenchmarkRun): Promise<void> {
    // Save to database
    // Implementation would use the database module
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  cancel(): void {
    this.abortController?.abort();
  }

  getCurrentRun(): BenchmarkRun | null {
    return this.currentRun;
  }
}

export class MetricsCollector extends EventEmitter {
  private interval: number;
  private timer: NodeJS.Timeout | null = null;
  private metrics: MetricPoint[] = [];

  constructor(interval: number) {
    super();
    this.interval = interval;
  }

  start(): void {
    this.timer = setInterval(() => {
      this.collectMetrics();
    }, this.interval);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private collectMetrics(): void {
    const mem = process.memoryUsage();
    const cpu = process.cpuUsage();
    
    const points: MetricPoint[] = [
      { timestamp: Date.now(), name: "heap_used", value: mem.heapUsed, unit: "bytes" },
      { timestamp: Date.now(), name: "heap_total", value: mem.heapTotal, unit: "bytes" },
      { timestamp: Date.now(), name: "cpu_user", value: cpu.user, unit: "microseconds" },
      { timestamp: Date.now(), name: "cpu_system", value: cpu.system, unit: "microseconds" },
    ];

    this.metrics.push(...points);
    this.emit("metrics", points);
  }

  getMetrics(): MetricPoint[] {
    return [...this.metrics];
  }

  clear(): void {
    this.metrics = [];
  }
}

export function createBenchmarkRunner(options: BenchmarkRunnerOptions): BenchmarkRunner {
  return new BenchmarkRunner(options);
}