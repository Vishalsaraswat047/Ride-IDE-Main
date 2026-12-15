/**
 * entryPath — find the Remotion composition entry on disk.
 *
 * `new URL("./root.js", import.meta.url)` is correct in the built package but
 * wrong the moment the package is bundled into the desktop main process: the
 * URL then points at `out/main/root.js`, which does not exist, and every render
 * died with `ENOENT ... out/main/root.js` before a single frame was drawn.
 *
 * So: try the paths a real install can have, in order, and fail with the list
 * instead of a bare ENOENT.
 */
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const KINDS = new Set(["motion", "video"]);

export function creativeEntry(kind: "motion" | "video"): string {
  if (!KINDS.has(kind)) throw new Error(`Unknown creative entry "${kind}"`);
  const file = path.join(kind, "root.js");
  const candidates: string[] = [];

  // 1. An explicit override (packaging, tests, unusual layouts).
  const override = process.env.SLASH_CREATIVE_ROOT;
  if (override) candidates.push(path.resolve(override, kind, "root.js"));

  // 2. Normal package layout: <pkg>/dist/<kind>/root.js.
  try {
    candidates.push(fileURLToPath(new URL(`../${kind}/root.js`, import.meta.url)));
  } catch {
    /* import.meta.url may not be a file URL when bundled */
  }
  candidates.push(fileURLToPath(new URL(`./${kind}/root.js`, import.meta.url)));

  // 3. Bundled into another app: walk up from cwd and from the running binary.
  const roots = [
    process.cwd(),
    path.join(process.cwd(), ".."),
    path.join(process.cwd(), "..", ".."),
    (() => {
      try {
        return path.dirname(process.execPath);
      } catch {
        return "";
      }
    })(),
    (process as unknown as { resourcesPath?: string }).resourcesPath ?? "",
  ].filter(Boolean);

  for (const root of roots) {
    candidates.push(path.join(root, "packages", "creative", "dist", file));
    candidates.push(path.join(root, "creative", file));
    candidates.push(path.join(root, "dist", file));
  }

  for (const candidate of candidates) {
    if (candidate && existsSync(candidate)) return candidate;
  }
  throw new Error(
    `Remotion entry "${file}" was not found. Looked in:\n${candidates.map((c) => `  ${c}`).join("\n")}\nSet SLASH_CREATIVE_ROOT to the creative package root to point at it.`,
  );
}
