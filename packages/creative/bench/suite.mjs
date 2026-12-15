/**
 * Creative suite verification — render every creative kind through the real
 * public entry point (renderArtifact) and verify the bytes on disk.
 *
 * Covers the catalogue's office + motion + video tasks with no external app:
 *   xlsx   -> Excel / spreadsheet task
 *   pptx   -> PowerPoint / deck task
 *   docx   -> Word / document task
 *   motion -> motion-design video task (Remotion)
 *   video  -> video-editing task (Remotion)
 */
import { mkdtemp, rm, stat, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renderArtifact } from "../dist/index.js";

const out = await mkdtemp(join(tmpdir(), "slash-creative-"));
const results = [];

async function run(label, kind, spec, minBytes) {
  const started = performance.now();
  try {
    const result = await renderArtifact({ kind, spec, outputDir: out });
    const ms = performance.now() - started;
    const info = await stat(result.path);
    const ok = info.size >= minBytes;
    results.push({ label, ok, size: info.size, ms });
    console.log(
      `${ok ? "PASS" : "FAIL"} ${label.padEnd(24)} ${(info.size / 1024).toFixed(1)}kb in ${(ms / 1000).toFixed(1)}s`,
    );
    return result.path;
  } catch (error) {
    results.push({ label, ok: false });
    console.log(`FAIL ${label.padEnd(24)} ${String(error).slice(0, 90)}`);
    return null;
  }
}

console.log("=== Creative suite (real render via renderArtifact) ===\n");

const xlsxPath = await run(
  "xlsx (Excel task)",
  "xlsx",
  {
    title: "Q4 Revenue",
    sheets: [
      {
        name: "Revenue",
        title: "Q4 Revenue by Region",
        columns: ["Region", "Q1", "Q2", "Q3", "Q4", "Total"],
        rows: [
          ["North", 120000, 135000, 128000, 150000, 533000],
          ["South", 98000, 104000, 112000, 121000, 435000],
          ["East", 143000, 151000, 148000, 162000, 604000],
          ["West", 87000, 92000, 101000, 118000, 398000],
        ],
        currencyColumns: [1, 2, 3, 4, 5],
      },
    ],
  },
  3000,
);

const pptxPath = await run(
  "pptx (PowerPoint task)",
  "pptx",
  {
    title: "Product Strategy 2027",
    subtitle: "Board review",
    slides: [
      { title: "Vision", bullets: ["AI-native execution", "Zero-friction workflows", "Verified outcomes"] },
      { title: "Market", bullets: ["TAM $42B", "12% CAGR", "3 primary segments"] },
      { title: "Roadmap", bullets: ["Q1: Browser lane", "Q2: Desktop adapters", "Q3: Mobile"] },
    ],
  },
  5000,
);

const docxPath = await run(
  "docx (Word task)",
  "docx",
  {
    title: "Project Proposal",
    subtitle: "Execution platform rollout",
    sections: [
      { heading: "Executive Summary", paragraphs: ["This proposal outlines a three-phase rollout of the execution platform."] },
      { heading: "Scope", paragraphs: ["Phase one covers browser automation across 52 web applications."] },
      { heading: "Risks", bullets: ["Model availability", "App install coverage", "Verification gaps"] },
    ],
  },
  3000,
);

const motionPath = await run(
  "motion (motion video)",
  "motion",
  {
    title: "Brand Intro",
    width: 1280,
    height: 720,
    fps: 30,
    scenes: [
      { durationSec: 1.5, title: "OpenSlash", subtitle: "Execution, verified" },
      { durationSec: 1.5, title: "Any app", subtitle: "One instruction" },
    ],
  },
  10000,
);

const videoPath = await run(
  "video (video editing)",
  "video",
  {
    title: "Edited Reel",
    width: 854,
    height: 480,
    fps: 24,
    scenes: [
      { durationSec: 1.5, title: "Scene 1", subtitle: "Establishing shot" },
      { durationSec: 1.5, title: "Scene 2", subtitle: "Product detail" },
      { durationSec: 1.5, title: "Scene 3", subtitle: "Call to action" },
    ],
  },
  8000,
);

// Prove the office files are real OOXML zips, not stubs.
for (const [label, path] of [["xlsx", xlsxPath], ["pptx", pptxPath], ["docx", docxPath]]) {
  if (!path) continue;
  const head = (await readFile(path)).subarray(0, 4);
  const isZip = head[0] === 0x50 && head[1] === 0x4b;
  console.log(`${isZip ? "PASS" : "FAIL"} ${label} is a real OOXML zip (${head.toString("hex")})`);
  results.push({ label: `${label} zip`, ok: isZip });
}

for (const [label, path] of [["motion", motionPath], ["video", videoPath]]) {
  if (!path) continue;
  const head = (await readFile(path)).subarray(0, 12);
  const isMp4 = head.toString("ascii", 4, 8) === "ftyp";
  console.log(`${isMp4 ? "PASS" : "FAIL"} ${label} is a real mp4 (ftyp=${head.toString("hex", 4, 8)})`);
  results.push({ label: `${label} mp4`, ok: isMp4 });
}

const passed = results.filter((r) => r.ok).length;
console.log(`\n=== SUMMARY: ${passed}/${results.length} passed ===`);
await rm(out, { recursive: true, force: true }).catch(() => undefined);
process.exit(passed === results.length ? 0 : 1);
