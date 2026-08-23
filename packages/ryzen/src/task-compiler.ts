import { randomUUID } from "node:crypto";
import { z } from "zod";
import { type Goal, type TaskNode, type TaskGraph, type Skill, type SkillRegistry, type CapabilityGraph, type RiskLevel, type EscalationLevel, type ObservationSource, type ToolCategory, GoalSchema, TaskNodeSchema, TaskGraphSchema, SkillSchema } from "./types";

export interface TaskCompilerOptions {
  skillRegistry: SkillRegistry;
  capabilityGraph: CapabilityGraph;
  defaultMaxRetries?: number;
  checkpointInterval?: number;
  enableParallelOptimization?: boolean;
  enableFrodgeIntegration?: boolean;
  enableBatchProcessing?: boolean;
  frodgeEndpoint?: string;
}

export interface TaskTemplate {
  name: string;
  skill: string;
  action: string;
  description: string;
  inputs: Record<string, unknown>;
  expectedOutput?: unknown;
  dependencies: string[];
  checkpoint?: boolean;
  escalationLevel: EscalationLevel;
  observationSpec?: { source: ObservationSource; query: string; expected?: unknown };
  validationRules?: Array<{ type: "equals" | "contains" | "matches" | "custom"; expected?: unknown; tolerance?: number }>;
  parallelizable?: boolean;
  batchable?: boolean;
  retryPolicy?: { maxRetries: number; backoffMs: number; retryableErrors: string[] };
  timeoutMs?: number;
  metadata?: Record<string, unknown>;
}

export interface DecompositionResult {
  nodes: TaskNode[];
  edges: TaskGraph["edges"];
  parallelGroups: string[][];
  criticalPath: string[];
  estimatedDuration: number;
}

export interface FrodgeCodeRequest {
  taskType: "plan" | "scaffold" | "generate" | "modify" | "analyze" | "refactor" | "test" | "debug";
  context: {
    projectType?: string;
    framework?: string;
    language?: string;
    styling?: string;
    database?: string;
    auth?: string;
    existingCode?: string;
    fileStructure?: string;
    constraints?: string[];
    requirements?: string[];
  };
  prompt: string;
  outputFormat: "files" | "diff" | "plan" | "analysis";
}

