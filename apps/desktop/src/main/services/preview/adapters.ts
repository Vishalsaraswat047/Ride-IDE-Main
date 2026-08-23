/**
 * RIDE preview adapter system (rebuild §17–18).
 *
 * PROJECT
 *    │
 *    ▼
 * Project Analyzer
 *    │
 *    ├── Static HTML ────► StaticHTMLAdapter
 *    └── App project ────► Dev Runtime Manager (install → dev server → gateway)
 *                          ├── ViteAdapter
 *                          ├── NextAdapter
 *                          ├── ReactAdapter (react-scripts / CRA)
 *                          ├── VueAdapter (Nuxt / Vite+Vue)
 *                          ├── SvelteAdapter (SvelteKit)
 *                          └── GenericNodeAdapter (any dev script)
 *
 * Every project type is a small adapter; the gateway never becomes one giant
 * conditional statement.
 */
import { readFile, readdir } from "node:fs/promises";
import { join, extname } from "node:path";
import type { PreviewProjectType } from "@ride/contracts";

export interface PackageJson {
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  packageManager?: string;
}

export type PackageManager = "npm" | "pnpm" | "yarn" | "bun";

export interface ProjectProfile {
  type: PreviewProjectType;
  framework?: string;
  /** Exact dev command (e.g. "vite", "next dev"). */
  devCommand?: string;
  /** Human command shown in the UI (e.g. "npm run dev"). */
  displayCommand?: string;
  installCommand: string;
  entryPoint?: string;
  hasPackageJson: boolean;
  packageManager: PackageManager;
  /** Root directory of the workspace (used by the static adapter). */
  root: string;
}

export interface AdapterCallbacks {
  log: (line: string) => void;
  onUrl: (url: string) => void;
  onReady: (line: string) => void;
  onOutputError: (line: string) => void;
}

export interface PreviewAdapter {
  readonly id: PreviewProjectType;
  readonly label: string;
  matches(profile: ProjectProfile): boolean;
}

/* ─── Project Analyzer ─────────────────────────────────────────────────────── */

export async function readPackageJson(root: string): Promise<PackageJson | null> {
  return readFile(join(root, "package.json"), "utf8")
    .then((raw) => {
      try {
        return JSON.parse(raw) as PackageJson;
      } catch {
        return null;
      }
    })
    .catch(() => null);
}

export async function hasIndexHtml(root: string): Promise<boolean> {
  try {
    const entries = await readdir(root);
    return entries.some((e) => e.toLowerCase() === "index.html");
  } catch {
    return false;
  }
}

export function detectPackageManager(pkg: PackageJson | null): PackageManager {
  const pm = pkg?.packageManager ?? "";
  if (pm.startsWith("pnpm")) return "pnpm";
  if (pm.startsWith("yarn")) return "yarn";
  if (pm.startsWith("bun")) return "bun";
  return "npm";
}

export function installCommandFor(pm: PackageManager): string {
  switch (pm) {
    case "pnpm": return "pnpm install";
    case "yarn": return "yarn install";
    case "bun": return "bun install";
    default: return "npm install";
  }
}

/** Detect the project kind + the exact dev command that starts it. */
export async function analyzeProject(root: string): Promise<ProjectProfile> {
  const pkg = await readPackageJson(root);
  const hasPackageJson = !!pkg;
  const pm = detectPackageManager(pkg);

  // Plain static site: index.html at the root, no package.json.
  if (!pkg) {
    const hasHtml = await hasIndexHtml(root);
    if (hasHtml) {
      return {
        type: "static",
        framework: "static",
        installCommand: "",
        entryPoint: "index.html",
        hasPackageJson: false,
        packageManager: pm,
        root,
      };
    }
    return {
      type: "unknown",
      hasPackageJson: false,
      installCommand: installCommandFor(pm),
      packageManager: pm,
      root,
    };
  }

  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const scripts = pkg.scripts ?? {};
  const dev = scripts.dev ?? scripts.start;

  // Vite (also covers React/Vue/Svelte vanilla Vite apps).
  if (deps.vite || (dev && dev.includes("vite"))) {
    return {
      type: "vite",
      framework: frameworkFromDeps(deps),
      devCommand: dev ?? "vite",
      displayCommand: `${pm} run ${dev ? "dev" : "start"}`,
      installCommand: installCommandFor(pm),
      hasPackageJson: true,
      packageManager: pm,
      root,
    };
  }

  // Next.js.
  if (deps.next) {
    return {
      type: "next",
      framework: "next",
      devCommand: dev ?? "next dev",
      displayCommand: dev ? `${pm} run dev` : "next dev",
      installCommand: installCommandFor(pm),
      hasPackageJson: true,
      packageManager: pm,
      root,
    };
  }

  // Nuxt (Vue meta-framework).
  if (deps.nuxt || deps["@nuxt/kit"]) {
    return {
      type: "nuxt",
      framework: "vue",
      devCommand: dev ?? "nuxt dev",
      displayCommand: dev ? `${pm} run dev` : "nuxt dev",
      installCommand: installCommandFor(pm),
      hasPackageJson: true,
      packageManager: pm,
      root,
    };
  }

  // SvelteKit.
  if (deps["@sveltejs/kit"]) {
    return {
      type: "svelte",
      framework: "svelte",
      devCommand: dev ?? "vite dev",
      displayCommand: dev ? `${pm} run dev` : "vite dev",
      installCommand: installCommandFor(pm),
      hasPackageJson: true,
      packageManager: pm,
      root,
    };
  }

  // Create React App.
  if (deps["react-scripts"]) {
    return {
      type: "react-scripts",
      framework: "react",
      devCommand: scripts.start ?? "react-scripts start",
      displayCommand: `${pm} run start`,
      installCommand: installCommandFor(pm),
      hasPackageJson: true,
      packageManager: pm,
      root,
    };
  }

  // Any other dev script → generic Node adapter.
  if (dev) {
    return {
      type: "unknown",
      framework: "node",
      devCommand: dev,
      displayCommand: `${pm} run ${Object.keys(scripts).find((k) => scripts[k] === dev) ?? "dev"}`,
      installCommand: installCommandFor(pm),
      hasPackageJson: true,
      packageManager: pm,
      root,
    };
  }

  return {
    type: "unknown",
    hasPackageJson: true,
    installCommand: installCommandFor(pm),
    packageManager: pm,
    root,
  };
}

