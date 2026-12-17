//! Slash account device + task tables (one account, many devices).
//!
//! Separate from the admin-panel `devices` table: every Slash user owns
//! THEIR OWN devices (Windows PC + Android phone) under one account id.
//! Auth is the existing RIDE JWT (`Authorization: Bearer`); per-device
//! link tokens (sha256 at rest, shown once) authenticate the relay socket.

import { createHash } from "node:crypto";
import { db, genId, now, type Row } from "../db.js";

void (() => {
  db.exec(`
  CREATE TABLE IF NOT EXISTS slash_devices (
    device_id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    platform TEXT NOT NULL,              -- desktop | android
    name TEXT NOT NULL DEFAULT '',
    app_version TEXT DEFAULT '',
    link_token_hash TEXT NOT NULL,       -- sha256(link token), shown once at register
    online INTEGER NOT NULL DEFAULT 0,
    last_seen INTEGER NOT NULL DEFAULT 0,
    authorized INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_slash_devices_user ON slash_devices(user_id);

  -- Explicit remote-control grants: signing in does NOT grant control.
  -- A phone may command a PC only through a live (non-revoked) grant row.
  CREATE TABLE IF NOT EXISTS slash_grants (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    desktop_device_id TEXT NOT NULL,
    mobile_device_id TEXT NOT NULL,
    scope TEXT NOT NULL DEFAULT 'tasks', -- tasks (start/pause/resume/stop/message)
    revoked INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    UNIQUE(user_id, desktop_device_id, mobile_device_id)
  );
  CREATE INDEX IF NOT EXISTS idx_slash_grants_user ON slash_grants(user_id);

  -- Short pairing codes (desktop shows QR, phone claims). 10 min TTL.
  CREATE TABLE IF NOT EXISTS slash_pairing (
    code_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    desktop_device_id TEXT NOT NULL,
    mobile_device_id TEXT,
    expires_at INTEGER NOT NULL,
    used INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );

  -- Shared task records: one task, one id, visible from both devices.
  -- Execution happens ONLY on exec_device while it is online; otherwise
  -- the task waits (status waiting_device) — never faked as running.
  CREATE TABLE IF NOT EXISTS slash_tasks (
    task_id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    origin_device TEXT NOT NULL,
    exec_device TEXT,
    destination TEXT NOT NULL,           -- desktop | phone
    title TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'queued',
    steps_json TEXT NOT NULL DEFAULT '[]',
    progress_json TEXT NOT NULL DEFAULT '{}',
    result_summary TEXT DEFAULT '',
    error TEXT DEFAULT '',
    files_json TEXT NOT NULL DEFAULT '[]',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_slash_tasks_user ON slash_tasks(user_id, updated_at);

  -- Task result files (user-confirmed outputs only, base64, capped).
  CREATE TABLE IF NOT EXISTS slash_files (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    size INTEGER NOT NULL,
    sha256 TEXT NOT NULL,
    data_b64 TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    FOREIGN KEY(task_id) REFERENCES slash_tasks(task_id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_slash_files_task ON slash_files(task_id);

  -- Shared conversation threads (same account, both devices).
  CREATE TABLE IF NOT EXISTS slash_threads (
    thread_id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    device_id TEXT NOT NULL,
    title TEXT NOT NULL DEFAULT '',
    messages_json TEXT NOT NULL DEFAULT '[]',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_slash_threads_user ON slash_threads(user_id, updated_at);

  -- The typed task output card: one card per task, stored by task id so the
  -- phone, the desktop and a reload all render the SAME typed card.
  CREATE TABLE IF NOT EXISTS slash_task_outputs (
    task_id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    schema_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'running',
    lifecycle TEXT NOT NULL DEFAULT 'draft',
    payload_json TEXT NOT NULL DEFAULT '{}',
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_slash_task_outputs_user ON slash_task_outputs(user_id, updated_at);

  -- The approval of a consequential action. A changed action needs a new
  -- approval, and a live purchase is never approved.
  --
  -- The name and column spellings here must match the queries in
  -- slashTaskOutputs.ts exactly: they previously did not ("approials" vs
  -- "approvals"), so every approval read failed with "no such table".
  CREATE TABLE IF NOT EXISTS slash_task_approvals (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    action_id TEXT NOT NULL,
    target TEXT NOT NULL DEFAULT '',
    payload_summary TEXT NOT NULL DEFAULT '',
    fingerprint TEXT NOT NULL DEFAULT '',
    decision TEXT NOT NULL DEFAULT 'pending',   -- pending | allowed | denied | blocked
    stale INTEGER NOT NULL DEFAULT 0,
    provider_calls INTEGER NOT NULL DEFAULT 0,
    requested_at INTEGER NOT NULL,
    resolved_at INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS idx_slash_task_approvals_task ON slash_task_approvals(task_id);

  -- Shared model preferences (reasoning/coding model per account, synced across devices).
  CREATE TABLE IF NOT EXISTS slash_model_prefs (
    user_id TEXT PRIMARY KEY,
    reasoning_model TEXT NOT NULL DEFAULT 'nvidia/nemotron-3-ultra-550b-a55b:free',
    coding_model TEXT NOT NULL DEFAULT 'minimaxai/minimax-m3.1-flash',
    vision_model TEXT NOT NULL DEFAULT 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning',
    updated_at INTEGER NOT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  `);
})();

