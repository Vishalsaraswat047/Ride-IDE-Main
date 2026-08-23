import { type Capability, type CapabilityGraph, type Skill, type ToolCategory, type RiskLevel, CapabilitySchema, CapabilityGraphSchema } from "./types";

export interface CapabilityGraphOptions {
  skills: Skill[];
}

const CAPABILITY_DEFINITIONS: Capability[] = [
  {
    name: "web_research",
    description: "Search, navigate, and extract information from the web",
    requiredSkills: ["browser"],
    requiredTools: ["browser"],
    estimatedComplexity: "simple",
    expertModel: "browser_expert",
  },
  {
    name: "web_automation",
    description: "Automate web interactions - forms, clicks, navigation",
    requiredSkills: ["browser"],
    requiredTools: ["browser"],
    estimatedComplexity: "moderate",
    expertModel: "browser_expert",
  },
  {
    name: "desktop_automation",
    description: "Control desktop applications, windows, files",
    requiredSkills: ["computer"],
    requiredTools: ["computer"],
    estimatedComplexity: "moderate",
    expertModel: "computer_expert",
  },
  {
    name: "code_generation",
    description: "Generate, modify, refactor code",
    requiredSkills: ["ride"],
    requiredTools: ["ride", "terminal"],
    estimatedComplexity: "complex",
    expertModel: "frodge",
  },
  {
    name: "project_scaffolding",
    description: "Create new projects from templates",
    requiredSkills: ["ride", "terminal"],
    requiredTools: ["ride", "terminal"],
    estimatedComplexity: "moderate",
    expertModel: "frodge",
  },
  {
    name: "debugging",
    description: "Debug code, run tests, analyze errors",
    requiredSkills: ["ride", "terminal"],
    requiredTools: ["ride", "terminal"],
    estimatedComplexity: "complex",
    expertModel: "frodge",
  },
  {
    name: "git_operations",
    description: "Git version control operations",
    requiredSkills: ["ride", "terminal"],
    requiredTools: ["ride", "terminal"],
    estimatedComplexity: "simple",
    expertModel: "terminal_expert",
  },
  {
    name: "deployment",
    description: "Deploy applications to various platforms",
    requiredSkills: ["ride", "terminal", "api"],
    requiredTools: ["ride", "terminal", "api"],
    estimatedComplexity: "complex",
    expertModel: "frodge",
  },
  {
    name: "api_integration",
    description: "Interact with REST/GraphQL APIs",
    requiredSkills: ["api"],
    requiredTools: ["api"],
    estimatedComplexity: "moderate",
    expertModel: "api_expert",
  },
  {
    name: "file_management",
    description: "Organize, process, transform files",
    requiredSkills: ["computer", "ride"],
    requiredTools: ["computer", "ride", "terminal"],
    estimatedComplexity: "simple",
    expertModel: "computer_expert",
  },
  {
    name: "data_extraction",
    description: "Extract and transform data from various sources",
    requiredSkills: ["browser", "ride"],
    requiredTools: ["browser", "ride"],
    estimatedComplexity: "moderate",
    expertModel: "browser_expert",
  },
  {
    name: "communication",
    description: "Send emails, messages, notifications",
    requiredSkills: ["api", "computer"],
    requiredTools: ["api", "computer"],
    estimatedComplexity: "moderate",
    expertModel: "api_expert",
  },
  {
    name: "scheduling",
    description: "Schedule events, reminders, recurring tasks",
    requiredSkills: ["computer", "api"],
    requiredTools: ["computer", "api"],
    estimatedComplexity: "simple",
    expertModel: "computer_expert",
  },
  {
    name: "ui_generation",
    description: "Generate UI components and layouts",
    requiredSkills: ["ride"],
    requiredTools: ["ride"],
    estimatedComplexity: "complex",
    expertModel: "frodge",
  },
  {
    name: "testing",
    description: "Run and manage tests",
    requiredSkills: ["ride", "terminal"],
    requiredTools: ["ride", "terminal"],
    estimatedComplexity: "moderate",
    expertModel: "frodge",
  },
  {
    name: "documentation",
    description: "Generate and maintain documentation",
    requiredSkills: ["ride"],
    requiredTools: ["ride"],
    estimatedComplexity: "simple",
    expertModel: "frodge",
  },
];

export class CapabilityGraphManager {
  private graph: CapabilityGraph;
  private skills: Skill[];

