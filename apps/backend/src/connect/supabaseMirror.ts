/**
 * Supabase mirror for the Connect broker.
 *
 * The broker's operational store remains the local SQLite vault (encrypted
 * at rest, works offline). This module mirrors connections, credential
 * ciphertext, audit rows and webhook events into Supabase Postgres
 * (`supabase/connect-schema.sql`) so every user's Connect state is also
 * visible centrally — and therefore in the Master Panel, which reads the
 * same Supabase project.
 *
 * Rules:
 * - Best-effort only: a missing table or unreachable project logs one
 *   warning per table per process and never fails the broker request.
 * - Ciphertext only: *_enc columns are copied verbatim; plaintext tokens
 *   never touch Supabase REST calls from here.
 * - Deterministic UUIDs: broker connection ids (`conn-…`) map to stable
 *   Supabase UUIDs via sha256, so upserts are idempotent across restarts.
 * - Disable with CONNECT_SUPABASE_MIRROR=0.
 */
import { createHash } from "node:crypto";
import { db, type Row } from "../db.js";
import { isSupabaseConfigured, sbRest, supabaseUserIdByEmail } from "../supabase.js";

const warned = new Set<string>();

function mirrorEnabled(): boolean {
  return isSupabaseConfigured() && String(process.env.CONNECT_SUPABASE_MIRROR ?? "1") !== "0";
}

function warnOnce(table: string, err: unknown): void {
  if (warned.has(table)) return;
  warned.add(table);
  const msg = err instanceof Error ? err.message : String(err);
  console.warn(`[connect-mirror] ${table} mirroring unavailable (run supabase/connect-schema.sql?): ${msg.slice(0, 200)}`);
}

export function deterministicUuid(key: string): string {
  const h = createHash("sha256").update(key).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Canonical broker user ids: local `usr_…`, `supa:<uuid>`, or a bare uuid.
 * Resolve to the Supabase auth uuid when one is knowable. */
export async function resolveSupabaseUserId(userId: string, email?: string): Promise<string | null> {
  if (UUID_RE.test(userId)) return userId;
  if (userId.startsWith("supa:")) {
    const rest = userId.slice(5);
    return UUID_RE.test(rest) ? rest : null;
  }
  let em = email ?? "";
  if (!em) {
    try {
      const row = db.prepare("SELECT email FROM users WHERE id = ?").get(userId) as Row | undefined;
      em = row ? String(row.email ?? "") : "";
    } catch {
      /* table shape varies by deployment */
    }
  }
  if (em) {
    const id = await supabaseUserIdByEmail(em).catch(() => null);
    if (id) return id;
  }
  return null;
}

export async function mirrorConnectionById(connectionId: string): Promise<void> {
  if (!mirrorEnabled()) return;
  try {
    const conn = db.prepare("SELECT * FROM connect_connections WHERE id = ?").get(connectionId) as Row | undefined;
    if (!conn) return;
    const userUuid = await resolveSupabaseUserId(String(conn.user_id));
    if (!userUuid) return;
    const supaId = deterministicUuid(connectionId);
    const scopes = String(conn.scopes ?? "")
      .split(/[\s,]+/)
      .filter(Boolean);
    await sbRest("connect_connections", "?on_conflict=id", {
      method: "POST",
      prefer: "resolution=merge-duplicates,return=minimal",
      body: {
        id: supaId,
        user_id: userUuid,
        provider: String(conn.provider),
        account_id: String(conn.account_id ?? ""),
        account_label: String(conn.account_label ?? ""),
        mode: String(conn.mode ?? "managed"),
        status: String(conn.status ?? "connected"),
        scopes,
        metadata: {},
        last_verified_at: typeof conn.last_verified_at === "number" ? new Date(conn.last_verified_at).toISOString() : null,
        updated_at: new Date().toISOString(),
      },
    });
    await sbRest("connect_oauth_credentials", "?on_conflict=connection_id", {
      method: "POST",
      prefer: "resolution=merge-duplicates,return=minimal",
      body: {
        connection_id: supaId,
        access_enc: conn.access_enc ?? null,
        refresh_enc: conn.refresh_enc ?? null,
        client_id_enc: conn.client_id_enc ?? null,
        client_secret_enc: conn.client_secret_enc ?? null,
        webhook_secret_enc: conn.webhook_secret_enc ?? null,
        expires_at: typeof conn.expires_at === "number" ? new Date(conn.expires_at).toISOString() : null,
        updated_at: new Date().toISOString(),
      },
    });
  } catch (e) {
    warnOnce("connections", e);
  }
}

export async function mirrorConnectionDelete(connectionId: string): Promise<void> {
  if (!mirrorEnabled()) return;
  try {
    const supaId = deterministicUuid(connectionId);
    await sbRest("connect_connections", `?id=eq.${supaId}`, { method: "DELETE" });
  } catch (e) {
    warnOnce("connections-delete", e);
  }
}

export async function mirrorAudit(args: {
  userId: string | null;
  provider: string;
  connectionId: string;
  event: string;
  detail?: string;
}): Promise<void> {
  if (!mirrorEnabled()) return;
  try {
    const userUuid = args.userId ? await resolveSupabaseUserId(args.userId) : null;
    await sbRest("connect_audit_logs", "", {
      method: "POST",
      prefer: "return=minimal",
      body: {
        user_id: userUuid,
        provider: args.provider,
        connection_id: args.connectionId ? deterministicUuid(args.connectionId) : null,
        event: args.event,
        detail: (args.detail ?? "").slice(0, 500),
      },
    });
  } catch (e) {
    warnOnce("audit", e);
  }
}

export async function mirrorExecutedLog(args: {
  userId: string;
  provider: string;
  actionId: string;
  statusCode: number;
  errorKind: string;
  latencyMs: number;
}): Promise<void> {
  if (!mirrorEnabled()) return;
  try {
    const userUuid = await resolveSupabaseUserId(args.userId);
    await sbRest("connect_execution_logs", "", {
      method: "POST",
      prefer: "return=minimal",
      body: {
        user_id: userUuid,
        provider: args.provider,
        action_id: args.actionId,
        status_code: args.statusCode,
        normalized_error: args.errorKind,
        latency_ms: args.latencyMs,
      },
    });
  } catch (e) {
    warnOnce("execution-logs", e);
  }
}

export async function mirrorEvent(args: {
  userId: string;
  provider: string;
  connectionId: string;
  eventType: string;
  providerEventId: string;
  payloadRaw: string;
  signatureOk: boolean;
}): Promise<void> {
  if (!mirrorEnabled()) return;
  try {
    const userUuid = await resolveSupabaseUserId(args.userId);
    if (!userUuid) return;
    let payload: unknown;
    try {
      payload = JSON.parse(args.payloadRaw);
    } catch {
      payload = { raw: args.payloadRaw.slice(0, 4096) };
    }
    await sbRest("connect_events", "", {
      method: "POST",
      prefer: "return=minimal",
      body: {
        user_id: userUuid,
        connection_id: deterministicUuid(args.connectionId),
        provider: args.provider,
        event_type: args.eventType,
        provider_event_id: args.providerEventId,
        payload,
        signature_ok: args.signatureOk,
      },
    });
  } catch (e) {
    warnOnce("events", e);
  }
}
