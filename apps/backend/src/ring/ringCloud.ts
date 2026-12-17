/**
 * Supabase bridge for ring-originated state.
 *
 * The ring and the OpenSlash apps share one cloud identity. Every ring
 * task, notification and conversation row is mirrored into Supabase, and
 * the ring sync loop pulls cloud changes back so a task approved on the
 * phone or finished on the desktop reaches the ring (and vice versa).
 *
 * Rules:
 * - Supabase is the shared source of truth; local SQLite stays the offline
 *   cache so the ring keeps working if the cloud is unreachable.
 * - A missing table or cloud error is logged once and never fails the
 *   request path. Run `supabase/slash-cloud.sql` in the Supabase SQL
 *   Editor to create the tables.
 * - The service-role key never leaves the backend.
 */

import { db, now, type Row } from "../db.js";
import { ensureSupabaseUser, isSupabaseConfigured, sbRest } from "../supabase.js";

const warned = new Set<string>();
function warnOnce(key: string, msg: string): void {
  if (warned.has(key)) return;
  warned.add(key);
  console.warn(`[ring-cloud] ${msg}`);
}

const cloudIdCache = new Map<string, { at: number; id: string | null }>();

/** Only called with a verified session, never with a client-supplied UUID. */
export function rememberCloudUser(localUserId: string, id: string) {
  cloudIdCache.set(localUserId, { at: Date.now(), id });
}

/** Resolve the Supabase auth uuid for a local account id. */
export async function ringCloudUserId(localUserId: string): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;
  if (localUserId.startsWith("supa:")) return localUserId.slice(5);
  const cached = cloudIdCache.get(localUserId);
  if (cached && Date.now() - cached.at < 300_000) return cached.id;
  try {
    const row = db.prepare("SELECT email FROM users WHERE id = ?").get(localUserId) as Row | undefined;
    const email = String(row?.email ?? "").trim();
    if (!email) return null;
    const id = await ensureSupabaseUser(email, "");
    cloudIdCache.set(localUserId, { at: Date.now(), id });
    return id;
  } catch {
    return null;
  }
}

export function ringCloudConfigured(): boolean {
  return isSupabaseConfigured();
}

interface CloudTaskRow {
  task_id: string;
  user_id: string | null;
  local_user_id: string;
  origin_device: string;
  exec_device: string | null;
  destination: string;
  title: string;
  status: string;
  steps: unknown;
  progress: unknown;
  result_summary: string;
  error: string;
  files: unknown;
  created_at: string;
  updated_at: string;
}

/** Mirror one local task row into Supabase (upsert on task_id). */
async function mirrorTask(userId: string, taskId: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const userIdCloud = await ringCloudUserId(userId);
    if (!userIdCloud) return false;
    const r = db.prepare("SELECT * FROM slash_tasks WHERE task_id = ? AND user_id = ?").get(taskId, userId) as Row | undefined;
    if (!r) return false;
    const parse = (raw: unknown, fb: unknown) => {
      try {
        return JSON.parse(String(raw ?? "")) ?? fb;
      } catch {
        return fb;
      }
    };
    await sbRest("slash_tasks", "?on_conflict=task_id", {
      method: "POST",
      prefer: "resolution=merge-duplicates,return=minimal",
      body: {
        task_id: taskId,
        user_id: userIdCloud,
        local_user_id: userId,
        origin_device: String(r.origin_device ?? ""),
        exec_device: r.exec_device ? String(r.exec_device) : null,
        destination: String(r.destination ?? "cloud"),
        title: String(r.title ?? "").slice(0, 500),
        status: String(r.status ?? "queued"),
        steps: parse(r.steps_json, []),
        progress: parse(r.progress_json, {}),
        result_summary: String(r.result_summary ?? "").slice(0, 8000),
        error: String(r.error ?? "").slice(0, 4000),
        files: parse(r.files_json, []),
        created_at: new Date(Number(r.created_at ?? now())).toISOString(),
        updated_at: new Date(Number(r.updated_at ?? now())).toISOString(),
      },
    });
    return true;
  } catch (e) {
    warnOnce("tasks", `task mirror unavailable (run supabase/slash-cloud.sql?): ${String((e as Error)?.message ?? e).slice(0, 160)}`);
    return false;
  }
}

interface CloudNotificationRow {
  id: string;
  user_id: string | null;
  local_user_id: string;
  kind: string;
  title: string;
  body: string;
  task_id: string;
  device_id: string;
  read_at: string | null;
  created_at: string;
}

