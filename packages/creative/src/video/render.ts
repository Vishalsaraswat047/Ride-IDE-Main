import { mkdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { renderMedia, selectComposition } from "@remotion/renderer";
import type { VideoSpec } from "../spec.js";
import { resolveBrowserExecutable } from "./browser.js";
import { cachedBundle } from "../bundleCache.js";
import { creativeEntry } from "../entryPath.js";



/** Bundling takes several seconds, so it is done once per process. */
async function serveUrl(): Promise<string> {
  // Disk-cached: a second render reuses the bundle instead of re-running webpack.
  return cachedBundle(creativeEntry("video"));
}

export interface VideoRenderOptions {
  outputPath: string;
  onProgress?: (progress: number) => void;
  /**
   * Override the Chromium binary. Leave undefined to auto-detect a locally
   * installed Chrome/Edge (see browser.ts) before falling back to Remotion's
   * one-time headless-shell download.
   */
  browserExecutable?: string | null;
  chromiumOptions?: { gl?: "angle" | "swangle" | "swiftshader" | null };
  /** Hard cap: a stuck render must fail the step instead of holding the task. */
  timeoutMs?: number;
}

/**
 * Renders the spec to an H.264 MP4 through Remotion's Chromium compositor.
 *
 * A locally installed Chrome/Edge is reused when one exists; otherwise the
 * first render downloads Remotion's headless shell (~102 MB) once per machine.
 */
export async function renderVideo(spec: VideoSpec, options: VideoRenderOptions): Promise<void> {
  const budget = options.timeoutMs && options.timeoutMs > 0 ? options.timeoutMs : 180_000;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`render exceeded ${Math.round(budget / 1000)}s`)), budget);
    if (typeof timer.unref === "function") timer.unref();
  });
  try {
    await Promise.race([renderVideoInner(spec, options), deadline]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function renderVideoInner(spec: VideoSpec, options: VideoRenderOptions): Promise<void> {
  await mkdir(path.dirname(options.outputPath), { recursive: true });
  const url = await serveUrl();
  const inputProps = { spec };
  const browserExecutable =
    options.browserExecutable === undefined ? resolveBrowserExecutable() : options.browserExecutable;
  const composition = await selectComposition({
    serveUrl: url,
    id: "SlashSpecVideo",
    inputProps,
    browserExecutable,
    chromiumOptions: options.chromiumOptions,
  });
  await renderMedia({
    composition,
    serveUrl: url,
    codec: "h264",
    outputLocation: options.outputPath,
    inputProps,
    browserExecutable,
    chromiumOptions: options.chromiumOptions,
    // Default is half the cores; a short vertical clip is CPU-bound, so use
    // every core the machine has.
    concurrency: Math.max(2, os.cpus().length),
    onProgress: ({ progress }) => options.onProgress?.(progress),
  });
}
