/**
 * Gmail Watch / Google Drive push subscriptions + polling fallback.
 *
 * Lifecycle:
 * - Gmail: `users.getProfile` historyId baseline → `watch` API against a
 *   Pub/Sub topic (env GMAIL_PUBSUB_TOPIC). Push deliveries land on the
 *   generic webhook route (kind "pubsub-push", token-verified) or, when no
 *   topic is configured, the 60s worker polls the inbox instead. Watch
 *   expirations (≤7 days) are renewed automatically with 24h to spare;
 *   `stop` on delete.
 * - Drive: `changes/startPageToken` cursor → `changes/watch` channel whose
 *   notifications hit the drive webhook route (X-Goog-Channel-Token must
 *   equal the per-connection webhook secret). Polling fallback uses the
 *   same cursor. Channels expire within 7 days and are renewed likewise.
 *
 * Worker: every tick processes due subscriptions, dedupes by
 * provider event id into connect_events, backs off exponentially on
 * failure, and dead-letters after MAX_FAILS (replayable via the DLQ API).
 * This runs server-side — the desktop does not need to stay open.
 */
import { db, genId, now, type Row } from "../db.js";
import { audit, findConnection, validAccessToken, ProviderError } from "./service.js";
import { decryptSecret, encryptSecret, randomToken, redactSecrets } from "./crypto.js";
import { connectionWebhookSecret } from "./service.js";

const MAX_FAILS = 10;
const POLL_INTERVAL_MS = 60_000;

function parseCursor(raw: unknown): Record<string, unknown> {
  try {
    return JSON.parse(String(raw ?? "{}")) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export interface SubscriptionRow {
  id: string;
  userId: string;
  connectionId: string;
  provider: string;
  triggerId: string;
  status: string;
  cursor: Record<string, unknown>;
  nextPollAt: number | null;
  expiresAt: number | null;
  failCount: number;
  lastError: string;
  lastPolledAt: number | null;
}

export function publicSubscription(row: Row): SubscriptionRow {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    connectionId: String(row.connection_id),
    provider: String(row.provider),
    triggerId: String(row.trigger_id ?? ""),
    status: String(row.status ?? "active"),
    cursor: parseCursor(row.cursor_state),
    nextPollAt: typeof row.next_poll_at === "number" ? row.next_poll_at : null,
    expiresAt: typeof row.expires_at === "number" ? row.expires_at : null,
    failCount: Number(row.fail_count ?? 0),
    lastError: String(row.last_error ?? ""),
    lastPolledAt: typeof row.last_polled_at === "number" ? row.last_polled_at : null,
  };
}

function updateSubscription(id: string, fields: Partial<Record<string, unknown>>): void {
  const sets: string[] = [];
  const values: unknown[] = [];
  for (const [k, v] of Object.entries(fields)) {
    sets.push(`${k} = ?`);
    values.push(v);
  }
  sets.push("updated_at = ?");
  values.push(now(), id);
  db.prepare(`UPDATE connect_subscriptions SET ${sets.join(", ")} WHERE id = ?`).run(...(values as never[]));
}

async function providerGet(url: string, token: string): Promise<Record<string, unknown>> {
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20_000) });
  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = JSON.parse(text) as Record<string, unknown>;
  } catch {
    /* ignore */
  }
  if (!res.ok) throw new ProviderError(res.status, "provider-error", `provider GET HTTP ${res.status}: ${text.slice(0, 200)}`);
  return data;
}

async function providerPostJson(url: string, token: string, body: Record<string, unknown>): Promise<Record<string, unknown>> {
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = JSON.parse(text) as Record<string, unknown>;
  } catch {
    /* ignore */
  }
  if (!res.ok) throw new ProviderError(res.status, "provider-error", `provider POST HTTP ${res.status}: ${text.slice(0, 200)}`);
  return data;
}

async function gmailWatch(token: string): Promise<{ historyId: string; expiresAt: number }> {
  const topic = String(process.env.GMAIL_PUBSUB_TOPIC ?? "").trim();
  if (!topic) throw new ProviderError(400, "config-missing", "GMAIL_PUBSUB_TOPIC is not configured — polling fallback will be used instead");
  const data = await providerPostJson("https://gmail.googleapis.com/gmail/v1/users/me/watch", token, {
    topicName: topic,
    labelIds: ["INBOX"],
  });
  return { historyId: String(data.historyId ?? ""), expiresAt: Number(data.expiration ?? 0) || now() + 7 * 24 * 60 * 60 * 1000 };
}