/** Mirror one persisted notification into Supabase. */
async function mirrorNotification(userId: string, notificationId: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const userIdCloud = await ringCloudUserId(userId);
    if (!userIdCloud) return false;
    const r = db
      .prepare("SELECT * FROM slash_notifications WHERE id = ? AND user_id = ?")
      .get(notificationId, userId) as Row | undefined;
    if (!r) return false;
    await sbRest("slash_notifications", "?on_conflict=id", {
      method: "POST",
      prefer: "resolution=merge-duplicates,return=minimal",
      body: {
        id: notificationId,
        user_id: userIdCloud,
        local_user_id: userId,
        kind: String(r.kind ?? ""),
        title: String(r.title ?? "").slice(0, 200),
        body: String(r.body ?? "").slice(0, 500),
        task_id: String(r.task_id ?? ""),
        device_id: String(r.device_id ?? ""),
        read_at: Number(r.read_at ?? 0) > 0 ? new Date(Number(r.read_at)).toISOString() : null,
        created_at: new Date(Number(r.created_at ?? now())).toISOString(),
      },
    });
    return true;
  } catch (e) {
    warnOnce("notifications", `notification mirror unavailable (run supabase/slash-cloud.sql?): ${String((e as Error)?.message ?? e).slice(0, 160)}`);
    return false;
  }
}

/** Mirror one local conversation thread to Supabase (slash_conversations + messages). */
async function mirrorThread(userId: string, threadId: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const row = db
      .prepare("SELECT * FROM slash_threads WHERE thread_id = ? AND user_id = ?")
      .get(threadId, userId) as Row | undefined;
    if (!row) return false;
    const cloudMessages = (() => {
      try {
        const arr = JSON.parse(String(row.messages_json ?? "[]")) as Array<Record<string, unknown>>;
        return Array.isArray(arr) ? arr : [];
      } catch {
        return [];
      }
    })();
    const conv = await sbRest<Array<{ id: string }>>(
      "slash_conversations",
      "?on_conflict=conversation_id&select=id",
      {
        method: "POST",
        prefer: "resolution=merge-duplicates,return=representation",
        body: {
          conversation_id: threadId,
          user_id: await ringCloudUserId(userId),
          local_user_id: userId,
          title: String(row.title ?? "").slice(0, 200),
          last_device_id: String(row.device_id ?? "").slice(0, 120),
          message_count: cloudMessages.length,
          updated_at: new Date(Number(row.updated_at ?? now())).toISOString(),
        },
      },
    );
    const conversationUuid = Array.isArray(conv) ? conv[0]?.id : undefined;
    if (!conversationUuid) return false;
    const rows = cloudMessages.map((m, index) => ({
      conversation_id: conversationUuid,
      message_id: String(m.id ?? `m${index}`),
      role: String(m.role ?? "user").slice(0, 20),
      content: String(m.content ?? m.text ?? ""),
      metadata: { at: Number(m.at ?? 0), source: "ring" },
      seq: index,
      created_at: new Date(Number(m.at ?? row.updated_at ?? now())).toISOString(),
    }));
    if (rows.length) {
      await sbRest("slash_messages", "?on_conflict=conversation_id,message_id", {
        method: "POST",
        prefer: "resolution=merge-duplicates,return=minimal",
        body: rows,
      });
    }
    return true;
  } catch (e) {
    warnOnce("threads", `thread mirror unavailable (run supabase/slash-cloud.sql?): ${String((e as Error)?.message ?? e).slice(0, 160)}`);
    return false;
  }
}

// Serialize upserts by id so a slow planning write cannot overwrite a receipt.
// Leave a dirty revision for the next sweep on failure or process restart.
db.exec(`CREATE TABLE IF NOT EXISTS slash_cloud_outbox (
  kind TEXT NOT NULL, user_id TEXT NOT NULL, row_id TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1, retry_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(kind,user_id,row_id)
)`);
type Kind = "task" | "notification" | "thread";
const pending = new Map<string, Promise<boolean>>();
function enqueue(kind: Kind, userId: string, id: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return Promise.resolve(false);
  db.prepare(`INSERT INTO slash_cloud_outbox(kind,user_id,row_id) VALUES (?,?,?)
    ON CONFLICT(kind,user_id,row_id) DO UPDATE SET revision=revision+1,retry_at=0`).run(kind,userId,id);
  return flush(kind,userId,id);
}

function flush(kind: Kind, userId: string, id: string): Promise<boolean> {
  const key = JSON.stringify([kind,userId,id]);
  const active = pending.get(key);
  if (active) return active;
  const run = async (): Promise<boolean> => {
    const write = kind === "task" ? mirrorTask : kind === "thread" ? mirrorThread : mirrorNotification;
    for (;;) {
      const row = db.prepare("SELECT revision FROM slash_cloud_outbox WHERE kind=? AND user_id=? AND row_id=?")
        .get(kind,userId,id) as Row | undefined;
      if (!row) return true;
      if (!await write(userId,id)) {
        db.prepare("UPDATE slash_cloud_outbox SET retry_at=? WHERE kind=? AND user_id=? AND row_id=?")
          .run(now()+60_000,kind,userId,id);
        return false;
      }
      const removed = db.prepare("DELETE FROM slash_cloud_outbox WHERE kind=? AND user_id=? AND row_id=? AND revision=?")
        .run(kind,userId,id,Number(row.revision));
      if (removed.changes) return true;
    }
  };
  const promise = run().catch(() => false).finally(() => pending.delete(key));
  pending.set(key,promise);
  return promise;
}

