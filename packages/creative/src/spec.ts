/**
 * The intermediate representation every renderer consumes.
 *
 * A language model writes one of these specs (never a binary file), the
 * renderer turns it into a real document or video, and validation rejects
 * anything that cannot render instead of producing a half-empty file.
 */

import { motionSpec, type MotionSpec } from "./motion/spec.js";

export type CreativeKind = "xlsx" | "pptx" | "docx" | "video" | "motion";

export const CREATIVE_KINDS: CreativeKind[] = ["xlsx", "pptx", "docx", "video", "motion"];

export function isCreativeKind(value: unknown): value is CreativeKind {
  return typeof value === "string" && (CREATIVE_KINDS as string[]).includes(value);
}

/* ── Spreadsheet ─────────────────────────────────────────────────────── */

export type CellValue = string | number | boolean | null;

export interface SheetSpec {
  name?: string;
  title?: string;
  columns: string[];
  rows: CellValue[][];
  /** Column indexes (0-based) that hold money. */
  currencyColumns?: number[];
  /** Column indexes (0-based) that hold percentages (0–1 or 0–100). */
  percentColumns?: number[];
  /** Freeze the header row and enable the filter. Default true. */
  freezeHeader?: boolean;
}

export interface WorkbookSpec {
  title?: string;
  sheets: SheetSpec[];
}

/* ── Presentation ────────────────────────────────────────────────────── */

export interface SlideSpec {
  title: string;
  subtitle?: string;
  bullets?: string[];
  notes?: string;
  layout?: "title" | "content" | "section" | "closing";
  background?: string;
  accent?: string;
}

export interface DeckSpec {
  title: string;
  subtitle?: string;
  theme?: { background?: string; accent?: string; text?: string };
  slides: SlideSpec[];
}

/* ── Document ────────────────────────────────────────────────────────── */

export interface DocSectionSpec {
  heading?: string;
  paragraphs?: string[];
  bullets?: string[];
}

export interface DocSpec {
  title: string;
  subtitle?: string;
  sections: DocSectionSpec[];
}

/* ── Motion graphics ─────────────────────────────────────────────────── */

export interface VideoSceneSpec {
  /** Seconds. 1–30. */
  durationSec: number;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  bullets?: string[];
  background?: string;
  accent?: string;
  transition?: "fade" | "slide" | "zoom";
}

export interface VideoSpec {
  title?: string;
  fps?: number;
  width?: number;
  height?: number;
  background?: string;
  accent?: string;
  /** Optional background music/voice-over path on the rendering host. */
  audio?: string;
  scenes: VideoSceneSpec[];
}

/* ── OpenMotion (native motion design) ───────────────────────────────── */

export type CreativeSpec = WorkbookSpec | DeckSpec | DocSpec | VideoSpec | MotionSpec;

export interface ValidationResult {
  ok: boolean;
  errors: string[];
}

const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, max = 4000): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

function cell(value: unknown): CellValue | undefined {
  if (value === null) return null;
  if (typeof value === "string") return value.slice(0, 2000);
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value === "boolean") return value;
  return undefined;
}

function color(value: unknown): string | undefined {
  return typeof value === "string" && HEX.test(value) ? value : undefined;
}

function stringList(value: unknown, max: number, maxLength = 500): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const out = value
    .map((item) => text(item, maxLength))
    .filter((item): item is string => item !== null)
    .slice(0, max);
  return out.length ? out : undefined;
}

/* ── Normalisers (they throw with a readable reason) ─────────────────── */

const MAX_SHEETS = 12;
const MAX_ROWS = 5000;
const MAX_COLUMNS = 60;
const MAX_SLIDES = 40;
const MAX_SECTIONS = 60;
const MAX_SCENES = 24;

