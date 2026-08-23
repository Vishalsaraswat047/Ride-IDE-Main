import { z } from "zod";

export const LanguageSchema = z.enum([
  "python", "c", "cpp", "java", "javascript", "typescript", 
  "rust", "go", "php", "ruby", "kotlin", "swift", "csharp", 
  "dart", "sql", "html", "css", "shell", "bash"
]);
export type Language = z.infer<typeof LanguageSchema>;

export const FrodgeModeSchema = z.enum([
  "ask", "edit", "build", "debug", "review", 
  "refactor", "test", "architect", "deploy", "fullbuild"
]);
export type FrodgeMode = z.infer<typeof FrodgeModeSchema>;

export const SeveritySchema = z.enum(["critical", "high", "medium", "low", "info"]);
export type Severity = z.infer<typeof SeveritySchema>;

export const FileChangeTypeSchema = z.enum(["create", "modify", "delete", "rename", "move"]);
export type FileChangeType = z.infer<typeof FileChangeTypeSchema>;

export const TestTypeSchema = z.enum(["unit", "integration", "e2e", "api", "performance", "mutation", "regression"]);
export type TestType = z.infer<typeof TestTypeSchema>;

export const DeploymentTargetSchema = z.enum(["local", "docker", "kubernetes", "vercel", "netlify", "aws", "gcp", "azure", "heroku", "railway", "fly"]);
export type DeploymentTarget = z.infer<typeof DeploymentTargetSchema>;

export const ProjectTypeSchema = z.enum([
  "web_app", "api", "cli", "library", "mobile", "desktop", 
  "fullstack", "microservice", "monorepo", "unknown"
]);
export type ProjectType = z.infer<typeof ProjectTypeSchema>;

export const FileSchema = z.object({
  path: z.string(),
  content: z.string(),
  language: LanguageSchema,
  size: z.number(),
  hash: z.string(),
  lastModified: z.number(),
  symbols: z.array(z.object({
    name: z.string(),
    type: z.enum(["function", "class", "interface", "type", "variable", "constant", "enum"]),
    line: z.number(),
    column: z.number(),
    signature: z.string().optional(),
    documentation: z.string().optional(),
  })).default([]),
  imports: z.array(z.object({
    source: z.string(),
    specifiers: z.array(z.string()),
    isDefault: z.boolean().optional(),
  })).default([]),
  exports: z.array(z.object({
    name: z.string(),
    type: z.enum(["default", "named", "namespace"]),
    isReexport: z.boolean().optional(),
  })).default([]),
  dependencies: z.array(z.string()).default([]),
  complexity: z.number().default(0),
  testCoverage: z.number().optional(),
});
export type FileInfo = z.infer<typeof FileSchema>;

export const RepositorySchema = z.object({
  root: z.string(),
  name: z.string(),
  type: ProjectTypeSchema,
  languages: z.array(LanguageSchema).default([]),
  files: z.array(FileSchema).default([]),
  totalFiles: z.number().default(0),
  totalLines: z.number().default(0),
  dependencies: z.record(z.object({
    version: z.string(),
    type: z.enum(["production", "development", "peer", "optional"]),
    license: z.string().optional(),
    vulnerabilities: z.array(z.object({
      severity: SeveritySchema,
      cve: z.string().optional(),
      description: z.string(),
    })).default([]),
  })).default({}),
  gitInfo: z.object({
    branch: z.string(),
    commit: z.string(),
    remote: z.string().optional(),
    status: z.enum(["clean", "dirty", "conflict"]),
    ahead: z.number().default(0),
    behind: z.number().default(0),
    stashes: z.number().default(0),
  }).optional(),
  architecture: z.object({
    patterns: z.array(z.string()).default([]),
    layers: z.array(z.string()).default([]),
    modules: z.array(z.object({
      name: z.string(),
      files: z.array(z.string()),
      dependencies: z.array(z.string()),
      responsibility: z.string(),
    })).default([]),
    entryPoints: z.array(z.string()).default([]),
    dataFlow: z.array(z.object({
      from: z.string(),
      to: z.string(),
      type: z.string(),
    })).default([]),
  }).default({ patterns: [], layers: [], modules: [], entryPoints: [], dataFlow: [] }),
  testSuite: z.object({
    frameworks: z.array(z.string()).default([]),
    coverage: z.number().optional(),
    testFiles: z.array(z.string()).default([]),
    lastRun: z.number().optional(),
    results: z.object({
      passed: z.number().default(0),
      failed: z.number().default(0),
      skipped: z.number().default(0),
      duration: z.number().default(0),
    }).optional(),
  }).default({ frameworks: [], testFiles: [] }),
  buildConfig: z.object({
    buildTool: z.string().optional(),
    scripts: z.record(z.string()).default({}),
    outputDir: z.string().optional(),
    target: z.string().optional(),
  }).default({ scripts: {} }),
  configFiles: z.array(z.object({
    path: z.string(),
    type: z.string(),
    content: z.string(),
  })).default([]),
});
export type Repository = z.infer<typeof RepositorySchema>;

