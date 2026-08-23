import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { 
  type TaskNode, 
  type TaskGraph, 
  type Goal, 
  type Skill, 
  type ToolCategory,
  type RiskLevel,
  type EscalationLevel,
  type ToolExecutor,
  TaskNodeSchema,
  TaskGraphSchema 
} from "./types";
import { AdvancedObservationEngineImpl } from "./engines";

export type AgentRole = "architect" | "implementer" | "reviewer" | "tester" | "debugger" | "documenter" | "refactorer" | "optimizer" | "security_auditor" | "devops" | "orchestrator";

export interface AgentCapability {
  role: AgentRole;
  name: string;
  description: string;
  skills: string[];
  tools: ToolCategory[];
  maxConcurrency: number;
  specializations: string[];
}

export const AGENT_CAPABILITIES: AgentCapability[] = [
  {
    role: "architect",
    name: "System Architect",
    description: "Designs system architecture, APIs, data models, and technical specifications",
    skills: ["ride", "frodge", "code_intelligence"],
    tools: ["ride", "terminal"],
    maxConcurrency: 2,
    specializations: ["system_design", "api_design", "data_modeling", "technology_selection", "scalability_planning"],
  },
  {
    role: "implementer",
    name: "Code Implementer",
    description: "Implements features, components, and modules based on specifications",
    skills: ["ride", "frodge", "testing"],
    tools: ["ride", "terminal"],
    maxConcurrency: 4,
    specializations: ["feature_development", "component_creation", "api_implementation", "database_integration", "ui_implementation"],
  },
  {
    role: "reviewer",
    name: "Code Reviewer",
    description: "Reviews code for quality, best practices, security, and maintainability",
    skills: ["ride", "frodge", "code_intelligence"],
    tools: ["ride", "terminal"],
    maxConcurrency: 3,
    specializations: ["code_quality", "security_review", "performance_review", "architecture_review", "best_practices"],
  },
  {
    role: "tester",
    name: "Test Engineer",
    description: "Creates and runs comprehensive tests (unit, integration, e2e, performance)",
    skills: ["ride", "frodge", "testing", "debugging"],
    tools: ["ride", "terminal"],
    maxConcurrency: 4,
    specializations: ["unit_testing", "integration_testing", "e2e_testing", "mutation_testing", "performance_testing", "coverage_analysis"],
  },
  {
    role: "debugger",
    name: "Debug Specialist",
    description: "Diagnoses and fixes complex bugs, performance issues, and production incidents",
    skills: ["ride", "frodge", "debugging", "code_intelligence"],
    tools: ["ride", "terminal", "browser"],
    maxConcurrency: 2,
    specializations: ["root_cause_analysis", "performance_debugging", "memory_leaks", "race_conditions", "production_debugging"],
  },
  {
    role: "documenter",
    name: "Technical Writer",
    description: "Creates comprehensive documentation, API docs, and guides",
    skills: ["ride", "frodge"],
    tools: ["ride", "terminal"],
    maxConcurrency: 3,
    specializations: ["api_documentation", "architecture_docs", "user_guides", "developer_onboarding", "changelog_generation"],
  },
  {
    role: "refactorer",
    name: "Refactoring Specialist",
    description: "Performs safe, large-scale refactoring with automated safety checks",
    skills: ["ride", "frodge", "code_intelligence", "testing"],
    tools: ["ride", "terminal"],
    maxConcurrency: 2,
    specializations: ["legacy_modernization", "pattern_extraction", "debt_reduction", "migration", "modularization"],
  },
  {
    role: "optimizer",
    name: "Performance Optimizer",
    description: "Analyzes and optimizes code performance, bundle size, and resource usage",
    skills: ["ride", "frodge", "code_intelligence", "testing"],
    tools: ["ride", "terminal", "browser"],
    maxConcurrency: 2,
    specializations: ["bundle_optimization", "runtime_performance", "memory_optimization", "query_optimization", "caching_strategies"],
  },
  {
    role: "security_auditor",
    name: "Security Auditor",
    description: "Performs security audits, vulnerability scanning, and compliance checks",
    skills: ["ride", "frodge", "code_intelligence", "testing"],
    tools: ["ride", "terminal", "api"],
    maxConcurrency: 2,
    specializations: ["vulnerability_scanning", "dependency_audit", "auth_audit", "data_protection", "compliance_check"],
  },
  {
    role: "devops",
    name: "DevOps Engineer",
    description: "Manages CI/CD, deployment pipelines, infrastructure, and monitoring",
    skills: ["ride", "terminal", "api"],
    tools: ["ride", "terminal", "api", "computer"],
    maxConcurrency: 3,
    specializations: ["ci_cd_pipeline", "containerization", "infrastructure_as_code", "monitoring", "deployment_automation"],
  },
];