const ADVANCED_TEMPLATES: Record<string, TaskTemplate[]> = {
  research: [
    { name: "init_research", skill: "browser", action: "open", description: "Initialize research session", inputs: { url: "about:blank" }, dependencies: [], checkpoint: false, escalationLevel: "deterministic", observationSpec: { source: "dom", query: "browser ready" }, parallelizable: false },
    { name: "search_primary", skill: "browser", action: "search", description: "Primary search for query", inputs: { query: "{{goal.entities.query}}", engine: "google" }, dependencies: ["init_research"], checkpoint: false, escalationLevel: "deterministic", observationSpec: { source: "dom", query: "results loaded" }, parallelizable: true },
    { name: "search_secondary", skill: "browser", action: "search", description: "Secondary search for broader coverage", inputs: { query: "{{goal.entities.query}}", engine: "duckduckgo" }, dependencies: ["init_research"], checkpoint: false, escalationLevel: "deterministic", observationSpec: { source: "dom", query: "results loaded" }, parallelizable: true },
    { name: "search_specialized", skill: "browser", action: "search", description: "Specialized search (GitHub, StackOverflow, etc.)", inputs: { query: "{{goal.entities.query}} site:github.com OR site:stackoverflow.com" }, dependencies: ["init_research"], checkpoint: false, escalationLevel: "deterministic", observationSpec: { source: "dom", query: "results loaded" }, parallelizable: true },
    { name: "collect_results", skill: "browser", action: "extract", description: "Collect and deduplicate results", inputs: { selector: "div.g, article, .result, .search-result" }, dependencies: ["search_primary", "search_secondary", "search_specialized"], checkpoint: true, escalationLevel: "deterministic", observationSpec: { source: "dom", query: "results extracted" }, batchable: true },
    { name: "filter_rank", skill: "ride", action: "analyze", description: "Filter and rank by relevance", inputs: { data: "{{collect_results.result}}", criteria: "{{goal.successCriteria}}" }, dependencies: ["collect_results"], checkpoint: true, escalationLevel: "local_model", observationSpec: { source: "ide", query: "ranking complete" } },
    { name: "deep_dive", skill: "browser", action: "navigate", description: "Deep dive into top results", inputs: { urls: "{{filter_rank.result.topUrls}}" }, dependencies: ["filter_rank"], checkpoint: false, escalationLevel: "deterministic", observationSpec: { source: "dom", query: "pages loaded" }, batchable: true, parallelizable: true },
    { name: "extract_content", skill: "browser", action: "extract", description: "Extract detailed content", inputs: { selector: "main, article, .content, .post, .markdown-body" }, dependencies: ["deep_dive"], checkpoint: true, escalationLevel: "deterministic", batchable: true },
    { name: "synthesize", skill: "ride", action: "transform", description: "Synthesize findings into report", inputs: { data: "{{extract_content.result}}", format: "markdown", template: "research-report" }, dependencies: ["extract_content"], checkpoint: true, escalationLevel: "frodge" },
    { name: "save_report", skill: "ride", action: "create_file", description: "Save final research report", inputs: { path: "research/{{goal.entities.query | slugify}}-{{timestamp}}.md", content: "{{synthesize.result}}" }, dependencies: ["synthesize"], checkpoint: true, escalationLevel: "deterministic" },
  ],
  create: [
    { name: "analyze_requirements", skill: "ride", action: "analyze", description: "Analyze requirements and constraints", inputs: { prompt: "{{goal.rawInput}}", entities: "{{goal.entities}}", constraints: "{{goal.constraints}}" }, dependencies: [], checkpoint: true, escalationLevel: "frodge", observationSpec: { source: "ide", query: "requirements analyzed" } },
    { name: "design_architecture", skill: "ride", action: "plan", description: "Design system architecture", inputs: { requirements: "{{analyze_requirements.result}}", preferences: "{{goal.metadata.optimizationHints}}" }, dependencies: ["analyze_requirements"], checkpoint: true, escalationLevel: "frodge", observationSpec: { source: "ide", query: "architecture designed" } },
    { name: "plan_project_structure", skill: "ride", action: "plan", description: "Plan detailed project structure", inputs: { architecture: "{{design_architecture.result}}", framework: "{{goal.entities.framework}}", styling: "{{goal.entities.styling}}", language: "{{goal.entities.language}}", features: "{{goal.entities.features}}" }, dependencies: ["design_architecture"], checkpoint: true, escalationLevel: "frodge" },
    { name: "generate_configs", skill: "ride", action: "generate", description: "Generate configuration files", inputs: { structure: "{{plan_project_structure.result}}", configs: ["package.json", "tsconfig.json", "vite.config.ts", "tailwind.config.js", ".eslintrc", ".prettierrc", ".gitignore", "README.md"] }, dependencies: ["plan_project_structure"], checkpoint: true, escalationLevel: "frodge", parallelizable: true, batchable: true },
    { name: "scaffold_core", skill: "ride", action: "scaffold", description: "Scaffold core application files", inputs: { structure: "{{plan_project_structure.result}}", templates: ["entry", "app", "routes", "layouts", "components/ui", "lib/utils", "hooks", "types", "styles"] }, dependencies: ["plan_project_structure"], checkpoint: true, escalationLevel: "frodge", parallelizable: true, batchable: true },
    { name: "generate_features", skill: "ride", action: "generate", description: "Generate feature-specific code", inputs: { features: "{{goal.entities.features}}", context: "{{plan_project_structure.result}}" }, dependencies: ["scaffold_core"], checkpoint: true, escalationLevel: "frodge", parallelizable: true, batchable: true },
    { name: "setup_database", skill: "ride", action: "generate", description: "Setup database schema and ORM", inputs: { database: "{{goal.entities.database}}", orm: "prisma", schema: "{{design_architecture.result.database}}" }, dependencies: ["plan_project_structure"], checkpoint: true, escalationLevel: "frodge", parallelizable: true },
    { name: "setup_auth", skill: "ride", action: "generate", description: "Setup authentication", inputs: { auth: "{{goal.entities.auth}}", framework: "{{goal.entities.framework}}" }, dependencies: ["plan_project_structure"], checkpoint: true, escalationLevel: "frodge", parallelizable: true },
    { name: "install_deps", skill: "terminal", action: "run", description: "Install all dependencies", inputs: { command: "npm install" }, dependencies: ["generate_configs", "scaffold_core", "generate_features", "setup_database", "setup_auth"], checkpoint: true, escalationLevel: "deterministic", observationSpec: { source: "terminal", query: "dependencies installed" } },
    { name: "run_lint", skill: "terminal", action: "run", description: "Run linter to verify code quality", inputs: { command: "npm run lint" }, dependencies: ["install_deps"], checkpoint: false, escalationLevel: "deterministic", parallelizable: true },
    { name: "run_typecheck", skill: "terminal", action: "run", description: "Run type checker", inputs: { command: "npm run typecheck" }, dependencies: ["install_deps"], checkpoint: false, escalationLevel: "deterministic", parallelizable: true },
    { name: "build_verify", skill: "terminal", action: "run", description: "Build to verify setup", inputs: { command: "npm run build" }, dependencies: ["run_lint", "run_typecheck"], checkpoint: true, escalationLevel: "deterministic", observationSpec: { source: "terminal", query: "build successful" } },
    { name: "run_tests", skill: "terminal", action: "run", description: "Run test suite", inputs: { command: "npm test" }, dependencies: ["build_verify"], checkpoint: true, escalationLevel: "deterministic", observationSpec: { source: "terminal", query: "tests pass" } },
    { name: "start_dev", skill: "terminal", action: "run", description: "Start development server", inputs: { command: "npm run dev" }, dependencies: ["run_tests"], checkpoint: false, escalationLevel: "deterministic" },
  ],
  modify: [
    { name: "understand_codebase", skill: "ride", action: "analyze", description: "Deep codebase understanding", inputs: { target: "{{goal.entities.target}}", scope: "full", includeTests: true, includeConfigs: true }, dependencies: [], checkpoint: true, escalationLevel: "frodge", observationSpec: { source: "ide", query: "codebase understood" } },
    { name: "locate_target", skill: "ride", action: "search", description: "Locate exact files to modify", inputs: { query: "{{goal.entities.target}}", file: "{{goal.entities.file}}" }, dependencies: ["understand_codebase"], checkpoint: true, escalationLevel: "frodge" },
    { name: "analyze_impact", skill: "ride", action: "analyze", description: "Analyze impact of changes", inputs: { targetFiles: "{{locate_target.result}}", changeType: "{{goal.entities.pattern || 'modify'}}" }, dependencies: ["locate_target"], checkpoint: true, escalationLevel: "frodge" },
    { name: "plan_modification", skill: "ride", action: "plan_changes", description: "Create detailed modification plan", inputs: { analysis: "{{analyze_impact.result}}", requirements: "{{goal.successCriteria}}", constraints: "{{goal.constraints}}" }, dependencies: ["analyze_impact"], checkpoint: true, escalationLevel: "frodge" },
    { name: "implement_changes", skill: "ride", action: "edit", description: "Implement the changes", inputs: { plan: "{{plan_modification.result}}", mode: "precise" }, dependencies: ["plan_modification"], checkpoint: true, escalationLevel: "frodge", observationSpec: { source: "ide", query: "changes implemented" } },
    { name: "run_affected_tests", skill: "terminal", action: "run", description: "Run tests for affected code", inputs: { command: "npm test -- --testPathPattern='{{implement_changes.result.affectedFiles}}'" }, dependencies: ["implement_changes"], checkpoint: true, escalationLevel: "deterministic", observationSpec: { source: "terminal", query: "tests pass" } },
    { name: "run_full_tests", skill: "terminal", action: "run", description: "Run full test suite", inputs: { command: "npm test" }, dependencies: ["run_affected_tests"], checkpoint: true, escalationLevel: "deterministic", observationSpec: { source: "terminal", query: "all tests pass" } },
    { name: "verify_build", skill: "terminal", action: "run", description: "Verify build succeeds", inputs: { command: "npm run build" }, dependencies: ["run_full_tests"], checkpoint: true, escalationLevel: "deterministic", observationSpec: { source: "terminal", query: "build successful" } },
    { name: "run_lint_format", skill: "terminal", action: "run", description: "Run lint and format", inputs: { command: "npm run lint && npm run format" }, dependencies: ["verify_build"], checkpoint: true, escalationLevel: "deterministic", parallelizable: true },
  ],
  organize: [
    { name: "scan_workspace", skill: "computer", action: "list_files", description: "Scan entire workspace", inputs: { path: "{{goal.entities.target || process.cwd()}}", recursive: true }, dependencies: [], checkpoint: false, escalationLevel: "deterministic", observationSpec: { source: "filesystem", query: "files scanned" } },
    { name: "analyze_patterns", skill: "ride", action: "analyze_structure", description: "Analyze file patterns and structure", inputs: { files: "{{scan_workspace.result}}", deep: true }, dependencies: ["scan_workspace"], checkpoint: false, escalationLevel: "local_model" },
    { name: "detect_issues", skill: "ride", action: "analyze", description: "Detect organizational issues", inputs: { structure: "{{analyze_patterns.result}}", issues: ["duplicates", "inconsistent-naming", "wrong-location", "unused", "large-files", "circular-deps"] }, dependencies: ["analyze_patterns"], checkpoint: true, escalationLevel: "frodge" },
    { name: "design_organization", skill: "ride", action: "plan_organization", description: "Design optimal organization", inputs: { current: "{{analyze_patterns.result}}", issues: "{{detect_issues.result}}", criteria: "{{goal.entities.criteria}}", targetStructure: "{{goal.entities.structure}}" }, dependencies: ["detect_issues"], checkpoint: true, escalationLevel: "frodge" },
    { name: "plan_moves", skill: "ride", action: "plan", description: "Plan file moves and renames", inputs: { organization: "{{design_organization.result}}", safeMode: true }, dependencies: ["design_organization"], checkpoint: true, escalationLevel: "frodge" },
    { name: "execute_moves", skill: "computer", action: "organize", description: "Execute file moves", inputs: { plan: "{{plan_moves.result}}", dryRun: false, backup: true }, dependencies: ["plan_moves"], checkpoint: true, escalationLevel: "deterministic", observationSpec: { source: "filesystem", query: "files organized" }, batchable: true },
    { name: "update_imports", skill: "ride", action: "edit", description: "Update import paths after moves", inputs: { moves: "{{execute_moves.result}}", projectRoot: "{{goal.entities.target || process.cwd()}}" }, dependencies: ["execute_moves"], checkpoint: true, escalationLevel: "frodge", batchable: true },
    { name: "verify_structure", skill: "ride", action: "analyze", description: "Verify new structure", inputs: { path: "{{goal.entities.target || process.cwd()}}", expected: "{{design_organization.result}}" }, dependencies: ["update_imports"], checkpoint: true, escalationLevel: "frodge" },
    { name: "run_tests_after", skill: "terminal", action: "run", description: "Run tests to verify nothing broke", inputs: { command: "npm test" }, dependencies: ["verify_structure"], checkpoint: true, escalationLevel: "deterministic", observationSpec: { source: "terminal", query: "tests pass" } },
  ],
  analyze: [
    { name: "define_scope", skill: "ride", action: "plan", description: "Define analysis scope and methodology", inputs: { target: "{{goal.entities.target}}", dimensions: "{{goal.entities.dimension}}", criteria: "{{goal.entities.criteria}}" }, dependencies: [], checkpoint: true, escalationLevel: "frodge" },
    { name: "collect_metrics", skill: "terminal", action: "run", description: "Collect quantitative metrics", inputs: { commands: ["npm run build -- --analyze", "npm run test -- --coverage", "npm run lint -- --format=json"] }, dependencies: ["define_scope"], checkpoint: true, escalationLevel: "deterministic", parallelizable: true, batchable: true },
    { name: "static_analysis", skill: "ride", action: "analyze", description: "Perform static code analysis", inputs: { target: "{{goal.entities.target}}", rules: ["complexity", "duplication", "maintainability", "security", "performance"] }, dependencies: ["define_scope"], checkpoint: true, escalationLevel: "frodge", parallelizable: true },
    { name: "runtime_analysis", skill: "browser", action: "navigate", description: "Analyze runtime behavior", inputs: { urls: "{{goal.entities.target}}", metrics: ["performance", "accessibility", "seo", "best-practices"] }, dependencies: ["define_scope"], checkpoint: true, escalationLevel: "deterministic", parallelizable: true },
    { name: "compare_baselines", skill: "ride", action: "analyze", description: "Compare against baselines", inputs: { current: "{{collect_metrics.result}}", baselines: "{{goal.metadata.baselines}}" }, dependencies: ["collect_metrics", "static_analysis", "runtime_analysis"], checkpoint: true, escalationLevel: "local_model" },
    { name: "identify_issues", skill: "ride", action: "analyze", description: "Identify and prioritize issues", inputs: { metrics: "{{collect_metrics.result}}", static: "{{static_analysis.result}}", runtime: "{{runtime_analysis.result}}", comparison: "{{compare_baselines.result}}" }, dependencies: ["collect_metrics", "static_analysis", "runtime_analysis", "compare_baselines"], checkpoint: true, escalationLevel: "frodge" },
    { name: "generate_recommendations", skill: "ride", action: "transform", description: "Generate actionable recommendations", inputs: { issues: "{{identify_issues.result}}", priority: "impact", format: "markdown" }, dependencies: ["identify_issues"], checkpoint: true, escalationLevel: "frodge" },
    { name: "create_report", skill: "ride", action: "create_file", description: "Create comprehensive analysis report", inputs: { path: "analysis/{{goal.entities.target | slugify}}-{{timestamp}}.md", template: "analysis-report", data: { scope: "{{define_scope.result}}", metrics: "{{collect_metrics.result}}", issues: "{{identify_issues.result}}", recommendations: "{{generate_recommendations.result}}" } }, dependencies: ["generate_recommendations"], checkpoint: true, escalationLevel: "deterministic" },
  ],
  extract: [
    { name: "plan_extraction", skill: "ride", action: "plan", description: "Plan data extraction strategy", inputs: { sources: "{{goal.entities.source}}", format: "{{goal.entities.format}}", filter: "{{goal.entities.filter}}" }, dependencies: [], checkpoint: true, escalationLevel: "frodge" },
    { name: "discover_sources", skill: "browser", action: "search", description: "Discover data sources", inputs: { query: "{{plan_extraction.result.sources}}", deep: true }, dependencies: ["plan_extraction"], checkpoint: false, escalationLevel: "deterministic", parallelizable: true },
    { name: "extract_batch", skill: "browser", action: "extract", description: "Extract data from sources", inputs: { urls: "{{discover_sources.result}}", selectors: "{{plan_extraction.result.selectors}}", pagination: true }, dependencies: ["discover_sources"], checkpoint: true, escalationLevel: "deterministic", batchable: true, parallelizable: true },
    { name: "transform_data", skill: "ride", action: "transform", description: "Transform and clean data", inputs: { rawData: "{{extract_batch.result}}", schema: "{{plan_extraction.result.schema}}", operations: ["clean", "normalize", "validate", "deduplicate", "enrich"] }, dependencies: ["extract_batch"], checkpoint: true, escalationLevel: "local_model", batchable: true },
    { name: "validate_data", skill: "ride", action: "analyze", description: "Validate data quality", inputs: { data: "{{transform_data.result}}", rules: ["completeness", "consistency", "accuracy", "uniqueness"] }, dependencies: ["transform_data"], checkpoint: true, escalationLevel: "local_model" },
    { name: "export_data", skill: "ride", action: "create_file", description: "Export data in target format", inputs: { path: "data/extracted-{{timestamp}}.{{goal.entities.format || 'json'}}", data: "{{validate_data.result}}", format: "{{goal.entities.format || 'json'}}" }, dependencies: ["validate_data"], checkpoint: true, escalationLevel: "deterministic" },
  ],
  deploy: [
    { name: "pre_deploy_checks", skill: "ride", action: "analyze", description: "Pre-deployment validation", inputs: { checks: ["build", "tests", "lint", "typecheck", "security", "bundle-size"] }, dependencies: [], checkpoint: true, escalationLevel: "frodge", parallelizable: true },
    { name: "build_production", skill: "terminal", action: "run", description: "Build production bundle", inputs: { command: "npm run build", env: "NODE_ENV=production" }, dependencies: ["pre_deploy_checks"], checkpoint: true, escalationLevel: "deterministic", observationSpec: { source: "terminal", query: "build successful" } },
    { name: "run_security_scan", skill: "terminal", action: "run", description: "Run security audit", inputs: { command: "npm audit --audit-level=high" }, dependencies: ["build_production"], checkpoint: true, escalationLevel: "deterministic", parallelizable: true },
    { name: "prepare_deployment", skill: "ride", action: "prepare_deploy", description: "Prepare deployment config", inputs: { platform: "{{goal.entities.platform}}", environment: "{{goal.entities.environment}}", strategy: "{{goal.entities.strategy}}", buildOutput: "{{build_production.result.outputDir}}" }, dependencies: ["build_production", "run_security_scan"], checkpoint: true, escalationLevel: "frodge" },
    { name: "deploy", skill: "terminal", action: "deploy", description: "Execute deployment", inputs: { platform: "{{goal.entities.platform}}", config: "{{prepare_deployment.result}}", command: "{{prepare_deployment.result.deployCommand}}" }, dependencies: ["prepare_deployment"], checkpoint: true, escalationLevel: "api", observationSpec: { source: "api", query: "deployment successful" } },
    { name: "verify_deployment", skill: "browser", action: "verify", description: "Verify deployment health", inputs: { url: "{{prepare_deployment.result.url}}", checks: ["accessibility", "performance", "functionality", "ssl", "dns"] }, dependencies: ["deploy"], checkpoint: true, escalationLevel: "deterministic", observationSpec: { source: "dom", query: "deployment verified" } },
    { name: "post_deploy_smoke", skill: "terminal", action: "run", description: "Run smoke tests", inputs: { command: "npm run test:smoke -- --baseUrl={{prepare_deployment.result.url}}" }, dependencies: ["verify_deployment"], checkpoint: true, escalationLevel: "deterministic" },
    { name: "notify_stakeholders", skill: "api", action: "send", description: "Notify stakeholders", inputs: { channel: "slack", payload: { deployment: "{{prepare_deployment.result}}", status: "success", url: "{{prepare_deployment.result.url}}" } }, dependencies: ["post_deploy_smoke"], checkpoint: false, escalationLevel: "api" },
  ],
  test: [
    { name: "analyze_test_needs", skill: "ride", action: "analyze", description: "Analyze what tests are needed", inputs: { target: "{{goal.entities.target}}", type: "{{goal.entities.framework}}" }, dependencies: [], checkpoint: true, escalationLevel: "frodge" },
    { name: "generate_unit_tests", skill: "ride", action: "generate", description: "Generate unit tests", inputs: { files: "{{analyze_test_needs.result.unitFiles}}", framework: "{{goal.entities.framework}}", coverage: "comprehensive" }, dependencies: ["analyze_test_needs"], checkpoint: true, escalationLevel: "frodge", parallelizable: true, batchable: true },
    { name: "generate_integration_tests", skill: "ride", action: "generate", description: "Generate integration tests", inputs: { apis: "{{analyze_test_needs.result.apis}}", framework: "{{goal.entities.framework}}" }, dependencies: ["analyze_test_needs"], checkpoint: true, escalationLevel: "frodge", parallelizable: true, batchable: true },
    { name: "generate_e2e_tests", skill: "ride", action: "generate", description: "Generate E2E tests", inputs: { flows: "{{analyze_test_needs.result.userFlows}}", framework: "playwright" }, dependencies: ["analyze_test_needs"], checkpoint: true, escalationLevel: "frodge", parallelizable: true, batchable: true },
    { name: "run_generated_tests", skill: "terminal", action: "run", description: "Run all generated tests", inputs: { command: "npm test" }, dependencies: ["generate_unit_tests", "generate_integration_tests", "generate_e2e_tests"], checkpoint: true, escalationLevel: "deterministic", observationSpec: { source: "terminal", query: "tests pass" } },
    { name: "check_coverage", skill: "terminal", action: "run", description: "Check test coverage", inputs: { command: "npm test -- --coverage" }, dependencies: ["run_generated_tests"], checkpoint: true, escalationLevel: "deterministic" },
  ],
  debug: [
    { name: "reproduce_issue", skill: "terminal", action: "run", description: "Reproduce the issue", inputs: { command: "{{goal.entities.command}}", env: "{{goal.metadata.env}}" }, dependencies: [], checkpoint: false, escalationLevel: "deterministic" },
    { name: "capture_logs", skill: "terminal", action: "run", description: "Capture error logs and stack traces", inputs: { command: "{{goal.entities.command}} 2>&1 | tee debug.log" }, dependencies: ["reproduce_issue"], checkpoint: true, escalationLevel: "deterministic" },
    { name: "analyze_error", skill: "ride", action: "analyze", description: "Analyze error and locate root cause", inputs: { logs: "{{capture_logs.result}}", codebase: "full" }, dependencies: ["capture_logs"], checkpoint: true, escalationLevel: "frodge" },
    { name: "formulate_hypothesis", skill: "ride", action: "plan", description: "Formulate fix hypotheses", inputs: { error: "{{analyze_error.result}}", patterns: "common-fixes" }, dependencies: ["analyze_error"], checkpoint: true, escalationLevel: "frodge" },
    { name: "implement_fix", skill: "ride", action: "edit", description: "Implement the fix", inputs: { hypothesis: "{{formulate_hypothesis.result}}", mode: "minimal" }, dependencies: ["formulate_hypothesis"], checkpoint: true, escalationLevel: "frodge", observationSpec: { source: "ide", query: "fix implemented" } },
    { name: "verify_fix", skill: "terminal", action: "run", description: "Verify fix resolves issue", inputs: { command: "{{goal.entities.command}}" }, dependencies: ["implement_fix"], checkpoint: true, escalationLevel: "deterministic", observationSpec: { source: "terminal", query: "issue resolved" } },
    { name: "regression_test", skill: "terminal", action: "run", description: "Run regression tests", inputs: { command: "npm test" }, dependencies: ["verify_fix"], checkpoint: true, escalationLevel: "deterministic" },
  ],
};