export const CodeChangeSchema = z.object({
  id: z.string(),
  type: FileChangeTypeSchema,
  path: z.string(),
  oldContent: z.string().optional(),
  newContent: z.string().optional(),
  diff: z.string().optional(),
  reason: z.string(),
  relatedChanges: z.array(z.string()).default([]),
  riskLevel: SeveritySchema.default("medium"),
  testsRequired: z.boolean().default(true),
  reviewRequired: z.boolean().default(false),
});
export type CodeChange = z.infer<typeof CodeChangeSchema>;

export const PlanStepSchema = z.object({
  id: z.string(),
  order: z.number(),
  title: z.string(),
  description: z.string(),
  agent: z.enum(["architect", "implementer", "reviewer", "tester", "debugger", "documenter", "refactorer", "optimizer", "security_auditor", "devops"]),
  estimatedDuration: z.number(),
  dependencies: z.array(z.string()).default([]),
  filesToModify: z.array(z.string()).default([]),
  validationCriteria: z.array(z.string()).default([]),
  rollbackPlan: z.string().optional(),
});
export type PlanStep = z.infer<typeof PlanStepSchema>;

export const ImplementationPlanSchema = z.object({
  id: z.string(),
  goal: z.string(),
  steps: z.array(PlanStepSchema).default([]),
  estimatedTotalDuration: z.number(),
  riskAssessment: z.object({
    overall: SeveritySchema.default("medium"),
    risks: z.array(z.object({
      step: z.string(),
      risk: z.string(),
      severity: SeveritySchema,
      mitigation: z.string(),
    })).default([]),
  }).default({ overall: "medium", risks: [] }),
  prerequisites: z.array(z.string()).default([]),
  successCriteria: z.array(z.string()).default([]),
});
export type ImplementationPlan = z.infer<typeof ImplementationPlanSchema>;

export const TestCaseSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: TestTypeSchema,
  file: z.string(),
  target: z.string(),
  description: z.string(),
  setup: z.string().optional(),
  teardown: z.string().optional(),
  assertions: z.array(z.string()).default([]),
  testData: z.record(z.unknown()).default({}),
  expectedOutcome: z.string(),
  priority: z.enum(["critical", "high", "medium", "low"]).default("medium"),
});
export type TestCase = z.infer<typeof TestCaseSchema>;

export const TestResultSchema = z.object({
  testId: z.string(),
  passed: z.boolean(),
  duration: z.number(),
  output: z.string().optional(),
  error: z.string().optional(),
  coverage: z.object({
    lines: z.number().optional(),
    functions: z.number().optional(),
    branches: z.number().optional(),
  }).optional(),
});
export type TestResult = z.infer<typeof TestResultSchema>;

export const TestSuiteSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: TestTypeSchema,
  tests: z.array(TestCaseSchema).default([]),
  setup: z.string().optional(),
  teardown: z.string().optional(),
  configuration: z.record(z.unknown()).default({}),
});
export type TestSuite = z.infer<typeof TestSuiteSchema>;

export const DebugSessionSchema = z.object({
  id: z.string(),
  error: z.object({
    type: z.string(),
    message: z.string(),
    stack: z.string().optional(),
    file: z.string().optional(),
    line: z.number().optional(),
    column: z.number().optional(),
  }),
  context: z.object({
    files: z.array(FileSchema).default([]),
    variables: z.record(z.unknown()).default({}),
    callStack: z.array(z.object({
      function: z.string(),
      file: z.string(),
      line: z.number(),
      variables: z.record(z.unknown()),
    })).default([]),
    breakpoints: z.array(z.object({
      file: z.string(),
      line: z.number(),
      condition: z.string().optional(),
    })).default([]),
    watchExpressions: z.array(z.string()).default([]),
  }).default({ files: [], variables: {}, callStack: [], breakpoints: [], watchExpressions: [] }),
  hypotheses: z.array(z.object({
    id: z.string(),
    description: z.string(),
    probability: z.number().min(0).max(1),
    testPlan: z.string(),
    status: z.enum(["pending", "testing", "confirmed", "rejected"]).default("pending"),
  })).default([]),
  fix: z.object({
    description: z.string(),
    changes: z.array(CodeChangeSchema).default([]),
    testsAdded: z.array(TestCaseSchema).default([]),
    verified: z.boolean().default(false),
  }).optional(),
  status: z.enum(["analyzing", "hypothesizing", "testing", "fixing", "verifying", "resolved", "failed"]).default("analyzing"),
  createdAt: z.number(),
  updatedAt: z.number(),
});
export type DebugSession = z.infer<typeof DebugSessionSchema>;