  constructor(options: CapabilityGraphOptions) {
    this.skills = options.skills;
    this.graph = this.buildGraph();
  }

  private buildGraph(): CapabilityGraph {
    const capabilities = [...CAPABILITY_DEFINITIONS];
    const edges: CapabilityGraph["edges"] = [];

    for (const cap of capabilities) {
      for (const reqSkill of cap.requiredSkills) {
        edges.push({ from: reqSkill, to: cap.name, type: "requires" });
      }
    }

    const relatedPairs: [string, string, "requires" | "enhances" | "alternative"][] = [
      ["web_research", "web_automation", "enhances"],
      ["code_generation", "project_scaffolding", "enhances"],
      ["code_generation", "debugging", "enhances"],
      ["code_generation", "testing", "enhances"],
      ["code_generation", "deployment", "requires"],
      ["project_scaffolding", "deployment", "requires"],
      ["web_research", "data_extraction", "enhances"],
      ["web_automation", "data_extraction", "enhances"],
      ["desktop_automation", "file_management", "enhances"],
      ["api_integration", "deployment", "requires"],
      ["api_integration", "communication", "enhances"],
    ];

    for (const [from, to, typeStr] of relatedPairs) {
      edges.push({ from, to, type: typeStr as "requires" | "enhances" | "alternative" });
    }

    return {
      capabilities,
      edges,
    };
  }

  getGraph(): CapabilityGraph {
    return this.graph;
  }

  getCapabilitiesForGoal(requiredTools: ToolCategory[], intent: string): Capability[] {
    const relevant = this.graph.capabilities.filter((cap) =>
      cap.requiredTools.some((tool) => requiredTools.includes(tool))
    );

    const intentMap: Record<string, string[]> = {
      research: ["web_research", "data_extraction"],
      navigate: ["web_automation"],
      create: ["code_generation", "project_scaffolding", "ui_generation"],
      modify: ["code_generation", "debugging"],
      organize: ["file_management"],
      execute: ["debugging", "testing"],
      deploy: ["deployment", "git_operations"],
      package: ["code_generation"],
      git: ["git_operations"],
      analyze: ["data_extraction", "code_generation"],
      extract: ["data_extraction", "web_research"],
      communicate: ["communication"],
      schedule: ["scheduling"],
    };

    const intentCapabilities = intentMap[intent] || [];
    return relevant.filter((cap) => intentCapabilities.includes(cap.name) || intentCapabilities.length === 0);
  }

  getRequiredCapabilities(capabilityNames: string[]): Set<string> {
    const required = new Set<string>();

    const visit = (name: string) => {
      if (required.has(name)) return;
      required.add(name);
      const cap = this.graph.capabilities.find((c) => c.name === name);
      if (cap) {
        for (const req of cap.requiredSkills) {
          visit(req);
        }
        for (const edge of this.graph.edges) {
          if (edge.to === name && edge.type === "requires") {
            visit(edge.from);
          }
        }
      }
    };

    for (const name of capabilityNames) visit(name);
    return required;
  }

  getExecutionOrder(capabilityNames: string[]): string[] {
    const required = this.getRequiredCapabilities(capabilityNames);
    const visited = new Set<string>();
    const order: string[] = [];

    const visit = (name: string) => {
      if (visited.has(name)) return;
      visited.add(name);
      const cap = this.graph.capabilities.find((c) => c.name === name);
      if (cap) {
        for (const req of cap.requiredTools) {
          if (required.has(req)) visit(req);
        }
        for (const edge of this.graph.edges) {
          if (edge.to === name && edge.type === "requires" && required.has(edge.from)) {
            visit(edge.from);
          }
        }
      }
      order.push(name);
    };

    for (const name of capabilityNames) {
      if (required.has(name)) visit(name);
    }

    return order;
  }

  getExpertModelForCapability(capabilityName: string): string | undefined {
    const cap = this.graph.capabilities.find((c) => c.name === capabilityName);
    return cap?.expertModel;
  }

  getExpertModelsForCapabilities(capabilityNames: string[]): Set<string> {
    const models = new Set<string>();
    for (const name of capabilityNames) {
      const model = this.getExpertModelForCapability(name);
      if (model) models.add(model);
    }
    return models;
  }
}

export class DynamicExpertLoader {
  private loadedExperts: Map<string, { model: unknown; loadedAt: number }> = new Map();
  private cacheDir: string;
  private maxCacheSize: number;

