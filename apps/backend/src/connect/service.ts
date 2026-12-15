/**
 * Connect broker service — token lifecycle over the encrypted vault.
 *
 * Responsibilities: code exchange, refresh (with per-connection locking so
 * concurrent refreshes never race token rotation), revocation, profile
 * verification, connection CRUD and the audit trail. HTTP lives in
 * routes.ts; this module is transport-agnostic and unit-testable with a
 * stubbed global fetch.
 */
import { db, genId, now, type Row } from "../db.js";
import { decryptSecret, encryptSecret, redactSecrets } from "./crypto.js";
import { getProvider, managedClientCreds, type ConnectProviderDef } from "./providers.js";
import { mirrorAudit, mirrorConnectionById, mirrorConnectionDelete } from "./supabaseMirror.js";

export class ProviderError extends Error {
  readonly status: number;
  readonly kind: string;
  constructor(status: number, kind: string, message: string) {
    super(message);
    this.name = "ProviderError";
    this.status = status;
    this.kind = kind;
  }
}

export interface TokenResult {
  accessToken: string;
  refreshToken?: string;
  expiresInSec?: number;
  scope?: string;
}

export interface ConnectionClientCreds {
  clientId: string;
  clientSecret: string;
}

function credsFor(conn: Row): ConnectionClientCreds {
  if (conn.mode === "byo") {
    return {
      clientId: conn.client_id_enc ? safeDecrypt(String(conn.client_id_enc)) : "",
      clientSecret: conn.client_secret_enc ? safeDecrypt(String(conn.client_secret_enc)) : "",
    };
  }
  return managedClientCreds(String(conn.provider));
}

function safeDecrypt(enc: string): string {
  try {
    return decryptSecret(enc);
  } catch {
    return "";
  }
}

export function audit(userId: string | null, provider: string, connectionId: string, event: string, detail = ""): void {
  try {
    db.prepare(
      "INSERT INTO connect_audit (user_id, provider, connection_id, event, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(userId, provider, connectionId, event, detail.slice(0, 500), now());
    void mirrorAudit({ userId, provider, connectionId, event, detail: detail.slice(0, 500) });
  } catch {
    /* audit must never break the broker flow */
  }
}

async function tokenPost(
  provider: ConnectProviderDef,
  fields: Record<string, string>,
  creds: ConnectionClientCreds,
  secrets: string[],
): Promise<TokenResult> {
  if (!provider.tokenUrl) throw new ProviderError(400, "no-oauth", `${provider.id} does not offer OAuth`);
  const headers: Record<string, string> = { Accept: "application/json" };
  let body: string;
  if (provider.tokenAuth === "basic") {
    const basic = Buffer.from(`${creds.clientId}:${creds.clientSecret}`).toString("base64");
    headers.Authorization = `Basic ${basic}`;
    headers["Content-Type"] = "application/x-www-form-urlencoded";
    body = new URLSearchParams(fields).toString();
  } else if (provider.tokenAuth === "json-accept") {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify({ ...fields, client_id: creds.clientId, client_secret: creds.clientSecret });
  } else {
    headers["Content-Type"] = "application/x-www-form-urlencoded";
    const form: Record<string, string> = { ...fields, client_id: creds.clientId };
    if (creds.clientSecret) form.client_secret = creds.clientSecret;
    body = new URLSearchParams(form).toString();
  }
  let res: Response;
  try {
    res = await fetch(provider.tokenUrl, { method: "POST", headers, body, signal: AbortSignal.timeout(15_000) });
  } catch (e) {
    throw new ProviderError(502, "network", redactSecrets(`token request failed: ${String(e)}`, secrets));
  }
  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = JSON.parse(text) as Record<string, unknown>;
  } catch {
    /* non-JSON error body */
  }
  if (!res.ok) {
    const raw = String(data.error_description ?? data.error ?? data.message ?? text).slice(0, 300);
    const errCode = String(data.error ?? "");
    const kind = errCode.includes("invalid_grant") ? "invalid-grant" : res.status === 401 || res.status === 400 ? "bad-credentials" : "provider-error";
    throw new ProviderError(res.status, kind, redactSecrets(`token endpoint HTTP ${res.status}: ${raw}`, [...secrets, creds.clientSecret]));
  }
  const accessToken = String(data.access_token ?? "");
  if (!accessToken) throw new ProviderError(502, "bad-response", "token response carried no access_token");
  return {
    accessToken,
    refreshToken: data.refresh_token ? String(data.refresh_token) : undefined,
    expiresInSec: typeof data.expires_in === "number" ? data.expires_in : undefined,
    scope: data.scope ? String(data.scope) : undefined,
  };
}