function substituteTemplate(template: string, context: Record<string, unknown>): string {
  return template.replace(/\{\{(\w+(?:\.\w+)*)\}\}/g, (match, path) => {
    const value = path.split(".").reduce((obj: Record<string, unknown>, key: string) => obj?.[key], context);
    return value !== undefined && value !== null ? String(value) : match;
  });
}

function substituteInObject(obj: unknown, context: Record<string, unknown>): unknown {
  if (typeof obj === "string") return substituteTemplate(obj, context);
  if (Array.isArray(obj)) return obj.map(item => substituteInObject(item, context));
  if (obj && typeof obj === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj)) result[key] = substituteInObject(value, context);
    return result;
  }
  return obj;
}

function findSkill(registry: SkillRegistry, name: string): Skill | undefined {
  return registry.skills.find((s) => s.name === name);
}

function selectSkillForAction(registry: SkillRegistry, action: string, category: string): Skill | undefined {
  const skills = registry.skills.filter((s) => s.category === category || s.actions.some((a) => a.name === action));
  return skills[0];
}

function analyzeDependencies(nodes: TaskNode[]): { parallelGroups: string[][]; criticalPath: string[] } {
  const graph = new Map<string, Set<string>>();
  const reverseGraph = new Map<string, Set<string>>();
  
  for (const node of nodes) {
    graph.set(node.id, new Set(node.dependencies));
    for (const dep of node.dependencies) {
      if (!reverseGraph.has(dep)) reverseGraph.set(dep, new Set());
      reverseGraph.get(dep)!.add(node.id);
    }
  }

  const parallelGroups: string[][] = [];
  const remaining = new Set(nodes.map(n => n.id));
  const completed = new Set<string>();

  while (remaining.size > 0) {
    const ready = Array.from(remaining).filter(id => 
      Array.from(graph.get(id) || []).every(dep => completed.has(dep))
    );
    if (ready.length === 0) break;
    parallelGroups.push(ready);
    for (const id of ready) {
      remaining.delete(id);
      completed.add(id);
    }
  }

  const criticalPath: string[] = [];
  let maxDepth = 0;
  const depths = new Map<string, number>();

  function computeDepth(nodeId: string): number {
    if (depths.has(nodeId)) return depths.get(nodeId)!;
    const deps = graph.get(nodeId) || new Set();
    if (deps.size === 0) {
      depths.set(nodeId, 1);
      return 1;
    }
    const maxDepDepth = Math.max(...Array.from(deps).map(computeDepth));
    const depth = maxDepDepth + 1;
    depths.set(nodeId, depth);
    return depth;
  }

  for (const node of nodes) {
    const depth = computeDepth(node.id);
    if (depth > maxDepth) maxDepth = depth;
  }

  for (let d = 1; d <= maxDepth; d++) {
    const levelNodes = nodes.filter(n => depths.get(n.id) === d);
    const firstNode = levelNodes[0];
    if (firstNode) criticalPath.push(firstNode.id);
  }

  return { parallelGroups, criticalPath };
}

