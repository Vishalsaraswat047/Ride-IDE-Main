import { renderArtifact } from "./dist/index.js";
const out = "./_smoke";
const jobs = [
  ["xlsx", { title: "Pipeline Test", sheets: [{ name: "Q3", columns: ["Item", "Amount", "Share"], rows: [["Ads", 1200.5, 0.34], ["Tools", 300, 0.09]], currencyColumns: [1], percentColumns: [2] }] }],
  ["pptx", { title: "Launch", subtitle: "Slash", theme: { background: "#0B1020", accent: "#38BDF8" }, slides: [{ title: "Slash", layout: "title" }, { title: "One AI", bullets: ["Video", "Docs"], notes: "speaker note", layout: "content" }] }],
  ["docx", { title: "Brief", sections: [{ heading: "Intro", paragraphs: ["Hello world."], bullets: ["a", "b"] }] }],
];
for (const [kind, spec] of jobs) {
  const r = await renderArtifact({ kind, spec, outputDir: out });
  console.log(kind, r.bytes, r.filename);
}