export async function exchangeCode(
  provider: ConnectProviderDef,
  args: { code: string; redirectUri: string; codeVerifier?: string },
  creds: ConnectionClientCreds,
): Promise<TokenResult> {
  const fields: Record<string, string> = {
    grant_type: "authorization_code",
    code: args.code,
    redirect_uri: args.redirectUri,
  };
  if (provider.pkce && args.codeVerifier) fields.code_verifier = args.codeVerifier;
  return tokenPost(provider, fields, creds, [args.code]);
}

export async function refreshWithCreds(
  provider: ConnectProviderDef,
  refreshToken: string,
  creds: ConnectionClientCreds,
): Promise<TokenResult> {
  return tokenPost(provider, { grant_type: "refresh_token", refresh_token: refreshToken }, creds, [refreshToken]);
}

export async function revokeToken(provider: ConnectProviderDef, token: string, creds: ConnectionClientCreds): Promise<void> {
  if (!provider.revokeUrl) return;
  try {
    const headers: Record<string, string> = { "Content-Type": "application/x-www-form-urlencoded" };
    const form: Record<string, string> = { token };
    if (provider.tokenAuth === "basic") {
      headers.Authorization = `Basic ${Buffer.from(`${creds.clientId}:${creds.clientSecret}`).toString("base64")}`;
    } else if (provider.tokenUrl) {
      form.client_id = creds.clientId;
      if (creds.clientSecret) form.client_secret = creds.clientSecret;
    }
    await fetch(provider.revokeUrl, { method: "POST", headers, body: new URLSearchParams(form).toString(), signal: AbortSignal.timeout(10_000) });
  } catch {
    /* best-effort: local deletion proceeds regardless */
  }
}

function dig(obj: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((acc, key) => {
    if (acc && typeof acc === "object" && key in (acc as Record<string, unknown>)) {
      return (acc as Record<string, unknown>)[key];
    }
    return undefined;
  }, obj);
}

/** Fetch the upstream account identity for a connection (best-effort). */
export async function fetchProfile(
  provider: ConnectProviderDef,
  accessToken: string,
): Promise<{ accountId: string; label: string }> {
  if (!provider.profile) return { accountId: "default", label: "" };
  const spec = provider.profile;
  const headers: Record<string, string> = { Authorization: `Bearer ${accessToken}`, Accept: "application/json" };
  let body: string | undefined;
  if (spec.method === "POST") {
    if (provider.id === "slack") {
      headers["Content-Type"] = "application/x-www-form-urlencoded";
      body = new URLSearchParams({ token: accessToken }).toString();
    } else if (provider.id === "linear") {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify({ query: "{ viewer { id email name } }" });
    }
  }
  const res = await fetch(spec.url, { method: spec.method ?? "GET", headers, body, signal: AbortSignal.timeout(15_000) });
  const text = await res.text();
  const data = JSON.parse(text) as Record<string, unknown>;
  if (!res.ok) {
    throw new ProviderError(res.status, "profile-failed", redactSecrets(`profile HTTP ${res.status}: ${text.slice(0, 200)}`, [accessToken]));
  }
  const accountId = String(dig(data, spec.accountIdPath) ?? "default");
  let label = "";
  for (const p of spec.labelPaths) {
    const v = dig(data, p);
    if (typeof v === "string" && v.trim()) {
      label = v.trim();
      break;
    }
  }
  return { accountId, label };
}

