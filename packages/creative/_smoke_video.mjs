import { renderArtifact } from "./dist/index.js";
const spec = {
  title: "Smoke", fps: 30, width: 640, height: 360,
  scenes: [{ durationSec: 1.5, eyebrow: "TEST", title: "Slash video render", subtitle: "spec-driven", transition: "zoom" }],
};
const t = Date.now();
const r = await renderArtifact({ kind: "video", spec, outputDir: "./_smoke", onVideoProgress: (p) => process.stdout.write(`\rprogress ${(p*100).toFixed(0)}%  `) });
console.log("\nvideo", r.bytes, r.filename, r.durationSec + "s", ((Date.now()-t)/1000).toFixed(1) + "s");
