/**
 * lane/cli — the creative render lane as a stdio process.
 *
 * The Tauri shell spawns this with its bundled Node runtime (the same
 * `dist/build/cli.js` pattern as the OpenBES lane in
 * `@ride/browser-automation`): one JSON request per line on stdin, one
 * response per line on stdout, correlated by id, one process per app so
 * Remotion's webpack bundle stays cached across renders.
 *
 * Methods:
 *   ping          -> {ready:true}
 *   renderMotion  {spec, outputPath, timeoutMs?} -> {path, bytes, durationSec}
 *   renderVideo   {spec, outputPath, timeoutMs?} -> {path, bytes}
 *
 * Remotion renders through a LOCAL Chromium when one is installed
 * (video/browser.ts detection); nothing here opens a visible browser —
 * Remotion's compositor is headless by construction.
 */

import { createInterface } from "node:readline";
import { stat } from "node:fs/promises";
import { renderOpenMotion } from "../motion/render.js";
import { renderVideo } from "../video/render.js";

interface LaneRequest {
  id?: number;
  method?: string;
  params?: Record<string, unknown>;
}

function reply(id: number | undefined, ok: boolean, payload: Record<string, unknown>): void {
  process.stdout.write(`${JSON.stringify({ id: id ?? 0, ok, ...payload })}\n`);
}

async function handle(request: LaneRequest): Promise<void> {
  const id = typeof request.id === "number" ? request.id : undefined;
  const method = String(request.method ?? "");
  const params = request.params ?? {};
  try {
    if (method === "shutdown") {
      reply(id, true, { result: { bye: true } });
      process.exit(0);
    }
    if (method === "ping") {
      reply(id, true, { result: { ready: true, node: process.version } });
      return;
    }
    const outputPath = String(params.outputPath ?? "");
    if (!outputPath) {
      reply(id, false, { error: "outputPath is required" });
      return;
    }
    const timeoutMs =
      typeof params.timeoutMs === "number" && params.timeoutMs > 0 ? params.timeoutMs : undefined;
    if (method === "renderMotion") {
      const out = await renderOpenMotion(params.spec, { outputPath, timeoutMs });
      reply(id, true, {
        result: { path: outputPath, bytes: out.bytes, durationSec: out.durationSec },
      });
      return;
    }
    if (method === "renderVideo") {
      await renderVideo(params.spec as never, { outputPath, timeoutMs });
      const bytes = (await stat(outputPath)).size;
      reply(id, true, { result: { path: outputPath, bytes } });
      return;
    }
    reply(id, false, { error: `unknown creative-lane method: ${method}` });
  } catch (err) {
    const e = err as { message?: unknown } | null;
    reply(id, false, { error: String(e?.message ?? err) });
  }
}

const rl = createInterface({ input: process.stdin, terminal: false });
rl.on("line", (line) => {
  const text = line.trim();
  if (!text) return;
  let request: LaneRequest;
  try {
    request = JSON.parse(text) as LaneRequest;
  } catch {
    reply(undefined, false, { error: "request was not JSON" });
    return;
  }
  void handle(request);
});

// stdin EOF = the shell went away: exit instead of lingering as an orphan.
rl.on("close", () => {
  process.exit(0);
});

// Announce readiness so a spawning host can wait instead of guessing.
process.stdout.write(
  `${JSON.stringify({ id: 0, ok: true, result: { ready: true, node: process.version } })}\n`,
);