export function repairCloudMirrors(): void {
  if (!isSupabaseConfigured()) return;
  const rows = db.prepare("SELECT * FROM slash_cloud_outbox WHERE retry_at<=? ORDER BY retry_at LIMIT 10").all(now()) as Row[];
  for (const row of rows) void flush(row.kind as Kind, String(row.user_id), String(row.row_id));
}

export const ringCloudMirrorTask = (userId: string, taskId: string) => enqueue("task", userId, taskId);
export const ringCloudMirrorNotification = (userId: string, id: string) => enqueue("notification", userId, id);
export const ringCloudMirrorThread = (userId: string, id: string) => enqueue("thread", userId, id);

function cloudTaskToLocal(row: CloudTaskRow): Row {
  return {
    task_id: String(row.task_id),
    user_id: String(row.local_user_id ?? ""),
    origin_device: String(row.origin_device ?? ""),
    exec_device: row.exec_device ?? null,
    destination: String(row.destination ?? "cloud"),
    title: String(row.title ?? ""),
    status: String(row.status ?? "queued"),
    steps_json: JSON.stringify(row.steps ?? []),
    progress_json: JSON.stringify(row.progress ?? {}),
    result_summary: String(row.result_summary ?? ""),
    error: String(row.error ?? ""),
    files_json: JSON.stringify(row.files ?? []),
    created_at: Date.parse(String(row.created_at ?? "")) || now(),
    updated_at: Date.parse(String(row.updated_at ?? "")) || now(),
  } as unknown as Row;
}

/** Read tasks from Supabase updated after `sinceMs` for one account. */
export async function ringCloudPullTasks(localUserId: string, sinceMs: number): Promise<Row[]> {
  if (!isSupabaseConfigured()) return [];
  try {
    const since = new Date(Math.max(0, sinceMs)).toISOString();
    const order = sinceMs === 0 ? "desc" : "asc";
    const rows = await sbRest<CloudTaskRow[]>(
      "slash_tasks",
      `?local_user_id=eq.${encodeURIComponent(localUserId)}&updated_at=gt.${encodeURIComponent(since)}&order=updated_at.${order}&limit=100`,
    );
    return (rows ?? []).map(cloudTaskToLocal);
  } catch (e) {
    warnOnce("tasks-pull", `task pull unavailable: ${String((e as Error)?.message ?? e).slice(0, 160)}`);
    return [];
  }
}

/** Read a single task from Supabase (for cross-device lookups). */
export async function ringCloudGetTask(localUserId: string, taskId: string): Promise<Row | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const rows = await sbRest<CloudTaskRow[]>(
      "slash_tasks",
      `?task_id=eq.${encodeURIComponent(taskId)}&local_user_id=eq.${encodeURIComponent(localUserId)}&limit=1`,
    );
    const row = Array.isArray(rows) ? rows[0] : undefined;
    return row ? cloudTaskToLocal(row) : null;
  } catch {
    return null;
  }
}

/** Read notifications from Supabase created after `sinceMs` for one account. */
export async function ringCloudPullNotifications(localUserId: string, sinceMs: number): Promise<Row[]> {
  if (!isSupabaseConfigured()) return [];
  try {
    const since = new Date(Math.max(0, sinceMs)).toISOString();
    const rows = await sbRest<CloudNotificationRow[]>(
      "slash_notifications",
      `?local_user_id=eq.${encodeURIComponent(localUserId)}&or=(created_at.gt.${encodeURIComponent(since)},read_at.gt.${encodeURIComponent(since)})&order=created_at.asc&limit=100`,
    );
    return (rows ?? []).map(
      (r) =>
        ({
          id: String(r.id),
          user_id: String(r.local_user_id ?? ""),
          kind: String(r.kind ?? ""),
          title: String(r.title ?? ""),
          body: String(r.body ?? ""),
          task_id: String(r.task_id ?? ""),
          device_id: String(r.device_id ?? ""),
          read_at: r.read_at ? Date.parse(r.read_at) || now() : 0,
          created_at: Date.parse(String(r.created_at ?? "")) || now(),
        }) as unknown as Row,
    );
  } catch (e) {
    warnOnce("notifications-pull", `notification pull unavailable: ${String((e as Error)?.message ?? e).slice(0, 160)}`);
    return [];
  }
}

/** Best-effort check that the cloud tables exist (for /ring/health). */
export async function ringCloudTablesReady(): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    await sbRest("slash_tasks", "?select=task_id&limit=1");
    return true;
  } catch {
    return false;
  }
}
