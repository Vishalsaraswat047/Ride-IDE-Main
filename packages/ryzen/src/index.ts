export * from "./types";
export * from "./goal-interpreter";
export * from "./task-compiler";
export * from "./skill-registry";
export * from "./ryzen-runtime";
export * from "./engines";
export * from "./capability-graph";
export * from "./multi-agent";
export { RyzenToolExecutor, createToolExecutor } from "./tool-executor";

import { GoalInterpreter, createGoalInterpreter } from "./goal-interpreter";
import { TaskCompiler, createTaskCompiler } from "./task-compiler";
import { SkillRegistryManager, createSkillRegistry, BUILTIN_SKILLS } from "./skill-registry";
import { RyzenRuntime, createRyzenRuntime } from "./ryzen-runtime";
import { 
  AdvancedObservationEngineImpl, 
  AdvancedValidationEngineImpl, 
  AdvancedRecoveryEngineImpl, 
  AdvancedMemoryManagerImpl, 
  AdvancedPermissionManagerImpl,
  createObservationEngineAdapter,
  createValidationEngineAdapter,
  createRecoveryEngineAdapter,
  createMemoryManagerAdapter,
  createPermissionManagerAdapter
} from "./engines";
import { 
  CapabilityGraphManager, 
  createCapabilityGraph,
  DynamicExpertLoader, 
  createDynamicExpertLoader,
  ExpertRouter, 
  createExpertRouter
} from "./capability-graph";
import { 
  MultiAgentOrchestrator, 
  createMultiAgentOrchestrator,
  type MultiAgentOrchestrator as MultiAgentOrchestratorType,
  type AgentRole,
  type AgentCapability,
  type AgentMessage,
  type AgentContext,
  type MultiAgentConfig
} from "./multi-agent";
import { RyzenToolExecutor, createToolExecutor } from "./tool-executor";
import type { Goal, TaskGraph, SkillRegistry, RyzenConfig } from "./types";

export interface RyzenSystemOptions {
  config?: Partial<RyzenConfig>;
  toolExecutor?: RyzenToolExecutor;
  skillRegistry?: SkillRegistry;
  customSkills?: Array<{ name: string; description: string; category: string }>;
}

export interface RyzenSystem {
  goalInterpreter: GoalInterpreter;
  taskCompiler: TaskCompiler;
  skillRegistry: SkillRegistryManager;
  runtime: RyzenRuntime;
  capabilityGraph: CapabilityGraphManager;
  expertLoader: DynamicExpertLoader;
  expertRouter: ExpertRouter;
  multiAgent: MultiAgentOrchestratorType;
  toolExecutor: RyzenToolExecutor;
  executeGoal: (input: string, options?: { useLLM?: boolean; llmCall?: (prompt: string) => Promise<string> }) => Promise<{ success: boolean; graph: TaskGraph; error?: string }>;
  executeParallel: (input: string, options?: { useLLM?: boolean; llmCall?: (prompt: string) => Promise<string>; agentRoles?: AgentRole[] }) => Promise<{ success: boolean; results: Map<string, unknown>; errors: string[] }>;
}