// ── Migrations for DBs created with the misspelled column names ──────────
// CREATE TABLE IF NOT EXISTS freezes old spellings forever, so rename any
// legacy columns in place (data-preserving, idempotent).
function renameColumnIfPresent(table: string, from: string, to: string): void {
  try {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
    if (cols.some((c) => c.name === from) && !cols.some((c) => c.name === to)) {
      db.exec(`ALTER TABLE ${table} RENAME COLUMN ${from} TO ${to}`);
    }
  } catch { /* table absent on a fresh install: nothing to migrate */ }
}
renameColumnIfPresent("slash_devices", "app_iersion", "app_version");
renameColumnIfPresent("slash_grants", "reioked", "revoked");
renameColumnIfPresent("slash_model_prefs", "iision_model", "vision_model");
// Legacy status spelling used by TASK_STATUSES before the rename above.
try { db.exec("UPDATE slash_tasks SET status = 'waiting_for_approval' WHERE status = 'waiting_approial'"); } catch { /* no tasks table yet */ }

export const LINK_TOKEN_BYTES = 32;

export function hashLinkToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function hashPairCode(code: string): string {
  return createHash("sha256").update(`slash-pair:${code}`).digest("hex");
}

export interface SlashDevice extends Row {
  device_id: string;
  user_id: string;
  platform: string;
  name: string;
}

export function getDevice(deviceId: string): SlashDevice | undefined {
  return db.prepare("SELECT * FROM slash_devices WHERE device_id = ?").get(deviceId) as SlashDevice | undefined;
}

/** Live grant check: may `mobileId` command `desktopId` right now? */
export function hasGrant(userId: string, desktopId: string, mobileId: string): boolean {
  const row = db
    .prepare(
      "SELECT 1 FROM slash_grants WHERE user_id = ? AND desktop_device_id = ? AND mobile_device_id = ? AND revoked = 0",
    )
    .get(userId, desktopId, mobileId) as Row | undefined;
  if (!row) return false;
  const desktop = getDevice(desktopId);
  const mobile = getDevice(mobileId);
  return Boolean(desktop && desktop.authorized && desktop.user_id === userId && mobile && mobile.authorized && mobile.user_id === userId);
}

export function touchDevice(deviceId: string, online: boolean): void {
  db.prepare("UPDATE slash_devices SET online = ?, last_seen = ? WHERE device_id = ?").run(online ? 1 : 0, now(), deviceId);
}

/** Canonical device vocabularies (was: desktop|android vs desktop|phone vs mobile, improvised per layer). */
export type SlashDevicePlatform = "desktop" | "android";
export type SlashTaskDestination = "desktop" | "phone";

export const TASK_STATUSES = [
  "queued",
  "running",
  "waiting_for_approval",
  "paused",
  "completed",
  "failed",
  "cancelled",
  "waiting_device",
] as const;

export function newTaskId(): string {
  return genId("slt");
}
