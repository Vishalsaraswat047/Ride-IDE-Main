export type SkillName =
  | "coding"
  | "ui_generation"
  | "database"
  | "git"
  | "github"
  | "browser"
  | "research"
  | "testing"
  | "debugging"
  | "deployment"
  | "api"
  | "documentation"
  | "email"
  | "files"
  | "terminal"
  | "image_generation"
  | "data_processing";

export interface Skill {
  name: SkillName;
  displayName: string;
  description: string;
  tools: string[];
  capabilities: string[];
  prerequisites?: SkillName[];
  category: "core" | "web" | "backend" | "devops" | "ai" | "utility";
  complexity: "low" | "medium" | "high";
}

export interface SkillContext {
  projectRoot: string;
  userGoal: string;
  availableTools: string[];
  projectAnalysis?: ProjectAnalysis;
}

export interface ProjectAnalysis {
  type: "web" | "mobile" | "desktop" | "api" | "library" | "unknown";
  framework?: string;
  language?: string;
  packageManager?: string;
  hasDatabase: boolean;
  hasAuth: boolean;
  hasTests: boolean;
  hasCI: boolean;
  dependencies: string[];
  structure: FileStructure;
}

export interface FileStructure {
  directories: string[];
  files: string[];
  entryPoints: string[];
  configFiles: string[];
}

export interface SkillMatch {
  skill: Skill;
  confidence: number;
  reasoning: string;
}

export const SKILLS: Skill[] = [
  {
    name: "coding",
    displayName: "Coding",
    description: "General purpose code generation, modification, and refactoring",
    tools: ["files.read", "files.write", "files.delete", "terminal.run"],
    capabilities: ["generate", "modify", "refactor", "explain"],
    category: "core",
    complexity: "low",
  },
  {
    name: "ui_generation",
    displayName: "UI Generation",
    description: "Generate UI components, pages, and layouts",
    tools: ["files.read", "files.write", "browser.open", "browser.screenshot"],
    capabilities: ["components", "pages", "layouts", "responsive", "accessibility"],
    prerequisites: ["coding"],
    category: "web",
    complexity: "medium",
  },
  {
    name: "database",
    displayName: "Database",
    description: "Database design, migrations, queries, and ORM",
    tools: ["files.read", "files.write", "terminal.run", "deploy.build"],
    capabilities: ["schema", "migrations", "queries", "orm", "seeding"],
    prerequisites: ["coding"],
    category: "backend",
    complexity: "medium",
  },
  {
    name: "git",
    displayName: "Git",
    description: "Git operations: commit, branch, merge, rebase",
    tools: ["terminal.run", "github.getRepo", "github.commit", "github.push"],
    capabilities: ["commit", "branch", "merge", "rebase", "history"],
    category: "core",
    complexity: "low",
  },
  {
    name: "github",
    displayName: "GitHub",
    description: "GitHub operations: PRs, issues, actions, reviews",
    tools: ["github.createPR", "github.getIssues", "github.createIssue", "github.getPR", "github.mergePR"],
    capabilities: ["prs", "issues", "reviews", "actions", "automation"],
    prerequisites: ["git"],
    category: "web",
    complexity: "medium",
  },
  {
    name: "browser",
    displayName: "Browser",
    description: "Browser automation and web scraping",
    tools: ["browser.open", "browser.navigate", "browser.click", "browser.type", "browser.extract", "browser.screenshot"],
    capabilities: ["navigation", "interaction", "extraction", "testing", "automation"],
    category: "web",
    complexity: "high",
  },
  {
    name: "research",
    displayName: "Research",
    description: "Web research, information gathering, and synthesis",
    tools: ["browser.open", "browser.navigate", "browser.extract", "browser.search"],
    capabilities: ["search", "extraction", "synthesis", "comparison", "summarization"],
    prerequisites: ["browser"],
    category: "ai",
    complexity: "high",
  },
  {
    name: "testing",
    displayName: "Testing",
    description: "Test generation, execution, and debugging",
    tools: ["terminal.run", "files.read", "files.write", "browser.open"],
    capabilities: ["unit", "integration", "e2e", "debugging", "coverage"],
    prerequisites: ["coding"],
    category: "core",
    complexity: "medium",
  },
  {
    name: "debugging",
    displayName: "Debugging",
    description: "Error diagnosis, debugging, and fix implementation",
    tools: ["terminal.run", "files.read", "files.write", "files.search"],
    capabilities: ["diagnosis", "root_cause", "fix", "verification"],
    prerequisites: ["coding"],
    category: "core",
    complexity: "medium",
  },
  {
    name: "deployment",
    displayName: "Deployment",
    description: "Build, deploy, and manage applications",
    tools: ["deploy.build", "deploy.deploy", "deploy.status", "terminal.run"],
    capabilities: ["build", "deploy", "monitor", "rollback", "health_check"],
    prerequisites: ["coding"],
    category: "devops",
    complexity: "high",
  },
  {
    name: "api",
    displayName: "API",
    description: "API design, implementation, and documentation",
    tools: ["files.read", "files.write", "terminal.run", "deploy.build"],
    capabilities: ["design", "implementation", "documentation", "testing", "versioning"],
    prerequisites: ["coding"],
    category: "backend",
    complexity: "medium",
  },
  {
    name: "documentation",
    displayName: "Documentation",
    description: "Technical documentation generation and maintenance",
    tools: ["files.read", "files.write", "files.search"],
    capabilities: ["generation", "maintenance", "api_docs", "readme", "guides"],
    prerequisites: ["coding"],
    category: "utility",
    complexity: "low",
  },
  {
    name: "email",
    displayName: "Email",
    description: "Email automation and management",
    tools: ["terminal.run", "system.exec"],
    capabilities: ["send", "receive", "parse", "templates", "automation"],
    category: "utility",
    complexity: "medium",
  },
  {
    name: "files",
    displayName: "Files",
    description: "File system operations and management",
    tools: ["files.read", "files.write", "files.delete", "files.list", "files.search"],
    capabilities: ["read", "write", "delete", "list", "search", "organize"],
    category: "core",
    complexity: "low",
  },
  {
    name: "terminal",
    displayName: "Terminal",
    description: "Terminal command execution and management",
    tools: ["terminal.run", "terminal.read", "terminal.kill"],
    capabilities: ["execute", "monitor", "kill", "scripting", "automation"],
    category: "core",
    complexity: "low",
  },
  {
    name: "image_generation",
    displayName: "Image Generation",
    description: "AI-powered image generation and manipulation",
    tools: ["browser.open", "browser.navigate", "files.write"],
    capabilities: ["generation", "editing", "variations", "upscaling"],
    category: "ai",
    complexity: "high",
  },
  {
    name: "data_processing",
    displayName: "Data Processing",
    description: "Data transformation, analysis, and pipelines",
    tools: ["files.read", "files.write", "terminal.run", "system.exec"],
    capabilities: ["transformation", "analysis", "pipelines", "etl", "visualization"],
    prerequisites: ["coding"],
    category: "backend",
    complexity: "medium",
  },
];

