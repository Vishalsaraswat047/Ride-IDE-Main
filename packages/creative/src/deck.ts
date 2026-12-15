import type { DeckSpec } from "./spec.js";

/**
 * pptxgenjs 3.x ships `export =`-style types plus a UMD namespace, so a plain
 * default import types as a namespace under NodeNext instead of a constructor.
 * Pulling the instance type off the module shape keeps the whole file typed.
 */
type PptxModule = typeof import("pptxgenjs");
export type PptxDeck = InstanceType<PptxModule["default"]>;

async function createPptx(): Promise<PptxDeck> {
  const mod = (await import("pptxgenjs")) as unknown as {
    default?: { default?: unknown } | unknown;
  };
  const nested = (mod.default as { default?: unknown } | undefined)?.default;
  const Ctor = (nested ?? mod.default ?? mod) as new () => PptxDeck;
  return new Ctor();
}

const DEFAULT_INK = "#0F172A";
const DEFAULT_ACCENT = "#2563EB";

function luminance(hex: string): number {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const linear = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** Text colour that stays readable on the chosen background. */
function inkOn(background: string): string {
  return luminance(background) > 0.5 ? DEFAULT_INK : "#F8FAFC";
}

function normaliseHex(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  return value.startsWith("#") ? value : `#${value}`;
}

/**
 * Renders a deck spec with pptxgenjs.
 *
 * Slides are real PowerPoint shapes and text boxes (editable in PowerPoint),
 * not screenshots: titles, bullets, notes and a footer with the page number.
 * Contrast is chosen from the background so a dark theme never produces black
 * text on a dark fill.
 */
export async function renderDeck(spec: DeckSpec): Promise<Buffer> {
  const pptx = await createPptx();
  pptx.layout = "LAYOUT_16x9";
  pptx.author = "Slash";
  pptx.company = "Slash";
  pptx.subject = spec.subtitle ?? spec.title;
  pptx.title = spec.title;

  const background = normaliseHex(spec.theme?.background, "#FFFFFF");
  const accent = normaliseHex(spec.theme?.accent, DEFAULT_ACCENT);
  const baseInk = spec.theme?.text ? normaliseHex(spec.theme.text, inkOn(background)) : inkOn(background);
  const pageSize = { w: 13.333, h: 7.5 };

  spec.slides.forEach((slide, index) => {
    const s = pptx.addSlide();
    const bg = normaliseHex(slide.background, background);
    s.background = { color: bg.replace("#", "") };
    const ink = inkOn(bg);
    const slideAccent = normaliseHex(slide.accent, accent);
    const layout = slide.layout ?? (index === 0 ? "title" : "content");
    const isCover = layout === "title";
    const isClosing = layout === "closing";
    const isSection = layout === "section";

    s.addShape("rect", { x: 0, y: 0, w: 0.22, h: pageSize.h, fill: { color: slideAccent.replace("#", "") } });

    if (isCover || isSection || isClosing) {
      s.addText(slide.title, {
        x: 0.9,
        y: isCover ? 2.3 : 2.7,
        w: 11.6,
        h: 1.6,
        fontSize: isCover ? 48 : 40,
        bold: true,
        color: ink.replace("#", ""),
        align: "left",
        valign: "bottom",
      });
      if (slide.subtitle) {
        s.addText(slide.subtitle, {
          x: 0.95,
          y: isCover ? 3.95 : 4.15,
          w: 10.8,
          h: 1.1,
          fontSize: 20,
          color: ink.replace("#", ""),
          align: "left",
        });
      }
      s.addShape("rect", {
        x: 0.95,
        y: isCover ? 3.75 : 3.95,
        w: 2.4,
        h: 0.06,
        fill: { color: slideAccent.replace("#", "") },
      });
    } else {
      s.addText(slide.title, {
        x: 0.9,
        y: 0.75,
        w: 11.4,
        h: 1.0,
        fontSize: 30,
        bold: true,
        color: ink.replace("#", ""),
        align: "left",
      });
      s.addShape("rect", {
        x: 0.95,
        y: 1.62,
        w: 1.9,
        h: 0.055,
        fill: { color: slideAccent.replace("#", "") },
      });
      if (slide.subtitle) {
        s.addText(slide.subtitle, {
          x: 0.95,
          y: 1.8,
          w: 11.2,
          h: 0.7,
          fontSize: 16,
          color: ink.replace("#", ""),
          align: "left",
        });
      }
      const bullets = (slide.bullets ?? []).slice(0, 10);
      if (bullets.length) {
        s.addText(
          bullets.map((line) => ({ text: line, options: { bullet: { indent: 18 } } })),
          {
            x: 0.95,
            y: slide.subtitle ? 2.6 : 2.05,
            w: 11.0,
            h: 4.2,
            fontSize: 17,
            color: ink.replace("#", ""),
            lineSpacingMultiple: 1.35,
            valign: "top",
          },
        );
      }
    }

    if (slide.notes) s.addNotes(slide.notes);

    if (!isCover) {
      s.addText(String(index + 1), {
        x: pageSize.w - 0.95,
        y: pageSize.h - 0.6,
        w: 0.6,
        h: 0.3,
        fontSize: 11,
        color: ink.replace("#", ""),
        align: "right",
        transparency: 35,
      });
    }
  });

  const out = await pptx.write({ outputType: "nodebuffer" });
  return Buffer.isBuffer(out) ? out : Buffer.from(out as ArrayBuffer);
}