function frameworkFromDeps(deps: Record<string, string>): string | undefined {
  if (deps.react || deps["react-dom"]) return "react";
  if (deps.vue) return "vue";
  if (deps.svelte) return "svelte";
  if (deps.angular || deps["@angular/core"]) return "angular";
  return "vite";
}

/* ─── Adapters ──────────────────────────────────────────────────────────────── */

/** Plain HTML/CSS/JS — served statically, no install, no Node runtime. */
export const staticHtmlAdapter: PreviewAdapter = {
  id: "static",
  label: "Static HTML",
  matches: (p) => p.type === "static",
};

/** Vite-powered apps (React/Vue/Svelte/Angular/vanilla). */
export const viteAdapter: PreviewAdapter = {
  id: "vite",
  label: "Vite",
  matches: (p) => p.type === "vite",
};

/** Next.js. */
export const nextAdapter: PreviewAdapter = {
  id: "next",
  label: "Next.js",
  matches: (p) => p.type === "next",
};

/** Nuxt (Vue). */
export const vueAdapter: PreviewAdapter = {
  id: "nuxt",
  label: "Nuxt (Vue)",
  matches: (p) => p.type === "nuxt",
};

/** SvelteKit / Svelte. */
export const svelteAdapter: PreviewAdapter = {
  id: "svelte",
  label: "SvelteKit",
  matches: (p) => p.type === "svelte",
};

/** Create React App (react-scripts). */
export const reactAdapter: PreviewAdapter = {
  id: "react-scripts",
  label: "Create React App",
  matches: (p) => p.type === "react-scripts",
};

/** Fallback for any other package.json project with a dev script. */
export const genericNodeAdapter: PreviewAdapter = {
  id: "unknown",
  label: "Node",
  matches: (p) => p.hasPackageJson,
};

export const previewAdapters: PreviewAdapter[] = [
  staticHtmlAdapter,
  viteAdapter,
  nextAdapter,
  vueAdapter,
  svelteAdapter,
  reactAdapter,
  genericNodeAdapter,
];

export function selectAdapter(profile: ProjectProfile): PreviewAdapter {
  return previewAdapters.find((a) => a.matches(profile)) ?? genericNodeAdapter;
}

/* ─── Error classification (rebuild §19–20) ────────────────────────────────── */

export interface ClassifiedError {
  message: string;
  hint?: string;
}

const PORT_IN_USE_RE = /(?:port|address)\s*(?:is|already)\s*(?:in use|taken)|EADDRINUSE|ENOSPC|EACCES|EPERM/i;
const MISSING_MODULE_RE = /(?:cannot find module|could not resolve|not found|No such file or directory|MODULE_NOT_FOUND)/i;
const SYNTAX_RE = /(?:syntax error|Unexpected token|Parse error|preflight check|TS\d{4}|error:\s)/i;
const NO_DEV_SCRIPT_RE = /(?:Missing script:|not defined)/i;

export function classifyError(logs: string[], profile: ProjectProfile, exitCode?: number): ClassifiedError {
  const tail = logs.slice(-40).join("\n");

  if (PORT_IN_USE_RE.test(tail)) {
    return {
      message: "Port already in use — another process is listening on the dev server port.",
      hint: "Stop the other process, or change the port in your framework config (e.g. vite.config.ts → server.port).",
    };
  }
  if (MISSING_MODULE_RE.test(tail)) {
    return {
      message: "Dependencies are missing or incomplete.",
      hint: `Run "${profile.installCommand}" in this project, then restart the preview.`,
    };
  }
  if (NO_DEV_SCRIPT_RE.test(tail) || (!profile.devCommand && exitCode !== undefined)) {
    return {
      message: "No dev script found — this project has no start command.",
      hint: "Add a \"dev\" script to package.json (e.g. \"vite\"), then restart the preview.",
    };
  }
  if (SYNTAX_RE.test(tail)) {
    return {
      message: "The dev server crashed because of a code or configuration error.",
      hint: "Check the console output below, or ask RIDE to fix it automatically.",
    };
  }
  return {
    message: tail.split("\n").filter(Boolean).pop()?.slice(0, 300) ?? "The dev server exited unexpectedly.",
  };
}

/* ─── Static file server ───────────────────────────────────────────────────── */

export const MIME_TYPES: Record<string, string> = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "application/javascript",
  ".mjs": "application/javascript",
  ".jsx": "application/javascript",
  ".ts": "application/typescript",
  ".tsx": "application/typescript",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".eot": "application/vnd.ms-fontobject",
  ".webmanifest": "application/manifest+json",
  ".map": "application/json",
  ".pdf": "application/pdf",
  ".txt": "text/plain",
  ".xml": "application/xml",
};

export function mimeFor(filePath: string): string {
  return MIME_TYPES[extname(filePath).toLowerCase()] ?? "application/octet-stream";
}