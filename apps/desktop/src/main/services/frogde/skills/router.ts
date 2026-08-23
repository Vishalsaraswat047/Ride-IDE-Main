import { skillRegistry, SkillName, SkillContext, ProjectAnalysis } from "./registry";
import type { ToolName } from "../tools";
import { toolRegistry } from "../tools";

export interface CapabilityNode {
  skill: SkillName;
  tools: string[];
  dependencies: SkillName[];
  confidence: number;
}

export interface CapabilityGraph {
  nodes: Map<SkillName, CapabilityNode>;
  edges: Map<SkillName, SkillName[]>;
}

export interface ExecutionPlan {
  skills: SkillName[];
  tools: ToolName[];
  steps: ExecutionStep[];
}

export interface ExecutionStep {
  skill: SkillName;
  tools: ToolName[];
  description: string;
  order: number;
  parallel: boolean;
}

export class CapabilityRouter {
  private graph: CapabilityGraph;

  constructor() {
    this.graph = this.buildGraph();
  }

  private buildGraph(): CapabilityGraph {
    const nodes = new Map<SkillName, CapabilityNode>();
    const edges = new Map<SkillName, SkillName[]>();

    for (const skill of skillRegistry.getAll()) {
      nodes.set(skill.name, {
        skill: skill.name,
        tools: skill.tools,
        dependencies: skill.prerequisites || [],
        confidence: 1.0,
      });
      edges.set(skill.name, skill.prerequisites || []);
    }

    return { nodes, edges };
  }

  route(goal: string, context: { availableTools: string[]; projectAnalysis?: { type: string; hasDatabase: boolean; hasTests: boolean; hasCI: boolean } }): { skills: string[]; tools: string[]; steps: { skill: string; tools: string[]; description: string; order: number; parallel: boolean }[] } {
    const { skills, tools, steps } = this.routeGoal(goal, { availableTools: context.availableTools, projectAnalysis: context.projectAnalysis });
    return { skills, tools, steps: steps.map(s => ({ skill: s.skill, tools: s.tools, description: s.description, order: s.order, parallel: s.parallel })) };
  }

  routeGoal(goal: string, context: { availableTools: string[]; projectAnalysis?: { type: string; hasDatabase: boolean; hasTests: boolean; hasCI: boolean } }): { skills: string[]; tools: string[]; steps: { skill: string; tools: string[]; description: string; order: number; parallel: boolean }[] } {
    const matches = this.analyzeGoal(goal);
    const relevantSkills = new Set<string>();
    const relevantTools = new Set<string>();

    for (const match of matches) {
      if (match.confidence >= 20) {
        const skill = match.skill;
        this.addSkillWithDependencies(skill.name, new Set());
        for (const tool of skill.tools) {
          if (context.availableTools.includes(tool)) {
            this.addTool(tool);
          }
        }
      }
    }

    const skills = Array.from(this.getSelectedSkills());
    const tools = Array.from(this.getSelectedTools());

    const steps = this.generateExecutionSteps(skills, context.availableTools);

    return { skills, tools, steps };
  }

  private selectedSkills = new Set<string>();
  private selectedTools = new Set<string>();

  private getSelectedSkills(): Set<string> {
    return this.selectedSkills;
  }

  private getSelectedTools(): Set<string> {
    return this.selectedTools;
  }

  private addSkillWithDependencies(skillName: string, visited: Set<string>): void {
    if (this.selectedSkills.has(skillName) || visited.has(skillName)) return;
    visited.add(skillName);

    const skill = this.getSkillByName(skillName);
    if (!skill) return;

    this.selectedSkills.add(skillName);
    for (const tool of skill.tools) {
      this.selectedTools.add(tool);
    }

    for (const prereq of skill.prerequisites || []) {
      this.addSkillWithDependencies(prereq, visited);
    }
  }

