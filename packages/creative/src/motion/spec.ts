/**
 * OpenMotion spec: the declarative motion-design document that agents write.
 *
 * One scene is one beat of the film. A layout names the composition the
 * renderer should use; the agent never writes animation code, so the result is
 * deterministic and always on-brand. This is the native engine used by Slash
 * Desktop and the phone render route; Motion.md is parsed into this shape.
 */

export type MotionLayout =
  | "logo"
  | "hero"
  | "statement"
  | "features"
  | "stat"
  | "quote"
  | "cta"
  | "outro"
  | "gallery";

export type MotionTransition = "fade" | "slide" | "zoom" | "wipe" | "cut";

export type MotionFormat = "16:9" | "9:16" | "1:1" | "4:5" | "21:9";

export interface MotionItem {
  title: string;
  body?: string;
  value?: string;
}

export interface MotionScene {
  layout: MotionLayout;
  durationSec: number;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  bullets?: string[];
  items?: MotionItem[];
  stat?: { value: string; label?: string };
  image?: string;
  background?: string;
  accent?: string;
  transition: MotionTransition;
}

export interface MotionSpec {
  title?: string;
  format: MotionFormat;
  fps: number;
  width: number;
  height: number;
  background: string;
  ink: string;
  accent: string;
  accent2: string;
  font?: string;
  music?: string;
  brand: boolean;
  scenes: MotionScene[];
}

export const MOTION_LAYOUTS: MotionLayout[] = [
  "logo",
  "hero",
  "statement",
  "features",
  "stat",
  "quote",
  "cta",
  "outro",
  "gallery",
];

export const MOTION_TRANSITIONS: MotionTransition[] = [
  "fade",
  "slide",
  "zoom",
  "wipe",
  "cut",
];

export const MOTION_FORMATS: Record<MotionFormat, { width: number; height: number }> = {
  "16:9": { width: 1920, height: 1080 },
  "9:16": { width: 1080, height: 1920 },
  "1:1": { width: 1080, height: 1080 },
  "4:5": { width: 1080, height: 1350 },
  "21:9": { width: 2560, height: 1080 },
};

export const MOTION_DEFAULTS = {
  background: "#07080B",
  ink: "#F5F7FB",
  accent: "#7C5CFF",
  accent2: "#22D3EE",
  fps: 30,
} as const;

export const MAX_MOTION_SCENES = 30;
export const MAX_MOTION_SECONDS = 180;

const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

const LEGACY_LAYOUTS: Record<string, MotionLayout> = {
  logo: "logo",
  brand: "logo",
  intro: "logo",
  title: "hero",
  hero: "hero",
  caption: "statement",
  statement: "statement",
  bullets: "features",
  feature: "features",
  features: "features",
  card: "features",
  cards: "features",
  stat: "stat",
  metric: "stat",
  quote: "quote",
  testimonial: "quote",
  cta: "cta",
  outro: "outro",
  end: "outro",
  gallery: "gallery",
  image: "gallery",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, max = 4000): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : undefined;
}

function color(value: unknown): string | undefined {
  return typeof value === "string" && HEX.test(value) ? value : undefined;
}

function list(value: unknown, max: number, maxLength = 240): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const out = value
    .map((entry) => text(entry, maxLength))
    .filter((entry): entry is string => Boolean(entry))
    .slice(0, max);
  return out.length ? out : undefined;
}

function layout(value: unknown): MotionLayout {
  const key = String(value ?? "").trim().toLowerCase();
  return LEGACY_LAYOUTS[key] ?? "hero";
}

function transition(value: unknown): MotionTransition {
  const key = String(value ?? "").trim().toLowerCase();
  return (MOTION_TRANSITIONS as string[]).includes(key)
    ? (key as MotionTransition)
    : "fade";
}

function formatOf(value: unknown, width: number, height: number): MotionFormat {
  const key = String(value ?? "").trim().toLowerCase();
  if (key in MOTION_FORMATS) return key as MotionFormat;
  const ratio = width / Math.max(1, height);
  if (Math.abs(ratio - 9 / 16) < 0.03) return "9:16";
  if (Math.abs(ratio - 1) < 0.03) return "1:1";
  if (Math.abs(ratio - 4 / 5) < 0.03) return "4:5";
  if (Math.abs(ratio - 21 / 9) < 0.05) return "21:9";
  return "16:9";
}

