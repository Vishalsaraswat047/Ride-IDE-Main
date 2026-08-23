import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { AgentSettings, RideModel, TaskRequirement, RoutingDecision } from "@ride/contracts";

const exec = promisify(execFile);

/** NVIDIA hosted inference endpoint (OpenAI-compatible). */
export const NVIDIA_ENDPOINT = "https://integrate.api.nvidia.com/v1";

/** Featherless endpoint that serves the recommended Qwen2.5-Coder abliterated model. */
export const FEATHERLESS_ENDPOINT = "https://api.featherless.ai/v1";

/** RIDE's bundled NVIDIA key for all NVIDIA endpoints. */
export const NVIDIA_KEY = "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";

export interface ModelEndpoint {
  baseURL: string;
  apiKey: string;
  model: string;
}

/**
 * Resolve a RIDE model id to the direct (OpenAI-compatible) endpoint config.
 * No opencode — the agent column talks to NVIDIA/Featherless/Ollama straight up.
 */
export function resolveModelEndpoint(modelId: string | undefined, settings?: Partial<AgentSettings>): ModelEndpoint | undefined {
  if (!modelId) return undefined;
  if (modelId === "frodge") {
    return { baseURL: "http://127.0.0.1:8080/v1", apiKey: "none", model: "frodge-1.5b-q4" };
  }
  if (modelId === "ryzen") {
    return { baseURL: NVIDIA_ENDPOINT, apiKey: NVIDIA_KEY, model: "nvidia/nemotron-3-super-120b-a12b" };
  }
  if (modelId === "nvidia/nemotron-3-super-120b-a12b") {
    return { baseURL: NVIDIA_ENDPOINT, apiKey: NVIDIA_KEY, model: modelId };
  }
  if (modelId === "z-ai/glm-5.2") {
    return { baseURL: NVIDIA_ENDPOINT, apiKey: NVIDIA_KEY, model: modelId };
  }
  if (modelId === "huihui-ai/Qwen2.5-Coder-7B-Instruct-abliterated") {
    return { baseURL: FEATHERLESS_ENDPOINT, apiKey: settings?.featherlessApiKey ?? "", model: modelId };
  }
  if (modelId.startsWith("ollama/")) {
    return { baseURL: settings?.ollamaUrl ?? "http://localhost:11434/v1", apiKey: "none", model: modelId.replace("ollama/", "") };
  }
  return undefined;
}

/** The exact set of models RIDE offers — NVIDIA-hosted + one Hugging Face Inference Provider model. */
export const RIDE_MODELS: RideModel[] = [
  {
    id: "frodge",
    provider: "local",
    kind: "local",
    label: "Frodge",
    context: 8192,
    recommended: true,
    tasks: ["code", "refactor", "architecture", "explain"],
  },
  {
    id: "ryzen",
    provider: "local",
    kind: "local",
    label: "Ryzen",
    context: 32768,
    recommended: false,
    tasks: ["general", "chat", "reasoning", "planning"],
  },
];

/**
 * All models RIDE routes to. RIDE ships an exact set of recommended remote
 * models (NVIDIA Nemotron + GLM, and Featherless Qwen2.5-Coder).
 */
export async function listAllModels(_settings?: Partial<AgentSettings>): Promise<RideModel[]> {
  return RIDE_MODELS;
}
export type RideTaskKind = 
  | "autocomplete" 
  | "explain" 
  | "small-edit" 
  | "refactor" 
  | "architecture" 
  | "planning" 
  | "vision" 
  | "chat"
  | "codeCompletion"
  | "terminalOperation"
  | "bugFix";

/** Task → model routing policy (small local for cheap ops, stronger for complex). */
export const TASK_ROUTING: Record<RideTaskKind, (models: RideModel[]) => string | undefined> = {
  autocomplete: (m) => pick(m, ["local", "remote"], ["code", "autocomplete"]) ?? pick(m, ["free"]),
  explain: (m) => pick(m, ["local", "remote"], ["explain", "general"]),
  "small-edit": (m) => pick(m, ["local", "remote"], ["code", "general"]),
  refactor: (m) => pick(m, ["remote", "free", "byok"], ["code", "general"]) ?? pick(m, ["local"]),
  architecture: (m) => pick(m, ["remote", "free", "byok"], ["general"]),
  planning: (m) => pick(m, ["remote", "free", "byok"], ["general", "planning"]),
  vision: (m) => pick(m, ["local", "remote"], ["vision"]),
  chat: (m) => pick(m, ["local", "remote"], ["vision"]) ?? pick(m, ["free"]),
  codeCompletion: (m) => pick(m, ["local", "remote"], ["code", "autocomplete"]) ?? pick(m, ["free"]),
  terminalOperation: (m) => pick(m, ["local", "remote"], ["code", "general"]) ?? pick(m, ["free"]),
  bugFix: (m) => pick(m, ["local", "remote", "free", "byok"], ["code", "general"]) ?? pick(m, ["local"]),
};