export interface AgentMessage {
  id: string;
  from: AgentRole;
  to: AgentRole | "broadcast";
  type: "request" | "response" | "notification" | "handoff" | "sync";
  payload: unknown;
  timestamp: number;
  correlationId: string;
}

export interface AgentContext {
  agentId: string;
  role: AgentRole;
  goal: Goal;
  taskGraph: TaskGraph;
  assignedNodes: TaskNode[];
  sharedState: Map<string, unknown>;
  messageQueue: AgentMessage[];
  capabilities: AgentCapability;
  status: "idle" | "working" | "waiting" | "completed" | "failed";
  currentTask: TaskNode | null;
  completedTasks: string[];
  failedTasks: string[];
}

export interface MultiAgentConfig {
  maxTotalAgents: number;
  enableCrossAgentCommunication: boolean;
  syncInterval: number;
  handoffTimeout: number;
  maxRetries: number;
  enableParallelExecution: boolean;
  agentPriorities: Record<AgentRole, number>;
}

export class MultiAgentOrchestrator extends EventEmitter {
  private config: MultiAgentConfig;
  private agents: Map<string, AgentContext> = new Map();
  private messageBus: AgentMessage[] = [];
  private sharedState: Map<string, unknown> = new Map();
  private taskGraph: TaskGraph | null = null;
  private goal: Goal | null = null;
  private toolExecutor: ToolExecutor;
  private observationEngine: AdvancedObservationEngineImpl;
  private frodgeEndpoint: string;
  private syncTimer: ReturnType<typeof setInterval> | null = null;
  private isRunning = false;

  constructor(
    config: Partial<MultiAgentConfig>,
    toolExecutor: ToolExecutor,
    observationEngine: AdvancedObservationEngineImpl,
    frodgeEndpoint: string
  ) {
    super();
    this.config = {
      maxTotalAgents: 10,
      enableCrossAgentCommunication: true,
      syncInterval: 5000,
      handoffTimeout: 30000,
      maxRetries: 3,
      enableParallelExecution: true,
      agentPriorities: {
        architect: 10,
        implementer: 8,
        reviewer: 7,
        tester: 6,
        debugger: 9,
        documenter: 5,
        refactorer: 4,
        optimizer: 5,
        security_auditor: 8,
        devops: 6,
        orchestrator: 11,
      },
      ...config,
    };
    this.toolExecutor = toolExecutor;
    this.observationEngine = observationEngine;
    this.frodgeEndpoint = frodgeEndpoint;
  }

  async initialize(goal: Goal, taskGraph: TaskGraph): Promise<void> {
    this.goal = goal;
    this.taskGraph = taskGraph;
    
    const agentRoles = this.determineRequiredAgents(goal, taskGraph);
    await this.spawnAgents(agentRoles);
    
    this.distributeTasks(taskGraph);
    
    this.startSyncLoop();
    this.isRunning = true;
    
    this.emit("orchestrator:initialized", { agentCount: this.agents.size, roles: agentRoles });
  }

  private determineRequiredAgents(goal: Goal, taskGraph: TaskGraph): AgentRole[] {
    const roles = new Set<AgentRole>();
    const intent = goal.structured.intent;
    const complexity = goal.structured.metadata?.complexity || "moderate";
    const entities = goal.structured.entities;
    
    if (intent === "create" || complexity === "complex" || complexity === "very_complex") {
      roles.add("architect");
    }
    
    if (["create", "modify", "debug"].includes(intent)) {
      roles.add("implementer");
    }
    
    if (complexity !== "trivial") {
      roles.add("reviewer");
      roles.add("tester");
    }
    
    if (intent === "debug" || entities.some(e => e.type === "bug" || e.type === "error")) {
      roles.add("debugger");
    }
    
    if (entities.some(e => e.type === "security" || e.type === "audit")) {
      roles.add("security_auditor");
    }
    
    if (entities.some(e => e.type === "performance" || e.type === "optimize")) {
      roles.add("optimizer");
    }
    
    if (entities.some(e => e.type === "deploy" || e.type === "ci" || e.type === "cd")) {
      roles.add("devops");
    }
    
    if (entities.some(e => e.type === "document" || e.type === "docs")) {
      roles.add("documenter");
    }
    
    if (intent === "modify" && complexity === "complex") {
      roles.add("refactorer");
    }
    
    return Array.from(roles).sort((a, b) => 
      (this.config.agentPriorities[b] || 0) - (this.config.agentPriorities[a] || 0)
    );
  }