export function createRyzenSystem(options: RyzenSystemOptions = {}): RyzenSystem {
  const config: RyzenConfig = {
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
  };

  const skillRegistry = options.skillRegistry 
    ? new SkillRegistryManager() 
    : createSkillRegistry();

  if (options.customSkills) {
    for (const customSkill of options.customSkills) {
      // Custom skills would be registered here
    }
  }

  const toolExecutor = options.toolExecutor || createToolExecutor({});

  const advancedObservationEngine = new AdvancedObservationEngineImpl(config);
  const advancedValidationEngine = new AdvancedValidationEngineImpl(config);
  const advancedRecoveryEngine = new AdvancedRecoveryEngineImpl(config);
  const advancedMemoryManager = new AdvancedMemoryManagerImpl(config);
  const advancedPermissionManager = new AdvancedPermissionManagerImpl(config);

  const observationEngine = createObservationEngineAdapter(advancedObservationEngine);
  const validationEngine = createValidationEngineAdapter(advancedValidationEngine);
  const recoveryEngine = createRecoveryEngineAdapter(advancedRecoveryEngine, skillRegistry);
  const memoryManager = createMemoryManagerAdapter(advancedMemoryManager);
  const permissionManager = createPermissionManagerAdapter(advancedPermissionManager);

  const taskCompiler = createTaskCompiler({
    skillRegistry: skillRegistry.getRegistry(),
    capabilityGraph: { capabilities: [], edges: [] },
    defaultMaxRetries: config.defaultMaxRetries,
    checkpointInterval: config.checkpointInterval,
  });

  const runtime = createRyzenRuntime({
    skillRegistry,
    taskCompiler,
    config,
    toolExecutor,
    observationEngine,
    validationEngine,
    recoveryEngine,
    memoryManager,
    permissionManager,
  });

  const capabilityGraph = createCapabilityGraph({ skills: BUILTIN_SKILLS });
  const expertLoader = createDynamicExpertLoader();
  const expertRouter = createExpertRouter(expertLoader);

  const multiAgent = createMultiAgentOrchestrator(
    { enableParallelExecution: true, maxTotalAgents: 10 },
    toolExecutor,
    new AdvancedObservationEngineImpl(config),
    ""
  );

  const goalInterpreter = createGoalInterpreter({
    skillCatalog: skillRegistry.getRegistry().skills.map(s => ({ name: s.name, description: s.description, category: s.category })),
  });

  const system: RyzenSystem = {
    multiAgent,
    goalInterpreter,
    taskCompiler,
    skillRegistry,
    runtime,
    capabilityGraph,
    expertLoader,
    expertRouter,
    toolExecutor,
    async executeGoal(input, opts = {}) {
      let goal = goalInterpreter.interpret(input);
      
      if (opts.useLLM && opts.llmCall) {
        goal = await goalInterpreter.interpretWithLLM(input, opts.llmCall);
      }

      const experts = await system.expertRouter.route({
        goal: { intent: goal.structured.intent, requiredTools: goal.structured.requiredTools, riskLevel: goal.structured.riskLevel },
        capabilities: system.capabilityGraph.getCapabilitiesForGoal(goal.structured.requiredTools, goal.structured.intent).map(c => c.name),
        availableExperts: expertLoader.getLoadedExperts(),
      });

      await system.expertRouter.ensureExpertsLoaded(experts);

      return runtime.executeGoal(goal);
    },
    async executeParallel(input, opts = {}) {
      let goal = goalInterpreter.interpret(input);
      
      if (opts.useLLM && opts.llmCall) {
        goal = await goalInterpreter.interpretWithLLM(input, opts.llmCall);
      }

      const taskGraph = taskCompiler.compile(goal);
      
      await multiAgent.initialize(goal, taskGraph);
      
      const result = await multiAgent.execute();
      
      await multiAgent.shutdown();
      
      return {
        success: result.success,
        results: result.results,
        errors: result.errors,
      };
    },
  };

  return system;
}

export const RYZEN_VERSION = "0.1.0";
export const RYZEN_NAME = "RYZEN Autonomous Agent";

export default {
  createRyzenSystem,
  createGoalInterpreter,
  createTaskCompiler,
  createSkillRegistry,
  createRyzenRuntime,
  createObservationEngineAdapter,
  createValidationEngineAdapter,
  createRecoveryEngineAdapter,
  createMemoryManagerAdapter,
  createPermissionManagerAdapter,
  createCapabilityGraph,
  createDynamicExpertLoader,
  createExpertRouter,
  createToolExecutor,
  BUILTIN_SKILLS,
  RYZEN_VERSION,
  RYZEN_NAME,
};