export function workbookSpec(input: unknown): WorkbookSpec {
  if (!isRecord(input)) throw new Error("The spreadsheet spec must be an object.");
  const sheetsRaw = input.sheets;
  if (!Array.isArray(sheetsRaw) || sheetsRaw.length === 0) {
    throw new Error("A spreadsheet needs at least one sheet.");
  }
  if (sheetsRaw.length > MAX_SHEETS) throw new Error(`A spreadsheet can have at most ${MAX_SHEETS} sheets.`);
  const sheets: SheetSpec[] = sheetsRaw.map((raw, index) => {
    if (!isRecord(raw)) throw new Error(`Sheet ${index + 1} is not an object.`);
    const columns = Array.isArray(raw.columns)
      ? raw.columns.map((c) => text(c, 200)).filter((c): c is string => c !== null)
      : [];
    if (!columns.length) throw new Error(`Sheet ${index + 1} needs column headers.`);
    if (columns.length > MAX_COLUMNS) throw new Error(`Sheet ${index + 1} has too many columns (max ${MAX_COLUMNS}).`);
    const rowsRaw = Array.isArray(raw.rows) ? raw.rows : [];
    if (rowsRaw.length > MAX_ROWS) throw new Error(`Sheet ${index + 1} has too many rows (max ${MAX_ROWS}).`);
    const rows = rowsRaw.map((row, r) => {
      if (!Array.isArray(row)) throw new Error(`Sheet ${index + 1}, row ${r + 1} is not an array.`);
      return row.slice(0, columns.length).map((value) => {
        const parsed = cell(value);
        return parsed === undefined ? null : parsed;
      });
    });
    const pickIndexes = (value: unknown): number[] | undefined => {
      if (!Array.isArray(value)) return undefined;
      const out = value
        .map((v) => Number(v))
        .filter((v) => Number.isInteger(v) && v >= 0 && v < columns.length);
      return out.length ? out : undefined;
    };
    return {
      name: text(raw.name, 31) ?? `Sheet ${index + 1}`,
      title: text(raw.title, 200) ?? undefined,
      columns,
      rows,
      currencyColumns: pickIndexes(raw.currencyColumns),
      percentColumns: pickIndexes(raw.percentColumns),
      freezeHeader: raw.freezeHeader !== false,
    };
  });
  return { title: text(input.title, 200) ?? undefined, sheets };
}

export function deckSpec(input: unknown): DeckSpec {
  if (!isRecord(input)) throw new Error("The deck spec must be an object.");
  const title = text(input.title, 200);
  if (!title) throw new Error("A deck needs a title.");
  const slidesRaw = Array.isArray(input.slides) ? input.slides : [];
  if (!slidesRaw.length) throw new Error("A deck needs at least one slide.");
  if (slidesRaw.length > MAX_SLIDES) throw new Error(`A deck can have at most ${MAX_SLIDES} slides.`);
  const slides: SlideSpec[] = slidesRaw.map((raw, index) => {
    if (!isRecord(raw)) throw new Error(`Slide ${index + 1} is not an object.`);
    const slideTitle = text(raw.title, 200);
    if (!slideTitle) throw new Error(`Slide ${index + 1} needs a title.`);
    const layout = ["title", "content", "section", "closing"].includes(String(raw.layout))
      ? (raw.layout as SlideSpec["layout"])
      : undefined;
    return {
      title: slideTitle,
      subtitle: text(raw.subtitle, 500) ?? undefined,
      bullets: stringList(raw.bullets, 10),
      notes: text(raw.notes, 2000) ?? undefined,
      layout,
      background: color(raw.background),
      accent: color(raw.accent),
    };
  });
  const themeRaw = isRecord(input.theme) ? input.theme : {};
  return {
    title,
    subtitle: text(input.subtitle, 500) ?? undefined,
    theme: {
      background: color(themeRaw.background),
      accent: color(themeRaw.accent),
      text: color(themeRaw.text),
    },
    slides,
  };
}

