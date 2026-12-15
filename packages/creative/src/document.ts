import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  HeadingLevel,
  PageNumber,
  Packer,
  Paragraph,
  TextRun,
} from "docx";
import type { DocSpec } from "./spec.js";

const INK = "111827";
const MUTED = "4B5563";
const ACCENT = "2563EB";
const HAIRLINE = "E5E7EB";

/**
 * Renders a document spec with docx.
 *
 * The result is a real Word file: heading styles, numbered pages in the
 * footer, a title block and body paragraphs/bullets. Nothing is a text blob
 * pretending to be a document.
 */
export async function renderDocument(spec: DocSpec): Promise<Buffer> {
  const children: Paragraph[] = [
    new Paragraph({
      spacing: { after: 120 },
      children: [
        new TextRun({
          text: spec.title,
          bold: true,
          size: 56,
          color: INK,
          font: "Calibri",
        }),
      ],
    }),
  ];

  if (spec.subtitle) {
    children.push(
      new Paragraph({
        spacing: { after: 320 },
        border: {
          bottom: { style: BorderStyle.SINGLE, size: 8, color: ACCENT, space: 12 },
        },
        children: [new TextRun({ text: spec.subtitle, size: 26, color: MUTED, font: "Calibri" })],
      }),
    );
  } else {
    children.push(
      new Paragraph({
        spacing: { after: 320 },
        border: {
          bottom: { style: BorderStyle.SINGLE, size: 8, color: ACCENT, space: 12 },
        },
        children: [],
      }),
    );
  }

  for (const section of spec.sections) {
    if (section.heading) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 320, after: 120 },
          children: [new TextRun({ text: section.heading, bold: true, size: 30, color: INK })],
        }),
      );
    }
    for (const paragraph of section.paragraphs ?? []) {
      children.push(
        new Paragraph({
          spacing: { after: 140, line: 320 },
          alignment: AlignmentType.LEFT,
          children: [new TextRun({ text: paragraph, size: 22, color: INK })],
        }),
      );
    }
    for (const bullet of section.bullets ?? []) {
      children.push(
        new Paragraph({
          bullet: { level: 0 },
          spacing: { after: 90, line: 300 },
          children: [new TextRun({ text: bullet, size: 22, color: INK })],
        }),
      );
    }
  }

  const doc = new Document({
    creator: "Slash",
    title: spec.title,
    description: spec.subtitle ?? spec.title,
    styles: {
      default: {
        document: {
          run: { font: "Calibri", size: 22, color: INK },
          paragraph: { spacing: { line: 300 } },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1200, right: 1100, bottom: 1100, left: 1100 },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                border: {
                  top: { style: BorderStyle.SINGLE, size: 4, color: HAIRLINE, space: 8 },
                },
                children: [
                  new TextRun({ text: "Slash  ·  ", size: 16, color: MUTED }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 16, color: MUTED }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  return Packer.toBuffer(doc);
}
