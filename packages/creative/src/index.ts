import { randomUUID } from "node:crypto";
import { mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { renderDocument } from "./document.js";
import { renderDeck } from "./deck.js";
import { renderWorkbook } from "./spreadsheet.js";
import { renderVideo } from "./video/render.js";
import { renderOpenMotion } from "./motion/render.js";
import { motionDurationInFrames, motionSpec, type MotionSpec } from "./motion/spec.js";
import {
  deckSpec,
  docSpec,
  isCreativeKind,
  normalizeSpec,
  videoDurationInFrames,
  videoSpec,
  workbookSpec,
  type CreativeKind,
  type CreativeSpec,
  type DeckSpec,
  type DocSpec,
  type VideoSpec,
  type WorkbookSpec,
} from "./spec.js";

export * from "./spec.js";
export * from "./motion/spec.js";
export { parseMotionMarkdown } from "./motion/parse.js";

export const MIME_TYPES: Record<CreativeKind, string> = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  video: "video/mp4",
  motion: "video/mp4",
};

export const EXTENSIONS: Record<CreativeKind, string> = {
  xlsx: "xlsx",
  pptx: "pptx",
  docx: "docx",
  video: "mp4",
  motion: "mp4",
};

export function normalize(kind: CreativeKind, spec: unknown): CreativeSpec {
  return normalizeSpec(kind, spec);
}

export function normalizeTyped(kind: "xlsx", spec: unknown): WorkbookSpec;
export function normalizeTyped(kind: "pptx", spec: unknown): DeckSpec;
export function normalizeTyped(kind: "docx", spec: unknown): DocSpec;
export function normalizeTyped(kind: "video", spec: unknown): VideoSpec;
export function normalizeTyped(kind: "motion", spec: unknown): MotionSpec;
export function normalizeTyped(kind: CreativeKind, spec: unknown): CreativeSpec;
export function normalizeTyped(kind: CreativeKind, spec: unknown): CreativeSpec {
  return normalizeSpec(kind, spec);
}

export { renderDocument, renderDeck, renderWorkbook, renderVideo, renderOpenMotion };
export { deckSpec, docSpec, videoSpec, workbookSpec, motionSpec, isCreativeKind, videoDurationInFrames, motionDurationInFrames };

export interface RenderArtifactRequest {
  kind: CreativeKind;
  spec: unknown;
  outputDir: string;
  /** Human-readable file stem; sanitised and suffixed so renders never collide. */
  basename?: string;
  onVideoProgress?: (progress: number) => void;
  browserExecutable?: string | null;
}

export interface RenderArtifactResult {
  kind: CreativeKind;
  path: string;
  filename: string;
  mime: string;
  bytes: number;
  /** Seconds of timeline; only set for video. */
  durationSec?: number;
  title?: string;
}

const UNSAFE = /[^a-zA-Z0-9._ -]+/g;

function fileStem(basename: string | undefined, spec: CreativeSpec, kind: CreativeKind): string {
  const candidate =
    basename ??
    ("title" in spec && typeof spec.title === "string" && spec.title.trim()
      ? spec.title
      : `slash-${kind}`);
  const cleaned = candidate.replace(UNSAFE, "").replace(/\s+/g, "-").slice(0, 64).replace(/^[.-]+|[.-]+$/g, "");
  const stamp = new Date().toISOString().slice(0, 10);
  return `${cleaned || `slash-${kind}`}-${stamp}-${randomUUID().slice(0, 6)}`;
}

/**
 * Validates a spec and writes the real artifact next to `outputDir`.
 *
 * Validation happens before any file is created, so an invalid spec throws
 * with the exact reason instead of leaving an empty or corrupt download.
 */
export async function renderArtifact(request: RenderArtifactRequest): Promise<RenderArtifactResult> {
  if (!isCreativeKind(request.kind)) {
    throw new Error(`Unknown artifact kind "${String(request.kind)}". Use one of xlsx, pptx, docx, video, motion.`);
  }
  const spec = normalizeSpec(request.kind, request.spec);
  const filename = `${fileStem(request.basename, spec, request.kind)}.${EXTENSIONS[request.kind]}`;
  await mkdir(request.outputDir, { recursive: true });
  const outputPath = path.join(request.outputDir, filename);

  let bytes = 0;
  switch (request.kind) {
    case "xlsx":
      bytes = (await writeFileBuffer(outputPath, await renderWorkbook(spec as WorkbookSpec))).bytes;
      break;
    case "pptx":
      bytes = (await writeFileBuffer(outputPath, await renderDeck(spec as DeckSpec))).bytes;
      break;
    case "docx":
      bytes = (await writeFileBuffer(outputPath, await renderDocument(spec as DocSpec))).bytes;
      break;
    case "video": {
      const video = spec as VideoSpec;
      await renderVideo(video, {
        outputPath,
        onProgress: request.onVideoProgress,
        browserExecutable: request.browserExecutable,
      });
      bytes = (await stat(outputPath)).size;
      break;
    }
    case "motion": {
      const motion = spec as MotionSpec;
      const result = await renderOpenMotion(motion, {
        outputPath,
        onProgress: request.onVideoProgress,
        browserExecutable: request.browserExecutable,
      });
      bytes = result.bytes;
      break;
    }
  }

  if (bytes <= 0) throw new Error(`The ${request.kind} renderer produced an empty file.`);

  const durationSec =
    request.kind === "video"
      ? videoDurationInFrames(spec as VideoSpec) / ((spec as VideoSpec).fps ?? 30)
      : request.kind === "motion"
        ? motionDurationInFrames(spec as MotionSpec) / (spec as MotionSpec).fps
        : undefined;

  return {
    kind: request.kind,
    path: outputPath,
    filename,
    mime: MIME_TYPES[request.kind],
    bytes,
    durationSec,
    title: "title" in spec ? spec.title : undefined,
  };
}