export function docSpec(input: unknown): DocSpec {
  if (!isRecord(input)) throw new Error("The document spec must be an object.");
  const title = text(input.title, 200);
  if (!title) throw new Error("A document needs a title.");
  const sectionsRaw = Array.isArray(input.sections) ? input.sections : [];
  if (!sectionsRaw.length) throw new Error("A document needs at least one section.");
  if (sectionsRaw.length > MAX_SECTIONS) throw new Error(`A document can have at most ${MAX_SECTIONS} sections.`);
  const sections: DocSectionSpec[] = sectionsRaw.map((raw, index) => {
    if (!isRecord(raw)) throw new Error(`Section ${index + 1} is not an object.`);
    const paragraphs = stringList(raw.paragraphs, 40, 8000);
    const bullets = stringList(raw.bullets, 40, 2000);
    const heading = text(raw.heading, 200) ?? undefined;
    if (!heading && !paragraphs && !bullets) {
      throw new Error(`Section ${index + 1} has no content.`);
    }
    return { heading, paragraphs, bullets };
  });
  return { title, subtitle: text(input.subtitle, 500) ?? undefined, sections };
}

export function videoSpec(input: unknown): VideoSpec {
  if (!isRecord(input)) throw new Error("The video spec must be an object.");
  const scenesRaw = Array.isArray(input.scenes) ? input.scenes : [];
  if (!scenesRaw.length) throw new Error("A video needs at least one scene.");
  if (scenesRaw.length > MAX_SCENES) throw new Error(`A video can have at most ${MAX_SCENES} scenes.`);
  const scenes: VideoSceneSpec[] = scenesRaw.map((raw, index) => {
    if (!isRecord(raw)) throw new Error(`Scene ${index + 1} is not an object.`);
    const title = text(raw.title, 200);
    if (!title) throw new Error(`Scene ${index + 1} needs a title.`);
    const duration = Number(raw.durationSec);
    if (!Number.isFinite(duration) || duration < 0.5 || duration > 30) {
      throw new Error(`Scene ${index + 1} needs a duration between 0.5 and 30 seconds.`);
    }
    const transition = ["fade", "slide", "zoom"].includes(String(raw.transition))
      ? (raw.transition as VideoSceneSpec["transition"])
      : "fade";
    return {
      durationSec: Math.round(duration * 10) / 10,
      eyebrow: text(raw.eyebrow, 120) ?? undefined,
      title,
      subtitle: text(raw.subtitle, 300) ?? undefined,
      bullets: stringList(raw.bullets, 5, 200),
      background: color(raw.background),
      accent: color(raw.accent),
      transition,
    };
  });
  const fpsRaw = Number(input.fps ?? 30);
  const fps = Number.isFinite(fpsRaw) ? Math.min(60, Math.max(15, Math.round(fpsRaw))) : 30;
  const widthRaw = Number(input.width ?? 1920);
  const heightRaw = Number(input.height ?? 1080);
  const width = Number.isFinite(widthRaw) ? Math.min(3840, Math.max(320, Math.round(widthRaw))) : 1920;
  const height = Number.isFinite(heightRaw) ? Math.min(2160, Math.max(320, Math.round(heightRaw))) : 1080;
  const total = scenes.reduce((sum, scene) => sum + scene.durationSec, 0);
  if (total > 180) throw new Error("A generated video can be at most three minutes long.");
  return {
    title: text(input.title, 200) ?? undefined,
    fps,
    width,
    height,
    background: color(input.background),
    accent: color(input.accent),
    audio: typeof input.audio === "string" && input.audio.trim() ? input.audio.trim() : undefined,
    scenes,
  };
}

export function normalizeSpec(kind: CreativeKind, input: unknown): CreativeSpec {
  switch (kind) {
    case "xlsx":
      return workbookSpec(input);
    case "pptx":
      return deckSpec(input);
    case "docx":
      return docSpec(input);
    case "video":
      return videoSpec(input);
    case "motion":
      return motionSpec(input);
  }
}

export function videoDurationInFrames(spec: VideoSpec): number {
  const fps = spec.fps ?? 30;
  return Math.max(1, Math.round(spec.scenes.reduce((sum, s) => sum + s.durationSec, 0) * fps));
}