  constructor(cacheDir: string = "./.ryzen/experts", maxCacheSize: number = 3) {
    this.cacheDir = cacheDir;
    this.maxCacheSize = maxCacheSize;
  }

  async loadExpert(expertName: string): Promise<unknown> {
    const cached = this.loadedExperts.get(expertName);
    if (cached) {
      cached.loadedAt = Date.now();
      return cached.model;
    }

    if (this.loadedExperts.size >= this.maxCacheSize) {
      await this.evictOldest();
    }

    const model = await this.loadModelFromDisk(expertName);
    this.loadedExperts.set(expertName, { model, loadedAt: Date.now() });
    return model;
  }

  private async loadModelFromDisk(expertName: string): Promise<unknown> {
    const expertPaths: Record<string, string> = {
      browser_expert: `${this.cacheDir}/browser-expert`,
      computer_expert: `${this.cacheDir}/computer-expert`,
      frodge: `${this.cacheDir}/frodge`,
      terminal_expert: `${this.cacheDir}/terminal-expert`,
      api_expert: `${this.cacheDir}/api-expert`,
    };

    const path = expertPaths[expertName];
    if (!path) {
      throw new Error(`Unknown expert: ${expertName}`);
    }

    return { name: expertName, path, loaded: true };
  }

  private async evictOldest(): Promise<void> {
    let oldest: string | null = null;
    let oldestTime = Infinity;

    for (const [name, entry] of this.loadedExperts) {
      if (entry.loadedAt < oldestTime) {
        oldestTime = entry.loadedAt;
        oldest = name;
      }
    }

    if (oldest) {
      this.loadedExperts.delete(oldest);
    }
  }

  async unloadExpert(expertName: string): Promise<void> {
    this.loadedExperts.delete(expertName);
  }

  async unloadAll(): Promise<void> {
    this.loadedExperts.clear();
  }

  getLoadedExperts(): string[] {
    return Array.from(this.loadedExperts.keys());
  }

  isLoaded(expertName: string): boolean {
    return this.loadedExperts.has(expertName);
  }
}

export interface ExpertRoutingContext {
  goal: { intent: string; requiredTools: ToolCategory[]; riskLevel: RiskLevel };
  capabilities: string[];
  availableExperts: string[];
}

export class ExpertRouter {
  private expertLoader: DynamicExpertLoader;

  constructor(expertLoader: DynamicExpertLoader) {
    this.expertLoader = expertLoader;
  }

  async route(context: ExpertRoutingContext): Promise<string[]> {
    const models = new Set<string>();

    if (context.goal.riskLevel === "critical" || context.goal.riskLevel === "high") {
      models.add("ryzen");
    }

    for (const capability of context.capabilities) {
      const expert = this.getExpertForCapability(capability);
      if (expert) models.add(expert);
    }

    const available = Array.from(models).filter((m) => context.availableExperts.includes(m));
    return available.length > 0 ? available : ["frodge"];
  }

  private getExpertForCapability(capability: string): string | undefined {
    const expertMap: Record<string, string> = {
      web_research: "browser_expert",
      web_automation: "browser_expert",
      desktop_automation: "computer_expert",
      code_generation: "frodge",
      project_scaffolding: "frodge",
      debugging: "frodge",
      git_operations: "terminal_expert",
      deployment: "frodge",
      api_integration: "api_expert",
      file_management: "computer_expert",
      data_extraction: "browser_expert",
      communication: "api_expert",
      scheduling: "computer_expert",
      ui_generation: "frodge",
      testing: "frodge",
      documentation: "frodge",
    };
    return expertMap[capability];
  }

  async ensureExpertsLoaded(expertNames: string[]): Promise<void> {
    for (const name of expertNames) {
      if (!this.expertLoader.isLoaded(name)) {
        await this.expertLoader.loadExpert(name);
      }
    }
  }
}

export function createCapabilityGraph(options: CapabilityGraphOptions): CapabilityGraphManager {
  return new CapabilityGraphManager(options);
}

export function createDynamicExpertLoader(cacheDir?: string, maxCacheSize?: number): DynamicExpertLoader {
  return new DynamicExpertLoader(cacheDir, maxCacheSize);
}

export function createExpertRouter(expertLoader: DynamicExpertLoader): ExpertRouter {
  return new ExpertRouter(expertLoader);
}