async function writeFileBuffer(target: string, buffer: Buffer): Promise<{ bytes: number }> {
  const { writeFile } = await import("node:fs/promises");
  await writeFile(target, buffer);
  return { bytes: buffer.byteLength };
}

/** Instructions a model must follow when it writes a spec. */
export function specInstructions(kind: CreativeKind): string {
  const shared = [
    "Return JSON only, no prose, no markdown fences.",
    "Never invent data the user did not supply or ask for; if a value is unknown use an empty string.",
    "Keep every string short enough to fit on screen.",
  ].join(" ");
  switch (kind) {
    case "xlsx":
      return `${shared} Spreadsheet shape: {"title":string,"sheets":[{"name":string,"title":string,"columns":string[],"rows":(string|number|boolean|null)[][],"currencyColumns":number[],"percentColumns":number[]}]}. Every row must have the same length as columns. Numbers must be JSON numbers, currency/percent values must be plain numbers and are labelled by the column indexes.`;
    case "pptx":
      return `${shared} Deck shape: {"title":string,"subtitle":string,"theme":{"background":"#hex","accent":"#hex"},"slides":[{"title":string,"subtitle":string,"bullets":string[],"notes":string,"layout":"title|content|section|closing"}]}. First slide is the cover, 5-9 slides total, at most 6 bullets per slide.`;
    case "docx":
      return `${shared} Document shape: {"title":string,"subtitle":string,"sections":[{"heading":string,"paragraphs":string[],"bullets":string[]}]}. Body paragraphs are complete sentences, 40-90 words each.`;
    case "video":
      return `${shared} Video shape: {"title":string,"fps":30,"width":1920,"height":1080,"background":"#hex","accent":"#hex","scenes":[{"durationSec":number,"eyebrow":string,"title":string,"subtitle":string,"bullets":string[],"transition":"fade|slide|zoom"}]}. Each scene is 2-6 seconds, has at most 5 bullets, and the whole video stays under 60 seconds unless the user asks for longer.`;
    case "motion":
      return `${shared} OpenMotion shape: {"title":string,"format":"16:9|9:16|1:1|4:5|21:9","fps":30,"background":"#hex","ink":"#hex","accent":"#hex","accent2":"#hex","brand":true,"scenes":[{"layout":"logo|hero|statement|features|stat|quote|cta|outro|gallery","durationSec":number,"eyebrow":string,"title":string,"subtitle":string,"bullets":string[],"items":[{"title":string,"body":string,"value":string}],"stat":{"value":string,"label":string},"transition":"fade|slide|zoom|wipe|cut"}]}. Open with a logo or hero scene and close with an outro; 3-9 scenes, 2-6s each, one idea per scene, at most 3 feature cards and 6 bullets.`;
  }
}

/** A minimal spec a model can be nudged with, also used by tests. */
export function exampleSpec(kind: CreativeKind): CreativeSpec {
  switch (kind) {
    case "xlsx":
      return {
        title: "Example",
        sheets: [{ name: "Sheet 1", columns: ["Item", "Amount"], rows: [["Example", 1]] }],
      };
    case "pptx":
      return { title: "Example", slides: [{ title: "Example", bullets: ["One"] }] };
    case "docx":
      return { title: "Example", sections: [{ heading: "Intro", paragraphs: ["Example body."] }] };
    case "video":
      return {
        title: "Example",
        fps: 30,
        width: 1280,
        height: 720,
        scenes: [{ durationSec: 2, title: "Example", transition: "fade" }],
      };
    case "motion":
      return motionSpec({
        title: "Example",
        format: "16:9",
        scenes: [
          { layout: "logo", title: "Open/", durationSec: 2 },
          { layout: "hero", title: "Example", durationSec: 3 },
        ],
      });
  }
}