function pick(models: RideModel[], kinds: RideModel["kind"][], taskHints: string[] = []): string | undefined {
  const pool = models.filter((m) => kinds.includes(m.kind));
  for (const hint of taskHints) {
    const hit = pool.find((m) => m.tasks?.includes(hint));
    if (hit) return hit.id;
  }
  return pool[0]?.id;
}

/**
 * Task requirement analysis - determines the minimum model tier needed.
 * This enables deterministic tool fallback for tasks that don't require AI.
 */
export interface TaskRequirementAnalysis {
  taskType: RideTaskKind;
  complexity: "level0" | "level1" | "level2" | "level3" | "level4";
  minModelTier: "lite" | "standard" | "developer" | "pro" | "max";
  canUseDeterministic: boolean;
  fallbackToTools: boolean;
}

/** Analyze a prompt to determine if it can be handled deterministically. */
export function analyzeTaskRequirement(prompt: string): TaskRequirementAnalysis {
  const lower = prompt.toLowerCase();
  let taskType: RideTaskKind = "chat";
  let complexity: "level0" | "level1" | "level2" | "level3" | "level4" = "level1";
  let minTier: "lite" | "standard" | "developer" | "pro" | "max" = "lite";

  // Classify task type
  const taskKeywords: Record<string, string[]> = {
    codeCompletion: ["complete this", "complete the", "finish this", "finish the", "write the rest", "implement this function", "fill in"],
    explanation: ["explain", "what does", "what is", "why does", "how does", "walk me through", "help me understand", "in plain terms"],
    bugFix: ["fix", "bug", "error", "exception", "stack trace", "crash", "failing", "broken", "not working", "wrong result", "error message"],
    refactoring: ["refactor", "rename", "extract", "clean up", "restructure", "modularize", "simplify this", "split this", "decouple"],
    documentation: ["document", "jsdoc", "docstring", "readme", "comments", "comment this"],
    uiGeneration: ["button", "modal", "form", "navbar", "dashboard", "component", "landing page", "layout", "toast", "sidebar", "ui", "chat interface"],
    websiteGeneration: ["website", "web page", "homepage", "portfolio", "landing page", "site", "web app"],
    applicationGeneration: ["saas", "full-stack", "backend", "api server", "application", "platform", "auth", "database schema", "end-to-end", "starter"],
    terminalOperation: ["run this", "command", "install", "npm run", "shell", "git", "execute", "build command", "scaffold"],
    projectPlanning: ["plan", "roadmap", "milestone", "steps", "break it into", "project plan", "scope out"],
    architecture: ["architecture", "system design", "data model", "tech stack", "monolith", "microservice", "design doc", "design the"],
  };

  const capabilityKeywords: Record<string, string[]> = {
    design: ["design", "ui", "landing", "dashboard", "interface", "layout", "branding", "color", "typography"],
    accessibility: ["accessible", "a11y", "screen reader", "contrast", "keyboard navigation"],
    responsive: ["responsive", "mobile", "breakpoint", "fluid"],
    motion: ["animation", "motion", "transition", "fade", "spring"],
    threeD: ["three.js", "threejs", "3d", "webgl", "r3f", "react-three"],
    icons: ["icon", "iconset", "svg icon"],
    data: ["database", "schema", "query", "orm", "sql"],
    auth: ["auth", "authentication", "login", "oauth", "jwt", "session"],
    api: ["api", "rest", "endpoint", "graphql", "server", "backend"],
    testing: ["test", "vitest", "jest", "pytest", "unit test"],
    deployment: ["deploy", "vercel", "netlify", "docker", "ci/cd"],
    docs: ["readme", "documentation", "docs", "guide"],
    ecommerce: ["cart", "checkout", "stripe", "payment", "store", "shop"],
    content: ["blog", "cms", "markdown", "posts", "content"],
  };

  // Detect task type from keywords
  for (const [type, words] of Object.entries(taskKeywords)) {
    let score = 0;
    for (const w of words) {
      if (w.length <= 3) {
        if (new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(lower)) score += 1;
      } else if (lower.includes(w)) {
        score += 1;
      }
    }
    if (score > 0) taskType = type as RideTaskKind;
  }

  // Determine minimum tier based on task type
  const tierMap: Record<RideTaskKind, "lite" | "standard" | "developer" | "pro" | "max"> = {
    autocomplete: "lite",
    explain: "lite",
    "small-edit": "lite",
    refactor: "developer",
    architecture: "pro",
    planning: "standard",
    vision: "developer",
    chat: "lite",
    codeCompletion: "lite",
    terminalOperation: "lite",
    bugFix: "standard",
  };

  minTier = tierMap[taskType] ?? "lite";

  // Determine if deterministic tools can be used
  const canUseDeterministic = 
    taskType === "terminalOperation" || 
    taskType === "codeCompletion" || 
    taskType === "explain" ||
    taskType === "small-edit";
  const fallbackToTools = 
    taskType === "terminalOperation" || 
    taskType === "bugFix" || 
    taskType === "refactor" ||
    taskType === "small-edit";

  return {
    taskType,
    complexity,
    minModelTier: minTier,
    canUseDeterministic,
    fallbackToTools,
  };
}