function sceneOf(input: unknown, index: number, specTitle: string | undefined): MotionScene {
  if (!isRecord(input)) throw new Error(`Scene ${index + 1} is not an object.`);
  const kind = layout(input.layout ?? input.type ?? input.template);
  const duration = Number(input.durationSec ?? input.dur ?? input.duration ?? 4);
  if (!Number.isFinite(duration) || duration < 0.5 || duration > 30) {
    throw new Error(`Scene ${index + 1} needs a duration between 0.5 and 30 seconds.`);
  }
  const rawTitle = text(input.title ?? input.text ?? input.heading);
  const title = rawTitle ?? (kind === "outro" ? "" : specTitle ?? "");
  if (!title && kind !== "outro" && kind !== "gallery") {
    throw new Error(`Scene ${index + 1} needs a title.`);
  }

  const itemsRaw = Array.isArray(input.items) ? input.items : [];
  const items: MotionItem[] = itemsRaw
    .map((entry) => {
      if (typeof entry === "string") return { title: entry.slice(0, 200) };
      if (!isRecord(entry)) return null;
      const itemTitle = text(entry.title ?? entry.text ?? entry.label);
      if (!itemTitle) return null;
      return {
        title: itemTitle.slice(0, 200),
        body: text(entry.body ?? entry.subtitle ?? entry.description, 400),
        value: text(entry.value ?? entry.stat, 80),
      };
    })
    .filter((entry): entry is MotionItem => entry !== null)
    .slice(0, 6);

  const statRaw = isRecord(input.stat) ? input.stat : undefined;
  const statValue =
    text(statRaw?.value) ?? text(input.statValue) ?? text(input.value) ?? text(input.metric);
  const statLabel = text(statRaw?.label) ?? text(input.statLabel);

  return {
    layout: kind,
    durationSec: Math.round(duration * 10) / 10,
    eyebrow: text(input.eyebrow, 120),
    title: title.slice(0, 200),
    subtitle: text(input.subtitle ?? input.sub, 500),
    bullets: list(input.bullets, 6),
    items: items.length ? items : undefined,
    stat: statValue ? { value: statValue.slice(0, 80), label: statLabel } : undefined,
    image: text(input.image ?? input.imageUrl ?? input.src, 2000),
    background: color(input.background),
    accent: color(input.accent),
    transition: transition(input.transition),
  };
}

/** Validate + normalise a MotionSpec (or a loose object) without rendering. */
export function motionSpec(input: unknown): MotionSpec {
  if (!isRecord(input)) throw new Error("The motion spec must be an object.");
  const scenesRaw = Array.isArray(input.scenes) ? input.scenes : [];
  if (!scenesRaw.length) throw new Error("A motion film needs at least one scene.");
  if (scenesRaw.length > MAX_MOTION_SCENES) {
    throw new Error(`A motion film can have at most ${MAX_MOTION_SCENES} scenes.`);
  }

  const rawFormat = String(input.format ?? input.ratio ?? "16:9").toLowerCase();
  const preset = MOTION_FORMATS[rawFormat as MotionFormat];
  const widthRaw = Number(input.width ?? preset?.width ?? 1920);
  const heightRaw = Number(input.height ?? preset?.height ?? 1080);
  const width = Number.isFinite(widthRaw) ? Math.min(3840, Math.max(320, Math.round(widthRaw))) : 1920;
  const height = Number.isFinite(heightRaw) ? Math.min(2160, Math.max(320, Math.round(heightRaw))) : 1080;
  const fmt = formatOf(input.format ?? input.ratio, width, height);

  const fpsRaw = Number(input.fps ?? MOTION_DEFAULTS.fps);
  const fps = Number.isFinite(fpsRaw) ? Math.min(60, Math.max(15, Math.round(fpsRaw))) : MOTION_DEFAULTS.fps;

  const title = text(input.title, 200);
  const scenes = scenesRaw.map((scene, index) => sceneOf(scene, index, title));
  const total = scenes.reduce((sum, scene) => sum + scene.durationSec, 0);
  if (total > MAX_MOTION_SECONDS) {
    throw new Error(`A motion film can be at most ${MAX_MOTION_SECONDS} seconds long.`);
  }

  return {
    title,
    format: fmt,
    fps,
    width,
    height,
    background: color(input.background) ?? MOTION_DEFAULTS.background,
    ink: color(input.ink) ?? MOTION_DEFAULTS.ink,
    accent: color(input.accent) ?? MOTION_DEFAULTS.accent,
    accent2: color(input.accent2) ?? MOTION_DEFAULTS.accent2,
    font: text(input.font, 200),
    music: text(input.music ?? input.audio, 2000),
    brand: input.brand !== false,
    scenes,
  };
}

export function motionDurationInFrames(spec: MotionSpec): number {
  return Math.max(1, Math.round(spec.scenes.reduce((sum, scene) => sum + scene.durationSec, 0) * spec.fps));
}
