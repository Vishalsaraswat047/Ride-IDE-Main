import { mkdir, readdir, stat } from "node:fs/promises";
import type { Dirent } from "node:fs";
import { createHash } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { bundle } from "@remotion/bundler";

/**
 * A Remotion bundle is the slowest part of a render: webpack walks the entry,
 * the compositions, and every shared module before a single frame exists. It
 * measured 30–60s on a cold run, and because the desktop renders in a fresh
 * process per task that cost was paid *every* time — the reason a motion task
 * sat at "working through 2 steps" for minutes.
 *
 * So: bundle once, keep the output directory on disk, and reuse it as long as
 * the entry and its sources are unchanged. The signature is a hash of the file
 * list plus mtimes/sizes, which changes exactly when the code changes.
 */

const IN_PROCESS = new Map<string, Promise<string>>();

async function signature(entryPoint: string): Promise<string> {
  const root = path.dirname(entryPoint);
  const files: string[] = [];
  const walk = async (dir: string): Promise<void> => {
    let entries: Dirent[];
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === "node_modules" || entry.name === "dist") continue;
        await walk(full);
      } else if (/\.(tsx?|jsx?|css|json)$/.test(entry.name)) {
        const info = await stat(full).catch(() => null);
        files.push(`${path.relative(root, full)}:${info?.size ?? 0}:${Math.round(info?.mtimeMs ?? 0)}`);
      }
    }
  };
  await walk(root);
  files.sort();
  return createHash("sha1").update(entryPoint).update(files.join("|")).digest("hex").slice(0, 16);
}

/**
 * Returns a serve URL for the composition bundle, reusing a previously built
 * bundle when the sources have not changed.
 */
export async function cachedBundle(entryPoint: string): Promise<string> {
  const key = `${entryPoint}:${await signature(entryPoint)}`;
  const running = IN_PROCESS.get(key);
  if (running) return running;

  const outDir = path.join(os.tmpdir(), "openslash-remotion", createHash("sha1").update(key).digest("hex").slice(0, 16));

  const job = (async () => {
    // A bundle directory is reusable once it contains an index.html.
    const index = path.join(outDir, "index.html");
    const ready = await stat(index).then(
      (info) => info.isFile() && info.size > 0,
      () => false,
    );
    if (ready) return outDir;
    await mkdir(outDir, { recursive: true });
    return bundle({ entryPoint, outDir });
  })();

  IN_PROCESS.set(key, job);
  job.catch(() => IN_PROCESS.delete(key));
  return job;
}
