// Load .env / .env.local BEFORE importing the server: security.ts reads
// RIDE_JWT_SECRET at module evaluation time, so this must run first.
// .env.local wins over .env (local overrides); real environment variables
// set by the service manager are overridden only when a file defines them.
import { existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

function loadEnvFile(path: string): void {
  try {
    if (!existsSync(path)) return;
    for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)?$/);
      if (!m) continue;
      let v = (m[2] ?? "").trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
      process.env[m[1] as string] = v;
    }
  } catch {
    /* unreadable env file: deployment env still applies */
  }
}

const here = dirname(fileURLToPath(import.meta.url));
for (const base of [process.cwd(), join(here, ".."), join(here, "../..")]) {
  loadEnvFile(join(base, ".env"));
  loadEnvFile(join(base, ".env.local"));
}

const { startServer } = await import("./server.js");
await startServer();
