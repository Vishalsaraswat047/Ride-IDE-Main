import { z } from "zod";

export const BenchmarkStatusSchema = z.enum([
  "pending",
  "running",
  "completed",
  "failed",
  "cancelled",
  "timeout"
]);
export type BenchmarkStatus = z.infer<typeof BenchmarkStatusSchema>;

export const TaskStatusSchema = z.enum([
  "pending",
  "running",
  "passed",
  "failed",
  "timeout",
  "skipped",
  "error"
]);
export type TaskStatus = z.infer<typeof TaskStatusSchema>;

export const ModelTypeSchema = z.enum(["frodge", "ryzen", "frodge-ryzen"]);
export type ModelType = z.infer<typeof ModelTypeSchema>;

export const BenchmarkCategorySchema = z.enum([
  "code-generation",
  "repository-engineering",
  "debugging",
  "swe-bench",
  "coding-languages",
  "full-stack",
  "agentic-coding",
  "browser-navigation",
  "web-research",
  "multi-step-browser",
  "computer-use",
  "error-recovery",
  "long-horizon",
  "human-intervention"
]);
export type BenchmarkCategory = z.infer<typeof BenchmarkCategorySchema>;

export const DifficultySchema = z.enum(["trivial", "easy", "medium", "hard", "expert"]);
export type Difficulty = z.infer<typeof DifficultySchema>;

export const PrioritySchema = z.enum(["critical", "high", "medium", "low"]);
export type Priority = z.infer<typeof PrioritySchema>;

export const TestCaseSchema = z.object({
  id: z.string(),
  category: BenchmarkCategorySchema,
  subcategory: z.string().optional(),
  title: z.string(),
  description: z.string(),
  difficulty: DifficultySchema,
  priority: PrioritySchema.default("medium"),
  tags: z.array(z.string()).default([]),
  estimatedDuration: z.number().default(300000),
  timeout: z.number().default(600000),
  metadata: z.record(z.unknown()).default({}),
  expectedResult: z.string().optional(),
  passCriteria: z.array(z.string()).default([]),
  failCriteria: z.array(z.string()).default([]),
  environment: z.object({
    os: z.string().optional(),
    cpu: z.string().optional(),
    ram: z.string().optional(),
    gpu: z.string().optional(),
    nodeVersion: z.string().optional(),
    rideVersion: z.string().optional(),
    modelVersion: z.string().optional(),
    networkCondition: z.string().optional(),
  }).default({}),
  hidden: z.boolean().default(false),
  dataset: z.enum(["development", "validation", "hidden", "public"]).default("development"),
});
export type TestCase = z.infer<typeof TestCaseSchema>;

export const TestResultSchema = z.object({
  testCaseId: z.string(),
  status: TaskStatusSchema,
  startedAt: z.number(),
  completedAt: z.number().optional(),
  duration: z.number().optional(),
  output: z.string().optional(),
  error: z.string().optional(),
  metrics: z.object({
    testsPassed: z.number().default(0),
    testsFailed: z.number().default(0),
    testsTotal: z.number().default(0),
    coverage: z.number().optional(),
    compilationSuccess: z.boolean().optional(),
    runtimeSuccess: z.boolean().optional(),
    functionalCorrectness: z.number().optional(),
    humanInterventions: z.number().default(0),
    recoveryAttempts: z.number().default(0),
    recoverySuccess: z.boolean().optional(),
    actionAccuracy: z.number().optional(),
    navigationAccuracy: z.number().optional(),
    resourceUsage: z.object({
      cpuAvg: z.number().optional(),
      cpuPeak: z.number().optional(),
      ramAvg: z.number().optional(),
      ramPeak: z.number().optional(),
      gpuAvg: z.number().optional(),
      gpuPeak: z.number().optional(),
      energy: z.number().optional(),
      tokensPerSecond: z.number().optional(),
      timeToFirstResponse: z.number().optional(),
    }).optional(),
  }).default({}),
  artifacts: z.array(z.object({
    type: z.enum(["file", "log", "screenshot", "video", "coverage", "patch", "diff"]),
    path: z.string(),
    description: z.string().optional(),
  })).default([]),
  rawOutput: z.string().optional(),
});
export type TestResult = z.infer<typeof TestResultSchema>;