function estimateDuration(nodes: TaskNode[], parallelGroups: string[][]): number {
  let total = 0;
  for (const group of parallelGroups) {
    let maxGroupTime = 0;
    for (const nodeId of group) {
      const node = nodes.find(n => n.id === nodeId);
      if (node) {
        const baseTime = (typeof node.metadata?.estimatedDuration === "number" ? node.metadata.estimatedDuration : 5000);
        maxGroupTime = Math.max(maxGroupTime, baseTime);
      }
    }
    total += maxGroupTime;
  }
  return total;
}

export class TaskCompiler {
  private options: Required<TaskCompilerOptions>;
  private taskIdCounter = 0;

  constructor(options: TaskCompilerOptions) {
    this.options = {
      skillRegistry: options.skillRegistry,
      capabilityGraph: options.capabilityGraph,
      defaultMaxRetries: options.defaultMaxRetries ?? 3,
      checkpointInterval: options.checkpointInterval ?? 5,
      enableParallelOptimization: options.enableParallelOptimization ?? true,
      enableFrodgeIntegration: options.enableFrodgeIntegration ?? true,
      enableBatchProcessing: options.enableBatchProcessing ?? true,
      frodgeEndpoint: options.frodgeEndpoint ?? "",
    };
  }

  compile(goal: Goal): TaskGraph {
    const templates = this.selectTemplates(goal);
    const context = this.buildContext(goal);
    const { nodes, edges } = this.buildTaskGraph(templates, goal, context);
    
    const { parallelGroups, criticalPath } = analyzeDependencies(nodes);
    const estimatedDuration = estimateDuration(nodes, parallelGroups);

    for (const node of nodes) {
      node.metadata = {
        ...node.metadata,
        parallelizable: this.isParallelizable(node, nodes),
        onCriticalPath: criticalPath.includes(node.id),
        estimatedDuration: node.metadata?.estimatedDuration || this.estimateNodeDuration(node),
        batchable: node.metadata?.batchable || false,
      };
    }

    const entryPoints = nodes.filter((n) => n.dependencies.length === 0).map((n) => n.id);
    const exitPoints = nodes.filter((n) => !nodes.some((other) => other.dependencies.includes(n.id))).map((n) => n.id);

    const graph: TaskGraph = {
      id: randomUUID(),
      goalId: goal.id,
      nodes,
      edges,
      entryPoints,
      exitPoints,
      status: "pending",
      checkpoints: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
      metadata: {
        parallelGroups,
        criticalPath,
        estimatedDuration,
        totalNodes: nodes.length,
        frodgeTasks: nodes.filter(n => n.escalationLevel === "frodge" || n.escalationLevel === "ryzen").length,
        deterministicTasks: nodes.filter(n => n.escalationLevel === "deterministic").length,
      },
    };

    return TaskGraphSchema.parse(graph);
  }

