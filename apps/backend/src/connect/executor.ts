/**
 * Universal action executor (server side).
 *
 * One lifecycle for every provider (spec §5): identify app/action/account →
 * check connection → validate input against the manifest schema → risk &
 * approval policy → resolve auth (proactive refresh, then one forced
 * refresh + retry on 401) → execute with retry/backoff → normalize the
 * outcome → record job + log → return a structured result.
 *
 * Normalized error codes (agents switch on these, never on provider text):
 * AUTH_EXPIRED, AUTH_INVALID, PERMISSION_DENIED, RESOURCE_NOT_FOUND,
 * VALIDATION_ERROR, RATE_LIMITED, PROVIDER_UNAVAILABLE, NETWORK_ERROR,
 * APPROVAL_REQUIRED, UNSUPPORTED_ACTION, NOT_CONNECTED.
 * The provider's own status/body are preserved alongside for debugging,
 * with secrets redacted.
 */
import { db, genId, now, type Row } from "../db.js";
import { redactSecrets } from "./crypto.js";
import { CATALOG_ACTIONS, allManifests, type ConnectorManifest } from "./manifests.js";
import { getProvider, type ConnectProviderDef } from "./providers.js";
import { audit, findConnection, forceRefresh, getConnectionForUser, ProviderError, validAccessToken } from "./service.js";
import { mirrorExecutedLog } from "./supabaseMirror.js";
import { resolveHostedCall, runHostedCall } from "./hostedExecute.js";

export type NormalizedErrorCode =
  | "AUTH_EXPIRED" | "AUTH_INVALID" | "PERMISSION_DENIED" | "RESOURCE_NOT_FOUND"
  | "VALIDATION_ERROR" | "RATE_LIMITED" | "PROVIDER_UNAVAILABLE" | "NETWORK_ERROR"
  | "APPROVAL_REQUIRED" | "UNSUPPORTED_ACTION" | "NOT_CONNECTED";

export interface ExecuteRequest {
  userId: string;
  appId: string;
  actionId: string;
  connectionId?: string;
  input: Record<string, unknown>;
  idempotencyKey?: string;
  approved?: boolean;
}

export interface ExecuteResponse {
  success: boolean;
  execution_id: string;
  status: "completed" | "failed" | "approval_required" | "replay";
  app_id: string;
  action_id: string;
  connection_id: string | null;
  result: unknown;
  error: { code: NormalizedErrorCode; message: string; providerStatus?: number; providerError?: unknown } | null;
  attempts: number;
  latencyMs: number;
}

export function normalizeErrorCode(status: number): NormalizedErrorCode {
  if (status === 401) return "AUTH_EXPIRED";
  if (status === 403) return "PERMISSION_DENIED";
  if (status === 404) return "RESOURCE_NOT_FOUND";
  if (status === 400 || status === 422) return "VALIDATION_ERROR";
  if (status === 408 || status === 429) return "RATE_LIMITED";
  return "PROVIDER_UNAVAILABLE";
}

function findManifest(appId: string): ConnectorManifest | null {
  return allManifests().find((m) => m.app_id === appId) ?? null;
}

/** Accept bare ("send_message"), qualified ("gmail_send_message") and
 * dotted ("gmail.send_message") action ids. */
export function resolveActionId(appId: string, raw: string): string {
  let id = String(raw ?? "").trim();
  if (id.startsWith(`${appId}.`)) id = id.slice(appId.length + 1);
  else if (id.startsWith(`${appId}_`)) id = id.slice(appId.length + 1);
  return id;
}

type ManifestAction = Record<string, unknown> & { id: string; method: string; path: string; encoding?: string };

function findAction(appId: string, actionId: string): ManifestAction | null {
  const manifest = findManifest(appId);
  if (!manifest) return null;
  const bare = resolveActionId(appId, actionId);
  return (manifest.actions as ManifestAction[]).find((a) => a.id === bare) ?? null;
}

/** Minimal JSON-Schema validation for our generated schemas: required +
 * declared property types. Returns human-readable field errors. */