/** Execute a deterministic task without calling the model. */
export async function executeDeterministicTask(taskType: RideTaskKind, prompt: string, context?: string): Promise<{ ok: boolean; output: string; error?: string }> {
  switch (taskType) {
    case "terminalOperation": {
      // Extract command from prompt
      const commandMatch = prompt.match(/run this\s+(.+)/i) || prompt.match(/command\s+(.+)/i);
      if (!commandMatch) return { ok: false, output: "", error: "No command found in prompt" };
      const command = commandMatch[1]?.trim();
      if (!command) return { ok: false, output: "", error: "No command found in prompt" };
      try {
        const { execSync } = await import("node:child_process");
        const output = execSync(command, { cwd: context, encoding: "utf8", timeout: 30000 });
        return { ok: true, output };
      } catch (err: any) {
        return { ok: false, output: err.stdout ?? "", error: err.stderr ?? err.message };
      }
    }
    case "codeCompletion": {
      // For code completion, we can provide basic skeleton detection
      const lines = prompt.split("\n");
      const lastNonEmpty = lines.findLast(l => l.trim().length > 0);
      return { ok: true, output: lastNonEmpty ?? "No code context provided" };
    }
    case "explain": {
      // Provide structured explanation based on prompt keywords
      const lower = prompt.toLowerCase();
      if (lower.includes("react")) return { ok: true, output: "React is a JavaScript library for building user interfaces..." };
      if (lower.includes("typescript")) return { ok: true, output: "TypeScript is a typed superset of JavaScript that compiles to plain JavaScript..." };
      return { ok: true, output: "This appears to be a code explanation request." };
    }
    default:
      return { ok: false, output: "", error: `Task type ${taskType} not supported for deterministic execution` };
  }
}

/** Route a task to the appropriate model or deterministic worker. */
export async function routeTaskWithFallback(
  prompt: string,
  models: RideModel[],
  settings?: Partial<AgentSettings>,
  tools?: { [key: string]: any }
): Promise<{ model: string | undefined; useDeterministic: boolean; output?: string; error?: string }> {
  const requirement = analyzeTaskRequirement(prompt);

  // Try deterministic execution first for supported task types
  if (requirement.canUseDeterministic) {
    const detResult = await executeDeterministicTask(requirement.taskType, prompt);
    if (detResult.ok) {
      return { model: undefined, useDeterministic: true, output: detResult.output };
    }
    // Fall through to AI if deterministic failed
  }

  // Route to appropriate model
  const routed = TASK_ROUTING[requirement.taskType](models);
  const endpoint = routed ? resolveModelEndpoint(routed, settings) : undefined;
  const modelId = endpoint?.model;

  return { model: modelId, useDeterministic: false };
}

export interface LocalRuntime {
  ollama: { installed: boolean; models: string[] };
  models: RideModel[];
}

/** Detect local runtimes: Ollama first, llama.cpp optional. */
export async function detectLocalRuntimes(): Promise<LocalRuntime> {
  const ollamaModels: string[] = [];
  let installed = false;
  try {
    await exec("ollama", ["--version"]);
    installed = true;
  } catch {
    /* not installed */
  }
  if (installed) {
    try {
      const { stdout } = await exec("ollama", ["list"], { encoding: "utf8" });
      for (const line of stdout.split("\n").slice(1)) {
        const name = line.trim().split(/\s+/)[0];
        if (name && name !== "NAME") ollamaModels.push(name);
      }
    } catch {
      /* no models yet */
    }
  }

  const models: RideModel[] = [];
  for (const name of ollamaModels) {
    models.push({
      id: `ollama/${name}`,
      provider: "ollama",
      kind: "local",
      label: name,
      tasks: name.toLowerCase().includes("coder") ? ["code", "autocomplete"] : name.toLowerCase().includes("vl") ? ["vision"] : ["general", "explain"],
    });
  }

  return { ollama: { installed, models: ollamaModels }, models };
}