  private selectTemplates(goal: Goal): TaskTemplate[] {
    const intent = goal.structured.intent;
    const templates = ADVANCED_TEMPLATES[intent] ?? ADVANCED_TEMPLATES.chat ?? [];
    
    if (goal.structured.metadata?.decomposition) {
      return this.composeCustomTemplates(goal, templates);
    }
    
    return templates;
  }

  private composeCustomTemplates(goal: Goal, baseTemplates: TaskTemplate[]): TaskTemplate[] {
    const customNodes: TaskTemplate[] = [];
    const decomposition = goal.structured.metadata.decomposition as Array<{ step: string; skill: string; action: string; inputs?: Record<string, unknown> }> | undefined;
    
    if (decomposition && decomposition.length > 0) {
      for (let i = 0; i < decomposition.length; i++) {
        const step = decomposition[i];
        if (!step) continue;
        customNodes.push({
          name: `custom_${i}`,
          skill: step.skill,
          action: step.action,
          description: step.step,
          inputs: step.inputs || {},
          dependencies: i > 0 ? [`custom_${i-1}`] : [],
          checkpoint: true,
          escalationLevel: "frodge",
        });
      }
    }
    
    return customNodes.length > 0 ? customNodes : baseTemplates;
  }

  private buildContext(goal: Goal): Record<string, unknown> {
    const entities: Record<string, string> = {};
    for (const entity of goal.structured.entities) {
      entities[entity.type] = entity.value;
    }
    return {
      goal: { ...goal.structured, entities, rawInput: goal.rawInput },
      process: { cwd: process.cwd() },
      timestamp: Date.now(),
      timestampIso: new Date().toISOString(),
    };
  }