export const RefactoringOpportunitySchema = z.object({
  id: z.string(),
  type: z.enum(["duplicate", "complexity", "naming", "structure", "dead_code", "pattern", "performance", "security"]),
  severity: SeveritySchema,
  files: z.array(z.string()).default([]),
  description: z.string(),
  suggestion: z.string(),
  estimatedEffort: z.enum(["trivial", "small", "medium", "large"]),
  automated: z.boolean().default(false),
  impact: z.object({
    maintainability: z.number().default(0),
    performance: z.number().default(0),
    readability: z.number().default(0),
    testability: z.number().default(0),
  }).default({ maintainability: 0, performance: 0, readability: 0, testability: 0 }),
});
export type RefactoringOpportunity = z.infer<typeof RefactoringOpportunitySchema>;

export const PerformanceIssueSchema = z.object({
  id: z.string(),
  type: z.enum(["cpu", "memory", "io", "network", "database", "rendering", "bundle_size", "algorithm"]),
  severity: SeveritySchema,
  location: z.object({
    file: z.string(),
    function: z.string().optional(),
    line: z.number().optional(),
  }),
  description: z.string(),
  metrics: z.object({
    current: z.number(),
    target: z.number(),
    unit: z.string(),
  }),
  rootCause: z.string(),
  suggestions: z.array(z.string()).default([]),
  estimatedImpact: z.object({
    improvement: z.number(),
    confidence: z.number().min(0).max(1),
  }),
});
export type PerformanceIssue = z.infer<typeof PerformanceIssueSchema>;

export const SecurityFindingSchema = z.object({
  id: z.string(),
  type: z.enum(["secret", "vulnerability", "injection", "auth", "authz", "crypto", "config", "dependency"]),
  severity: SeveritySchema,
  cwe: z.string().optional(),
  cve: z.string().optional(),
  location: z.object({
    file: z.string(),
    line: z.number().optional(),
    function: z.string().optional(),
  }),
  description: z.string(),
  impact: z.string(),
  remediation: z.string(),
  references: z.array(z.string()).default([]),
  fixable: z.boolean().default(false),
  autoFix: z.string().optional(),
});
export type SecurityFinding = z.infer<typeof SecurityFindingSchema>;

export const DatabaseSchema = z.object({
  type: z.enum(["postgresql", "mysql", "sqlite", "mongodb", "redis", "other"]),
  tables: z.array(z.object({
    name: z.string(),
    columns: z.array(z.object({
      name: z.string(),
      type: z.string(),
      nullable: z.boolean().default(false),
      primary: z.boolean().default(false),
      unique: z.boolean().default(false),
      default: z.string().optional(),
      references: z.object({
        table: z.string(),
        column: z.string(),
      }).optional(),
    })).default([]),
    indexes: z.array(z.object({
      name: z.string(),
      columns: z.array(z.string()),
      unique: z.boolean().default(false),
    })).default([]),
    foreignKeys: z.array(z.object({
      column: z.string(),
      references: z.object({
        table: z.string(),
        column: z.string(),
      }),
      onDelete: z.string().optional(),
      onUpdate: z.string().optional(),
    })).default([]),
  })).default([]),
  migrations: z.array(z.object({
    id: z.string(),
    name: z.string(),
    up: z.string(),
    down: z.string(),
    applied: z.boolean().default(false),
  })).default([]),
  orm: z.string().optional(),
  connectionString: z.string().optional(),
});
export type DatabaseSchema = z.infer<typeof DatabaseSchema>;

export const DeploymentConfigSchema = z.object({
  target: DeploymentTargetSchema,
  environment: z.enum(["development", "staging", "production", "preview"]),
  buildCommand: z.string(),
  startCommand: z.string().optional(),
  environmentVariables: z.record(z.string()).default({}),
  secrets: z.array(z.string()).default([]),
  healthCheck: z.string().optional(),
  scaling: z.object({
    min: z.number().default(1),
    max: z.number().default(10),
    cpuThreshold: z.number().default(70),
  }).optional(),
  domains: z.array(z.string()).default([]),
  ssl: z.boolean().default(true),
  rollbackOnFailure: z.boolean().default(true),
});
export type DeploymentConfig = z.infer<typeof DeploymentConfigSchema>;