const refreshLocks = new Map<string, Promise<string>>();

/** Current valid access token for a connection, refreshing first when the
 * stored token is expired (or within 60s of it). Rotated refresh tokens are
 * written back in the same UPDATE. Concurrent callers share one refresh. */
export function validAccessToken(connection: Row): Promise<string> {
  const id = String(connection.id);
  const existing = refreshLocks.get(id);
  if (existing) return existing;
  const run = (async () => {
    const fresh = (await db.prepare("SELECT * FROM connect_connections WHERE id = ?").get(id)) as Row | undefined;
    if (!fresh) throw new ProviderError(404, "not-found", "connection not found");
    if (fresh.mode === "api_key" || fresh.mode === "bot_token" || fresh.mode === "pat" || fresh.mode === "basic") {
      const key = fresh.access_enc ? safeDecrypt(String(fresh.access_enc)) : "";
      if (!key) throw new ProviderError(401, "not-connected", "no credential stored for this connection");
      return key;
    }
    const expiresAt = typeof fresh.expires_at === "number" ? fresh.expires_at : 0;
    const access = fresh.access_enc ? safeDecrypt(String(fresh.access_enc)) : "";
    if (access && expiresAt > now() + 60_000) return access;
    const provider = getProvider(String(fresh.provider));
    if (!provider) throw new ProviderError(400, "unknown-provider", `unknown provider ${String(fresh.provider)}`);
    const refresh = fresh.refresh_enc ? safeDecrypt(String(fresh.refresh_enc)) : "";
    if (!refresh) {
      if (access) return access;
      throw new ProviderError(401, "not-connected", "connection has no usable token — reconnect it");
    }
    const creds = credsFor(fresh);
    let result: TokenResult;
    try {
      result = await refreshWithCreds(provider, refresh, creds);
    } catch (e) {
      if (e instanceof ProviderError && e.kind === "invalid-grant") {
        db.prepare("UPDATE connect_connections SET status = 'expired', updated_at = ? WHERE id = ?").run(now(), id);
        audit(String(fresh.user_id), String(fresh.provider), id, "token.expired", "refresh rejected (invalid_grant)");
      }
      throw e;
    }
    const newExpires = result.expiresInSec ? now() + result.expiresInSec * 1000 : null;
    db.prepare(
      "UPDATE connect_connections SET access_enc = ?, refresh_enc = COALESCE(?, refresh_enc), expires_at = ?, status = 'connected', last_refresh_at = ?, updated_at = ? WHERE id = ?",
    ).run(
      encryptSecret(result.accessToken),
      result.refreshToken ? encryptSecret(result.refreshToken) : null,
      newExpires,
      now(),
      now(),
      id,
    );
    audit(String(fresh.user_id), String(fresh.provider), id, "token.refreshed");
    void mirrorConnectionById(id);
    return result.accessToken;
  })();
  refreshLocks.set(id, run);
  run.then(
    () => refreshLocks.delete(id),
    () => refreshLocks.delete(id),
  );
  return run;
}

/** Force a refresh regardless of expiry (used by the refresh endpoint/tests). */
export async function forceRefresh(connection: Row): Promise<string> {
  const provider = getProvider(String(connection.provider));
  if (!provider?.refreshable) throw new ProviderError(400, "no-refresh", "this connection does not support refresh");
  const refresh = connection.refresh_enc ? safeDecrypt(String(connection.refresh_enc)) : "";
  if (!refresh) throw new ProviderError(401, "not-connected", "no refresh token stored");
  const result = await refreshWithCreds(provider, refresh, credsFor(connection));
  const newExpires = result.expiresInSec ? now() + result.expiresInSec * 1000 : null;
  db.prepare(
    "UPDATE connect_connections SET access_enc = ?, refresh_enc = COALESCE(?, refresh_enc), expires_at = ?, status = 'connected', last_refresh_at = ?, updated_at = ? WHERE id = ?",
  ).run(
    encryptSecret(result.accessToken),
    result.refreshToken ? encryptSecret(result.refreshToken) : null,
    newExpires,
    now(),
    now(),
    String(connection.id),
  );
  audit(String(connection.user_id), String(connection.provider), String(connection.id), "token.refreshed", "forced");
  void mirrorConnectionById(String(connection.id));
  return result.accessToken;
}

