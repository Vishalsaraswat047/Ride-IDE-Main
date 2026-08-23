import { randomUUID } from "node:crypto";
import { GoalSchema, type Goal, type RiskLevel, type ToolCategory, type EscalationLevel } from "./types";

export interface GoalInterpreterOptions {
  skillCatalog?: Array<{ name: string; description: string; category: ToolCategory }>;
  userPreferences?: Record<string, unknown>;
  projectContext?: Record<string, unknown>;
  enableChainOfThought?: boolean;
  enableMultiIntent?: boolean;
}

export interface IntentClassification {
  intent: string;
  confidence: number;
  reasoning: string;
  subIntents: Array<{ intent: string; confidence: number; reasoning: string }>;
  isMultiIntent: boolean;
}

export interface EntityExtraction {
  entities: Array<{ type: string; value: string; confidence: number; context: string }>;
  relationships: Array<{ from: string; to: string; relation: string }>;
}

export interface GoalAnalysis {
  classification: IntentClassification;
  entities: EntityExtraction;
  constraints: string[];
  successCriteria: string[];
  requiredTools: ToolCategory[];
  riskLevel: RiskLevel;
  escalationLevel: EscalationLevel;
  estimatedSteps: number;
  requiresConfirmation: boolean;
  complexity: "trivial" | "simple" | "moderate" | "complex" | "very_complex";
  dependencies: string[];
  metadata: Record<string, unknown>;
}