export function validateAgainstSchema(schema: Record<string, unknown>, input: Record<string, unknown>): string[] {
  const errors: string[] = [];
  const required = (schema.required as string[] | undefined) ?? [];
  for (const field of required) {
    if (input[field] === undefined || input[field] === null || input[field] === "") {
      errors.push(`${field} is required`);
    }
  }
  const properties = (schema.properties as Record<string, Record<string, unknown>> | undefined) ?? {};
  for (const [field, spec] of Object.entries(properties)) {
    const value = input[field];
    if (value === undefined || value === null) continue;
    const type = String(spec.type ?? "");
    if (!type) continue;
    const types = type.split("|").map((t) => t.trim());
    const ok =
      types.includes("string") ? typeof value === "string" :
      types.includes("number") ? typeof value === "number" :
      types.includes("integer") ? Number.isInteger(value) :
      types.includes("boolean") ? typeof value === "boolean" :
      types.includes("array") ? Array.isArray(value) :
      types.includes("object") ? typeof value === "object" && !Array.isArray(value) :
      true;
    if (!ok) errors.push(`${field} must be ${type}`);
  }
  return errors;
}

function redactInput(input: Record<string, unknown>, secrets: string[]): Record<string, unknown> {
  const clone = JSON.parse(JSON.stringify(input)) as Record<string, unknown>;
  const walk = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === "object") {
      const out: Record<string, unknown> = {};
      for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
        out[k] = /token|secret|password|api[_-]?key/i.test(k) ? "[redacted]" : walk(val);
      }
      return out;
    }
    return v;
  };
  return JSON.parse(redactSecrets(JSON.stringify(walk(clone)), secrets)) as Record<string, unknown>;
}

function authHeaders(provider: ConnectProviderDef, token: string): Record<string, string> {
  const headers: Record<string, string> = { Accept: "application/json", "User-Agent": "OpenSlash-Connect-Server/1.0" };
  switch (provider.id) {
    case "discord":
      headers.Authorization = `Bot ${token}`;
      break;
    case "anthropic":
      headers["x-api-key"] = token;
      headers["anthropic-version"] = "2023-06-01";
      break;
    case "stripe":
      headers.Authorization = `Basic ${Buffer.from(`${token}:`).toString("base64")}`;
      break;
    case "telegram":
      break; // token rides in the base URL path
    default:
      headers.Authorization = `Bearer ${token}`;
  }
  if (provider.id === "notion") headers["Notion-Version"] = "2022-06-28";
  if (provider.id === "github") {
    headers.Accept = "application/vnd.github+json";
    headers["X-GitHub-Api-Version"] = "2022-11-28";
  }
  return headers;
}

function flattenQuery(params: Record<string, unknown>, exclude: Set<string>): Array<[string, string]> {
  const pairs: Array<[string, string]> = [];
  for (const [k, v] of Object.entries(params)) {
    if (exclude.has(k) || v === null || v === undefined) continue;
    if (Array.isArray(v)) {
      for (const item of v) pairs.push([k, String(item)]);
    } else if (typeof v === "object") {
      pairs.push([k, JSON.stringify(v)]);
    } else {
      pairs.push([k, String(v)]);
    }
  }
  return pairs;
}

export interface ProviderCallOutcome {
  status: number;
  data: unknown;
  headers: Record<string, string>;
  attempts: number;
}

const HEADER_ALLOWLIST = ["retry-after", "link", "etag", "content-type", "x-ratelimit-limit", "x-ratelimit-remaining", "x-ratelimit-reset", "ratelimit-limit", "ratelimit-remaining", "ratelimit-reset"];
const MAX_RESPONSE_BYTES = 8 * 1024 * 1024;