  private buildTaskGraph(templates: TaskTemplate[], goal: Goal, context: Record<string, unknown>): { nodes: TaskNode[]; edges: TaskGraph["edges"] } {
    const nodes: TaskNode[] = [];
    const edges: TaskGraph["edges"] = [];
    const nodeNameToId = new Map<string, string>();

    for (let i = 0; i < templates.length; i++) {
      const template = templates[i];
      if (!template) continue;
      
      const nodeId = `task_${this.taskIdCounter++}`;
      nodeNameToId.set(template.name, nodeId);
      
      const substitutedInputs = substituteInObject(template.inputs, context) as Record<string, unknown>;
      const substitutedExpected = template.expectedOutput ? substituteInObject(template.expectedOutput, context) : undefined;

      const skill = findSkill(this.options.skillRegistry, template.skill) || selectSkillForAction(this.options.skillRegistry, template.action, template.skill);

      const node: TaskNode = {
        id: nodeId,
        goalId: goal.id,
        name: template.name,
        description: template.description,
        skill: template.skill,
        action: template.action,
        inputs: substitutedInputs,
        expectedOutput: substitutedExpected,
        dependencies: template.dependencies.map(dep => nodeNameToId.get(dep) || dep).filter(Boolean),
        status: "pending",
        retries: 0,
        maxRetries: template.retryPolicy?.maxRetries ?? this.options.defaultMaxRetries,
        checkpoint: template.checkpoint ?? false,
        escalationLevel: template.escalationLevel,
        observationSpec: template.observationSpec,
        validationRules: template.validationRules ?? [],
        metadata: {
          templateIndex: i,
          intent: goal.structured.intent,
          parallelizable: template.parallelizable ?? false,
          batchable: template.batchable ?? false,
          retryPolicy: template.retryPolicy,
          timeoutMs: template.timeoutMs,
          ...template.metadata,
        },
      };

      TaskNodeSchema.parse(node);
      nodes.push(node);
    }

    for (const template of templates) {
      if (!template) continue;
      const nodeId = nodeNameToId.get(template.name);
      if (!nodeId) continue;
      
      for (const dep of template.dependencies) {
        const depId = nodeNameToId.get(dep);
        if (depId) {
          edges.push({ from: depId, to: nodeId, type: "sequential" });
        }
      }
    }

    if (this.options.enableParallelOptimization) {
      this.optimizeForParallelism(nodes, edges);
    }

    return { nodes, edges };
  }