/** Upsert a connection after a successful OAuth exchange. Returns the row id. */
export function upsertConnection(args: {
  userId: string;
  provider: string;
  mode: string;
  accountId: string;
  accountLabel: string;
  tokens: TokenResult;
  creds?: ConnectionClientCreds;
  webhookSecret?: string;
}): string {
  const stamp = now();
  const existing = db
    .prepare("SELECT * FROM connect_connections WHERE user_id = ? AND provider = ? AND account_id = ?")
    .get(args.userId, args.provider, args.accountId) as Row | undefined;
  const expiresAt = args.tokens.expiresInSec ? stamp + args.tokens.expiresInSec * 1000 : null;
  if (existing) {
    db.prepare(
      `UPDATE connect_connections SET account_label = ?, mode = ?, status = 'connected', scopes = ?,
       access_enc = ?, refresh_enc = COALESCE(?, refresh_enc),
       client_id_enc = COALESCE(?, client_id_enc), client_secret_enc = COALESCE(?, client_secret_enc),
       webhook_secret_enc = COALESCE(?, webhook_secret_enc), expires_at = ?, last_verified_at = ?, updated_at = ?
       WHERE id = ?`,
    ).run(
      args.accountLabel,
      args.mode,
      args.tokens.scope ?? "",
      encryptSecret(args.tokens.accessToken),
      args.tokens.refreshToken ? encryptSecret(args.tokens.refreshToken) : null,
      args.creds?.clientId ? encryptSecret(args.creds.clientId) : null,
      args.creds?.clientSecret ? encryptSecret(args.creds.clientSecret) : null,
      args.webhookSecret ? encryptSecret(args.webhookSecret) : null,
      expiresAt,
      stamp,
      stamp,
      String(existing.id),
    );
    audit(args.userId, args.provider, String(existing.id), "oauth.connected", args.mode);
    return String(existing.id);
  }
  const id = genId("conn");
  db.prepare(
    `INSERT INTO connect_connections (id, user_id, provider, account_id, account_label, mode, status, scopes,
     access_enc, refresh_enc, client_id_enc, client_secret_enc, webhook_secret_enc, expires_at,
     last_verified_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'connected', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    args.userId,
    args.provider,
    args.accountId,
    args.accountLabel,
    args.mode,
    args.tokens.scope ?? "",
    encryptSecret(args.tokens.accessToken),
    args.tokens.refreshToken ? encryptSecret(args.tokens.refreshToken) : null,
    args.creds?.clientId ? encryptSecret(args.creds.clientId) : null,
    args.creds?.clientSecret ? encryptSecret(args.creds.clientSecret) : null,
    args.webhookSecret ? encryptSecret(args.webhookSecret) : null,
    expiresAt,
    stamp,
    stamp,
    stamp,
  );
  audit(args.userId, args.provider, id, "oauth.connected", args.mode);
  return id;
}

/** Spec §3 normalized connection statuses (frontend always shows these). */
export function normalizeConnectionStatus(status: string): string {
  switch (status) {
    case "connected": return "CONNECTED";
    case "expired": return "REAUTH_REQUIRED";
    case "revoked": return "REVOKED";
    case "error": return "ERROR";
    case "unverified": return "CONNECTED";
    default: return "NOT_CONNECTED";
  }
}

/** Public/sanitized view of a connection — never includes token material. */
export function publicConnection(conn: Row, webhookUrl?: string) {
  let isDefault = false;
  try {
    isDefault = (JSON.parse(String(conn.metadata ?? "{}")) as Record<string, unknown>).isDefault === true;
  } catch {
    isDefault = false;
  }
  return {
    id: String(conn.id),
    provider: String(conn.provider),
    accountId: String(conn.account_id ?? ""),
    accountLabel: String(conn.account_label ?? ""),
    mode: String(conn.mode),
    status: String(conn.status),
    statusNormalized: normalizeConnectionStatus(String(conn.status)),
    verified: typeof conn.last_verified_at === "number",
    isDefault,
    scopes: String(conn.scopes ?? ""),
    expiresAt: typeof conn.expires_at === "number" ? conn.expires_at : null,
    lastVerifiedAt: typeof conn.last_verified_at === "number" ? conn.last_verified_at : null,
    hasRefreshToken: Boolean(conn.refresh_enc),
    hasWebhookSecret: Boolean(conn.webhook_secret_enc),
    webhookUrl: webhookUrl ?? null,
    createdAt: conn.created_at,
    updatedAt: conn.updated_at,
  };
}

export function getConnectionForUser(userId: string, connectionId: string): Row | null {
  const row = db
    .prepare("SELECT * FROM connect_connections WHERE id = ? AND user_id = ?")
    .get(connectionId, userId) as Row | undefined;
  return row ?? null;
}

export function listConnections(userId: string): Row[] {
  return db.prepare("SELECT * FROM connect_connections WHERE user_id = ? ORDER BY provider, account_label").all(userId) as Row[];
}

/** Find a user's connection for a provider (explicit id, else the user's
 * default account for that provider, else the oldest connection). */
export function findConnection(userId: string, provider: string, connectionId?: string): Row | null {
  if (connectionId) return getConnectionForUser(userId, connectionId);
  const row = db
    .prepare(
      `SELECT * FROM connect_connections WHERE user_id = ? AND provider = ?
       ORDER BY CASE WHEN metadata LIKE '%"isDefault":true%' THEN 0 ELSE 1 END, created_at ASC LIMIT 1`,
    )
    .get(userId, provider) as Row | undefined;
  return row ?? null;
}

/** Mark a connection as the default account for its provider (multi-account
 * selection, spec §3). Clears the flag on the user's other accounts there. */
export function setDefaultConnection(userId: string, connectionId: string): Row | null {
  const target = getConnectionForUser(userId, connectionId);
  if (!target) return null;
  const siblings = db
    .prepare("SELECT * FROM connect_connections WHERE user_id = ? AND provider = ?")
    .all(userId, String(target.provider)) as Row[];
  for (const row of siblings) {
    let meta: Record<string, unknown> = {};
    try {
      meta = JSON.parse(String(row.metadata ?? "{}")) as Record<string, unknown>;
    } catch {
      meta = {};
    }
    meta.isDefault = String(row.id) === connectionId;
    db.prepare("UPDATE connect_connections SET metadata = ?, updated_at = ? WHERE id = ?").run(JSON.stringify(meta), now(), String(row.id));
  }
  audit(userId, String(target.provider), connectionId, "connection.default_set");
  return getConnectionForUser(userId, connectionId);
}

export async function revokeConnection(userId: string, connectionId: string): Promise<boolean> {
  const conn = getConnectionForUser(userId, connectionId);
  if (!conn) return false;
  const provider = getProvider(String(conn.provider));
  if (provider?.revokeUrl && conn.access_enc) {
    const token = safeDecrypt(String(conn.access_enc));
    if (token) await revokeToken(provider, token, credsFor(conn));
  }
  db.prepare("DELETE FROM connect_connections WHERE id = ?").run(connectionId);
  void mirrorConnectionDelete(connectionId);
  audit(userId, String(conn.provider), connectionId, "connection.revoked");
  return true;
}

/** Expose a connection's webhook secret to its owner only (they paste it
 * into the provider's webhook settings). Never listed in bulk. */
export function connectionWebhookSecret(conn: Row): string | null {
  if (!conn.webhook_secret_enc) return null;
  return safeDecrypt(String(conn.webhook_secret_enc)) || null;
}

export { safeDecrypt as decryptStored };