export const BenchmarkRunSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().optional(),
  modelType: ModelTypeSchema,
  modelVersion: z.string(),
  categories: z.array(BenchmarkCategorySchema).default([]),
  status: BenchmarkStatusSchema.default("pending"),
  startedAt: z.number(),
  completedAt: z.number().optional(),
  duration: z.number().optional(),
  testCases: z.array(z.string()).default([]),
  results: z.array(TestResultSchema).default([]),
  summary: z.object({
    total: z.number().default(0),
    passed: z.number().default(0),
    failed: z.number().default(0),
    timeout: z.number().default(0),
    skipped: z.number().default(0),
    error: z.number().default(0),
    successRate: z.number().default(0),
    avgDuration: z.number().default(0),
    medianDuration: z.number().default(0),
    p90Duration: z.number().default(0),
    totalTestsPassed: z.number().default(0),
    totalTestsFailed: z.number().default(0),
    coverage: z.number().optional(),
    bugsFixed: z.number().default(0),
    recoveryRate: z.number().optional(),
    humanInterventionRate: z.number().optional(),
    actionAccuracy: z.number().optional(),
    navigationAccuracy: z.number().optional(),
    recoveryRate: z.number().optional(),
    humanInterventionRate: z.number().optional(),
    efficiencyScore: z.number().optional(),
  }).default({}),
  environment: z.object({
    os: z.string(),
    cpu: z.string(),
    ram: z.string(),
    gpu: z.string().optional(),
    nodeVersion: z.string(),
    rideVersion: z.string(),
    frodgeVersion: z.string().optional(),
    ryzenVersion: z.string().optional(),
    modelConfig: z.record(z.unknown()).default({}),
    quantization: z.string().optional(),
    temperature: z.number().optional(),
    networkCondition: z.string().optional(),
  }).default({}),
  metadata: z.record(z.unknown()).default({}),
});
export type BenchmarkRun = z.infer<typeof BenchmarkRunSchema>;

export const BenchmarkSuiteSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  category: BenchmarkCategorySchema,
  testCases: z.array(TestCaseSchema).default([]),
  version: z.string().default("1.0.0"),
  createdAt: z.number(),
  updatedAt: z.number(),
  tags: z.array(z.string()).default([]),
  maintainer: z.string().optional(),
  documentation: z.string().optional(),
});
export type BenchmarkSuite = z.infer<typeof BenchmarkSuiteSchema>;

export const EnvironmentSnapshotSchema = z.object({
  id: z.string(),
  timestamp: z.number(),
  os: z.string(),
  cpu: z.string(),
  ram: z.string(),
  gpu: z.string().optional(),
  nodeVersion: z.string(),
  rideVersion: z.string(),
  frodgeVersion: z.string().optional(),
  ryzenVersion: z.string().optional(),
  modelConfig: z.record(z.unknown()).default({}),
  quantization: z.string().optional(),
  temperature: z.number().optional(),
  networkCondition: z.string().optional(),
  diskSpace: z.number().optional(),
  availableMemory: z.number().optional(),
});
export type EnvironmentSnapshot = z.infer<typeof EnvironmentSnapshotSchema>;

export const MetricPointSchema = z.object({
  timestamp: z.number(),
  name: z.string(),
  value: z.number(),
  unit: z.string(),
  tags: z.record(z.string()).default({}),
});
export type MetricPoint = z.infer<typeof MetricPointSchema>;

export const ComparisonResultSchema = z.object({
  benchmarkId: z.string(),
  modelA: z.string(),
  modelB: z.string(),
  modelAVersion: z.string(),
  modelBVersion: z.string(),
  metric: z.string(),
  modelAValue: z.number(),
  modelBValue: z.number(),
  difference: z.number(),
  percentageDiff: z.number(),
  statisticallySignificant: z.boolean().default(false),
  pValue: z.number().optional(),
  confidenceInterval: z.tuple([z.number(), z.number()]).optional(),
});
export type ComparisonResult = z.infer<typeof ComparisonResultSchema>;

export const ConfidenceIntervalSchema = z.object({
  lower: z.number(),
  upper: z.number(),
  confidence: z.number().default(0.95),
});
export type ConfidenceInterval = z.infer<typeof ConfidenceIntervalSchema>;

export const VersionHistoryEntrySchema = z.object({
  version: z.string(),
  modelType: ModelTypeSchema,
  date: z.number(),
  benchmarks: z.array(z.object({
    benchmarkId: z.string(),
    successRate: z.number(),
    totalTasks: z.number(),
    passedTasks: z.number(),
    metrics: z.record(z.number()).default({}),
  })).default([]),
  notes: z.string().optional(),
});
export type VersionHistoryEntry = z.infer<typeof VersionHistoryEntrySchema>;

