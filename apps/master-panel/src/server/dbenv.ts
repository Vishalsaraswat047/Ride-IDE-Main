import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";

const __dirname = dirname(fileURLToPath(import.meta.url));

// Resolve the backend data directory - works from both source and compiled locations
function resolveDataDir(): string {
  // First check environment variable (set in start.mjs)
  if (process.env.RIDE_DATA_DIR) {
    return process.env.RIDE_DATA_DIR;
  }
  // From compiled dist/server: go up 3 levels to ride root, then apps/backend/data
  // dist/server -> dist -> master-panel -> apps -> ride -> apps/backend/data
  const fromCompiled = join(__dirname, "..", "..", "..", "backend", "data");
  // From source: src/server -> src -> master-panel -> apps -> ride -> apps/backend/data
  const fromSource = join(__dirname, "..", "..", "..", "backend", "data");
  // Use the one that exists, or default to compiled path
  if (existsSync(join(fromCompiled, "ride.db"))) {
    return fromCompiled;
  }
  if (existsSync(join(fromSource, "ride.db"))) {
    return fromSource;
  }
  return fromCompiled;
}

const DATA_DIR = process.env.RIDE_DATA_DIR ?? resolveDataDir();
mkdirSync(DATA_DIR, { recursive: true });

export const db = new DatabaseSync(join(DATA_DIR, "ride.db"));

db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON");
db.exec("PRAGMA busy_timeout = 5000");
db.exec("PRAGMA wal_autocheckpoint = 1");
db.exec("PRAGMA wal_checkpoint(TRUNCATE)");

export const genId = (prefix: string): string => {
  const rnd = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}${rnd}`;
};

export const now = (): number => Date.now();

export const randToken = (n = 24): string => {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let out = "";
  for (let i = 0; i < n; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
};

export type Row = Record<string, unknown>;