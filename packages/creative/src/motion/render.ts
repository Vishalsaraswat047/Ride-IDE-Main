import { mkdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { motionSpec, type MotionSpec } from "./spec.js";
import { resolveBrowserExecutable } from "../video/browser.js";
import { cachedBundle } from "../bundleCache.js";
import { creativeEntry } from "../entryPath.js";



async function serveUrl(): Promise<string> {
  // Disk-cached: a second render reuses the bundle instead of re-running webpack.
  return cachedBundle(creativeEntry("motion"));
}

export interface OpenMotionRenderOptions {
  outputPath: string;
  onProgress?: (progress: number) => void;
  browserExecutable?: string | null;
  chromiumOptions?: { gl?: "angle" | "swangle" | "swiftshader" | null };
  /** Stop after this many ms and reject instead of holding a run open forever. */
  timeoutMs?: number;
}

/**
 * Render a Motion.md / OpenMotion spec to an H.264 MP4 with the native
 * composition. Bundling is cached per process, so a second render in the same
 * session starts almost immediately.
 */
export async function renderOpenMotion(
  input: MotionSpec | unknown,
  options: OpenMotionRenderOptions,
): Promise<{ spec: MotionSpec; bytes: number; durationSec: number }> {
  const spec = motionSpec(input);
  await mkdir(path.dirname(options.outputPath), { recursive: true });
  const url = await serveUrl();
  const inputProps = { spec };
  const browserExecutable =
    options.browserExecutable === undefined ? resolveBrowserExecutable() : options.browserExecutable;

  const composition = await selectComposition({
    serveUrl: url,
    id: "OpenMotionVideo",
    inputProps,
    browserExecutable,
    chromiumOptions: options.chromiumOptions,
  });

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout =
    options.timeoutMs && options.timeoutMs > 0
      ? new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error(`OpenMotion render exceeded ${Math.round((options.timeoutMs ?? 0) / 60_000)} minutes.`)),
            options.timeoutMs,
          );
        })
      : null;

  try {
    const render = renderMedia({
      composition,
      serveUrl: url,
      codec: "h264",
      outputLocation: options.outputPath,
      inputProps,
      browserExecutable,
      chromiumOptions: options.chromiumOptions,
      // Leave one core for the app and the browser: at full core count the
      // renderer and the UI fight for the same 4 threads and a 6s clip took
      // 176s instead of ~30s.
      concurrency: Math.max(2, os.cpus().length - 1),
      // PNG frames cost ~3x the encode of JPEG and these frames are opaque.
      imageFormat: "jpeg",
      jpegQuality: 92,
      onProgress: ({ progress }) => options.onProgress?.(progress),
    });
    await (timeout ? Promise.race([render, timeout]) : render);
  } finally {
    if (timer) clearTimeout(timer);
  }

  const { stat } = await import("node:fs/promises");
  const bytes = (await stat(options.outputPath)).size;
  if (bytes <= 0) throw new Error("OpenMotion produced an empty MP4.");
  return {
    spec,
    bytes,
    durationSec: spec.scenes.reduce((sum, scene) => sum + scene.durationSec, 0),
  };
}