  private async spawnAgents(roles: AgentRole[]): Promise<void> {
    for (const role of roles) {
      if (this.agents.size >= this.config.maxTotalAgents) break;
      
      const capability = AGENT_CAPABILITIES.find(c => c.role === role);
      if (!capability) continue;
      
      const agentId = `${role}_${randomUUID().slice(0, 8)}`;
      const agent: AgentContext = {
        agentId,
        role,
        goal: this.goal!,
        taskGraph: this.taskGraph!,
        assignedNodes: [],
        sharedState: new Map(),
        messageQueue: [],
        capabilities: capability,
        status: "idle",
        currentTask: null,
        completedTasks: [],
        failedTasks: [],
      };
      
      this.agents.set(agentId, agent);
      this.emit("agent:spawned", { agentId, role, capabilities: capability });
    }
  }

  private distributeTasks(taskGraph: TaskGraph): void {
    const nodesBySkill = new Map<string, TaskNode[]>();
    
    for (const node of taskGraph.nodes) {
      if (!nodesBySkill.has(node.skill)) {
        nodesBySkill.set(node.skill, []);
      }
      nodesBySkill.get(node.skill)!.push(node);
    }
    
    for (const [agentId, agent] of this.agents) {
      const suitableSkills = agent.capabilities.skills;
      const assignedNodes: TaskNode[] = [];
      
      for (const skill of suitableSkills) {
        const nodes = nodesBySkill.get(skill) || [];
        for (const node of nodes) {
          if (!this.isNodeAssigned(node.id) && this.canAgentHandleTask(agent, node)) {
            assignedNodes.push(node);
          }
        }
      }
      
      agent.assignedNodes = assignedNodes;
      this.emit("agent:tasks_assigned", { agentId, taskCount: assignedNodes.length });
    }
  }

  private isNodeAssigned(nodeId: string): boolean {
    for (const agent of this.agents.values()) {
      if (agent.assignedNodes.some(n => n.id === nodeId)) return true;
    }
    return false;
  }

  private canAgentHandleTask(agent: AgentContext, node: TaskNode): boolean {
    if (!agent.capabilities.skills.includes(node.skill)) return false;
    
    const nodeComplexity = this.estimateTaskComplexity(node);
    if (nodeComplexity > agent.capabilities.maxConcurrency) return false;
    
    return true;
  }

  private estimateTaskComplexity(node: TaskNode): number {
    const complexityMap: Record<string, number> = {
      deterministic: 1,
      api: 2,
      local_model: 3,
      frodge: 4,
      ryzen: 5,
    };
    return complexityMap[node.escalationLevel] || 2;
  }

  async execute(): Promise<{ success: boolean; results: Map<string, unknown>; errors: string[] }> {
    if (!this.isRunning || this.agents.size === 0) {
      return { success: false, results: new Map(), errors: ["No agents available"] };
    }

    const errors: string[] = [];
    const results = new Map<string, unknown>();
    const activeAgents = new Set<string>();

    while (this.hasPendingTasks() && this.isRunning) {
      for (const [agentId, agent] of this.agents) {
        if (!this.isRunning) break;
        if (activeAgents.size >= this.config.maxTotalAgents) break;
        if (agent.status !== "idle") continue;
        
        const nextTask = this.getNextTaskForAgent(agent);
        if (!nextTask) {
          agent.status = "completed";
          continue;
        }

        activeAgents.add(agentId);
        agent.status = "working";
        agent.currentTask = nextTask;
        
        this.executeAgentTask(agentId, nextTask)
          .then(result => {
            results.set(nextTask.id, result);
            agent.completedTasks.push(nextTask.id);
            agent.status = "idle";
            agent.currentTask = null;
            this.emit("task:completed", { agentId, taskId: nextTask.id, result });
          })
          .catch(error => {
            errors.push(`${agentId}:${nextTask.id} - ${error.message}`);
            agent.failedTasks.push(nextTask.id);
            agent.status = "idle";
            agent.currentTask = null;
            this.emit("task:failed", { agentId, taskId: nextTask.id, error: error.message });
          })
          .finally(() => {
            activeAgents.delete(agentId);
          });
      }

      await this.sleep(100);
    }

    await this.waitForCompletion(activeAgents);
    
    return { success: errors.length === 0, results, errors };
  }