function backoffMs(retryAfter: string | undefined, attempt: number): number {
  const secs = retryAfter ? Number(retryAfter) : NaN;
  if (Number.isFinite(secs)) return Math.min(secs * 1000, 30_000);
  return 250 * 2 ** Math.min(attempt, 3) + (attempt * 37) % 90;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Low-level provider HTTP call with retry/backoff (also used by adapters). */
export async function callProviderApi(args: {
  provider: ConnectProviderDef;
  method: string;
  url: string;
  token: string;
  input: Record<string, unknown>;
  usedKeys: Set<string>;
  encoding: string;
}): Promise<ProviderCallOutcome> {
  const { provider, method, url, token, input, usedKeys, encoding } = args;
  const upper = method.toUpperCase();
  const idempotent = upper === "GET" || upper === "PUT" || upper === "DELETE";
  let attempt = 0;
  for (;;) {
    attempt += 1;
    const headers = authHeaders(provider, token);
    let finalUrl = url;
    let body: string | undefined;
    const rest: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input)) if (!usedKeys.has(k)) rest[k] = v;
    if (upper === "GET" || upper === "DELETE") {
      const qs = new URLSearchParams(flattenQuery(rest, new Set())).toString();
      if (qs) finalUrl += (finalUrl.includes("?") ? "&" : "?") + qs;
    } else if (encoding === "form") {
      body = new URLSearchParams(flattenQuery(rest, new Set())).toString();
      headers["Content-Type"] = "application/x-www-form-urlencoded";
    } else if (encoding === "query_json") {
      const values = rest.values;
      delete rest.values;
      const qs = new URLSearchParams(flattenQuery(rest, new Set())).toString();
      if (qs) finalUrl += (finalUrl.includes("?") ? "&" : "?") + qs;
      body = JSON.stringify(values === undefined ? {} : { values });
      headers["Content-Type"] = "application/json";
    } else {
      body = JSON.stringify(rest);
      headers["Content-Type"] = "application/json";
    }
    let res: Response;
    try {
      res = await fetch(finalUrl, { method: upper, headers, body, signal: AbortSignal.timeout(30_000) });
    } catch (e) {
      if (idempotent && attempt < 3) {
        await sleep(backoffMs(undefined, attempt));
        continue;
      }
      throw new ProviderError(502, "network", redactSecrets(`request failed: ${e instanceof Error ? e.message : String(e)}`, [token]));
    }
    const respHeaders: Record<string, string> = {};
    res.headers.forEach((v, k) => {
      if (HEADER_ALLOWLIST.includes(k.toLowerCase())) respHeaders[k.toLowerCase()] = v;
    });
    const retryable = res.status === 429 || res.status === 502 || res.status === 503 || res.status === 504;
    const canRetry = (idempotent && attempt < 3) || (res.status === 429 && attempt < 2 && Number(respHeaders["retry-after"] ?? 99) <= 10);
    if (retryable && canRetry) {
      await res.arrayBuffer().catch(() => undefined);
      await sleep(backoffMs(respHeaders["retry-after"], attempt));
      continue;
    }
    const buf = Buffer.from(await res.arrayBuffer());
    const text = buf.subarray(0, MAX_RESPONSE_BYTES).toString("utf8");
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      data = { text };
    }
    if (buf.length > MAX_RESPONSE_BYTES && data && typeof data === "object") {
      (data as Record<string, unknown>)._truncated = true;
    }
    return { status: res.status, data, headers: respHeaders, attempts: attempt };
  }
}