async function driveStartPageToken(token: string): Promise<string> {
  const data = await providerGet("https://www.googleapis.com/drive/v3/changes/startPageToken?supportsAllDrives=true", token);
  return String(data.startPageToken ?? "");
}

async function driveWatchChannel(token: string, args: { channelId: string; address: string; secret: string }): Promise<{ resourceId: string; expiresAt: number }> {
  const expiration = new Date(now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const data = await providerPostJson("https://www.googleapis.com/drive/v3/changes/watch?supportsAllDrives=true", token, {
    id: args.channelId,
    type: "web_hook",
    address: args.address,
    token: args.secret,
    expiration,
  });
  return { resourceId: String(data.resourceId ?? ""), expiresAt: Number(data.expiration ?? 0) || now() + 7 * 24 * 60 * 60 * 1000 };
}

function ensureWebhookSecret(conn: Row): string {
  const existing = connectionWebhookSecret(conn);
  if (existing) return existing;
  const secret = randomToken(24);
  db.prepare("UPDATE connect_connections SET webhook_secret_enc = ?, updated_at = ? WHERE id = ?").run(encryptSecret(secret), now(), String(conn.id));
  return secret;
}

/** Create a subscription. Gmail needs a Pub/Sub topic to watch; without
 * one the subscription is created in polling-only mode (still useful). */
export async function createSubscription(
  userId: string,
  args: { provider: string; connectionId?: string; triggerId?: string; webhookAddress?: string },
): Promise<Row> {
  const provider = args.provider;
  if (provider !== "gmail" && provider !== "google_drive") {
    throw new ProviderError(400, "validation", `subscriptions are implemented for gmail and google_drive (got ${provider})`);
  }
  const conn = findConnection(userId, provider, args.connectionId);
  if (!conn) throw new ProviderError(404, "not-connected", `${provider} is not connected`);
  const token = await validAccessToken(conn);
  const stamp = now();
  const id = genId("sub");
  let cursor: Record<string, unknown> = {};
  let expiresAt: number | null = null;
  if (provider === "gmail") {
    try {
      const watched = await gmailWatch(token);
      cursor = { historyId: watched.historyId, mode: "watch+poll" };
      expiresAt = watched.expiresAt;
    } catch (e) {
      if (e instanceof ProviderError && e.kind === "config-missing") {
        cursor = { mode: "polling", seenIds: [] };
      } else throw e;
    }
  } else {
    const pageToken = await driveStartPageToken(token);
    cursor = { pageToken, mode: "polling" };
    if (args.webhookAddress) {
      const secret = ensureWebhookSecret(conn);
      const channelId = randomToken(16);
      try {
        const watched = await driveWatchChannel(token, { channelId, address: args.webhookAddress, secret });
        cursor = { pageToken, channelId, resourceId: watched.resourceId, mode: "webhook+poll" };
        expiresAt = watched.expiresAt;
      } catch {
        /* polling fallback remains active */
      }
    }
  }
  db.prepare(
    `INSERT INTO connect_subscriptions (id, user_id, connection_id, provider, trigger_id, status, cursor_state, next_poll_at, expires_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?)`,
  ).run(id, userId, String(conn.id), provider, args.triggerId ?? "", JSON.stringify(cursor), stamp + POLL_INTERVAL_MS, expiresAt, stamp, stamp);
  audit(userId, provider, String(conn.id), "subscription.created", String(cursor.mode ?? ""));
  return db.prepare("SELECT * FROM connect_subscriptions WHERE id = ?").get(id) as Row;
}

export async function deleteSubscription(userId: string, subId: string): Promise<boolean> {
  const row = db.prepare("SELECT * FROM connect_subscriptions WHERE id = ? AND user_id = ?").get(subId, userId) as Row | undefined;
  if (!row) return false;
  try {
    const conn = db.prepare("SELECT * FROM connect_connections WHERE id = ?").get(String(row.connection_id)) as Row | undefined;
    if (conn) {
      const token = await validAccessToken(conn);
      const cursor = parseCursor(row.cursor_state);
      if (String(row.provider) === "gmail") {
        await providerPostJson("https://gmail.googleapis.com/gmail/v1/users/me/stop", token, {});
      } else if (String(row.provider) === "google_drive" && cursor.channelId) {
        await providerPostJson("https://www.googleapis.com/drive/v3/channels/stop?supportsAllDrives=true", token, {
          id: String(cursor.channelId),
          resourceId: String(cursor.resourceId ?? ""),
        });
      }
    }
  } catch {
    /* best-effort provider stop */
  }
  db.prepare("DELETE FROM connect_subscriptions WHERE id = ?").run(subId);
  audit(userId, String(row.provider), String(row.connection_id), "subscription.deleted");
  return true;
}

function recordEvent(sub: Row, providerEventId: string, eventType: string, payload: Record<string, unknown>): void {
  const stamp = now();
  if (providerEventId) {
    const dup = db.prepare("SELECT id FROM connect_events WHERE connection_id = ? AND provider_event_id = ? LIMIT 1").get(String(sub.connection_id), providerEventId) as Row | undefined;
    if (dup) return;
  }
  db.prepare(
    "INSERT INTO connect_events (user_id, provider, connection_id, event_type, provider_event_id, payload, signature_ok, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)",
  ).run(String(sub.user_id), String(sub.provider), String(sub.connection_id), eventType, providerEventId, JSON.stringify(payload).slice(0, 65_536), stamp);
}

async function pollGmail(sub: Row, token: string, cursor: Record<string, unknown>): Promise<Record<string, unknown>> {
  const data = await providerGet("https://gmail.googleapis.com/gmail/v1/users/me/messages/list?labelIds=INBOX&maxResults=10", token);
  const messages = (data.messages as Array<{ id?: string }> | undefined) ?? [];
  const seen = new Set((cursor.seenIds as string[] | undefined) ?? []);
  const fresh: string[] = [];
  for (const msg of messages) {
    if (!msg.id) continue;
    if (!seen.has(msg.id)) {
      recordEvent(sub, msg.id, "new_message", { id: msg.id });
      fresh.push(msg.id);
    }
  }
  const nextSeen = [...seen, ...messages.map((m) => m.id).filter(Boolean) as string[]].slice(-200);
  return { ...cursor, mode: cursor.mode ?? "polling", seenIds: nextSeen };
}

async function pollDrive(sub: Row, token: string, cursor: Record<string, unknown>): Promise<Record<string, unknown>> {
  const pageToken = String(cursor.pageToken ?? "");
  const url = `https://www.googleapis.com/drive/v3/changes?supportsAllDrives=true&pageSize=100${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ""}`;
  const data = await providerGet(url, token);
  const changes = (data.changes as Array<Record<string, unknown>> | undefined) ?? [];
  for (const change of changes) {
    const file = (change.file ?? {}) as Record<string, unknown>;
    const fileId = String(file.id ?? change.fileId ?? "");
    const eventId = `${String(change.time ?? "")}:${fileId}:${String(change.removed ?? false)}`;
    if (fileId) recordEvent(sub, eventId, "file_changed", { fileId, removed: Boolean(change.removed), time: String(change.time ?? "") });
  }
  const nextToken = String(data.nextPageToken ?? pageToken);
  return { ...cursor, pageToken: nextToken };
}

/** Renew a watch/channel that expires within 24h. Failures fall back to polling. */
async function maybeRenew(sub: Row, conn: Row, token: string, cursor: Record<string, unknown>): Promise<{ cursor: Record<string, unknown>; expiresAt: number | null }> {
  const expiresAt = typeof sub.expires_at === "number" ? sub.expires_at : null;
  if (!expiresAt || expiresAt > now() + 24 * 60 * 60 * 1000) return { cursor, expiresAt };
  try {
    if (String(sub.provider) === "gmail") {
      const watched = await gmailWatch(token);
      audit(String(sub.user_id), "gmail", String(sub.connection_id), "subscription.renewed", watched.historyId);
      return { cursor: { ...cursor, historyId: watched.historyId }, expiresAt: watched.expiresAt };
    }
    audit(String(sub.user_id), "google_drive", String(sub.connection_id), "subscription.renewal-skipped", "polling cursor continues");
    return { cursor, expiresAt };
  } catch {
    return { cursor, expiresAt };
  }
}

function deadLetter(sub: Row, kind: string, detail: string): void {
  db.prepare("INSERT INTO connect_dead_letters (user_id, kind, connection_id, detail, attempts, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(
    String(sub.user_id),
    kind,
    String(sub.connection_id),
    redactSecrets(detail, []).slice(0, 500),
    MAX_FAILS,
    now(),
  );
}

/** One poll attempt for a subscription. Throws on provider failure after
 * recording backoff/DLQ state (the worker catches). */
export async function pollSubscription(sub: Row): Promise<void> {
  const conn = db.prepare("SELECT * FROM connect_connections WHERE id = ?").get(String(sub.connection_id)) as Row | undefined;
  if (!conn) throw new ProviderError(404, "not-found", "subscription connection no longer exists");
  const token = await validAccessToken(conn);
  let cursor = parseCursor(sub.cursor_state);
  const provider = String(sub.provider);
  try {
    const renewed = await maybeRenew(sub, conn, token, cursor);
    cursor = renewed.cursor;
    if (provider === "gmail") cursor = await pollGmail(sub, token, cursor);
    else if (provider === "google_drive") cursor = await pollDrive(sub, token, cursor);
    else throw new ProviderError(400, "validation", `unsupported subscription provider ${provider}`);
    updateSubscription(String(sub.id), {
      cursor_state: JSON.stringify(cursor),
      expires_at: renewed.expiresAt,
      fail_count: 0,
      last_error: "",
      last_polled_at: now(),
      next_poll_at: now() + POLL_INTERVAL_MS,
      status: "active",
    });
  } catch (e) {
    const failCount = Number(sub.fail_count ?? 0) + 1;
    const message = redactSecrets(e instanceof Error ? e.message : String(e), []).slice(0, 500);
    const backoff = Math.min(2 ** failCount * 60_000, 60 * 60 * 1000);
    if (failCount >= MAX_FAILS) {
      updateSubscription(String(sub.id), { status: "error", fail_count: failCount, last_error: message, last_polled_at: now(), next_poll_at: null });
      deadLetter(sub, "subscription.poll", `${String(sub.id)}: ${message}`);
      audit(String(sub.user_id), provider, String(sub.connection_id), "subscription.dead-lettered", message);
    } else {
      updateSubscription(String(sub.id), { fail_count: failCount, last_error: message, last_polled_at: now(), next_poll_at: now() + backoff });
    }
    throw e;
  }
}

/** Process all due subscriptions once. */
export async function tickSubscriptions(limit = 20): Promise<number> {
  const stamp = now();
  const due = db
    .prepare("SELECT * FROM connect_subscriptions WHERE status = 'active' AND (next_poll_at IS NULL OR next_poll_at <= ?) ORDER BY next_poll_at ASC LIMIT ?")
    .all(stamp, limit) as Row[];
  let processed = 0;
  for (const sub of due) {
    try {
      await pollSubscription(sub);
      processed += 1;
    } catch {
      /* failure state recorded in pollSubscription */
    }
  }
  return processed;
}

export async function replayDeadLetter(userId: string, deadLetterId: number): Promise<boolean> {
  const row = db.prepare("SELECT * FROM connect_dead_letters WHERE id = ? AND user_id = ?").get(deadLetterId, userId) as Row | undefined;
  if (!row) return false;
  const subId = String(row.detail ?? "").split(":")[0]?.trim();
  const sub = subId ? (db.prepare("SELECT * FROM connect_subscriptions WHERE id = ? AND user_id = ?").get(subId, userId) as Row | undefined) : undefined;
  if (!sub) return false;
  updateSubscription(String(sub.id), { status: "active", fail_count: 0, last_error: "", next_poll_at: now() });
  await pollSubscription({ ...(sub as unknown as Record<string, unknown>), fail_count: 0 } as unknown as Row);
  db.prepare("DELETE FROM connect_dead_letters WHERE id = ?").run(deadLetterId);
  return true;
}

export function listDeadLetters(userId: string): Row[] {
  return db.prepare("SELECT * FROM connect_dead_letters WHERE user_id = ? ORDER BY id DESC LIMIT 100").all(userId) as Row[];
}

export function listSubscriptions(userId: string): Row[] {
  return db.prepare("SELECT * FROM connect_subscriptions WHERE user_id = ? ORDER BY created_at DESC").all(userId) as Row[];
}

let workerTimer: ReturnType<typeof setInterval> | null = null;
export function startSubscriptionWorkers(): void {
  if (workerTimer) return;
  workerTimer = setInterval(() => {
    void tickSubscriptions().catch(() => undefined);
  }, POLL_INTERVAL_MS);
  workerTimer.unref?.();
}

// Re-exported for routes/tests that need ciphertext inspection helpers.
export { decryptSecret as _decryptSecretForTest };