  private getNextTaskForAgent(agent: AgentContext): TaskNode | null {
    for (const node of agent.assignedNodes) {
      if (agent.completedTasks.includes(node.id) || agent.failedTasks.includes(node.id)) continue;
      
      const depsMet = node.dependencies.every(depId => 
        this.isTaskCompleted(depId)
      );
      
      if (depsMet) return node;
    }
    return null;
  }

  private isTaskCompleted(taskId: string): boolean {
    for (const agent of this.agents.values()) {
      if (agent.completedTasks.includes(taskId)) return true;
    }
    return false;
  }

  private hasPendingTasks(): boolean {
    for (const agent of this.agents.values()) {
      if (agent.status === "working") return true;
      const hasPending = agent.assignedNodes.some(node => 
        !agent.completedTasks.includes(node.id) && 
        !agent.failedTasks.includes(node.id)
      );
      if (hasPending) return true;
    }
    return false;
  }

  private async executeAgentTask(agentId: string, task: TaskNode): Promise<unknown> {
    const agent = this.agents.get(agentId);
    if (!agent) throw new Error(`Agent ${agentId} not found`);

    this.emit("agent:task_started", { agentId, taskId: task.id, role: agent.role });

    try {
      let result: unknown;
      
      switch (agent.role) {
        case "architect":
          result = await this.executeArchitectTask(agent, task);
          break;
        case "implementer":
          result = await this.executeImplementerTask(agent, task);
          break;
        case "reviewer":
          result = await this.executeReviewerTask(agent, task);
          break;
        case "tester":
          result = await this.executeTesterTask(agent, task);
          break;
        case "debugger":
          result = await this.executeDebuggerTask(agent, task);
          break;
        case "documenter":
          result = await this.executeDocumenterTask(agent, task);
          break;
        case "refactorer":
          result = await this.executeRefactorerTask(agent, task);
          break;
        case "optimizer":
          result = await this.executeOptimizerTask(agent, task);
          break;
        case "security_auditor":
          result = await this.executeSecurityAuditorTask(agent, task);
          break;
        case "devops":
          result = await this.executeDevOpsTask(agent, task);
          break;
        default:
          result = await this.executeGenericTask(agent, task);
      }

      this.emit("agent:task_completed", { agentId, taskId: task.id, result });
      return result;
    } catch (error) {
      this.emit("agent:task_error", { agentId, taskId: task.id, error });
      throw error;
    }
  }

  private async executeArchitectTask(agent: AgentContext, task: TaskNode): Promise<unknown> {
    const prompt = this.buildArchitectPrompt(agent, task);
    return this.callFrodge({ taskType: "plan", context: prompt, prompt: task.description });
  }

  private async executeImplementerTask(agent: AgentContext, task: TaskNode): Promise<unknown> {
    const prompt = this.buildImplementerPrompt(agent, task);
    return this.callFrodge({ taskType: "generate", context: prompt, prompt: task.description });
  }

  private async executeReviewerTask(agent: AgentContext, task: TaskNode): Promise<unknown> {
    const prompt = this.buildReviewerPrompt(agent, task);
    return this.callFrodge({ taskType: "review", context: prompt, prompt: task.description });
  }

  private async executeTesterTask(agent: AgentContext, task: TaskNode): Promise<unknown> {
    const prompt = this.buildTesterPrompt(agent, task);
    return this.callFrodge({ taskType: "test", context: prompt, prompt: task.description });
  }

  private async executeDebuggerTask(agent: AgentContext, task: TaskNode): Promise<unknown> {
    const prompt = this.buildDebuggerPrompt(agent, task);
    return this.callFrodge({ taskType: "debug", context: prompt, prompt: task.description });
  }

  private async executeDocumenterTask(agent: AgentContext, task: TaskNode): Promise<unknown> {
    const prompt = this.buildDocumenterPrompt(agent, task);
    return this.callFrodge({ taskType: "document", context: prompt, prompt: task.description });
  }