const INTENT_DEFINITIONS: Array<{
  intent: string;
  description: string;
  keywords: string[];
  antiKeywords: string[];
  category: ToolCategory[];
  baseRiskLevel: RiskLevel;
  baseEscalationLevel: EscalationLevel;
  baseComplexity: "trivial" | "simple" | "moderate" | "complex" | "very_complex";
  entityPatterns: Array<{ type: string; pattern: RegExp; contextHint?: string }>;
  subIntents: string[];
  typicalSteps: number;
  prerequisites: string[];
}> = [
  {
    intent: "research",
    description: "Search, discover, and gather information from web or local sources",
    keywords: ["find", "search", "look up", "research", "discover", "explore", "investigate", "study", "learn about", "get info", "check"],
    antiKeywords: ["build", "create", "modify", "delete", "deploy", "run", "execute"],
    category: ["browser", "terminal"],
    baseRiskLevel: "low",
    baseEscalationLevel: "deterministic",
    baseComplexity: "simple",
    entityPatterns: [
      { type: "query", pattern: /(?:for|about|on|regarding)\s+([^.!?]+)/i, contextHint: "search query" },
      { type: "source", pattern: /(?:on|in|at|from)\s+(youtube|github|google|stackoverflow|reddit|twitter|linkedin|medium|dev\.to|arxiv|docs)/i, contextHint: "source platform" },
      { type: "depth", pattern: /\b(deep|thorough|comprehensive|quick|brief|shallow)\s+(?:research|search|analysis)/i, contextHint: "research depth" },
      { type: "format", pattern: /(?:as|in|to)\s+(json|csv|markdown|text|table|list|report|summary)/i, contextHint: "output format" },
    ],
    subIntents: ["web_research", "code_research", "api_research", "competitor_analysis", "tech_research"],
    typicalSteps: 4,
    prerequisites: [],
  },
  {
    intent: "navigate",
    description: "Open, navigate to, or interact with URLs, web pages, or applications",
    keywords: ["open", "launch", "start", "go to", "navigate to", "visit", "browse to"],
    antiKeywords: ["search", "research", "find", "create", "build", "modify"],
    category: ["browser", "computer"],
    baseRiskLevel: "low",
    baseEscalationLevel: "deterministic",
    baseComplexity: "trivial",
    entityPatterns: [
      { type: "target", pattern: /(?:open|launch|start|go to|navigate to|visit)\s+([^.!?]+)/i, contextHint: "navigation target" },
      { type: "url", pattern: /(https?:\/\/[^\s]+)/i, contextHint: "explicit URL" },
      { type: "action", pattern: /\b(click|scroll|fill|submit|download|upload|screenshot)\b/i, contextHint: "interaction action" },
    ],
    subIntents: ["open_url", "open_app", "web_interaction"],
    typicalSteps: 2,
    prerequisites: [],
  },
  {
    intent: "create",
    description: "Build, generate, scaffold, or develop new projects, components, or code",
    keywords: ["build", "create", "make", "generate", "scaffold", "develop", "construct", "design", "implement", "write", "code"],
    antiKeywords: ["modify", "fix", "debug", "delete", "remove", "research", "analyze"],
    category: ["ride", "terminal", "browser"],
    baseRiskLevel: "medium",
    baseEscalationLevel: "frodge",
    baseComplexity: "complex",
    entityPatterns: [
      { type: "projectType", pattern: /\b(?:a|an|the)\s+(\w+(?:\s+\w+)?\s+(?:app|application|site|page|dashboard|component|library|api|service|tool|cli|plugin|extension|widget|module|package))/i, contextHint: "project type" },
      { type: "framework", pattern: /\b(react|vue|svelte|next|nuxt|astro|express|fastify|django|fastapi|spring|nestjs|koa|hono|elysia|remix|gatsby|vite|webpack|rollup|esbuild)\b/i, contextHint: "framework" },
      { type: "styling", pattern: /\b(tailwind|css|styled-components|emotion|scss|sass|less|postcss|css-modules|windicss|uno.css)\b/i, contextHint: "styling solution" },
      { type: "language", pattern: /\b(typescript|javascript|python|rust|go|java|c#|kotlin|swift|dart|php|ruby)\b/i, contextHint: "programming language" },
      { type: "database", pattern: /\b(postgres|postgresql|mysql|sqlite|mongodb|redis|prisma|drizzle|typeorm|sequelize)\b/i, contextHint: "database" },
      { type: "auth", pattern: /\b(auth|authentication|oauth|jwt|session|clerk|auth0|nextauth|supabase|firebase)\b/i, contextHint: "authentication" },
      { type: "features", pattern: /\b(with|including|has|supports)\s+([^.!?]+)/i, contextHint: "features" },
    ],
    subIntents: ["project_scaffold", "component_create", "api_create", "page_create", "fullstack_create"],
    typicalSteps: 6,
    prerequisites: ["project_planning"],
  },
  {
    intent: "modify",
    description: "Change, update, refactor, rewrite, or fix existing code or files",
    keywords: ["modify", "change", "update", "edit", "refactor", "rewrite", "fix", "patch", "improve", "optimize", "clean up", "restructure"],
    antiKeywords: ["create", "build", "generate", "scaffold", "new", "from scratch"],
    category: ["ride", "terminal"],
    baseRiskLevel: "medium",
    baseEscalationLevel: "frodge",
    baseComplexity: "moderate",
    entityPatterns: [
      { type: "target", pattern: /\b(?:modify|change|update|edit|refactor|rewrite|fix|improve|optimize)\s+([^.!?]+)/i, contextHint: "modification target" },
      { type: "file", pattern: /\b([\w\-\/]+\.(?:ts|tsx|js|jsx|py|rs|go|java|cs|php|rb|html|css|json|md|yaml|yml|toml|ini|config|env))\b/i, contextHint: "specific file" },
      { type: "scope", pattern: /\b(function|component|class|module|hook|utility|api|endpoint|route|page|layout|style|test)\b/i, contextHint: "code scope" },
      { type: "pattern", pattern: /\b(rename|extract|inline|move|split|merge|simplify|inline|decompose|consolidate)\b/i, contextHint: "refactoring pattern" },
    ],
    subIntents: ["code_refactor", "bug_fix", "feature_update", "performance_optimize", "style_update"],
    typicalSteps: 4,
    prerequisites: ["code_analysis"],
  },
  {
    intent: "organize",
    description: "Arrange, sort, categorize, move, rename, or clean up files and structures",
    keywords: ["organize", "sort", "arrange", "categorize", "move", "rename", "restructure", "clean up", "tidy", "declutter"],
    antiKeywords: ["create", "build", "modify", "code", "program"],
    category: ["computer", "ride", "terminal"],
    baseRiskLevel: "medium",
    baseEscalationLevel: "deterministic",
    baseComplexity: "simple",
    entityPatterns: [
      { type: "target", pattern: /\b(?:organize|sort|arrange|categorize|move|rename|restructure)\s+([^.!?]+)/i, contextHint: "organization target" },
      { type: "criteria", pattern: /(?:by|into|based on|according to)\s+([^.!?]+)/i, contextHint: "organization criteria" },
      { type: "structure", pattern: /\b(flat|nested|modular|layered|feature-based|type-based|domain-driven)\b/i, contextHint: "target structure" },
    ],
    subIntents: ["file_organize", "code_organize", "project_restructure", "import_organize"],
    typicalSteps: 3,
    prerequisites: ["structure_analysis"],
  },
  {
    intent: "execute",
    description: "Run, test, debug, benchmark, or execute commands and scripts",
    keywords: ["test", "run", "execute", "debug", "benchmark", "profile", "trace", "inspect", "verify", "validate"],
    antiKeywords: ["create", "build", "modify", "deploy", "research"],
    category: ["terminal", "ride"],
    baseRiskLevel: "medium",
    baseEscalationLevel: "deterministic",
    baseComplexity: "simple",
    entityPatterns: [
      { type: "command", pattern: /\b(?:test|run|execute|debug|benchmark|profile)\s+([^.!?]+)/i, contextHint: "command to run" },
      { type: "framework", pattern: /\b(vitest|jest|pytest|mocha|cypress|playwright|k6|artillery|wrk|hey|benchmark)\b/i, contextHint: "testing/benchmarking framework" },
      { type: "mode", pattern: /\b(watch|coverage|ci|dev|prod|staging)\b/i, contextHint: "execution mode" },
      { type: "target", pattern: /\b(unit|integration|e2e|component|api|performance|load|stress)\b/i, contextHint: "test type" },
    ],
    subIntents: ["run_tests", "debug_code", "benchmark_perf", "run_script", "run_build"],
    typicalSteps: 3,
    prerequisites: [],
  },
  {
    intent: "deploy",
    description: "Deploy, publish, release, ship, or push applications to platforms",
    keywords: ["deploy", "publish", "release", "ship", "push", "launch", "go live", "release to production"],
    antiKeywords: ["create", "build", "test", "debug", "research"],
    category: ["terminal", "ride", "api"],
    baseRiskLevel: "high",
    baseEscalationLevel: "ryzen",
    baseComplexity: "complex",
    entityPatterns: [
      { type: "target", pattern: /\b(?:deploy|publish|release|ship|push)\s+([^.!?]+)/i, contextHint: "deployment target" },
      { type: "platform", pattern: /\b(vercel|netlify|aws|azure|gcp|heroku|railway|render|docker|kubernetes|fly\.io|cloudflare|digitalocean|linode)\b/i, contextHint: "deployment platform" },
      { type: "environment", pattern: /\b(production|staging|preview|development|canary|beta)\b/i, contextHint: "environment" },
      { type: "strategy", pattern: /\b(blue-green|rolling|canary|recreate|immutable)\b/i, contextHint: "deployment strategy" },
    ],
    subIntents: ["web_deploy", "container_deploy", "serverless_deploy", "mobile_deploy", "desktop_deploy"],
    typicalSteps: 5,
    prerequisites: ["build_verification", "test_passing"],
  },
  {
    intent: "package",
    description: "Install, add, remove, update, or manage packages and dependencies",
    keywords: ["install", "add", "remove", "update", "upgrade", "downgrade", "uninstall", "dependency", "package"],
    antiKeywords: ["create", "build", "modify", "deploy", "test"],
    category: ["terminal", "ride"],
    baseRiskLevel: "medium",
    baseEscalationLevel: "deterministic",
    baseComplexity: "simple",
    entityPatterns: [
      { type: "package", pattern: /\b(?:install|add|remove|update|upgrade|downgrade|uninstall)\s+([^.!?]+)/i, contextHint: "package name" },
      { type: "manager", pattern: /\b(npm|pnpm|yarn|pip|cargo|go|composer|maven|gradle|bun|deno)\b/i, contextHint: "package manager" },
      { type: "scope", pattern: /\b(dev|peer|optional|prod|production|global|workspace)\b/i, contextHint: "dependency scope" },
      { type: "version", pattern: /\b(latest|next|beta|alpha|rc|canary|@\d+)/i, contextHint: "version specifier" },
    ],
    subIntents: ["pkg_install", "pkg_update", "pkg_remove", "pkg_audit", "pkg_sync"],
    typicalSteps: 2,
    prerequisites: [],
  },
  {
    intent: "git",
    description: "Git version control operations: commit, push, pull, merge, branch, etc.",
    keywords: ["commit", "push", "pull", "merge", "branch", "checkout", "stash", "rebase", "cherry-pick", "tag", "reset", "revert", "diff"],
    antiKeywords: ["create", "build", "deploy", "test", "research"],
    category: ["terminal", "ride"],
    baseRiskLevel: "low",
    baseEscalationLevel: "deterministic",
    baseComplexity: "trivial",
    entityPatterns: [
      { type: "operation", pattern: /\b(commit|push|pull|merge|branch|checkout|stash|rebase|cherry-pick|tag|reset|revert|diff)\b/i, contextHint: "git operation" },
      { type: "target", pattern: /\b(?:commit|push|pull|merge|branch|checkout|stash|rebase)\s+([^.!?]+)/i, contextHint: "git target" },
      { type: "message", pattern: /(?:-m|--message)\s+["']([^"']+)["']/i, contextHint: "commit message" },
    ],
    subIntents: ["git_commit", "git_push", "git_pull", "git_merge", "git_branch", "git_rebase"],
    typicalSteps: 2,
    prerequisites: [],
  },
  {
    intent: "analyze",
    description: "Analyze, compare, evaluate, assess, review, or audit code, systems, or data",
    keywords: ["analyze", "compare", "evaluate", "assess", "review", "audit", "inspect", "examine", "study", "benchmark"],
    antiKeywords: ["create", "build", "modify", "deploy", "run"],
    category: ["browser", "ride", "terminal"],
    baseRiskLevel: "low",
    baseEscalationLevel: "local_model",
    baseComplexity: "moderate",
    entityPatterns: [
      { type: "target", pattern: /\b(?:analyze|compare|evaluate|assess|review|audit)\s+([^.!?]+)/i, contextHint: "analysis target" },
      { type: "criteria", pattern: /(?:against|with|using|based on)\s+([^.!?]+)/i, contextHint: "evaluation criteria" },
      { type: "dimension", pattern: /\b(performance|security|quality|maintainability|scalability|accessibility|ux|architecture|code-smell|complexity)\b/i, contextHint: "analysis dimension" },
    ],
    subIntents: ["code_analysis", "performance_analysis", "security_audit", "architecture_review", "competitor_analysis"],
    typicalSteps: 4,
    prerequisites: ["data_collection"],
  },
  {
    intent: "extract",
    description: "Extract, collect, gather, compile, or summarize data from sources",
    keywords: ["extract", "collect", "gather", "compile", "summarize", "summarise", "scrape", "harvest", "aggregate", "consolidate"],
    antiKeywords: ["create", "build", "modify", "deploy", "analyze"],
    category: ["browser", "ride", "terminal"],
    baseRiskLevel: "low",
    baseEscalationLevel: "deterministic",
    baseComplexity: "simple",
    entityPatterns: [
      { type: "source", pattern: /\b(?:extract|collect|gather|compile|summarize|scrape)\s+([^.!?]+)/i, contextHint: "data source" },
      { type: "format", pattern: /(?:as|in|to)\s+(json|csv|markdown|text|table|list|yaml|xml|sql|excel)\b/i, contextHint: "output format" },
      { type: "filter", pattern: /\b(filter|where|matching|containing)\s+([^.!?]+)/i, contextHint: "filter criteria" },
    ],
    subIntents: ["web_scrape", "data_extract", "log_analysis", "api_extract", "db_extract"],
    typicalSteps: 3,
    prerequisites: [],
  },
  {
    intent: "communicate",
    description: "Send emails, messages, notifications, alerts, or webhooks",
    keywords: ["send", "email", "message", "notify", "alert", "webhook", "ping", "post", "broadcast"],
    antiKeywords: ["create", "build", "modify", "deploy", "test", "research"],
    category: ["api", "computer", "terminal"],
    baseRiskLevel: "high",
    baseEscalationLevel: "ryzen",
    baseComplexity: "moderate",
    entityPatterns: [
      { type: "recipient", pattern: /\b(?:send|email|message|notify|alert)\s+([^.!?]+)/i, contextHint: "recipient" },
      { type: "channel", pattern: /\b(email|slack|discord|teams|sms|webhook|telegram|matrix|pushover)\b/i, contextHint: "communication channel" },
      { type: "template", pattern: /\b(template|draft|format|style)\s+([^.!?]+)/i, contextHint: "message template" },
    ],
    subIntents: ["send_email", "send_slack", "send_webhook", "send_notification", "bulk_communicate"],
    typicalSteps: 3,
    prerequisites: ["recipient_validation"],
  },
  {
    intent: "schedule",
    description: "Schedule events, reminders, cron jobs, or recurring tasks",
    keywords: ["schedule", "plan", "remind", "calendar", "cron", "recurring", "repeat", "timer", "delay"],
    antiKeywords: ["create", "build", "modify", "deploy", "run", "now"],
    category: ["computer", "api", "terminal"],
    baseRiskLevel: "medium",
    baseEscalationLevel: "api",
    baseComplexity: "simple",
    entityPatterns: [
      { type: "event", pattern: /\b(?:schedule|plan|remind)\s+([^.!?]+)/i, contextHint: "event description" },
      { type: "time", pattern: /\b(?:at|on|for)\s+(\d{1,2}:\d{2}|\d{1,2}\s*(?:am|pm)|tomorrow|today|next\s+\w+|in\s+\d+\s+(min|hour|day|week|month))/i, contextHint: "schedule time" },
      { type: "recurrence", pattern: /\b(daily|weekly|monthly|yearly|hourly|every\s+\d+\s+(min|hour|day|week|month))\b/i, contextHint: "recurrence pattern" },
    ],
    subIntents: ["cal_event", "cron_job", "reminder", "delayed_task"],
    typicalSteps: 2,
    prerequisites: [],
  },
  {
    intent: "chat",
    description: "General conversation, questions, explanations, or assistance",
    keywords: ["what", "how", "why", "explain", "help", "tell me", "show me", "can you", "could you", "please"],
    antiKeywords: ["build", "create", "modify", "deploy", "run", "execute", "install", "deploy"],
    category: [],
    baseRiskLevel: "low",
    baseEscalationLevel: "frodge",
    baseComplexity: "trivial",
    entityPatterns: [
      { type: "topic", pattern: /\b(?:about|regarding|concerning)\s+([^.!?]+)/i, contextHint: "conversation topic" },
    ],
    subIntents: ["explain", "advise", "clarify", "brainstorm"],
    typicalSteps: 1,
    prerequisites: [],
  },
];

const TOOL_KEYWORDS: Record<ToolCategory, string[]> = {
  browser: ["youtube", "google", "github", "website", "web", "browser", "chrome", "firefox", "search", "url", "link", "page", "http", "html", "dom", "scrape", "crawl"],
  computer: ["desktop", "app", "application", "window", "file", "folder", "document", "spreadsheet", "presentation", "excel", "word", "powerpoint", "notion", "obsidian", "vscode", "finder", "explorer", "os", "system"],
  ride: ["code", "project", "component", "function", "class", "file", "edit", "refactor", "debug", "test", "build", "deploy", "git", "terminal", "ide", "workspace", "editor", "syntax", "lint", "format"],
  terminal: ["command", "shell", "bash", "zsh", "powershell", "run", "execute", "install", "npm", "pnpm", "yarn", "git", "docker", "kubectl", "ssh", "cli", "script", "make", "just", "task"],
  api: ["api", "endpoint", "rest", "graphql", "webhook", "request", "response", "auth", "token", "key", "http", "fetch", "axios", "postman", "swagger", "openapi"],
  file: ["file", "folder", "directory", "read", "write", "delete", "move", "copy", "rename", "mkdir", "touch", "ls", "find", "glob"],
  memory: ["remember", "recall", "memory", "history", "context", "previous", "earlier", "cache", "store", "retrieve", "persist"],
  skill: ["skill", "plugin", "extension", "tool", "capability", "ability", "feature", "module", "integration"],
  web: ["web", "website", "html", "css", "javascript", "react", "vue", "svelte", "frontend", "ui", "design", "layout", "responsive", "accessibility", "seo", "performance", "browser", "dom", "component", "library", "framework"],
};

function computeIntentScores(input: string, lower: string): Map<string, number> {
  const scores = new Map<string, number>();
  for (const def of INTENT_DEFINITIONS) {
    let score = 0;
    for (const kw of def.keywords) {
      if (lower.includes(kw.toLowerCase())) {
        score += kw.length > 5 ? 15 : 10;
      }
    }
    for (const akw of def.antiKeywords) {
      if (lower.includes(akw.toLowerCase())) {
        score -= akw.length > 5 ? 10 : 5;
      }
    }
    if (score > 0) scores.set(def.intent, score);
  }
  return scores;
}

function classifyIntent(input: string, lower: string, enableMultiIntent: boolean): IntentClassification {
  const scores = computeIntentScores(input, lower);
  const sorted = Array.from(scores.entries()).sort((a, b) => b[1] - a[1]);
  
  if (sorted.length === 0) {
    return {
      intent: "chat",
      confidence: 0.3,
      reasoning: "No clear intent detected, defaulting to chat",
      subIntents: [],
      isMultiIntent: false,
    };
  }

const primary = sorted[0];
  const secondary = sorted[1];
  
  if (!primary) {
    return {
      intent: "chat",
      confidence: 0.3,
      reasoning: "No clear intent detected, defaulting to chat",
      subIntents: [],
      isMultiIntent: false,
    };
  }
  
  const primaryDef = INTENT_DEFINITIONS.find(d => d.intent === primary[0]);
  if (!primaryDef) {
    return {
      intent: "chat",
      confidence: 0.3,
      reasoning: "Primary intent not found in definitions",
      subIntents: [],
      isMultiIntent: false,
    };
  }
  
  let reasoning = `Primary intent "${primary[0]}" matched with score ${primary[1]}. `;
  reasoning += `Keywords: ${primaryDef.keywords.filter(k => lower.includes(k.toLowerCase())).join(", ")}`;
  
  const subIntents: Array<{ intent: string; confidence: number; reasoning: string }> = [];
  let isMultiIntent = false;
  
  if (enableMultiIntent && secondary && secondary[1] > primary[1] * 0.6) {
    isMultiIntent = true;
    const secondaryDef = INTENT_DEFINITIONS.find(d => d.intent === secondary[0]);
    if (secondaryDef) {
      subIntents.push({
        intent: secondary[0],
        confidence: Math.min(secondary[1] / 100, 0.9),
        reasoning: `Secondary intent detected: ${secondaryDef.keywords.filter(k => lower.includes(k.toLowerCase())).join(", ")}`,
      });
      reasoning += `; Secondary intent "${secondary[0]}" also likely.`;
    }
  }
  
  for (const sub of primaryDef.subIntents) {
    const subScore = computeIntentScores(input, lower).get(sub) ?? 0;
    if (subScore > 0) {
      subIntents.push({
        intent: sub,
        confidence: Math.min(subScore / 100, 0.8),
        reasoning: `Sub-intent of ${primary[0]}`,
      });
    }
  }
  
  return {
    intent: primary[0],
    confidence: Math.min(primary[1] / 100, 0.95),
    reasoning,
    subIntents,
    isMultiIntent,
  };
}

function extractEntitiesAdvanced(input: string, intent: string): EntityExtraction {
  const def = INTENT_DEFINITIONS.find(d => d.intent === intent);
  if (!def) return { entities: [], relationships: [] };

  const entities: Array<{ type: string; value: string; confidence: number; context: string }> = [];
  for (const ep of def.entityPatterns) {
    const matches = input.matchAll(ep.pattern);
    for (const match of matches) {
      if (match[1]) {
        entities.push({
          type: ep.type,
          value: match[1].trim(),
          confidence: 0.85,
          context: ep.contextHint || "",
        });
      }
    }
  }

  const relationships: Array<{ from: string; to: string; relation: string }> = [];
  for (let i = 0; i < entities.length; i++) {
    const entityI = entities[i];
    if (!entityI) continue;
    for (let j = i + 1; j < entities.length; j++) {
      const entityJ = entities[j];
      if (!entityJ) continue;
      if (entityI.type === "framework" && entityJ.type === "styling") {
        relationships.push({ from: entityI.value, to: entityJ.value, relation: "uses_styling" });
      }
      if (entityI.type === "projectType" && entityJ.type === "framework") {
        relationships.push({ from: entityI.value, to: entityJ.value, relation: "built_with" });
      }
    }
  }

  return { entities, relationships };
}

function extractConstraintsAdvanced(input: string): string[] {
  const constraints: string[] = [];
  const patterns = [
    /\b(without|don't|do not|avoid|skip|exclude|never|must not)\s+([^.!?]+)/gi,
    /\b(only|just|solely|exclusively|strictly)\s+([^.!?]+)/gi,
    /\b(must|should|need to|have to|require|shall)\s+([^.!?]+)/gi,
    /\b(before|after|then|when|once)\s+([^.!?]+)/gi,
    /\b(within|under|less than|maximum|max|at most|no more than)\s+([^.!?]+)/gi,
    /\b(if|unless|provided that|assuming)\s+([^.!?]+)/gi,
  ];
  for (const pattern of patterns) {
    const matches = input.matchAll(pattern);
    for (const match of matches) {
      if (match[2]) constraints.push(match[2].trim());
    }
  }
  return [...new Set(constraints)].slice(0, 8);
}

function extractSuccessCriteriaAdvanced(input: string): string[] {
  const criteria: string[] = [];
  const patterns = [
    /\b(should|must|needs to|expected to|will|shall)\s+([^.!?]+)/gi,
    /\b(result|outcome|output|deliverable|goal)\s+(?:is|should be|must be|will be)\s+([^.!?]+)/gi,
    /\b(complete|finish|done|success)\s+(?:when|if|once|after)\s+([^.!?]+)/gi,
    /\b(verify|validate|confirm|ensure)\s+([^.!?]+)/gi,
  ];
  for (const pattern of patterns) {
    const matches = input.matchAll(pattern);
    for (const match of matches) {
      const value = match[2] || match[1];
      if (value) criteria.push(value.trim());
    }
  }
  return [...new Set(criteria)].slice(0, 6);
}

function detectRequiredToolsAdvanced(input: string, baseCategory: ToolCategory[], entities: EntityExtraction): ToolCategory[] {
  const tools = new Set<ToolCategory>(baseCategory);
  const lower = input.toLowerCase();
  
  for (const [category, keywords] of Object.entries(TOOL_KEYWORDS)) {
    if (keywords.some((k) => lower.includes(k))) {
      tools.add(category as ToolCategory);
    }
  }

  for (const entity of entities.entities) {
    if (entity.type === "framework" && !tools.has("ride")) tools.add("ride");
    if (entity.type === "platform" && !tools.has("terminal")) tools.add("terminal");
    if (entity.type === "database" && !tools.has("ride")) tools.add("ride");
    if (entity.type === "channel" && !tools.has("api")) tools.add("api");
  }

  return Array.from(tools);
}

function determineRiskLevelAdvanced(input: string, baseRisk: RiskLevel, requiredTools: ToolCategory[], entities: EntityExtraction): RiskLevel {
  const riskOrder: RiskLevel[] = ["low", "medium", "high", "critical"];
  let riskIndex = riskOrder.indexOf(baseRisk);
  if (riskIndex === -1) riskIndex = 0;

  const highRiskTools: ToolCategory[] = ["api", "computer"];
  const criticalRiskKeywords = ["production", "live", "real", "payment", "purchase", "credential", "secret", "password", "private key", "destroy", "wipe", "format", "drop database", "rm -rf", "force push"];
  const highRiskKeywords = ["delete", "remove", "transfer", "send", "email", "message", "notify", "deploy", "publish", "release", "push", "override", "admin", "root", "sudo", "key", "token"];
  const mediumRiskKeywords = ["modify", "update", "change", "refactor", "rewrite", "migrate", "alter"];

  const lower = input.toLowerCase();

  if (criticalRiskKeywords.some((w) => lower.includes(w))) riskIndex = Math.max(riskIndex, 3);
  else if (highRiskKeywords.some((w) => lower.includes(w))) riskIndex = Math.max(riskIndex, 2);
  else if (mediumRiskKeywords.some((w) => lower.includes(w))) riskIndex = Math.max(riskIndex, 1);

  if (highRiskTools.some((t) => requiredTools.includes(t))) riskIndex = Math.max(riskIndex, 1);

  for (const entity of entities.entities) {
    if (entity.type === "platform" && entity.value === "production") riskIndex = Math.max(riskIndex, 3);
    if (entity.type === "environment" && entity.value === "production") riskIndex = Math.max(riskIndex, 3);
  }

  return riskOrder[Math.min(riskIndex, riskOrder.length - 1)] ?? "low";
}

function determineEscalationLevel(riskLevel: RiskLevel, complexity: string, intent: string): EscalationLevel {
  const def = INTENT_DEFINITIONS.find(d => d.intent === intent);
  const baseEscalation = def?.baseEscalationLevel || "deterministic";

  if (riskLevel === "critical") return "ryzen";
  if (riskLevel === "high" && (complexity === "complex" || complexity === "very_complex")) return "ryzen";
  if (riskLevel === "high") return "frodge";
  if (complexity === "very_complex") return "frodge";
  if (complexity === "complex") return "frodge";
  if (complexity === "moderate") return "local_model";
  
  return baseEscalation;
}

function estimateStepsAdvanced(input: string, intent: string, complexity: string, isMultiIntent: boolean): number {
  const def = INTENT_DEFINITIONS.find(d => d.intent === intent);
  let steps = def?.typicalSteps || 3;

  const complexityMultiplier: Record<string, number> = { trivial: 0.5, simple: 1, moderate: 1.5, complex: 2, very_complex: 3 };
  steps = Math.round(steps * (complexityMultiplier[complexity] || 1));

  if (isMultiIntent) steps += 2;

  const lower = input.toLowerCase();
  const complexityIndicators = ["multiple", "several", "many", "all", "each", "every", "batch", "bulk", "comprehensive", "detailed", "thorough", "end-to-end", "full"];
  if (complexityIndicators.some((w) => lower.includes(w))) steps += 2;

  const conjunctionCount = (input.match(/and|,/g) || []).length;
  steps += Math.min(conjunctionCount, 3);

  return Math.min(Math.max(steps, 1), 15);
}

function determineComplexity(input: string, intent: string, entityCount: number, isMultiIntent: boolean): "trivial" | "simple" | "moderate" | "complex" | "very_complex" {
  const def = INTENT_DEFINITIONS.find(d => d.intent === intent);
  const base = def?.baseComplexity || "simple";
  
  const scores = { trivial: 0, simple: 1, moderate: 2, complex: 3, very_complex: 4 };
  let score = scores[base];

  if (entityCount > 5) score += 1;
  if (entityCount > 10) score += 1;
  if (isMultiIntent) score += 1;
  
  const lower = input.toLowerCase();
  if (["end-to-end", "full", "complete", "comprehensive", "enterprise", "production-ready", "scalable", "distributed", "microservice"].some(w => lower.includes(w))) score += 2;
  if (["and", ","].some(w => input.includes(w))) score += Math.min((input.match(/and|,/g) || []).length, 2);

  const levels: Array<"trivial" | "simple" | "moderate" | "complex" | "very_complex"> = ["trivial", "simple", "moderate", "complex", "very_complex"];
  return levels[Math.min(score, levels.length - 1)] ?? "simple";
}

function analyzeDependencies(input: string, intent: string, subIntents: string[]): string[] {
  const deps: string[] = [];
  const def = INTENT_DEFINITIONS.find(d => d.intent === intent);
  if (def) deps.push(...def.prerequisites);
  
  for (const sub of subIntents) {
    const subDef = INTENT_DEFINITIONS.find(d => d.intent === sub);
    if (subDef) deps.push(...subDef.prerequisites);
  }
  
  return [...new Set(deps)];
}

export class GoalInterpreter {
  private options: GoalInterpreterOptions;

  constructor(options: GoalInterpreterOptions = {}) {
    this.options = {
      enableChainOfThought: true,
      enableMultiIntent: true,
      ...options,
    };
  }

  interpret(input: string): Goal {
    const lower = input.toLowerCase().trim();
    
    const classification = this.classifyIntent(input, lower);
    const entities = this.extractEntitiesAdvanced(input, classification.intent);
    const constraints = extractConstraintsAdvanced(input);
    const successCriteria = extractSuccessCriteriaAdvanced(input);
    const requiredTools = detectRequiredToolsAdvanced(input, INTENT_DEFINITIONS.find(d => d.intent === classification.intent)?.category || [], entities);
    const riskLevel = determineRiskLevelAdvanced(input, INTENT_DEFINITIONS.find(d => d.intent === classification.intent)?.baseRiskLevel || "low", requiredTools, entities);
    const complexity = determineComplexity(input, classification.intent, entities.entities.length, classification.isMultiIntent);
    const escalationLevel = determineEscalationLevel(riskLevel, complexity, classification.intent);
    const estimatedSteps = estimateStepsAdvanced(input, classification.intent, complexity, classification.isMultiIntent);
    const requiresConfirmation = this.detectRequiresConfirmation(input, riskLevel);
    const dependencies = analyzeDependencies(input, classification.intent, classification.subIntents.map(s => s.intent));

    const goal: Goal = {
      id: randomUUID(),
      rawInput: input,
      structured: {
        intent: classification.intent,
        entities: entities.entities.map(e => ({ type: e.type, value: e.value, confidence: e.confidence })),
        constraints,
        successCriteria,
        requiredTools,
        requiresConfirmation,
        riskLevel,
        estimatedSteps,
        metadata: {
          originalText: input,
          confidence: classification.confidence,
          reasoning: classification.reasoning,
          subIntents: classification.subIntents,
          isMultiIntent: classification.isMultiIntent,
          complexity,
          escalationLevel,
          entityRelationships: entities.relationships,
          dependencies,
        },
      },
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    return GoalSchema.parse(goal);
  }

  private classifyIntent(input: string, lower: string): IntentClassification {
    return classifyIntent(input, lower, this.options.enableMultiIntent ?? true);
  }

  private extractEntitiesAdvanced(input: string, intent: string): EntityExtraction {
    return extractEntitiesAdvanced(input, intent);
  }

  private detectRequiresConfirmation(text: string, riskLevel: RiskLevel): boolean {
    if (riskLevel === "high" || riskLevel === "critical") return true;
    const triggers = ["confirm", "approve", "ask me", "check with me", "before you", "make sure", "verify", "review first", "get approval"];
    return triggers.some(t => text.toLowerCase().includes(t));
  }

  async interpretWithLLM(input: string, llmCall: (prompt: string) => Promise<string>): Promise<Goal> {
    const baseGoal = this.interpret(input);
    const skillContext = this.options.skillCatalog?.map((s) => `- ${s.name}: ${s.description} (${s.category})`).join("\n") || "No skills available";
    const projectContext = this.options.projectContext ? `\nPROJECT CONTEXT:\n${JSON.stringify(this.options.projectContext, null, 2)}` : "";
    const userPrefs = this.options.userPreferences ? `\nUSER PREFERENCES:\n${JSON.stringify(this.options.userPreferences, null, 2)}` : "";

    const prompt = `You are RYZEN's Advanced Goal Interpreter. Perform deep reasoning to refine this structured goal.

USER INPUT: "${input}"

CURRENT GOAL ANALYSIS:
${JSON.stringify(baseGoal.structured, null, 2)}

AVAILABLE SKILLS:
${skillContext}${projectContext}${userPrefs}

TASK: Perform chain-of-thought reasoning to improve the goal:
1. REASONING: What is the user REALLY trying to accomplish? Any hidden intents?
2. ENTITIES: What specific entities, parameters, or context are missing?
3. DECOMPOSITION: Can this be broken into sequential/parallel sub-goals?
4. RISK: Are there safety, security, or correctness concerns?
5. TOOLS: Which specific skills/tools are optimal?
6. SUCCESS: What concrete, measurable outcomes define success?
7. CONSTRAINTS: What implicit constraints exist (time, budget, tech stack, conventions)?

Return ONLY the updated structured goal as JSON with these additional fields:
- "reasoning": your chain-of-thought analysis
- "decomposition": array of sub-goals if multi-step
- "riskMitigations": array of risk mitigation strategies
- "optimizationHints": suggestions for efficient execution`;

    try {
      const response = await llmCall(prompt);
      const refined = JSON.parse(response);
      const merged = {
        ...baseGoal,
        structured: {
          ...baseGoal.structured,
          ...refined,
          entities: [...baseGoal.structured.entities, ...(refined.entities || [])],
          constraints: [...new Set([...baseGoal.structured.constraints, ...(refined.constraints || [])])],
          successCriteria: [...new Set([...baseGoal.structured.successCriteria, ...(refined.successCriteria || [])])],
          requiredTools: [...new Set([...baseGoal.structured.requiredTools, ...(refined.requiredTools || [])])],
          metadata: {
            ...baseGoal.structured.metadata,
            ...refined.metadata,
            llmReasoning: refined.reasoning,
            decomposition: refined.decomposition,
            riskMitigations: refined.riskMitigations,
            optimizationHints: refined.optimizationHints,
          },
        },
        updatedAt: Date.now(),
      };
      return GoalSchema.parse(merged);
    } catch {
      return baseGoal;
    }
  }
}

export function createGoalInterpreter(options?: GoalInterpreterOptions): GoalInterpreter {
  return new GoalInterpreter(options);
}