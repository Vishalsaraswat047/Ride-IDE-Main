/**
 * Slash Mobile → remote browser lane.
 *
 * Stagehand (Playwright underneath) runs HERE, on the server, and the phone
 * watches the run. The bridge (@ride/browser-automation) speaks JSON-lines
 * over stdio:
 *   stdin  <- one TaskSpec JSON on the first line
 *   stdout -> one JSON event per line (state / step / action / done / ...)
 *
 * Rules:
 *   - The child process owns the browser. Slash never drives it directly.
 *   - If the bridge or a model key is missing, the task is reported as
 *     "unavailable" instead of silently falling back to a fake success.
 */
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";

interface BridgeEvent {
  type: string;
  state?: string;
  detail?: string;
  engine?: string;
  id?: string;
  label?: string;
  status?: string;
  text?: string;
  summary?: string;
  evidence?: string[];
  reason?: string;
  message?: string;
  ok?: boolean;
  blockers?: string[];
}

export interface BrowserTaskState {
  taskId: string;
  userId: string;
  goal: string;
  status: "running" | "completed" | "failed" | "blocked";
  steps: Array<{ id: string; label: string; status: string; detail: string }>;
  summary: string;
  evidence: string[];
  engine: string;
  error: string;
  ok: boolean;
  startedAt: number;
  finishedAt: number;
}

const tasks = new Map<string, BrowserTaskState>();
const children = new Map<string, ChildProcessWithoutNullStreams>();

/** Locate the built bridge CLI (env first, then the workspace package). */
export function resolveBridgeCli(): string | null {
  const candidates: string[] = [];
  const env = process.env.SLASH_BROWSER_BRIDGE_CLI;
  if (env) candidates.push(env);
  let dir = resolve(process.cwd());
  for (let i = 0; i < 7; i += 1) {
    candidates.push(join(dir, "packages", "browser-automation", "dist", "bridge", "cli.js"));
    const parent = join(dir, "..");
    if (parent === dir) break;
    dir = parent;
  }
  for (const c of candidates) {
    if (c && existsSync(c)) return c;
  }
  return null;
}

/** The model key the browser lane needs (Stagehand / Browser Use). */
export function resolveBrowserKey(): string {
  return (
    process.env.SLASH_BROWSER_API_KEY ||
    process.env.SLASH_NVIDIA_KEY ||
    process.env.NVIDIA_API_KEY ||
    process.env.NVAPI_KEY ||
    ""
  ).trim();
}

export function browserStatus(): { available: boolean; reason: string; engine: string } {
  const cli = resolveBridgeCli();
  if (!cli) {
    return {
      available: false,
      reason: "Browser automation bridge is not built (packages/browser-automation/dist/bridge/cli.js missing)",
      engine: "stagehand",
    };
  }
  if (!resolveBrowserKey()) {
    return {
      available: false,
      reason: "Browser automation needs a model key (SLASH_NVIDIA_KEY or NVIDIA_API_KEY)",
      engine: "stagehand",
    };
  }
  return { available: true, reason: "", engine: "stagehand" };
}

function parseLines(chunk: string, onEvent: (e: BridgeEvent) => void): void {
  for (const line of chunk.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      onEvent(JSON.parse(trimmed) as BridgeEvent);
    } catch {
      // Non-JSON noise from the bridge is ignored.
    }
  }
}

/**
 * The user's own browser on this PC (Edge/Chrome started with a debug port).
 * Stagehand and Browser Use both attach to it, so a phone-driven task acts
 * inside the session the user is signed into. Empty = no endpoint found and
 * the bridge launches its own browser.
 */
async function findUserBrowserCdp(): Promise<string> {
  const ports = [9333, 9222, 9223, 9229, 9334];
  const found = await Promise.all(
    ports.map(async (port) => {
      try {
        const response = await fetch(`http://127.0.0.1:${port}/json/version`, {
          signal: AbortSignal.timeout(700),
        });
        return response.ok ? `http://127.0.0.1:${port}` : "";
      } catch {
        return "";
      }
    }),
  );
  return found.find((entry) => entry !== "") ?? "";
}