  private async executeRefactorerTask(agent: AgentContext, task: TaskNode): Promise<unknown> {
    const prompt = this.buildRefactorerPrompt(agent, task);
    return this.callFrodge({ taskType: "refactor", context: prompt, prompt: task.description });
  }

  private async executeOptimizerTask(agent: AgentContext, task: TaskNode): Promise<unknown> {
    const prompt = this.buildOptimizerPrompt(agent, task);
    return this.callFrodge({ taskType: "optimize", context: prompt, prompt: task.description });
  }

  private async executeSecurityAuditorTask(agent: AgentContext, task: TaskNode): Promise<unknown> {
    const prompt = this.buildSecurityAuditorPrompt(agent, task);
    return this.callFrodge({ taskType: "security_audit", context: prompt, prompt: task.description });
  }

  private async executeDevOpsTask(agent: AgentContext, task: TaskNode): Promise<unknown> {
    const prompt = this.buildDevOpsPrompt(agent, task);
    return this.callFrodge({ taskType: "devops", context: prompt, prompt: task.description });
  }

  private async executeGenericTask(agent: AgentContext, task: TaskNode): Promise<unknown> {
    return this.callFrodge({ taskType: "generate", context: task.description, prompt: task.description });
  }

  private buildArchitectPrompt(agent: AgentContext, task: TaskNode): string {
    return `You are a System Architect. Design the architecture for: ${task.description}

CONTEXT:
- Goal: ${agent.goal.rawInput}
- Entities: ${JSON.stringify(agent.goal.structured.entities)}
- Constraints: ${JSON.stringify(agent.goal.structured.constraints)}
- Success Criteria: ${JSON.stringify(agent.goal.structured.successCriteria)}
- Assigned Task: ${task.name} - ${task.description}

DELIVERABLES:
1. System architecture diagram (text description)
2. Component breakdown with responsibilities
3. API contracts and data models
4. Technology stack recommendations
5. Scalability and deployment considerations
6. Risk assessment and mitigation strategies`;
  }

  private buildImplementerPrompt(agent: AgentContext, task: TaskNode): string {
    return `You are a Senior Code Implementer. Implement: ${task.description}

CONTEXT:
- Architecture: ${this.getSharedState("architecture") || "Not yet designed"}
- Goal: ${agent.goal.rawInput}
- Tech Stack: ${JSON.stringify(this.getSharedState("tech_stack") || {})}
- Coding Standards: ${JSON.stringify(this.getSharedState("coding_standards") || {})}
- Assigned Task: ${task.name} - ${task.description}
- Inputs: ${JSON.stringify(task.inputs)}
- Dependencies: ${task.dependencies.join(", ")}

DELIVERABLES:
1. Complete, production-ready code files
2. Proper error handling and logging
3. Type safety (TypeScript) or equivalent
4. Consistent code style and patterns
5. Inline documentation for complex logic`;
  }

  private buildReviewerPrompt(agent: AgentContext, task: TaskNode): string {
    return `You are a Senior Code Reviewer. Review the implementation for: ${task.description}

CONTEXT:
- Goal: ${agent.goal.rawInput}
- Architecture: ${this.getSharedState("architecture") || "Not available"}
- Implementation: ${this.getSharedState("implementation") || "Not available"}
- Assigned Review: ${task.name} - ${task.description}

REVIEW CRITERIA:
1. Code correctness and logic
2. Security vulnerabilities (OWASP Top 10)
3. Performance implications
4. Maintainability and readability
5. Test coverage adequacy
6. Architecture compliance
7. Error handling completeness
6. Documentation quality

OUTPUT: Structured review with severity levels (critical/high/medium/low)`;
  }

  private buildTesterPrompt(agent: AgentContext, task: TaskNode): string {
    return `You are a Test Engineer. Create comprehensive tests for: ${task.description}

CONTEXT:
- Implementation: ${this.getSharedState("implementation") || "Not available"}
- Architecture: ${this.getSharedState("architecture") || "Not available"}
- Requirements: ${JSON.stringify(agent.goal.structured.successCriteria)}
- Assigned Testing: ${task.name} - ${task.description}

TEST STRATEGY:
1. Unit tests (coverage target: >90%)
2. Integration tests for component interactions
3. E2E tests for critical user flows
4. Edge case and error condition testing
5. Performance benchmarks
6. Mutation testing for critical paths

OUTPUT: Complete test suite with configuration`;
  }