export class SkillRegistry {
  private skills = new Map<SkillName, Skill>();

  constructor() {
    for (const skill of SKILLS) {
      this.skills.set(skill.name, skill);
    }
  }

  get(name: SkillName): Skill | undefined {
    return this.skills.get(name);
  }

  getAll(): Skill[] {
    return Array.from(this.skills.values());
  }

  getByCategory(category: string): Skill[] {
    return SKILLS.filter((s) => s.category === category);
  }

  getByTool(toolName: string): Skill[] {
    return SKILLS.filter((s) => s.tools.includes(toolName));
  }

  getPrerequisites(skillName: SkillName): SkillName[] {
    return this.skills.get(skillName)?.prerequisites || [];
  }

  matchSkills(goal: string, context: SkillContext): SkillMatch[] {
    const goalLower = goal.toLowerCase();
    const matches: SkillMatch[] = [];

    for (const skill of SKILLS) {
      let confidence = 0;
      const reasons: string[] = [];

      const keywordMap: Record<SkillName, string[]> = {
        coding: ["code", "implement", "function", "class", "component", "logic", "algorithm"],
        ui_generation: ["ui", "component", "page", "layout", "design", "frontend", "interface", "react", "vue", "svelte"],
        database: ["database", "db", "sql", "migration", "schema", "orm", "prisma", "query"],
        git: ["git", "commit", "branch", "merge", "rebase", "version control"],
        github: ["github", "pull request", "pr", "issue", "action", "workflow"],
        browser: ["browser", "web", "scrape", "navigate", "click", "automate"],
        research: ["research", "search", "find", "investigate", "analyze", "compare"],
        testing: ["test", "spec", "unit test", "integration test", "e2e", "vitest", "jest", "playwright"],
        debugging: ["debug", "error", "bug", "fix", "issue", "crash", "exception"],
        deployment: ["deploy", "build", "release", "publish", "host", "vercel", "netlify", "hostinger"],
        api: ["api", "endpoint", "rest", "graphql", "route", "controller"],
        documentation: ["document", "readme", "docs", "guide", "comment", "api docs"],
        email: ["email", "mail", "send", "newsletter", "notification"],
        files: ["file", "read", "write", "create", "directory", "folder"],
        terminal: ["terminal", "command", "shell", "bash", "script", "cli"],
        image_generation: ["image", "generate", "picture", "art", "illustration", "visual"],
        data_processing: ["data", "transform", "process", "pipeline", "etl", "csv", "json", "analysis"],
      };

      const keywords = keywordMap[skill.name] || [];
      for (const keyword of keywords) {
        if (goal.toLowerCase().includes(keyword)) {
          confidence += 10;
          reasons.push(`Keyword match: "${keyword}"`);
        }
      }

      for (const tool of skill.tools) {
        if (context.availableTools.includes(tool)) {
          confidence += 5;
        }
      }

      if (context.projectAnalysis) {
        if (skill.name === "database" && context.projectAnalysis.hasDatabase) confidence += 20;
        if (skill.name === "github" && context.projectAnalysis.hasCI) confidence += 15;
        if (skill.name === "testing" && context.projectAnalysis.hasTests) confidence += 15;
        if (skill.name === "deployment" && context.projectAnalysis.hasCI) confidence += 15;
      }

      if (confidence > 0) {
        matches.push({
          skill,
          confidence: Math.min(confidence, 100),
          reasoning: reasons.join("; "),
        });
      }
    }

    return matches.sort((a, b) => b.confidence - a.confidence);
  }

  getRequiredSkills(goal: string, context: SkillContext): SkillName[] {
    const matches = this.matchSkills(goal, context);
    const required = new Set<SkillName>();

    for (const match of matches) {
      if (match.confidence >= 30) {
        required.add(match.skill.name);
        for (const prereq of match.skill.prerequisites || []) {
          required.add(prereq);
        }
      }
    }

    return Array.from(required);
  }
}

export const skillRegistry = new SkillRegistry();