  private getSkillByName(name: string) {
    const skills = {
      coding: { name: "coding", tools: ["files.read", "files.write", "files.delete", "terminal.run"], prerequisites: [] },
      ui_generation: { name: "ui_generation", tools: ["files.read", "files.write", "browser.open", "browser.screenshot"], prerequisites: ["coding"] },
      database: { name: "database", tools: ["files.read", "files.write", "terminal.run", "deploy.build"], prerequisites: ["coding"] },
      git: { name: "git", tools: ["terminal.run", "github.getRepo", "github.commit", "github.push"], prerequisites: [] },
      github: { name: "github", tools: ["github.createPR", "github.getIssues", "github.createIssue", "github.getPR", "github.mergePR"], prerequisites: ["git"] },
      browser: { name: "browser", tools: ["browser.open", "browser.navigate", "browser.click", "browser.type", "browser.extract", "browser.screenshot"], prerequisites: [] },
      research: { name: "research", tools: ["browser.open", "browser.navigate", "browser.extract", "browser.search"], prerequisites: ["browser"] },
      testing: { name: "testing", tools: ["terminal.run", "files.read", "files.write", "browser.open"], prerequisites: ["coding"] },
      debugging: { name: "debugging", tools: ["terminal.run", "files.read", "files.write", "files.search"], prerequisites: ["coding"] },
      deployment: { name: "deployment", tools: ["deploy.build", "deploy.deploy", "deploy.status", "terminal.run"], prerequisites: ["coding"] },
      api: { name: "api", tools: ["files.read", "files.write", "terminal.run", "deploy.build"], prerequisites: ["coding"] },
      documentation: { name: "documentation", tools: ["files.read", "files.write", "files.search"], prerequisites: ["coding"] },
      email: { name: "email", tools: ["terminal.run", "system.exec"], prerequisites: [] },
      files: { name: "files", tools: ["files.read", "files.write", "files.delete", "files.list", "files.search"], prerequisites: [] },
      terminal: { name: "terminal", tools: ["terminal.run", "terminal.read", "terminal.kill"], prerequisites: [] },
      image_generation: { name: "image_generation", tools: ["browser.open", "browser.navigate", "files.write"], prerequisites: [] },
      data_processing: { name: "data_processing", tools: ["files.read", "files.write", "terminal.run", "system.exec"], prerequisites: ["coding"] },
    };

    return skills[name];
  }

  private analyzeGoal(goal: string): { skill: { name: string; tools: string[]; prerequisites: string[]; confidence: number }; confidence: number }[] {
    const goalLower = goal.toLowerCase();
    const results: { skill: { name: string; tools: string[]; prerequisites: string[]; confidence: number }; confidence: number }[] = [];

    const skillKeywords = {
      coding: ["code", "implement", "function", "class", "component", "logic", "algorithm", "write"],
      ui_generation: ["ui", "component", "page", "layout", "design", "frontend", "interface", "react", "vue", "svelte", "component"],
      database: ["database", "db", "sql", "migration", "schema", "orm", "prisma", "query", "migration"],
      git: ["git", "commit", "branch", "merge", "rebase", "version control"],
      github: ["github", "pull request", "pr", "issue", "action", "workflow", "repository"],
      browser: ["browser", "web", "scrape", "navigate", "click", "automate", "website"],
      research: ["research", "search", "find", "investigate", "analyze", "compare", "study"],
      testing: ["test", "spec", "unit test", "integration test", "e2e", "vitest", "jest", "playwright", "test"],
      debugging: ["debug", "error", "bug", "fix", "issue", "crash", "exception", "fix"],
      deployment: ["deploy", "build", "release", "publish", "host", "vercel", "netlify", "hostinger", "deploy"],
      api: ["api", "endpoint", "rest", "graphql", "route", "controller", "api"],
      documentation: ["document", "readme", "docs", "guide", "comment", "documentation"],
      email: ["email", "mail", "send", "newsletter", "notification"],
      files: ["file", "read", "write", "create", "directory", "folder", "list"],
      terminal: ["terminal", "command", "shell", "bash", "script", "cli"],
      image_generation: ["image", "generate", "picture", "art", "illustration", "visual"],
      data_processing: ["data", "transform", "process", "pipeline", "etl", "csv", "json", "analysis"],
    };

    for (const [skillName, keywords] of Object.entries(skillKeywords)) {
      let confidence = 0;
      for (const keyword of keywords) {
        if (goal.toLowerCase().includes(keyword)) {
          confidence += 10;
        }
      }
      if (confidence > 0) {
        results.push({
          skill: { name: skillName, tools: [], prerequisites: [], confidence: 0 },
          confidence,
        });
      }
    }

    return results.sort((a, b) => b.confidence - a.confidence);
  }

  private generateExecutionSteps(skills: string[], availableTools: string[]): { skill: string; tools: string[]; description: string; order: number; parallel: boolean }[] {
    const steps: { skill: string; tools: string[]; description: string; order: number; parallel: boolean }[] = [];
    let order = 0;

    const skillOrder = [
      "files", "terminal", "git", "coding",
      "database", "api", "git",
      "github", "ui_generation", "browser",
      "testing", "debugging", "deployment",
      "documentation", "email", "research",
    ];

    for (const skillName of skillOrder) {
      if (this.selectedSkills.has(skillName)) {
        const skill = this.getSkillByName(skillName);
        if (skill) {
          const available = skill.tools.filter(t => this.selectedTools.has(t));
          steps.push({
            skill: skillName,
            tools: available,
            description: `Execute ${skillName} tasks`,
            order: steps.length,
            parallel: false,
          });
        }
      }
    }

    return steps;
  }
}

export const capabilityRouter = new CapabilityRouter();