  private optimizeForParallelism(nodes: TaskNode[], edges: TaskGraph["edges"]): void {
    const nodeMap = new Map(nodes.map(n => [n.id, n]));
    const dependents = new Map<string, Set<string>>();
    
    for (const edge of edges) {
      if (!dependents.has(edge.from)) dependents.set(edge.from, new Set());
      dependents.get(edge.from)!.add(edge.to);
    }

    for (const node of nodes) {
      if (!node.metadata.parallelizable) continue;
      
      const deps = node.dependencies;
      if (deps.length <= 1) continue;

      const canParallelize = deps.every(depId => {
        const depNode = nodeMap.get(depId);
        return depNode?.metadata.parallelizable ?? false;
      });

      if (canParallelize) {
        node.metadata.parallelGroup = `group_${deps[0]}`;
      }
    }
  }

  private isParallelizable(node: TaskNode, allNodes: TaskNode[]): boolean {
    if (node.metadata.parallelizable === false) return false;
    
    const nodeMap = new Map(allNodes.map(n => [n.id, n]));
    const dependents = node.dependencies.map(d => nodeMap.get(d)).filter(Boolean);
    
    if (dependents.length === 0) return true;
    
    return dependents.every(d => d!.metadata.parallelizable ?? false);
  }

  private estimateNodeDuration(node: TaskNode): number {
    const baseDurations: Record<string, number> = {
      browser: 3000,
      ride: 8000,
      terminal: 5000,
      computer: 2000,
      api: 3000,
    };
    return baseDurations[node.skill] || 5000;
  }