  private buildDebuggerPrompt(agent: AgentContext, task: TaskNode): string {
    return `You are a Debug Specialist. Diagnose and fix: ${task.description}

CONTEXT:
- Error/bug details: ${JSON.stringify(task.inputs)}
- Related code: ${this.getSharedState("implementation") || "Not available"}
- Logs/traces: ${JSON.stringify(this.getSharedState("debug_logs") || {})}
- Assigned Debug: ${task.name} - ${task.description}

DEBUG APPROACH:
1. Reproduce the issue
2. Analyze stack traces and logs
3. Identify root cause using code intelligence
4. Propose minimal fix
5. Verify fix doesn't introduce regressions
6. Add regression test`;
  }

  private buildDocumenterPrompt(agent: AgentContext, task: TaskNode): string {
    return `You are a Technical Writer. Document: ${task.description}

CONTEXT:
- Architecture: ${this.getSharedState("architecture") || "Not available"}
- Implementation: ${this.getSharedState("implementation") || "Not available"}
- APIs: ${this.getSharedState("api_contracts") || "Not available"}
- Assigned Documentation: ${task.name} - ${task.description}

DOCUMENTATION TYPES:
1. API reference (OpenAPI/Swagger)
2. Architecture decision records (ADRs)
3. Developer onboarding guide
4. Deployment/runbook documentation
5. Troubleshooting guide
6. Changelog`;
  }

  private buildRefactorerPrompt(agent: AgentContext, task: TaskNode): string {
    return `You are a Refactoring Specialist. Safely refactor: ${task.description}

CONTEXT:
- Current code: ${this.getSharedState("implementation") || "Not available"}
- Architecture: ${this.getSharedState("architecture") || "Not available"}
- Tests: ${this.getSharedState("test_suite") || "Not available"}
- Assigned Refactoring: ${task.name} - ${task.description}

REFACTORING PRINCIPLES:
1. Preserve behavior (tests must pass)
2. Incremental, reviewable changes
3. Improve maintainability, reduce complexity
4. Apply design patterns appropriately
5. Update documentation

OUTPUT: Refactored code with migration guide`;
  }

  private buildOptimizerPrompt(agent: AgentContext, task: TaskNode): string {
    return `You are a Performance Optimizer. Optimize: ${task.description}

CONTEXT:
- Current performance: ${this.getSharedState("performance_metrics") || "Not available"}
- Bottlenecks: ${JSON.stringify(this.getSharedState("bottlenecks") || [])}
- Architecture: ${this.getSharedState("architecture") || "Not available"}
- Assigned Optimization: ${task.name} - ${task.description}

OPTIMIZATION TARGETS:
1. Bundle size reduction
2. Runtime performance (TTFB, FCP, LCP)
3. Memory usage
4. Database query optimization
5. Caching strategy
6. Algorithm complexity

OUTPUT: Optimized code with benchmarks`;
  }

  private buildSecurityAuditorPrompt(agent: AgentContext, task: TaskNode): string {
    return `You are a Security Auditor. Audit: ${task.description}

CONTEXT:
- Codebase: ${this.getSharedState("implementation") || "Not available"}
- Dependencies: ${this.getSharedState("dependencies") || "Not available"}
- Architecture: ${this.getSharedState("architecture") || "Not available"}
- Assigned Audit: ${task.name} - ${task.description}

AUDIT SCOPE:
1. OWASP Top 10 vulnerabilities
2. Dependency vulnerabilities (CVEs)
3. Authentication/authorization flaws
4. Data protection (encryption, PII)
5. Input validation/sanitization
6. Secrets management
7. Compliance (GDPR, SOC2, etc.)

OUTPUT: Security report with remediation priority`;
  }

  private buildDevOpsPrompt(agent: AgentContext, task: TaskNode): string {
    return `You are a DevOps Engineer. Set up: ${task.description}

CONTEXT:
- Application: ${this.getSharedState("implementation") || "Not available"}
- Architecture: ${this.getSharedState("architecture") || "Not available"}
- Target: ${JSON.stringify(task.inputs)}
- Assigned DevOps: ${task.name} - ${task.description}

DEVOPS TASKS:
1. CI/CD pipeline (GitHub Actions/GitLab CI)
2. Containerization (Docker, multi-stage builds)
3. Infrastructure as Code (Terraform/CloudFormation)
4. Monitoring/alerting (Prometheus/Grafana)
5. Deployment strategies (blue-green, canary)
6. Environment management

OUTPUT: Complete pipeline and infrastructure configs`;
  }