/** Start one Stagehand run. Returns the task id immediately. */
export async function startBrowserTask(userId: string, goal: string, taskId?: string): Promise<BrowserTaskState> {
  const id = taskId && taskId.startsWith("b-") ? taskId : `b-${randomUUID().slice(0, 8)}`;
  const state: BrowserTaskState = {
    taskId: id,
    userId,
    goal,
    status: "running",
    steps: [],
    summary: "",
    evidence: [],
    engine: "stagehand",
    error: "",
    ok: false,
    startedAt: Date.now(),
    finishedAt: 0,
  };
  tasks.set(id, state);

  const cli = resolveBridgeCli();
  const apiKey = resolveBrowserKey();
  if (!cli || !apiKey) {
    state.status = "blocked";
    state.error = browserStatus().reason;
    state.finishedAt = Date.now();
    return state;
  }

  const spec = {
    taskId: id,
    goal,
    plan: [],
    acceptance: goal,
    cdpUrl: "",
    cdpHttpUrl: "",
    workflowMode: "autonomous",
    approvedConsequential: false,
  };

  let child: ChildProcessWithoutNullStreams;
  try {
    child = spawn(process.execPath, [cli], {
      cwd: process.cwd(),
      env: { ...process.env, SLASH_BROWSER_API_KEY: apiKey },
      stdio: ["pipe", "pipe", "pipe"],
    }) as ChildProcessWithoutNullStreams;
  } catch (e) {
    state.status = "failed";
    state.error = e instanceof Error ? e.message : String(e);
    state.finishedAt = Date.now();
    return state;
  }
  children.set(id, child);

  let buffer = "";
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk: string) => {
    buffer += chunk;
    const idx = buffer.lastIndexOf("\n");
    if (idx < 0) return;
    const ready = buffer.slice(0, idx);
    buffer = buffer.slice(idx + 1);
    parseLines(ready, (event) => {
      if (event.type === "step" && event.label) {
        const existing = state.steps.find((s) => s.id === (event.id ?? event.label));
        if (existing) {
          existing.status = event.status ?? existing.status;
          existing.detail = event.detail ?? existing.detail;
        } else {
          state.steps.push({
            id: event.id ?? event.label,
            label: event.label,
            status: event.status ?? "running",
            detail: event.detail ?? "",
          });
        }
      }
      if (event.engine) state.engine = event.engine;
      if (event.type === "done") {
        state.status = "completed";
        state.summary = event.summary ?? "";
        state.evidence = event.evidence ?? [];
        state.ok = event.ok !== false;
        state.finishedAt = Date.now();
      } else if (event.type === "blocked") {
        state.status = "blocked";
        state.error = event.reason ?? "blocked";
        state.evidence = event.evidence ?? state.evidence;
        state.finishedAt = Date.now();
      } else if (event.type === "error" || event.type === "unavailable") {
        state.status = "failed";
        state.error = event.message ?? event.reason ?? "browser task failed";
        state.finishedAt = Date.now();
      }
    });
  });

  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (chunk: string) => {
    state.error = state.error || chunk.slice(0, 400);
  });

  child.on("exit", (code) => {
    children.delete(id);
    if (state.status === "running") {
      state.status = code === 0 ? "completed" : "failed";
      if (code !== 0) state.error = state.error || `browser runner exited with code ${code}`;
      state.finishedAt = Date.now();
    }
  });

  try {
    // Attach to the user's browser when one exposes a debug port; otherwise
    // the bridge launches its own browser.
    const cdp = await findUserBrowserCdp();
    spec.cdpUrl = cdp;
    spec.cdpHttpUrl = cdp;
    child.stdin.write(JSON.stringify(spec) + "\n");
  } catch (e) {
    state.status = "failed";
    state.error = e instanceof Error ? e.message : String(e);
    state.finishedAt = Date.now();
  }
  return state;
}

export function getBrowserTask(taskId: string, userId: string): BrowserTaskState | null {
  const t = tasks.get(taskId);
  if (!t) return null;
  if (t.userId && userId && t.userId !== userId) return null;
  return t;
}

/** Cancel a running browser task. */
export function cancelBrowserTask(taskId: string): boolean {
  const child = children.get(taskId);
  if (!child) return false;
  try {
    child.stdin.write(JSON.stringify({ type: "cancel" }) + "\n");
  } catch {}
  child.kill();
  children.delete(taskId);
  const t = tasks.get(taskId);
  if (t) {
    t.status = "failed";
    t.error = "cancelled";
    t.finishedAt = Date.now();
  }
  return true;
}

export function registerBrowserRoutes(app: FastifyInstance): void {
  app.get("/api/browser/status", async () => browserStatus());

  app.post("/api/browser/tasks", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const body = (req.body ?? {}) as { goal?: string; taskId?: string };
    const goal = String(body.goal ?? "").trim().slice(0, 2000);
    if (!goal) return reply.code(400).send({ error: "goal is required" });
    const status = browserStatus();
    if (!status.available) {
      return reply.code(503).send({ error: status.reason, available: false, engine: status.engine });
    }
    const state = await startBrowserTask(req.user.id, goal, body.taskId);
    return { taskId: state.taskId, status: state.status, engine: state.engine };
  });

  app.get("/api/browser/tasks/:taskId", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const taskId = String((req.params as { taskId: string }).taskId ?? "");
    const state = getBrowserTask(taskId, req.user.id);
    if (!state) return reply.code(404).send({ error: "No such browser task" });
    return {
      taskId: state.taskId,
      status: state.status,
      steps: state.steps,
      summary: state.summary,
      evidence: state.evidence,
      engine: state.engine,
      error: state.error,
      ok: state.ok,
      startedAt: state.startedAt,
      finishedAt: state.finishedAt,
    };
  });

  app.post("/api/browser/tasks/:taskId/cancel", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const taskId = String((req.params as { taskId: string }).taskId ?? "");
    const cancelled = cancelBrowserTask(taskId);
    return { ok: cancelled };
  });
}