  async compileWithLLM(goal: Goal, llmCall: (prompt: string) => Promise<string>): Promise<TaskGraph> {
    const baseGraph = this.compile(goal);
    const skillContext = this.options.skillRegistry.skills.map((s) => `- ${s.name} (${s.category}): ${s.description} [${s.actions.map((a) => a.name).join(", ")}]`).join("\n");

    const prompt = `You are RYZEN's Advanced Task Compiler. Enhance this task graph with deep reasoning.

GOAL: ${goal.rawInput}
INTENT: ${goal.structured.intent}
COMPLEXITY: ${goal.structured.metadata.complexity}
ESCALATION: ${goal.structured.metadata.escalationLevel}
ENTITIES: ${JSON.stringify(goal.structured.entities)}
CONSTRAINTS: ${JSON.stringify(goal.structured.constraints)}
SUCCESS CRITERIA: ${JSON.stringify(goal.structured.successCriteria)}
DEPENDENCIES: ${JSON.stringify(goal.structured.metadata.dependencies)}

CURRENT TASK GRAPH:
${JSON.stringify(baseGraph, null, 2)}

AVAILABLE SKILLS:
${skillContext}

ENHANCEMENT TASKS:
1. PARALLELIZATION: Identify independent tasks that can run in parallel. Add "parallelGroup" metadata.
2. BATCHING: Group similar operations (file ops, API calls, test runs) into batches.
3. ESCALATION OPTIMIZATION: Ensure each task uses the minimum required escalation level.
4. CHECKPOINT STRATEGY: Add checkpoints before irreversible operations and after major milestones.
5. VALIDATION RULES: Add specific, measurable validation for each task output.
6. OBSERVATION SPECS: Define precise observation queries for each skill.
7. ERROR HANDLING: Add retry policies and fallback strategies per task.
8. FRODGE INTEGRATION: For code tasks, specify exact FRODGE prompts and expected outputs.
9. RESOURCE ESTIMATION: Add estimatedDuration for scheduling.
10. HUMAN CHECKPOINTS: Mark tasks requiring human approval (high-risk, production).

Return ONLY enhanced TaskGraph JSON.`;

    try {
      const response = await llmCall(prompt);
      const enhanced = JSON.parse(response);
      return this.mergeGraphs(baseGraph, enhanced);
    } catch {
      return baseGraph;
    }
  }

  private mergeGraphs(base: TaskGraph, enhanced: any): TaskGraph {
    const mergedNodes = base.nodes.map((node, i) => {
      const enhancedNode = enhanced.nodes?.[i];
      if (!enhancedNode) return node;
      return {
        ...node,
        ...enhancedNode,
        id: node.id,
        dependencies: enhancedNode.dependencies?.map((d: string) => {
          const found = enhanced.nodes?.find((n: any) => n.name === d);
          return found?.id || d;
        }).filter((id: string): id is string => Boolean(id)) || node.dependencies,
      };
    });

    return TaskGraphSchema.parse({
      ...base,
      ...enhanced,
      nodes: mergedNodes,
      updatedAt: Date.now(),
    });
  }

  getNextRunnableNodes(graph: TaskGraph, completedNodeIds: Set<string>): TaskNode[] {
    return graph.nodes.filter((node) => {
      if (node.status !== "pending") return false;
      return node.dependencies.every((depId) => completedNodeIds.has(depId));
    });
  }

  canExecuteNode(node: TaskNode, completedNodeIds: Set<string>): boolean {
    return node.dependencies.every((depId) => completedNodeIds.has(depId));
  }

  getParallelGroups(graph: TaskGraph): string[][] {
    const meta = graph.metadata as Record<string, unknown> | undefined;
    const groups = meta?.parallelGroups;
    return Array.isArray(groups) ? groups : [];
  }

  getCriticalPath(graph: TaskGraph): string[] {
    const meta = graph.metadata as Record<string, unknown> | undefined;
    const path = meta?.criticalPath;
    return Array.isArray(path) ? path : [];
  }

  updateGraphStatus(graph: TaskGraph, nodeId: string, status: TaskNode["status"], result?: unknown, error?: string): TaskGraph {
    const nodes = graph.nodes.map((node) => {
      if (node.id === nodeId) {
        return {
          ...node,
          status,
          result,
          error,
          startedAt: status === "running" ? Date.now() : node.startedAt,
          completedAt: ["completed", "failed", "cancelled"].includes(status) ? Date.now() : node.completedAt,
        };
      }
      return node;
    });

    const hasRunning = nodes.some((n) => n.status === "running");
    const hasPending = nodes.some((n) => n.status === "pending");
    const hasFailed = nodes.some((n) => n.status === "failed");
    const allCompleted = nodes.every((n) => n.status === "completed");

    let graphStatus: TaskGraph["status"] = "pending";
    if (allCompleted) graphStatus = "completed";
    else if (hasFailed) graphStatus = "failed";
    else if (hasRunning) graphStatus = "running";
    else if (hasPending) graphStatus = "pending";

    return {
      ...graph,
      nodes,
      status: graphStatus,
      currentNode: hasRunning ? nodeId : graph.currentNode,
      updatedAt: Date.now(),
    };
  }

  async callFrodge(request: FrodgeCodeRequest): Promise<unknown> {
    if (!this.options.frodgeEndpoint) {
      throw new Error("FROGDE endpoint not configured");
    }
    
    const response = await fetch(`${this.options.frodgeEndpoint}/v1/code`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
    });
    
    if (!response.ok) {
      throw new Error(`FROGDE error: ${response.statusText}`);
    }
    
    return response.json();
  }
}

export function createTaskCompiler(options: TaskCompilerOptions): TaskCompiler {
  return new TaskCompiler(options);
}