export const PricingTierSchema = z.enum(["basic", "student", "developer", "team", "enterprise"]);
export type PricingTier = z.infer<typeof PricingTierSchema>;

export const AccessLevelSchema = z.object({
  tier: PricingTierSchema,
  frodge: z.object({
    enabled: z.boolean(),
    promptLimit: z.number().optional(),
    unlimited: z.boolean().default(false),
    features: z.array(z.string()).default([]),
  }).default({}),
  ryzen: z.object({
    enabled: z.boolean(),
    trialDays: z.number().optional(),
    unlimited: z.boolean().default(false),
    advancedFeatures: z.boolean().default(false),
    features: z.array(z.string()).default([]),
  }).default({}),
  both: z.boolean().default(false),
});
export type AccessLevel = z.infer<typeof AccessLevelSchema>;

export const DEFAULT_ACCESS_LEVELS: Record<PricingTier, AccessLevel> = {
  basic: {
    tier: "basic",
    frodge: { enabled: true, promptLimit: 20, unlimited: false, features: ["basic-coding"] },
    ryzen: { enabled: false, trialDays: 7, unlimited: false, advancedFeatures: false, features: [] },
    both: false,
  },
  student: {
    tier: "student",
    frodge: { enabled: true, promptLimit: -1, unlimited: true, features: ["basic-coding", "debugging", "testing"] },
    ryzen: { enabled: true, trialDays: 7, unlimited: false, advancedFeatures: false, features: ["browser-basic", "research"] },
    both: false,
  },
  developer: {
    tier: "developer",
    frodge: { enabled: true, promptLimit: -1, unlimited: true, features: ["basic-coding", "debugging", "testing", "refactoring", "architecture", "deployment"] },
    ryzen: { enabled: true, trialDays: -1, unlimited: true, advancedFeatures: true, features: ["browser-full", "research", "computer-use", "recovery", "long-horizon"] },
    both: true,
  },
  team: {
    tier: "team",
    frodge: { enabled: true, promptLimit: -1, unlimited: true, features: ["basic-coding", "debugging", "testing", "refactoring", "architecture", "deployment", "team-collab", "shared-context"] },
    ryzen: { enabled: true, trialDays: -1, unlimited: true, advancedFeatures: true, features: ["browser-full", "research", "computer-use", "recovery", "long-horizon", "team-workflows"] },
    both: true,
  },
  enterprise: {
    tier: "enterprise",
    frodge: { enabled: true, promptLimit: -1, unlimited: true, features: ["basic-coding", "debugging", "testing", "refactoring", "architecture", "deployment", "team-collab", "shared-context", "custom-models", "on-premise", "sla", "support"] },
    ryzen: { enabled: true, trialDays: -1, unlimited: true, advancedFeatures: true, features: ["browser-full", "research", "computer-use", "recovery", "long-horizon", "team-workflows", "custom-integrations", "sla", "support"] },
    both: true,
  },
};

export interface BenchmarkEngine {
  initialize(config: BenchmarkConfig): Promise<void>;
  runBenchmark(suiteId: string, modelType: ModelType, modelVersion: string): Promise<BenchmarkRun>;
  runTestCase(testCase: TestCase, modelType: ModelType): Promise<TestResult>;
  cancel(): Promise<void>;
  getStatus(): BenchmarkStatus;
  on(event: string, listener: (...args: unknown[]) => void): void;
}

export interface BenchmarkConfig {
  modelType: ModelType;
  modelVersion: string;
  modelEndpoint: string;
  modelApiKey?: string;
  timeout: number;
  maxConcurrency: number;
  enableArtifacts: boolean;
  artifactPath: string;
  enableMetrics: boolean;
  metricsInterval: number;
  retryFailed: boolean;
  maxRetries: number;
  environment: EnvironmentSnapshot;
}

export type { 
  BenchmarkStatus, TaskStatus, ModelType, BenchmarkCategory, Difficulty, Priority,
  TestCase, TestResult, BenchmarkRun, BenchmarkSuite, EnvironmentSnapshot,
  MetricPoint, ComparisonResult, ConfidenceInterval, VersionHistoryEntry,
  PricingTier, AccessLevel
};