function recordJob(args: {
  id: string;
  userId: string;
  connectionId: string | null;
  provider: string;
  actionId: string;
  idempotencyKey?: string;
  status: string;
  input: Record<string, unknown>;
  result?: unknown;
  errorKind?: string;
  error?: string;
  attempts?: number;
  latencyMs?: number;
  finishedAt?: number;
}): void {
  const stamp = now();
  if (args.finishedAt) {
    const upd = db.prepare(
      `UPDATE connect_execution_jobs SET status = ?, result = ?, error_kind = ?, error = ?, attempts = ?, latency_ms = ?, finished_at = ? WHERE id = ?`,
    ).run(args.status, args.result === undefined ? null : JSON.stringify(args.result).slice(0, 262_144), args.errorKind ?? "", args.error ?? "", args.attempts ?? 0, args.latencyMs ?? null, args.finishedAt, args.id) as unknown as { changes: number };
    if (!upd || upd.changes === 0) {
      db.prepare(
        `INSERT INTO connect_execution_jobs (id, user_id, connection_id, provider, action_id, idempotency_key, status, input_redacted, result, error_kind, error, attempts, latency_ms, created_at, finished_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        args.id,
        args.userId,
        args.connectionId,
        args.provider,
        args.actionId,
        args.idempotencyKey ?? null,
        args.status,
        JSON.stringify(args.input).slice(0, 65_536),
        args.result === undefined ? null : JSON.stringify(args.result).slice(0, 262_144),
        args.errorKind ?? "",
        args.error ?? "",
        args.attempts ?? 0,
        args.latencyMs ?? null,
        stamp,
        args.finishedAt,
      );
    }
  } else {
    db.prepare(
      `INSERT INTO connect_execution_jobs (id, user_id, connection_id, provider, action_id, idempotency_key, status, input_redacted, attempts, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
    ).run(args.id, args.userId, args.connectionId, args.provider, args.actionId, args.idempotencyKey ?? null, args.status, JSON.stringify(args.input).slice(0, 65_536), stamp);
  }
}

function recordLog(args: { executionId: string; userId: string; provider: string; actionId: string; statusCode?: number; errorKind?: string; latencyMs?: number }): void {
  db.prepare(
    "INSERT INTO connect_execution_logs (execution_id, user_id, provider, action_id, status_code, normalized_error, latency_ms, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
  ).run(args.executionId, args.userId, args.provider, args.actionId, args.statusCode ?? null, args.errorKind ?? "", args.latencyMs ?? null, now());
}

/** Full universal execution lifecycle (spec §5). */
export async function executeAction(req: ExecuteRequest): Promise<ExecuteResponse> {
  const started = Date.now();
  const providerId = req.appId;
  const manifest = findManifest(providerId);
  const action = manifest ? findAction(providerId, req.actionId) : null;
  const bareActionId = action ? String(action.id) : resolveActionId(providerId, req.actionId);
  const executionId = genId("exec");

  const fail = (code: NormalizedErrorCode, message: string, extra?: { providerStatus?: number; providerError?: unknown; connectionId?: string | null; latencyMs?: number }): ExecuteResponse => {
    const latencyMs = extra?.latencyMs ?? Date.now() - started;
    recordJob({
      id: executionId,
      userId: req.userId,
      connectionId: extra?.connectionId ?? null,
      provider: providerId,
      actionId: bareActionId,
      idempotencyKey: req.idempotencyKey,
      status: "failed",
      input: redactInput(req.input ?? {}, []),
      errorKind: code,
      error: message.slice(0, 1000),
      attempts: 0,
      latencyMs,
      finishedAt: now(),
    });
    recordLog({ executionId, userId: req.userId, provider: providerId, actionId: bareActionId, statusCode: extra?.providerStatus, errorKind: code, latencyMs });
    audit(req.userId, providerId, extra?.connectionId ?? "", "execution.failed", `${bareActionId} ${code}`);
    return {
      success: false,
      execution_id: executionId,
      status: "failed",
      app_id: providerId,
      action_id: bareActionId,
      connection_id: extra?.connectionId ?? null,
      result: null,
      error: { code, message: message.slice(0, 1000), providerStatus: extra?.providerStatus, providerError: extra?.providerError },
      attempts: 0,
      latencyMs,
    };
  };

  if (!manifest || !action) {
    return fail("UNSUPPORTED_ACTION", `no such action ${req.actionId} for app ${providerId}`);
  }
  const provider = getProvider(providerId);
  if (!provider) return fail("UNSUPPORTED_ACTION", `unknown app ${providerId}`);

  // Idempotency replay: same user + key returns the original outcome.
  if (req.idempotencyKey) {
    const existing = db
      .prepare("SELECT * FROM connect_execution_jobs WHERE user_id = ? AND idempotency_key = ?")
      .get(req.userId, req.idempotencyKey) as Row | undefined;
    if (existing && existing.result) {
      try {
        const stored = JSON.parse(String(existing.result)) as ExecuteResponse;
        return { ...stored, status: "replay" };
      } catch {
        /* fall through to fresh execution */
      }
    }
  }

  const conn = findConnection(req.userId, providerId, req.connectionId);
  if (!conn) {
    // Hosted lanes (Composio) keep their account in the provider, not in
    // connect_connections. Fall back to hosted execution before reporting
    // NOT_CONNECTED so connected apps actually run.
    const resolution = await resolveHostedCall({ userId: req.userId, appId: providerId, actionId: bareActionId, input: req.input ?? {} });
    if (resolution.error) return fail(resolution.error.code, resolution.error.message, { providerStatus: resolution.error.providerStatus });
    if (resolution.call) {
      const hosted = await runHostedCall({ userId: req.userId, call: resolution.call });
      const latencyMs = Date.now() - started;
      const hostedConnId = `hosted:${hosted.lane}:${hosted.accountId}`;
      const hostedResponse: ExecuteResponse = {
        success: hosted.success,
        execution_id: executionId,
        status: hosted.success ? "completed" : "failed",
        app_id: providerId,
        action_id: bareActionId,
        connection_id: hostedConnId,
        result: hosted.success ? hosted.result : null,
        error: hosted.success
          ? null
          : {
              code: hosted.error?.code ?? "PROVIDER_UNAVAILABLE",
              message: hosted.error?.message ?? "The connected app did not complete the action",
              providerStatus: hosted.error?.providerStatus,
            },
        attempts: 1,
        latencyMs,
      };
      recordJob({
        id: executionId,
        userId: req.userId,
        connectionId: hostedConnId,
        provider: providerId,
        actionId: bareActionId,
        idempotencyKey: req.idempotencyKey,
        status: hosted.success ? "completed" : "failed",
        input: redactInput(req.input ?? {}, []),
        result: hosted.success ? hostedResponse : undefined,
        errorKind: hostedResponse.error?.code ?? "",
        error: hostedResponse.error?.message ?? "",
        attempts: 1,
        latencyMs,
        finishedAt: now(),
      });
      recordLog({ executionId, userId: req.userId, provider: providerId, actionId: bareActionId, statusCode: hosted.error?.providerStatus, errorKind: hostedResponse.error?.code ?? "", latencyMs });
      audit(req.userId, providerId, hostedConnId, hosted.success ? "execution.completed" : "execution.failed", `${bareActionId} hosted ${hosted.slug}`);
      void mirrorExecutedLog({ userId: req.userId, provider: providerId, actionId: bareActionId, statusCode: hosted.error?.providerStatus ?? 0, errorKind: hostedResponse.error?.code ?? "", latencyMs });
      return hostedResponse;
    }
    return fail("NOT_CONNECTED", `${providerId} is not connected for this account`);
  }

  const input = req.input ?? {};
  const schemaErrors = validateAgainstSchema((action.input_schema as Record<string, unknown>) ?? {}, input);
  if (schemaErrors.length) {
    return fail("VALIDATION_ERROR", `invalid input: ${schemaErrors.join("; ")}`, { connectionId: String(conn.id) });
  }

  if (action.requires_approval === true && req.approved !== true) {
    const latencyMs = Date.now() - started;
    recordJob({
      id: executionId,
      userId: req.userId,
      connectionId: String(conn.id),
      provider: providerId,
      actionId: bareActionId,
      idempotencyKey: req.idempotencyKey,
      status: "approval_required",
      input: redactInput(input, []),
      errorKind: "APPROVAL_REQUIRED",
      error: `${bareActionId} is high-risk and requires explicit approval`,
      latencyMs,
      finishedAt: now(),
    });
    recordLog({ executionId, userId: req.userId, provider: providerId, actionId: bareActionId, errorKind: "APPROVAL_REQUIRED", latencyMs });
    return {
      success: false,
      execution_id: executionId,
      status: "approval_required",
      app_id: providerId,
      action_id: bareActionId,
      connection_id: String(conn.id),
      result: null,
      error: { code: "APPROVAL_REQUIRED", message: `${bareActionId} requires explicit user approval before execution` },
      attempts: 0,
      latencyMs,
    };
  }

  let token: string;
  try {
    token = await validAccessToken(conn);
  } catch (e) {
    const code: NormalizedErrorCode = e instanceof ProviderError && e.kind === "invalid-grant" ? "AUTH_EXPIRED" : "AUTH_INVALID";
    return fail(code, e instanceof Error ? e.message : "connection credential is invalid", { connectionId: String(conn.id) });
  }

  const entry = CATALOG_ACTIONS[providerId];
  const baseTemplate = entry?.baseUrl ?? "";
  let path = String(action.path ?? "");
  const used = new Set<string>();
  for (const key of Object.keys(input)) {
    const needle = `{${key}}`;
    if (path.includes(needle)) {
      path = path.split(needle).join(encodeURIComponent(String((input[key] ?? "") as string)));
      used.add(key);
    }
  }
  if (path.includes("{")) {
    return fail("VALIDATION_ERROR", `missing path parameters for ${bareActionId}`, { connectionId: String(conn.id) });
  }
  const makeUrl = (tok: string) => {
    const base = baseTemplate.includes("{token}") ? baseTemplate.replace("{token}", tok) : baseTemplate.replace(/\/$/, "");
    return `${base}${path}`;
  };

  const runCall = (tok: string) =>
    callProviderApi({
      provider,
      method: String(action.method ?? "GET"),
      url: makeUrl(tok),
      token: tok,
      input,
      usedKeys: used,
      encoding: String(action.encoding ?? "json"),
    });

  let outcome: ProviderCallOutcome;
  try {
    outcome = await runCall(token);
    if (outcome.status === 401 && provider.refreshable) {
      try {
        await forceRefresh(conn);
        const fresh = await validAccessToken(getConnectionForUser(req.userId, String(conn.id)) ?? conn);
        outcome = await runCall(fresh);
      } catch {
        /* keep the original 401 outcome */
      }
    }
  } catch (e) {
    const code: NormalizedErrorCode = e instanceof ProviderError && e.kind === "network" ? "NETWORK_ERROR" : "PROVIDER_UNAVAILABLE";
    return fail(code, redactSecrets(e instanceof Error ? e.message : String(e), [token]), { connectionId: String(conn.id) });
  }

  const latencyMs = Date.now() - started;
  const success = outcome.status >= 200 && outcome.status < 300;
  const response: ExecuteResponse = {
    success,
    execution_id: executionId,
    status: success ? "completed" : "failed",
    app_id: providerId,
    action_id: bareActionId,
    connection_id: String(conn.id),
    result: success ? outcome.data : null,
    error: success
      ? null
      : {
          code: normalizeErrorCode(outcome.status),
          message: `provider returned HTTP ${outcome.status}`,
          providerStatus: outcome.status,
          providerError: outcome.data,
        },
    attempts: outcome.attempts,
    latencyMs,
  };
  recordJob({
    id: executionId,
    userId: req.userId,
    connectionId: String(conn.id),
    provider: providerId,
    actionId: bareActionId,
    idempotencyKey: req.idempotencyKey,
    status: success ? "completed" : "failed",
    input: redactInput(input, [token]),
    result: success ? response : undefined,
    errorKind: success ? "" : (response.error?.code ?? ""),
    error: success ? "" : (response.error?.message ?? ""),
    attempts: outcome.attempts,
    latencyMs,
    finishedAt: now(),
  });
  recordLog({
    executionId,
    userId: req.userId,
    provider: providerId,
    actionId: bareActionId,
    statusCode: outcome.status,
    errorKind: success ? "" : (response.error?.code ?? ""),
    latencyMs,
  });
  audit(req.userId, providerId, String(conn.id), success ? "execution.completed" : "execution.failed", `${bareActionId} ${outcome.status}`);
  void mirrorExecutedLog({ userId: req.userId, provider: providerId, actionId: bareActionId, statusCode: outcome.status, errorKind: success ? "" : (response.error?.code ?? ""), latencyMs });
  return response;
}

export function publicExecution(row: Row) {
  let result: unknown = null;
  try {
    result = row.result ? JSON.parse(String(row.result)) : null;
  } catch {
    result = null;
  }
  return {
    execution_id: String(row.id),
    user_id: String(row.user_id),
    connection_id: row.connection_id ? String(row.connection_id) : null,
    app_id: String(row.provider),
    action_id: String(row.action_id),
    status: String(row.status),
    idempotency_key: row.idempotency_key ? String(row.idempotency_key) : null,
    error_kind: String(row.error_kind ?? ""),
    error: String(row.error ?? ""),
    attempts: Number(row.attempts ?? 0),
    latency_ms: typeof row.latency_ms === "number" ? row.latency_ms : null,
    created_at: Number(row.created_at ?? 0),
    finished_at: typeof row.finished_at === "number" ? row.finished_at : null,
    result,
  };
}

export function listExecutions(userId: string, args: { limit?: number; provider?: string } = {}): Row[] {
  const limit = Math.min(Math.max(args.limit ?? 50, 1), 200);
  if (args.provider) {
    return db.prepare("SELECT * FROM connect_execution_jobs WHERE user_id = ? AND provider = ? ORDER BY created_at DESC LIMIT ?").all(userId, args.provider, limit) as Row[];
  }
  return db.prepare("SELECT * FROM connect_execution_jobs WHERE user_id = ? ORDER BY created_at DESC LIMIT ?").all(userId, limit) as Row[];
}

export function getExecution(userId: string, executionId: string): Row | null {
  const row = db.prepare("SELECT * FROM connect_execution_jobs WHERE id = ? AND user_id = ?").get(executionId, userId) as Row | undefined;
  return row ?? null;
}