  private getSharedState(key: string): unknown {
    return this.sharedState.get(key);
  }

  private setSharedState(key: string, value: unknown): void {
    this.sharedState.set(key, value);
    this.emit("state:updated", { key, value });
  }

  private async callFrodge(request: { taskType: string; context: string; prompt: string }): Promise<unknown> {
    if (!this.frodgeEndpoint) {
      return { simulated: true, message: `FROGDE would execute: ${request.taskType}` };
    }

    try {
      const response = await fetch(`${this.frodgeEndpoint}/v1/agent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: request.taskType,
          context: request.context,
          prompt: request.prompt,
          model: "frodge-coder",
          temperature: 0.3,
          maxTokens: 32000,
        }),
      });

      if (!response.ok) {
        throw new Error(`FROGDE error: ${response.status}`);
      }

      return response.json();
    } catch (error) {
      return { simulated: true, error: error instanceof Error ? error.message : String(error) };
    }
  }

  async sendMessage(message: AgentMessage): Promise<void> {
    if (!this.config.enableCrossAgentCommunication) return;
    
    this.messageBus.push(message);
    
    if (message.to !== "broadcast") {
      const targetAgent = Array.from(this.agents.values()).find(a => a.role === message.to);
      if (targetAgent) {
        targetAgent.messageQueue.push(message);
      }
    } else {
      for (const agent of this.agents.values()) {
        if (agent.agentId !== message.from) {
          agent.messageQueue.push(message);
        }
      }
    }

    this.emit("message:sent", message);
  }

  async broadcastState(key: string, value: unknown): Promise<void> {
    this.setSharedState(key, value);
    
    await this.sendMessage({
      id: randomUUID(),
      from: "orchestrator",
      to: "broadcast",
      type: "sync",
      payload: { key, value },
      timestamp: Date.now(),
      correlationId: randomUUID(),
    });
  }

  private startSyncLoop(): void {
    this.syncTimer = setInterval(() => {
      this.syncAgents();
    }, this.config.syncInterval);
  }

  private syncAgents(): void {
    for (const agent of this.agents.values()) {
      while (agent.messageQueue.length > 0) {
        const message = agent.messageQueue.shift()!;
        this.handleAgentMessage(agent, message);
      }
    }
    
    this.emit("sync:completed", { 
      activeAgents: Array.from(this.agents.values()).filter(a => a.status === "working").length,
      totalAgents: this.agents.size,
      messageQueueLength: this.messageBus.length,
    });
  }

  private handleAgentMessage(agent: AgentContext, message: AgentMessage): void {
    this.emit("message:received", { agentId: agent.agentId, message });
  }

  private async waitForCompletion(activeAgents: Set<string>): Promise<void> {
    while (activeAgents.size > 0) {
      await this.sleep(500);
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async shutdown(): Promise<void> {
    this.isRunning = false;
    if (this.syncTimer) clearInterval(this.syncTimer);
    
    for (const agent of this.agents.values()) {
      agent.status = "completed";
    }
    
    this.emit("orchestrator:shutdown");
  }

  getStatus(): { 
    isRunning: boolean; 
    agents: Array<{ id: string; role: AgentRole; status: string; completed: number; failed: number }>;
    totalTasks: number;
    completedTasks: number;
    failedTasks: number;
  } {
    return {
      isRunning: this.isRunning,
      agents: Array.from(this.agents.values()).map(a => ({
        id: a.agentId,
        role: a.role,
        status: a.status,
        completed: a.completedTasks.length,
        failed: a.failedTasks.length,
      })),
      totalTasks: this.taskGraph?.nodes.length || 0,
      completedTasks: Array.from(this.agents.values()).reduce((sum, a) => sum + a.completedTasks.length, 0),
      failedTasks: Array.from(this.agents.values()).reduce((sum, a) => sum + a.failedTasks.length, 0),
    };
  }
}

export function createMultiAgentOrchestrator(
  config: Partial<MultiAgentConfig>,
  toolExecutor: ToolExecutor,
  observationEngine: AdvancedObservationEngineImpl,
  frodgeEndpoint: string
): MultiAgentOrchestrator {
  return new MultiAgentOrchestrator(config, toolExecutor, observationEngine, frodgeEndpoint);
}