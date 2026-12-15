/**
 * Motion.md → MotionSpec.
 *
 * Motion.md is the OpenMotion authoring format: YAML-ish frontmatter for the
 * film, then one `##` block per scene with `Key: value` lines and `- bullets`.
 * Parsing is deliberately dependency-free so the desktop, backend and tests all
 * agree on what a document means.
 */

import { motionSpec, type MotionSpec } from "./spec.js";

interface Frontmatter {
  [key: string]: string;
}

function unquote(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function splitFrontmatter(markdown: string): { meta: Frontmatter; body: string } {
  const text = markdown.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  if (!text.startsWith("---\n")) return { meta: {}, body: text };
  const end = text.indexOf("\n---", 4);
  if (end === -1) return { meta: {}, body: text };
  const raw = text.slice(4, end);
  const rest = text.slice(text.indexOf("\n", end + 4) + 1);
  const meta: Frontmatter = {};
  for (const line of raw.split("\n")) {
    const match = /^([A-Za-z][\w-]*)\s*:\s*(.*)$/.exec(line.trim());
    if (match?.[1]) meta[match[1].toLowerCase()] = unquote(match[2] ?? "");
  }
  return { meta, body: rest };
}

const PER_SCENE_KEYS = new Set([
  "layout",
  "type",
  "template",
  "duration",
  "durationsec",
  "dur",
  "title",
  "text",
  "subtitle",
  "sub",
  "eyebrow",
  "background",
  "accent",
  "transition",
  "image",
  "stat",
  "statvalue",
  "statlabel",
  "value",
  "metric",
  "label",
  "items",
  "bullets",
]);

function sceneFromBlock(heading: string | undefined, lines: string[]): Record<string, unknown> {
  const scene: Record<string, unknown> = {};
  const bullets: string[] = [];
  const items: { title: string; body?: string }[] = [];
  const prose: string[] = [];

  if (heading) scene.title = heading;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith("- ") || line.startsWith("* ")) {
      const value = line.slice(2).trim();
      if (!value) continue;
      if (items.length && /^[^:]+:\s+/.test(value)) {
        const [head, ...tail] = value.split(":");
        items.push({ title: (head ?? "").trim(), body: tail.join(":").trim() || undefined });
      } else {
        bullets.push(value);
      }
      continue;
    }
    const match = /^([A-Za-z][\w -]*?)\s*:\s*(.*)$/.exec(line);
    if (!match?.[1]) {
      prose.push(line);
      continue;
    }
    const key = match[1].trim().toLowerCase().replace(/\s+/g, "");
    const value = match[2]?.trim() ?? "";
    if (!value) continue;
    if (!PER_SCENE_KEYS.has(key)) {
      prose.push(line);
      continue;
    }
    if (key === "stat") {
      const [statValue, ...rest] = value.split("|");
      scene.stat = { value: (statValue ?? "").trim(), label: rest.join("|").trim() || undefined };
    } else if (key === "items") {
      for (const item of value.split("|")) {
        const trimmed = item.trim();
        if (trimmed) items.push({ title: trimmed });
      }
    } else {
      scene[key] = value;
    }
  }

  if (bullets.length) scene.bullets = bullets;
  if (items.length) scene.items = items;
  if (prose.length) {
    scene.subtitle = [scene.subtitle, ...prose].filter(Boolean).join(" ");
  }
  return scene;
}

/**
 * Parse a Motion.md document into a validated spec.
 *
 * @param markdown the document source
 * @param baseDir optional directory used to resolve relative `music` / `image`
 *   paths so the renderer receives absolute paths
 */
export function parseMotionMarkdown(markdown: string, baseDir?: string): MotionSpec {
  if (typeof markdown !== "string" || !markdown.trim()) {
    throw new Error("Motion.md is empty.");
  }
  const { meta, body } = splitFrontmatter(markdown);
  const lines = body.split("\n");

  let docTitle: string | undefined;
  const blocks: { heading?: string; lines: string[] }[] = [];
  let current: { heading?: string; lines: string[] } | null = null;

  for (const line of lines) {
    if (/^#\s+/.test(line) && !docTitle) {
      docTitle = line.replace(/^#\s+/, "").trim();
      continue;
    }
    if (/^##\s+/.test(line)) {
      if (current) blocks.push(current);
      current = { heading: line.replace(/^##\s+/, "").trim(), lines: [] };
      continue;
    }
    if (current) current.lines.push(line);
  }
  if (current) blocks.push(current);

  const scenes = blocks.map((block) => sceneFromBlock(block.heading, block.lines));
  if (!scenes.length) {
    throw new Error("Motion.md needs at least one `## Scene` block.");
  }

  const spec: Record<string, unknown> = {
    title: meta.title ?? docTitle,
    format: meta.format ?? meta.ratio,
    fps: meta.fps ? Number(meta.fps) : undefined,
    width: meta.width ? Number(meta.width) : undefined,
    height: meta.height ? Number(meta.height) : undefined,
    background: meta.background,
    ink: meta.ink,
    accent: meta.accent,
    accent2: meta.accent2,
    font: meta.font,
    music: meta.music ?? meta.audio,
    brand: meta.brand ? !/^(false|no|off|0)$/i.test(meta.brand) : undefined,
    scenes,
  };

  const resolve = (value: unknown): unknown => {
    if (typeof value !== "string" || !baseDir) return value;
    if (/^(https?:|data:|file:)/i.test(value) || /^[A-Za-z]:[\\/]/.test(value)) return value;
    if (value.startsWith(".") || value.includes("/") || value.includes("\\")) {
      return new URL(value, new URL(`file://${baseDir.replace(/\\/g, "/").replace(/\/$/, "")}/`)).pathname
        .replace(/^\/([A-Za-z]:)/, "$1");
    }
    return value;
  };
  if (baseDir) {
    spec.music = resolve(spec.music);
    for (const scene of scenes) {
      if (typeof scene.image === "string") scene.image = String(resolve(scene.image));
    }
  }

  return motionSpec(spec);
}