export const FrodgeContextSchema = z.object({
  repository: RepositorySchema.optional(),
  currentFile: FileSchema.optional(),
  openFiles: z.array(FileSchema).default([]),
  cursorPosition: z.object({
    file: z.string(),
    line: z.number(),
    column: z.number(),
  }).optional(),
  selection: z.object({
    file: z.string(),
    startLine: z.number(),
    endLine: z.number(),
    startColumn: z.number(),
    endColumn: z.number(),
  }).optional(),
  gitStatus: z.object({
    staged: z.array(z.string()).default([]),
    unstaged: z.array(z.string()).default([]),
    untracked: z.array(z.string()).default([]),
  }).optional(),
  terminalOutput: z.string().optional(),
  testResults: z.array(TestResultSchema).default([]),
  debugSession: DebugSessionSchema.optional(),
  activePlan: ImplementationPlanSchema.optional(),
  completedSteps: z.array(z.string()).default([]),
  userPreferences: z.record(z.unknown()).default({}),
  projectSettings: z.record(z.unknown()).default({}),
});
export type FrodgeContext = z.infer<typeof FrodgeContextSchema>;

export const FrodgeRequestSchema = z.object({
  mode: FrodgeModeSchema,
  prompt: z.string(),
  context: FrodgeContextSchema.optional(),
  options: z.object({
    autoApply: z.boolean().default(false),
    requireConfirmation: z.boolean().default(true),
    maxSteps: z.number().default(50),
    timeout: z.number().default(300000),
    parallelAgents: z.boolean().default(true),
    generateTests: z.boolean().default(true),
    runTests: z.boolean().default(true),
    verifyBuild: z.boolean().default(true),
    deployOnSuccess: z.boolean().default(false),
  }).default({}),
});
export type FrodgeRequest = z.infer<typeof FrodgeRequestSchema>;

export const FrodgeResponseSchema = z.object({
  success: z.boolean(),
  mode: FrodgeModeSchema,
  message: z.string(),
  plan: ImplementationPlanSchema.optional(),
  changes: z.array(CodeChangeSchema).default([]),
  testsGenerated: z.array(TestCaseSchema).default([]),
  testResults: z.array(TestResultSchema).default([]),
  debugSession: DebugSessionSchema.optional(),
  refactoringOpportunities: z.array(RefactoringOpportunitySchema).default([]),
  performanceIssues: z.array(PerformanceIssueSchema).default([]),
  securityFindings: z.array(SecurityFindingSchema).default([]),
  documentation: z.string().optional(),
  deploymentConfig: DeploymentConfigSchema.optional(),
  metrics: z.object({
    filesModified: z.number().default(0),
    linesAdded: z.number().default(0),
    linesRemoved: z.number().default(0),
    testsAdded: z.number().default(0),
    testsPassed: z.number().default(0),
    testsFailed: z.number().default(0),
    coverageChange: z.number().default(0),
    buildTime: z.number().default(0),
    testTime: z.number().default(0),
    totalTime: z.number().default(0),
  }).default({}),
  errors: z.array(z.string()).default([]),
  warnings: z.array(z.string()).default([]),
  nextSteps: z.array(z.string()).default([]),
  sharedState: z.record(z.unknown()).default({}),
});
export type FrodgeResponse = z.infer<typeof FrodgeResponseSchema>;

export const SharedWorldModelSchema = z.object({
  repository: RepositorySchema.optional(),
  activePlan: ImplementationPlanSchema.optional(),
  completedTasks: z.array(z.string()).default([]),
  pendingTasks: z.array(z.string()).default([]),
  sharedState: z.record(z.unknown()).default({}),
  ryzenDiscoveries: z.array(z.object({
    source: z.string(),
    data: z.unknown(),
    timestamp: z.number(),
    relevance: z.number().min(0).max(1),
  })).default([]),
  frodgeArtifacts: z.array(z.object({
    type: z.string(),
    data: z.unknown(),
    timestamp: z.number(),
  })).default([]),
  verificationResults: z.array(z.object({
    check: z.string(),
    passed: z.boolean(),
    details: z.string(),
    timestamp: z.number(),
  })).default([]),
  lastSync: z.number(),
});
export type SharedWorldModel = z.infer<typeof SharedWorldModelSchema>;

export interface FrodgeEngine {
  initialize(context: FrodgeContext): Promise<void>;
  execute(request: FrodgeRequest): Promise<FrodgeResponse>;
  getContext(): FrodgeContext;
  updateContext(partial: Partial<FrodgeContext>): void;
  getSharedWorldModel(): SharedWorldModel;
  updateSharedWorldModel(partial: Partial<SharedWorldModel>): void;
  on(event: string, listener: (...args: unknown[]) => void): void;
  off(event: string, listener: (...args: unknown[]) => void): void;
}