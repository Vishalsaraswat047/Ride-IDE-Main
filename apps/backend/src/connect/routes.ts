/**
 * OpenSlash Connect broker routes.
 *
 *   GET    /api/connect/providers                 sanitized catalog
 *   POST   /api/connect/oauth/start               begin OAuth (PKCE + state)
 *   GET    /api/connect/oauth/callback            provider redirect landing
 *   POST   /api/connect/oauth/status              desktop poll for start result
 *   GET    /api/connect/connections               owner's connections (no secrets)
 *   POST   /api/connect/connections               store an API key / PAT
 *   POST   /api/connect/connections/:id/token     vend a valid access token
 *   POST   /api/connect/connections/:id/refresh   force refresh (rotation-safe)
 *   POST   /api/connect/connections/:id/verify    re-verify with the provider
 *   GET    /api/connect/connections/:id/webhook-secret  owner-only secret paste
 *   DELETE /api/connect/connections/:id           revoke + delete tokens
 *   GET    /api/connect/events?since=&limit=      webhook events for the owner
 *   POST   /api/connect/webhooks/:provider/:id    signed provider webhooks
 *
 * Auth: RIDE backend JWT or Supabase access token (same dual scheme as
 * POST /api/activity). Client secrets for managed OAuth apps live only in
 * server env — see providers.ts.
 */
import type { FastifyInstance, FastifyRequest } from "fastify";
import { createHmac } from "node:crypto";
import { db, now, genId, type Row } from "../db.js";
import { verifyToken, authLimiter, apiLimiter } from "../security.js";
import { supabaseUserFromAccessToken, supabaseUserIdByEmail } from "../supabase.js";
import { encryptSecret, decryptSecret, makePkcePair, randomToken, redactSecrets, sha256Hex, timingSafeEqualStr, vaultReady } from "./crypto.js";
import { getProvider, managedAvailable, managedClientCreds, providerSigningSecret, publicProviderCatalog, type ConnectProviderDef } from "./providers.js";
import {
  audit,
  connectionWebhookSecret,
  exchangeCode,
  fetchProfile,
  findConnection,
  forceRefresh,
  getConnectionForUser,
  listConnections,
  ProviderError,
  publicConnection,
  revokeConnection,
  setDefaultConnection,
  upsertConnection,
  validAccessToken,
} from "./service.js";
import { getExecution, listExecutions, publicExecution } from "./executor.js";
import { composioConfigured, executeComposioTool, ComposioError } from "./composio.js";
import { nangoConfigured, executeNangoProxy, NangoError } from "./nango.js";
import {
  appKey,
  ComposioConnectError,
  createComposioConnectLink,
  createNangoConnectSession,
  getCloudCatalog,
  listComposioConnectedAccounts,
  listNangoAccounts,
  disconnectHostedAccount,
  listComposioTools,
  listNangoIntegrations,
  NangoConnectError,
  searchCloudApps,
} from "./providerCatalog.js";
import { getAdapter } from "./adapters.js";
import { allManifests, catalogTargets } from "./manifests.js";
import { plannedCatalogPage, plannedCategoryCounts } from "./plannedCatalog.js";
import {
  completeStagedUpload,
  createFileRow,
  deleteFile,
  getFileForUser,
  IMPLEMENTED_ADAPTERS,
  listFiles,
  MAX_FILE_BYTES,
  publicFile,
  stageBytesFromBase64,
  startFileCleanup,
  storageSignedDownloadUrl,
  storageSignedUploadUrl,
  transferFile,
  type TransferOpts,
} from "./files.js";
import { createSubscription,
  deleteSubscription,
  listDeadLetters,
  listSubscriptions,
  publicSubscription,
  replayDeadLetter,
  startSubscriptionWorkers,
} from "./subscriptions.js";
import { MOBILE_CATALOG, mobileCapabilities, mobileCatalogSummary, withProviderCoverage } from "./mobileCatalog.js";
import { mirrorConnectionById, mirrorEvent } from "./supabaseMirror.js";

const STATE_TTL_MS = 10 * 60 * 1000;

// A bool from the caller is not proof that this exact operation was reviewed.
// Persist only digests. DELETE ... RETURNING consumes a challenge atomically.
function requestReview(userId: string, lane: string, operation: unknown, approvalToken: unknown) {
  db.exec("CREATE TABLE IF NOT EXISTS connect_reviews (id TEXT PRIMARY KEY, owner TEXT NOT NULL, digest TEXT NOT NULL, expires_at INTEGER NOT NULL)");
  const digest = sha256Hex(JSON.stringify([lane, operation]));
  const time = Date.now();
  db.prepare("DELETE FROM connect_reviews WHERE expires_at <= ?").run(time);
  if (typeof approvalToken === "string" && approvalToken &&
    db.prepare("DELETE FROM connect_reviews WHERE id = ? AND owner = ? AND digest = ? AND expires_at > ? RETURNING id")
      .get(sha256Hex(approvalToken), userId, digest, time)) return null;
  const token = randomToken(32);
  const expiresAt = time + 5 * 60_000;
  db.prepare("INSERT INTO connect_reviews (id, owner, digest, expires_at) VALUES (?, ?, ?, ?)")
    .run(sha256Hex(token), userId, digest, expiresAt);
  return { ok: true, status: "approval_required", approvalRequired: true, approvalToken: token, expiresAt };
}

interface ConnectUser {
  userId: string;
  email: string;
  supabaseId?: string;
}

export async function resolveUser(req: FastifyRequest): Promise<ConnectUser | null> {
  const hookUser = (req as unknown as { user?: { id: string; email?: string } }).user;
  if (hookUser?.id) return { userId: hookUser.id, email: hookUser.email ?? "" };
  const auth = req.headers.authorization ?? "";
  if (!auth.startsWith("Bearer ")) return null;
  const token = auth.slice(7);
  const claims = verifyToken(token);
  if (claims) {
    const row = db.prepare("SELECT id, email FROM users WHERE id = ?").get(claims.sub) as Row | undefined;
    if (row) return { userId: String(row.id), email: String(row.email ?? claims.email ?? "") };
    const email = String(claims.email ?? "").trim().toLowerCase();
    const supaId = email ? await supabaseUserIdByEmail(email).catch(() => null) : null;
    return { userId: supaId ? `supa:${supaId}` : String(claims.sub), email };
  }
  const supa = await supabaseUserFromAccessToken(token).catch(() => null);
  if (supa) {
    const local = db.prepare("SELECT id FROM users WHERE email = ?").get(supa.email) as Row | undefined;
    const localId = local ? String(local.id) : "";
    // Prefer a deterministic Supabase-bound id so provider connections survive
    // ephemeral database resets on redeploys.
    const stable = localId.startsWith("supa:") ? localId : `supa:${supa.id}`;
    return { userId: stable, email: supa.email, supabaseId: supa.id };
  }
  return null;
}

function publicBase(req: FastifyRequest): string {
  const env = String(process.env.CONNECT_PUBLIC_URL ?? "").trim().replace(/\/$/, "");
  if (env) return env;
  const host = String(req.headers.host ?? "localhost:8787");
  const proto = String(req.headers["x-forwarded-proto"] ?? req.protocol ?? "http");
  return `${proto}://${host}`;
}

export function buildAuthorizeUrl(
  provider: ConnectProviderDef,
  args: { clientId: string; redirectUri: string; state: string; challenge?: string },
): string {
  const params = new URLSearchParams({
    client_id: args.clientId,
    redirect_uri: args.redirectUri,
    response_type: "code",
    state: args.state,
  });
  if (provider.scopes) params.set("scope", provider.scopes);
  if (provider.pkce && args.challenge) {
    params.set("code_challenge", args.challenge);
    params.set("code_challenge_method", "S256");
  }
  for (const [k, v] of provider.extraAuthorizeParams ?? []) params.set(k, v);
  return `${provider.authorizeUrl}?${params.toString()}`;
}

export function verifyGithubSignature(secret: string, rawBody: string, header: string): boolean {
  const expected = `sha256=${createHmac("sha256", secret).update(rawBody).digest("hex")}`;
  return timingSafeEqualStr(expected, String(header ?? ""));
}

export function verifySlackSignature(secret: string, timestamp: string, rawBody: string, header: string): boolean {
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > 300) return false;
  const expected = `v0=${createHmac("sha256", secret).update(`v0:${timestamp}:${rawBody}`).digest("hex")}`;
  return timingSafeEqualStr(expected, String(header ?? ""));
}

export function verifyGenericSignature(secret: string, rawBody: string, header: string): boolean {
  const expected = `sha256=${createHmac("sha256", secret).update(rawBody).digest("hex")}`;
  return timingSafeEqualStr(expected, String(header ?? ""));
}

function htmlPage(title: string, body: string, ok: boolean): string {
  const color = ok ? "#16a34a" : "#dc2626";
  return `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title></head>
<body style="font-family:system-ui,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;background:#f8fafc">
<div style="text-align:center;max-width:420px;padding:24px">
<h1 style="color:${color};font-size:20px">${title}</h1><p style="color:#475569">${body}</p>
</div></body></html>`;
}

function sendProviderError(reply: import("fastify").FastifyReply, e: unknown) {
  if (e instanceof ProviderError) return reply.code(e.status).send({ error: e.message, errorKind: e.kind });
  return reply.code(500).send({ error: "internal error" });
}

export async function registerConnectRoutes(app: FastifyInstance): Promise<void> {
  // Raw-body capture for webhook signature verification. Parsed JSON is
  // still handed to handlers exactly as before.
  app.removeContentTypeParser("application/json");
  app.addContentTypeParser("application/json", { parseAs: "buffer" }, (req, body, done) => {
    const raw = Buffer.isBuffer(body) ? body.toString("utf8") : String(body ?? "");
    (req as unknown as { rawBody: string }).rawBody = raw;
    if (!raw.trim()) return done(null, {} as never);
    try {
      done(null, JSON.parse(raw) as never);
    } catch (e) {
      done(e as Error, undefined as never);
    }
  });

  startFileCleanup();
  startSubscriptionWorkers();

  app.get("/api/connect/health", async () => ({
    ok: true,
    vaultReady: vaultReady(),
    providers: publicProviderCatalog().length,
    composioConfigured: composioConfigured(),
    nangoConfigured: nangoConfigured(),
  }));

  app.get("/api/connect/composio/status", async () => ({
    ok: true,
    provider: "composio",
    configured: composioConfigured(),
  }));

  app.get("/api/connect/nango/status", async () => ({
    ok: true,
    provider: "nango",
    configured: nangoConfigured(),
  }));

  // ── Unified cloud provider catalog (Composio + Nango) ─────────────────
  // One row per app; when the same app exists in both providers the row
  // keeps the provider with the most tools. Appended to the mobile catalog
  // as well, so the app's connector list shows every lane.
  app.get("/api/connect/providers/apps", async (req) => {
    const q = req.query as { q?: string; provider?: string; limit?: string; offset?: string; excludeMobile?: string };
    const page = await searchCloudApps({
      q: q.q,
      provider: q.provider,
      excludeKeys: q.excludeMobile === "1" || q.excludeMobile === "true"
        ? new Set(MOBILE_CATALOG.map(e => appKey(e.app_id))) : undefined,
      limit: Number(q.limit ?? 60) || 60,
      offset: Number(q.offset ?? 0) || 0,
    });
    const apps = page.apps;
    return {
      ok: true,
      total: page.total,
      totalAll: page.totalAll,
      offset: page.offset,
      limit: page.limit,
      providers: page.providers,
      apps: apps.map((a) => ({
        appId: a.appId,
        key: a.key,
        name: a.name,
        category: a.category,
        icon: a.icon,
        providers: a.providers,
        chosenProvider: a.chosenProvider,
        toolCount: a.toolCount,
        toolsByProvider: a.toolsByProvider,
        composioSlug: a.composioSlug,
        nangoProvider: a.nangoProvider,
        nangoAuthMode: a.nangoAuthMode,
      })),
    };
  });

  // Composio tools for one toolkit (names only — arguments are collected
  // in chat or supplied by the caller).
  app.get("/api/connect/composio/tools", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    if (!composioConfigured()) return reply.code(503).send({ error: "composio_not_configured" });
    const q = req.query as { appId?: string; slug?: string };
    const slug = String(q.slug ?? q.appId ?? "").trim();
    if (!slug) return reply.code(400).send({ error: "slug required" });
    const tools = await listComposioTools(slug);
    return { ok: true, toolkit: slug, total: tools.length, tools };
  });

  // Composio connect link (managed auth config auto-created per toolkit).
  app.post("/api/connect/composio/connect", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    if (!composioConfigured()) return reply.code(503).send({ error: "composio_not_configured" });
    const lim = apiLimiter.check(`composio-connect:${user.userId}`);
    if (!lim.allowed) return reply.code(429).send({ error: `Too many attempts, retry in ${lim.retryAfterSec}s` });
    const body = (req.body ?? {}) as { toolkit?: string; slug?: string; name?: string; callbackUrl?: string };
    const slug = String(body.toolkit ?? body.slug ?? "").trim();
    if (!slug) return reply.code(400).send({ error: "toolkit required" });
    try {
      const link = await createComposioConnectLink(user.userId, slug, String(body.name ?? slug));
      audit(user.userId, "composio", "", "composio.connect_link", slug);
      return { ok: true, provider: "composio", toolkit: slug, redirectUrl: link.redirectUrl };
    } catch (e) {
      if (e instanceof ComposioConnectError) return reply.code(e.status).send({ error: e.message });
      return reply.code(502).send({ error: "composio_unreachable" });
    }
  });

  // The signed-in user's Composio connected accounts (used to show
  // Connected ✓ on connector rows).
  app.get("/api/connect/composio/connections", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    if (!composioConfigured()) return { ok: true, provider: "composio", connections: [] };
    try {
      const accounts = await listComposioConnectedAccounts(user.userId);
      // Verified only: Composio reports ACTIVE once the provider confirmed the
      // grant; initiated/expired/disabled accounts are not "connected".
      const connections = accounts.filter((a) => /^(active|connected)$/i.test(a.status));
      return { ok: true, provider: "composio", connections };
    } catch { return reply.code(502).send({ error: "Could not refresh connections" }); }
  });

  app.get("/api/connect/nango/connections", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    try {
      return { ok: true, provider: "nango", connections: await listNangoAccounts(user.userId) };
    } catch { return reply.code(502).send({ error: "Could not refresh connections" }); }
  });

  app.delete("/api/connect/hosted/:lane/:id", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const { lane, id } = req.params as { lane: string; id: string };
    const { integration } = req.query as { integration?: string };
    try {
      if (!await disconnectHostedAccount(user.userId, lane, id, integration)) {
        return reply.code(404).send({ error: "Connection not found" });
      }
      audit(user.userId, lane, id, "hosted.disconnected", "");
      return { ok: true };
    } catch { return reply.code(502).send({ error: "Could not disconnect account" }); }
  });

  // Nango connect session (integration auto-created when Nango offers a
  // managed app for the provider).
  app.post("/api/connect/nango/connect", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    if (!nangoConfigured()) return reply.code(503).send({ error: "nango_not_configured" });
    const lim = apiLimiter.check(`nango-connect:${user.userId}`);
    if (!lim.allowed) return reply.code(429).send({ error: `Too many attempts, retry in ${lim.retryAfterSec}s` });
    const body = (req.body ?? {}) as { provider?: string; authMode?: string };
    const provider = String(body.provider ?? "").trim();
    if (!provider) return reply.code(400).send({ error: "provider required" });
    try {
      const session = await createNangoConnectSession(user.userId, provider, String(body.authMode ?? ""));
      audit(user.userId, "nango", "", "nango.connect_session", provider);
      return { ok: true, provider: "nango", integrationKey: session.integrationKey, connectUrl: session.connectUrl };
    } catch (e) {
      if (e instanceof NangoConnectError) return reply.code(e.status).send({ error: e.message });
      return reply.code(502).send({ error: "nango_unreachable" });
    }
  });

  app.get("/api/connect/nango/integrations", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    if (!nangoConfigured()) return { ok: true, provider: "nango", integrations: [] };
    const integrations = await listNangoIntegrations();
    return { ok: true, provider: "nango", integrations };
  });

  // Nango proxy lane (server env secret; caller-scoped connection pair).
  // A connection ID alone is not authorization to use another user's account.
  app.post("/api/connect/nango/proxy", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    if (!nangoConfigured()) return reply.code(503).send({ error: "nango_not_configured" });
    const lim = apiLimiter.check(`nango-proxy:${user.userId}`);
    if (!lim.allowed) return reply.code(429).send({ error: `Too many attempts, retry in ${lim.retryAfterSec}s` });
    const body = (req.body ?? {}) as {
      providerConfigKey?: string;
      connectionId?: string;
      endpoint?: string;
      method?: string;
      data?: unknown;
      approvalToken?: string;
    };
    const method = String(body.method ?? "GET").trim().toUpperCase();
    try {
      const accounts = await listNangoAccounts(user.userId);
      if (!accounts.some(c => c.id === body.connectionId && c.integration === body.providerConfigKey && c.status === "ACTIVE")) {
        return reply.code(403).send({ error: "Connect this account before continuing" });
      }
      const operation = {
        providerConfigKey: String(body.providerConfigKey ?? ""),
        connectionId: String(body.connectionId ?? ""),
        endpoint: String(body.endpoint ?? ""),
        method,
        data: body.data,
      };
      if (method !== "GET") {
        const review = requestReview(user.userId, "nango", operation, body.approvalToken);
        if (review) {
          audit(user.userId, "nango", "", "nango.approval_required", method);
          return review;
        }
      }
      const result = await executeNangoProxy(operation);
      audit(user.userId, "nango", "", "nango.proxied", method);
      return { ok: true, status: "completed", result };
    } catch (e) {
      if (e instanceof NangoError) {
        return reply.code(e.status).send({ error: e.message });
      }
      return reply.code(502).send({ error: "nango_unreachable" });
    }
  });

  // Composio-backed execution lane (server env key; scoped to the signed-in
  // user). Require review by default; do not infer safety from an unknown verb.
  app.post("/api/connect/composio/execute", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    if (!composioConfigured()) return reply.code(503).send({ error: "composio_not_configured" });
    const lim = apiLimiter.check(`composio-execute:${user.userId}`);
    if (!lim.allowed) return reply.code(429).send({ error: `Too many attempts, retry in ${lim.retryAfterSec}s` });
    const body = (req.body ?? {}) as {
      slug?: string;
      toolSlug?: string;
      arguments?: Record<string, unknown>;
      args?: Record<string, unknown>;
      text?: string;
      approvalToken?: string;
    };
    const slug = String(body.slug ?? body.toolSlug ?? "").trim();
    if (!slug) return reply.code(400).send({ error: "slug required" });
    const readOnly = /^[A-Z0-9]+_(GET|LIST|SEARCH|FETCH|FIND|READ)_[A-Z0-9_]+$/i.test(slug)
      && !/(send|create|delete|update|publish|book|order|pay|post|write|trash|schedule|cancel|execute|proxy)/i.test(slug);
    if (!readOnly || body.text) {
      const review = requestReview(user.userId, "composio", [slug, body.arguments ?? body.args ?? {}, body.text], body.approvalToken);
      if (review) {
        audit(user.userId, "composio", "", "composio.approval_required", slug);
        return { ...review, slug };
      }
    }
    try {
      const result = await executeComposioTool({
        userId: user.userId,
        slug,
        args: body.arguments ?? body.args ?? {},
        text: body.text,
      });
      audit(user.userId, "composio", "", "composio.executed", slug);
      return { ok: true, status: "completed", slug, result };
    } catch (e) {
      if (e instanceof ComposioError) {
        return reply.code(e.status).send({ error: e.message, slug });
      }
      return reply.code(502).send({ error: "composio_unreachable", slug });
    }
  });

  // ── Voice STT proxy (ElevenLabs; key lives only in server env) ───────────
  app.get("/api/voice/status", async () => ({
    ok: true,
    provider: "elevenlabs",
    configured: Boolean(String(process.env.ELEVENLABS_API_KEY ?? "").trim()),
  }));

  app.post("/api/voice/transcribe", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const apiKey = String(process.env.ELEVENLABS_API_KEY ?? "").trim();
    if (!apiKey) return reply.code(503).send({ error: "elevenlabs_not_configured" });
    const body = (req.body ?? {}) as { audioBase64?: string; mimeType?: string; languageCode?: string };
    const b64 = String(body.audioBase64 ?? "");
    if (!b64 || b64.length > 14_000_000) return reply.code(400).send({ error: "audioBase64 required (max ~10MB audio)" });
    let bytes: Buffer;
    try {
      bytes = Buffer.from(b64, "base64");
    } catch {
      return reply.code(400).send({ error: "invalid audioBase64" });
    }
    const form = new FormData();
    form.append("file", new Blob([bytes], { type: String(body.mimeType ?? "audio/mp4") }), "audio.m4a");
    form.append("model_id", "scribe_v1");
    const lang = String(body.languageCode ?? "").trim();
    if (lang) form.append("language_code", lang.slice(0, 16));
    let res: Response;
    try {
      res = await fetch("https://api.elevenlabs.io/v1/speech-to-text", {
        method: "POST",
        headers: { "xi-api-key": apiKey, Accept: "application/json" },
        body: form,
      });
    } catch {
      return reply.code(502).send({ error: "elevenlabs_unreachable" });
    }
    const data = (await res.json().catch(() => ({}))) as { text?: string; language_code?: string; detail?: unknown };
    if (!res.ok) {
      return reply.code(502).send({ error: `elevenlabs_http_${res.status}` });
    }
    return { ok: true, provider: "elevenlabs", text: String(data.text ?? ""), language: data.language_code ?? null };
  });

  app.get("/api/connect/providers", async () => ({ ok: true, providers: publicProviderCatalog() }));

  // Manifest-driven catalog (dynamic discovery for Brain/REA; the same
  // manifests are seeded into Supabase connect_connector_manifests).
  app.get("/api/connect/catalog", async () => ({ ok: true, manifests: allManifests() }));

  app.get("/api/connect/catalog/targets", async () => ({ ok: true, ...catalogTargets() }));

  // Long-tail planned catalog entries (named, not implemented). Paginated;
  // every entry is status "planned" until built and tested.
  app.get("/api/connect/catalog/planned", async (req) => {
    const q = req.query as { category?: string; q?: string; limit?: string; offset?: string };
    const page = plannedCatalogPage({
      category: q.category,
      q: q.q,
      limit: Number(q.limit ?? 200) || 200,
      offset: Number(q.offset ?? 0) || 0,
    });
    return { ok: true, ...page, counts: plannedCategoryCounts() };
  });

  // ── Mobile Connect catalog (Android-first, shared backend) ──────────────
  app.get("/api/connect/mobile/catalog", async (req) => {
    const q = req.query as { category?: string; phase?: string };
    let entries = MOBILE_CATALOG;
    if (q.category) entries = entries.filter((e) => e.category === `mobile_${q.category}`);
    if (q.phase) entries = entries.filter((e) => e.phase === Number(q.phase));
    const toolCounts = new Map<string, number>();
    for (const m of allManifests()) toolCounts.set(m.app_id, m.actions.length);
    // Cloud provider coverage (Composio + Nango), deduped: the provider with
    // the most tools per app becomes chosenProvider.
    const cloud = await getCloudCatalog().catch(() => null);
    const covered = withProviderCoverage(entries, {
      composio: composioConfigured(),
      nango: nangoConfigured(),
      toolCounts,
      cloud: cloud?.byKey,
    });
    const cloudTotal = cloud?.apps.length ?? 0;
    return {
      ok: true,
      summary: { ...mobileCatalogSummary(), cloudApps: cloudTotal },
      integrationProviders: [
        { id: "native", configured: true },
        { id: "composio", configured: composioConfigured(), apps: cloud?.apps.filter((a) => a.providers.includes("composio")).length ?? 0 },
        { id: "nango", configured: nangoConfigured(), apps: cloud?.apps.filter((a) => a.providers.includes("nango")).length ?? 0 },
      ],
      entries: covered,
    };
  });

  // Client scans installed packages; server answers which are connectors
  // and whether the SAME account already has them connected on desktop.
  app.post("/api/connect/mobile/capabilities", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const body = (req.body ?? {}) as { installedPackages?: string[] };
    const pkgs = Array.isArray(body.installedPackages) ? body.installedPackages.map(String).filter(Boolean).slice(0, 500) : [];
    const connectedProviders = new Set(listConnections(user.userId).map((c) => String(c.provider).replace(/_/g, "-")));
    const caps = mobileCapabilities(pkgs, connectedProviders);
    return { ok: true, ...caps };
  });

  // Unified identity: same Supabase account on desktop + mobile sees the
  // same connections/permissions here.
  app.get("/api/connect/me", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const connections = listConnections(user.userId).map((c) => ({
      provider: String(c.provider),
      status: String(c.status),
      mode: String(c.mode),
      accountLabel: String(c.account_label ?? ""),
    }));
    return { ok: true, userId: user.userId, supabaseId: user.supabaseId ?? null, email: user.email, connections };
  });

  // Existing billing and usage records, with the same dual-auth mapping as Connect.
  app.get("/api/connect/billing", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const sub = db.prepare("SELECT plan, status, current_period_end AS periodEnd FROM subscriptions WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1")
      .get(user.userId) as Row | undefined;
    const orders = db.prepare("SELECT id, amount_paise AS amountPaise, status, created_at AS createdAt FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 20").all(user.userId);
    const { usageSummary } = await import("../usage.js");
    const usage = sub ? usageSummary(user.userId) : null;
    return { ok: true, subscription: sub ?? null, prompts: usage?.checks.ai_prompts ?? null, orders };
  });

  // ── OAuth start ──────────────────────────────────────────────────────────
  const oauthStartHandler = async (req: FastifyRequest, reply: import("fastify").FastifyReply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const lim = authLimiter.check(`connect-start:${user.userId}`);
    if (!lim.allowed) return reply.code(429).send({ error: `Too many attempts, retry in ${lim.retryAfterSec}s` });
    if (!vaultReady()) return reply.code(503).send({ error: "Connect vault is not configured on the server (CONNECT_MASTER_KEY)" });
    const body = (req.body ?? {}) as { provider?: string; mode?: string; clientId?: string; clientSecret?: string; redirectUri?: string };
    const provider = getProvider(String(body.provider ?? (req.params as { appId?: string })?.appId ?? ""));
    if (!provider) return reply.code(404).send({ error: `unknown provider ${String(body.provider ?? "")}` });
    if (provider.auth !== "oauth" || !provider.authorizeUrl || !provider.tokenUrl) {
      return reply.code(400).send({ error: `${provider.id} does not offer OAuth — use an API key/token connection instead` });
    }
    const mode = body.mode === "byo" ? "byo" : "managed";
    let clientId = "";
    let clientSecret = "";
    if (mode === "managed") {
      if (!managedAvailable(provider.id)) {
        return reply.code(400).send({ error: `managed OAuth is not configured for ${provider.id} on this server — use BYO credentials or an API key` });
      }
      ({ clientId, clientSecret } = managedClientCreds(provider.id));
    } else {
      clientId = String(body.clientId ?? "").trim();
      clientSecret = String(body.clientSecret ?? "").trim();
      if (!clientId) return reply.code(400).send({ error: "BYO mode requires your clientId" });
    }
    const redirectUri = String(body.redirectUri ?? `${publicBase(req)}/api/connect/oauth/callback`).trim();
    const state = randomToken(32);
    const stateHash = sha256Hex(state);
    const pkce = provider.pkce ? makePkcePair() : null;
    const stamp = now();
    db.prepare(
      `INSERT INTO connect_oauth_states (state_hash, user_id, provider, mode, code_verifier_enc, client_id_enc, client_secret_enc, redirect_uri, status, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
    ).run(
      stateHash,
      user.userId,
      provider.id,
      mode,
      pkce ? encryptSecret(pkce.verifier) : null,
      mode === "byo" ? encryptSecret(clientId) : null,
      mode === "byo" && clientSecret ? encryptSecret(clientSecret) : null,
      redirectUri,
      stamp + STATE_TTL_MS,
      stamp,
    );
    audit(user.userId, provider.id, "", "oauth.started", mode);
    return {
      ok: true,
      provider: provider.id,
      mode,
      authorizeUrl: buildAuthorizeUrl(provider, { clientId, redirectUri, state, challenge: pkce?.challenge }),
      stateId: stateHash,
      expiresAt: stamp + STATE_TTL_MS,
    };
  };
  app.post("/api/connect/oauth/start", oauthStartHandler);
  // Canonical alias (spec §13): POST /api/connectors/:appId/connect
  app.post("/api/connectors/:appId/connect", oauthStartHandler);

  // Provider callback under the canonical prefix: redirect to the primary
  // handler preserving the provider's query (code/state/error).
  app.get("/api/connectors/oauth/:provider/callback", async (req, reply) => {
    const qs = new URLSearchParams(req.query as Record<string, string>).toString();
    return reply.redirect(`/api/connect/oauth/callback${qs ? `?${qs}` : ""}`);
  });

  // ── OAuth callback (provider redirect target) ───────────────────────────
  app.get("/api/connect/oauth/callback", async (req, reply) => {
    const q = req.query as { code?: string; state?: string; error?: string };
    const html = (title: string, body: string, ok: boolean, status = 200) =>
      reply.code(status).header("content-type", "text/html; charset=utf-8").send(htmlPage(title, body, ok));
    if (!q.state) return html("Connect failed", "Missing OAuth state. Start the connection again from OpenSlash.", false, 400);
    const stateHash = sha256Hex(String(q.state));
    const row = db.prepare("SELECT * FROM connect_oauth_states WHERE state_hash = ?").get(stateHash) as Row | undefined;
    if (!row) return html("Connect failed", "Unknown or already-used OAuth state.", false, 400);
    if (Number(row.expires_at) < now()) {
      db.prepare("UPDATE connect_oauth_states SET status = 'error', error = 'expired' WHERE state_hash = ?").run(stateHash);
      return html("Connect expired", "This authorization took too long. Start the connection again from OpenSlash.", false, 400);
    }
    if (q.error) {
      db.prepare("UPDATE connect_oauth_states SET status = 'error', error = ? WHERE state_hash = ?").run(String(q.error).slice(0, 200), stateHash);
      audit(String(row.user_id), String(row.provider), "", "oauth.error", String(q.error).slice(0, 200));
      return html("Connect failed", `The provider returned an error (${String(q.error)}). You can close this tab.`, false, 400);
    }
    // Single-use claim: only one callback wins the pending -> processing race.
    const claim = db
      .prepare("UPDATE connect_oauth_states SET status = 'processing' WHERE state_hash = ? AND status = 'pending'")
      .run(stateHash) as unknown as { changes: number };
    if (!claim || claim.changes !== 1) {
      return html("Connect failed", "This authorization was already used. Start again from OpenSlash.", false, 409);
    }
    const provider = getProvider(String(row.provider));
    if (!provider) return html("Connect failed", "Unknown provider.", false, 500);
    try {
      const creds =
        row.mode === "byo"
          ? {
              clientId: row.client_id_enc ? decryptSecret(String(row.client_id_enc)) : "",
              clientSecret: row.client_secret_enc ? decryptSecret(String(row.client_secret_enc)) : "",
            }
          : managedClientCreds(provider.id);
      const codeVerifier = row.code_verifier_enc ? decryptSecret(String(row.code_verifier_enc)) : undefined;
      const tokens = await exchangeCode(
        provider,
        { code: String(q.code ?? ""), redirectUri: String(row.redirect_uri), codeVerifier },
        creds,
      );
      let accountId = "default";
      let label = "";
      try {
        const profile = await fetchProfile(provider, tokens.accessToken);
        accountId = profile.accountId || "default";
        label = profile.label;
      } catch {
        /* profile is best-effort; the token exchange already proved access */
      }
      const webhookSecret = provider.webhook ? randomToken(24) : undefined;
      const connectionId = upsertConnection({
        userId: String(row.user_id),
        provider: provider.id,
        mode: String(row.mode),
        accountId,
        accountLabel: label,
        tokens,
        creds: row.mode === "byo" ? creds : undefined,
        webhookSecret,
      });
      db.prepare("UPDATE connect_oauth_states SET status = 'connected', connection_id = ? WHERE state_hash = ?").run(connectionId, stateHash);
      void mirrorConnectionById(connectionId);
      const successUrl = String(process.env.CONNECT_SUCCESS_REDIRECT ?? "").trim();
      if (successUrl) {
        const target = successUrl.includes("?")
          ? `${successUrl}&provider=${encodeURIComponent(provider.id)}&connectionId=${encodeURIComponent(connectionId)}`
          : `${successUrl}?provider=${encodeURIComponent(provider.id)}&connectionId=${encodeURIComponent(connectionId)}`;
        return reply.redirect(target);
      }
      return html("Connected", `${provider.name} is connected to OpenSlash Connect. You can close this tab and return to the app.`, true);
    } catch (e) {
      const message = redactSecrets(e instanceof Error ? e.message : String(e), [String(q.code ?? "")]).slice(0, 300);
      db.prepare("UPDATE connect_oauth_states SET status = 'error', error = ? WHERE state_hash = ?").run(message, stateHash);
      audit(String(row.user_id), provider.id, "", "oauth.error", message);
      return html("Connect failed", "The token exchange failed. You can close this tab and try again from OpenSlash.", false, 502);
    }
  });

  // ── OAuth status poll (desktop) ──────────────────────────────────────────
  app.post("/api/connect/oauth/status", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const body = (req.body ?? {}) as { stateId?: string };
    const row = db.prepare("SELECT * FROM connect_oauth_states WHERE state_hash = ?").get(String(body.stateId ?? "")) as Row | undefined;
    if (!row || String(row.user_id) !== user.userId) return reply.code(404).send({ error: "unknown stateId" });
    return {
      ok: true,
      status: String(row.status),
      error: String(row.error ?? ""),
      provider: String(row.provider),
      connectionId: String(row.connection_id ?? ""),
    };
  });

  // ── Connections ──────────────────────────────────────────────────────────
  const listConnectionsHandler = async (req: FastifyRequest, reply: import("fastify").FastifyReply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const base = publicBase(req);
    const connections = [];
    // Only genuinely usable connections are listed: a saved row is not
    // "connected" until its credential actually resolves with the provider.
    for (const conn of listConnections(user.userId)) {
      const status = String(conn.status ?? "");
      if (!/^(active|connected|verified|ok)$/i.test(status)) continue;
      try {
        await validAccessToken(conn);
      } catch {
        continue;
      }
      const provider = getProvider(String(conn.provider));
      const webhookUrl = provider?.webhook ? `${base}/api/connect/webhooks/${conn.provider}/${conn.id}` : undefined;
      connections.push(publicConnection(conn, webhookUrl));
    }
    return { ok: true, connections };
  };
  app.get("/api/connect/connections", listConnectionsHandler);
  app.get("/api/connectors/connections", listConnectionsHandler);

  app.post("/api/connect/connections", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    if (!vaultReady()) return reply.code(503).send({ error: "Connect vault is not configured on the server (CONNECT_MASTER_KEY)" });
    const body = (req.body ?? {}) as { provider?: string; token?: string; apiKey?: string; label?: string };
    const provider = getProvider(String(body.provider ?? ""));
    if (!provider) return reply.code(404).send({ error: `unknown provider ${String(body.provider ?? "")}` });
    const key = String(body.token ?? body.apiKey ?? "").trim();
    if (key.length < 8) return reply.code(400).send({ error: "Provide a credential of at least 8 characters" });
    const id = genId("conn");
    const stamp = now();
    db.prepare(
      `INSERT INTO connect_connections (id, user_id, provider, account_id, account_label, mode, status, access_enc, created_at, updated_at)
       VALUES (?, ?, ?, '', ?, 'api_key', 'unverified', ?, ?, ?)`,
    ).run(id, user.userId, provider.id, String(body.label ?? "").slice(0, 120), encryptSecret(key), stamp, stamp);
    audit(user.userId, provider.id, id, "connection.created", "api_key");
    void mirrorConnectionById(id);
    const conn = getConnectionForUser(user.userId, id);
    return { ok: true, connection: conn ? publicConnection(conn) : null };
  });

  app.post("/api/connect/connections/:id/token", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const lim = apiLimiter.check(`connect-token:${user.userId}`);
    if (!lim.allowed) return reply.code(429).send({ error: `Too many attempts, retry in ${lim.retryAfterSec}s` });
    const { id } = req.params as { id: string };
    const body = (req.body ?? {}) as { provider?: string };
    const conn = findConnection(user.userId, String(body.provider ?? ""), id);
    if (!conn) return reply.code(404).send({ error: "connection not found" });
    try {
      const accessToken = await validAccessToken(conn);
      const fresh = getConnectionForUser(user.userId, String(conn.id));
      audit(user.userId, String(conn.provider), String(conn.id), "token.vended");
      return {
        ok: true,
        accessToken,
        provider: String(conn.provider),
        connectionId: String(conn.id),
        mode: String(conn.mode),
        expiresAt: typeof fresh?.expires_at === "number" ? fresh.expires_at : null,
      };
    } catch (e) {
      if (e instanceof ProviderError) return reply.code(e.status === 404 ? 404 : 401).send({ error: e.message, kind: e.kind });
      return reply.code(502).send({ error: "token vending failed" });
    }
  });

  // Broker vending by provider (mobile manager POSTs {provider} with the
  // user's Supabase JWT): resolve the user's connection for that provider.
  app.post("/api/connect/token", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const lim = apiLimiter.check(`connect-token:${user.userId}`);
    if (!lim.allowed) return reply.code(429).send({ error: `Too many attempts, retry in ${lim.retryAfterSec}s` });
    const body = (req.body ?? {}) as { provider?: string };
    const provider = String(body.provider ?? "").trim();
    if (!provider) return reply.code(400).send({ error: "provider is required" });
    const conn = listConnections(user.userId).find((c) => String(c.provider) === provider);
    if (!conn) return reply.code(404).send({ error: "connection not found" });
    try {
      const accessToken = await validAccessToken(conn);
      const fresh = getConnectionForUser(user.userId, String(conn.id));
      audit(user.userId, String(conn.provider), String(conn.id), "token.vended");
      return {
        ok: true,
        accessToken,
        provider: String(conn.provider),
        connectionId: String(conn.id),
        mode: String(conn.mode),
        expiresAt: typeof fresh?.expires_at === "number" ? fresh.expires_at : null,
      };
    } catch (e) {
      if (e instanceof ProviderError) return reply.code(e.status === 404 ? 404 : 401).send({ error: e.message, kind: e.kind });
      return reply.code(502).send({ error: "token vending failed" });
    }
  });

  app.post("/api/connect/connections/:id/refresh", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const { id } = req.params as { id: string };
    const conn = getConnectionForUser(user.userId, id);
    if (!conn) return reply.code(404).send({ error: "connection not found" });
    try {
      await forceRefresh(conn);
      const fresh = getConnectionForUser(user.userId, id);
      return { ok: true, connection: fresh ? publicConnection(fresh) : null };
    } catch (e) {
      if (e instanceof ProviderError) return reply.code(401).send({ error: e.message, kind: e.kind });
      return reply.code(502).send({ error: "refresh failed" });
    }
  });

  app.post("/api/connect/connections/:id/verify", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const { id } = req.params as { id: string };
    const conn = getConnectionForUser(user.userId, id);
    if (!conn) return reply.code(404).send({ error: "connection not found" });
    const provider = getProvider(String(conn.provider));
    if (!provider?.profile) {
      return reply.code(400).send({ error: `${provider?.id ?? "provider"} has no profile endpoint to verify against` });
    }
    try {
      const token = await validAccessToken(conn);
      const profile = await fetchProfile(provider, token);
      const stamp = now();
      db.prepare(
        "UPDATE connect_connections SET account_label = COALESCE(NULLIF(?, ''), account_label), status = 'connected', last_verified_at = ?, updated_at = ? WHERE id = ?",
      ).run(profile.label, stamp, stamp, id);
      audit(user.userId, String(conn.provider), id, "connection.verified", profile.label);
      void mirrorConnectionById(id);
      const fresh = getConnectionForUser(user.userId, id);
      return { ok: true, connection: fresh ? publicConnection(fresh) : null, accountId: profile.accountId };
    } catch (e) {
      if (e instanceof ProviderError) {
        db.prepare("UPDATE connect_connections SET status = 'error', updated_at = ? WHERE id = ?").run(now(), id);
        return reply.code(401).send({ error: e.message, kind: e.kind });
      }
      return reply.code(502).send({ error: "verification failed" });
    }
  });

  app.get("/api/connect/connections/:id/webhook-secret", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const { id } = req.params as { id: string };
    const conn = getConnectionForUser(user.userId, id);
    if (!conn) return reply.code(404).send({ error: "connection not found" });
    const secret = connectionWebhookSecret(conn);
    if (!secret) return reply.code(404).send({ error: "this connection has no webhook secret" });
    return { ok: true, secret };
  });

  app.delete("/api/connect/connections/:id", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const { id } = req.params as { id: string };
    const done = await revokeConnection(user.userId, id);
    if (!done) return reply.code(404).send({ error: "connection not found" });
    return { ok: true };
  });

  // ── Webhook events (owner read lane for triggers) ───────────────────────
  app.get("/api/connect/events", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const q = req.query as { since?: string; limit?: string };
    const since = Number(q.since ?? 0) || 0;
    const limit = Math.min(Math.max(Number(q.limit ?? 50) || 50, 1), 200);
    const rows = db
      .prepare("SELECT * FROM connect_events WHERE user_id = ? AND id > ? ORDER BY id ASC LIMIT ?")
      .all(user.userId, since, limit) as Row[];
    return {
      ok: true,
      events: rows.map((r) => ({
        id: Number(r.id),
        provider: String(r.provider),
        connectionId: String(r.connection_id),
        eventType: String(r.event_type ?? ""),
        providerEventId: String(r.provider_event_id ?? ""),
        payload: String(r.payload ?? "{}"),
        signatureOk: Number(r.signature_ok ?? 0) === 1,
        createdAt: Number(r.created_at ?? 0),
      })),
    };
  });

  // ── Universal file transfer (Supabase Storage staging) ──────────────────
  app.post("/api/connect/files/init", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const body = (req.body ?? {}) as { fileName?: string; mimeType?: string; sizeBytes?: number; sha256?: string };
    const size = Number(body.sizeBytes ?? 0);
    if (!body.fileName || !Number.isFinite(size) || size <= 0) return reply.code(400).send({ errorKind: "validation", error: "Provide fileName and sizeBytes" });
    if (size > MAX_FILE_BYTES) return reply.code(413).send({ errorKind: "too-large", error: `file exceeds ${MAX_FILE_BYTES / 1024 / 1024}MB limit` });
    try {
      const row = createFileRow({
        userId: user.userId,
        fileName: String(body.fileName),
        mimeType: String(body.mimeType ?? "application/octet-stream"),
        sizeBytes: size,
        sha256: String(body.sha256 ?? ""),
      });
      const uploadUrl = await storageSignedUploadUrl(String(row.storage_path));
      return { ok: true, file: publicFile(row), uploadUrl, uploadInstructions: "PUT the file bytes to uploadUrl, then POST /api/connect/files/:id/complete (optionally with sha256 to verify)." };
    } catch (e) {
      return sendProviderError(reply, e);
    }
  });

  app.post("/api/connect/files", { bodyLimit: 32 * 1024 * 1024 }, async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const body = (req.body ?? {}) as { fileName?: string; mimeType?: string; contentBase64?: string; sha256?: string; ttlDays?: number };
    if (!body.fileName || !body.contentBase64) return reply.code(400).send({ errorKind: "validation", error: "Provide fileName and contentBase64" });
    try {
      const row = await stageBytesFromBase64(user.userId, {
        fileName: String(body.fileName),
        mimeType: String(body.mimeType ?? "application/octet-stream"),
        contentBase64: String(body.contentBase64),
        expectedSha256: body.sha256 ? String(body.sha256) : undefined,
        ttlMs: body.ttlDays ? Number(body.ttlDays) * 24 * 60 * 60 * 1000 : undefined,
      });
      return { ok: true, file: publicFile(row) };
    } catch (e) {
      return sendProviderError(reply, e);
    }
  });

  app.post("/api/connect/files/:id/complete", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const { id } = req.params as { id: string };
    const body = (req.body ?? {}) as { sha256?: string };
    try {
      const row = await completeStagedUpload(user.userId, id, body.sha256 ? String(body.sha256) : undefined);
      return { ok: true, file: publicFile(row) };
    } catch (e) {
      return sendProviderError(reply, e);
    }
  });

  app.get("/api/connect/files", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    return { ok: true, files: listFiles(user.userId).map(publicFile), adapters: IMPLEMENTED_ADAPTERS, maxBytes: MAX_FILE_BYTES };
  });

  app.get("/api/connect/files/:id/download-url", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const { id } = req.params as { id: string };
    const row = getFileForUser(user.userId, id);
    if (!row) return reply.code(404).send({ error: "file not found" });
    try {
      const url = await storageSignedDownloadUrl(String(row.storage_path));
      return { ok: true, url, expiresInSec: 3600 };
    } catch (e) {
      return sendProviderError(reply, e);
    }
  });

  app.post("/api/connect/files/:id/transfer", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const { id } = req.params as { id: string };
    const body = (req.body ?? {}) as TransferOpts;
    if (!body.provider) return reply.code(400).send({ errorKind: "validation", error: "Provide provider" });
    try {
      const row = await transferFile(user.userId, id, body);
      return { ok: true, file: publicFile(row) };
    } catch (e) {
      return sendProviderError(reply, e);
    }
  });

  app.delete("/api/connect/files/:id", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const { id } = req.params as { id: string };
    const done = await deleteFile(user.userId, id);
    if (!done) return reply.code(404).send({ error: "file not found" });
    return { ok: true };
  });

  // ── Gmail Watch / Drive push subscriptions + DLQ ────────────────────────
  const createSubscriptionHandler = async (req: FastifyRequest, reply: import("fastify").FastifyReply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const body = (req.body ?? {}) as { provider?: string; connectionId?: string; triggerId?: string };
    const provider = String(body.provider ?? "");
    try {
      const conn = findConnection(user.userId, provider, body.connectionId);
      const webhookAddress =
        provider === "google_drive" && conn ? `${publicBase(req)}/api/connect/webhooks/google_drive/${conn.id}` : undefined;
      const row = await createSubscription(user.userId, {
        provider,
        connectionId: body.connectionId,
        triggerId: body.triggerId,
        webhookAddress,
      });
      return { ok: true, subscription: publicSubscription(row) };
    } catch (e) {
      return sendProviderError(reply, e);
    }
  };
  app.post("/api/connect/subscriptions", createSubscriptionHandler);
  app.post("/api/connectors/triggers/subscribe", createSubscriptionHandler);

  app.get("/api/connect/subscriptions", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    return { ok: true, subscriptions: listSubscriptions(user.userId).map(publicSubscription) };
  });

  app.delete("/api/connect/subscriptions/:id", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const { id } = req.params as { id: string };
    const done = await deleteSubscription(user.userId, id);
    if (!done) return reply.code(404).send({ error: "subscription not found" });
    return { ok: true };
  });

  app.get("/api/connect/dlq", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    return {
      ok: true,
      deadLetters: listDeadLetters(user.userId).map((r) => ({
        id: Number(r.id),
        kind: String(r.kind),
        connectionId: String(r.connection_id ?? ""),
        detail: String(r.detail ?? ""),
        attempts: Number(r.attempts ?? 0),
        createdAt: Number(r.created_at ?? 0),
      })),
    };
  });

  app.post("/api/connect/dlq/:id/replay", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const { id } = req.params as { id: string };
    try {
      const done = await replayDeadLetter(user.userId, Number(id));
      if (!done) return reply.code(404).send({ error: "dead letter or its subscription not found" });
      return { ok: true };
    } catch (e) {
      return sendProviderError(reply, e);
    }
  });

  // ── Canonical /api/connectors/* (spec §13 — same store/handlers) ─────────
  app.get("/api/connectors/apps", async () => ({ ok: true, apps: allManifests() }));

  app.get("/api/connectors/apps/:appId", async (req, reply) => {
    const { appId } = req.params as { appId: string };
    const manifest = allManifests().find((m) => m.app_id === appId);
    if (!manifest) return reply.code(404).send({ errorKind: "RESOURCE_NOT_FOUND", error: `unknown app ${appId}` });
    return { ok: true, app: manifest };
  });

  app.get("/api/connectors/apps/:appId/actions", async (req, reply) => {
    const { appId } = req.params as { appId: string };
    const manifest = allManifests().find((m) => m.app_id === appId);
    if (!manifest) return reply.code(404).send({ errorKind: "RESOURCE_NOT_FOUND", error: `unknown app ${appId}` });
    return { ok: true, app_id: appId, actions: manifest.actions };
  });

  app.get("/api/connectors/apps/:appId/triggers", async (req, reply) => {
    const { appId } = req.params as { appId: string };
    const manifest = allManifests().find((m) => m.app_id === appId);
    if (!manifest) return reply.code(404).send({ errorKind: "RESOURCE_NOT_FOUND", error: `unknown app ${appId}` });
    return { ok: true, app_id: appId, triggers: getAdapter(appId).getTriggers() };
  });

  app.get("/api/connectors/actions/:actionId", async (req, reply) => {
    const { actionId } = req.params as { actionId: string };
    const q = req.query as { app?: string; app_id?: string };
    let appId = q.app ?? q.app_id ?? "";
    let bare = actionId;
    const dot = actionId.indexOf(".");
    if (!appId && dot > 0) {
      const prefix = actionId.slice(0, dot);
      if (allManifests().some((m) => m.app_id === prefix)) appId = prefix;
    }
    if (!appId) return reply.code(400).send({ errorKind: "VALIDATION_ERROR", error: "pass ?app=<app_id> or use <app>.<action> ids" });
    const manifest = allManifests().find((m) => m.app_id === appId);
    const action = manifest?.actions.find((a) => a.id === bare || a.qualified_id === bare || `${appId}.${a.id}` === actionId);
    if (!manifest || !action) return reply.code(404).send({ errorKind: "UNSUPPORTED_ACTION", error: `unknown action ${actionId} for ${appId}` });
    return { ok: true, app_id: appId, action };
  });

  app.post("/api/connectors/execute", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const body = (req.body ?? {}) as {
      app_id?: string; appId?: string; provider?: string;
      action_id?: string; actionId?: string;
      connection_id?: string; connectionId?: string;
      input?: Record<string, unknown>; params?: Record<string, unknown>;
      idempotency_key?: string; idempotencyKey?: string;
      approvalToken?: string;
    };
    const appId = String(body.app_id ?? body.appId ?? body.provider ?? "");
    const actionId = String(body.action_id ?? body.actionId ?? "");
    if (!appId || !actionId) return reply.code(400).send({ errorKind: "VALIDATION_ERROR", error: "Provide app_id and action_id" });
    const operation = {
      userId: user.userId,
      appId,
      actionId,
      connectionId: body.connection_id ?? body.connectionId,
      input: body.input ?? body.params ?? {},
      idempotencyKey: body.idempotency_key ?? body.idempotencyKey,
    };
    if (body.approvalToken) {
      const review = requestReview(user.userId, "native", operation, body.approvalToken);
      if (review) return reply.code(409).send({ error: "Review expired or details changed. Request a new review." });
    }
    const result = await getAdapter(appId).executeAction({ ...operation, approved: Boolean(body.approvalToken) });
    if (result.status === "approval_required") {
      const challenge = requestReview(user.userId, "native", operation, null);
      return { ...result, approvalToken: challenge?.approvalToken, expiresAt: challenge?.expiresAt };
    }
    return result;
  });

  app.get("/api/connectors/executions", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const q = req.query as { provider?: string; app_id?: string; limit?: string };
    const rows = listExecutions(user.userId, { provider: q.provider ?? q.app_id, limit: Number(q.limit ?? 50) || 50 });
    return { ok: true, executions: rows.map(publicExecution) };
  });

  app.get("/api/connectors/executions/:executionId", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const { executionId } = req.params as { executionId: string };
    const row = getExecution(user.userId, executionId);
    if (!row) return reply.code(404).send({ errorKind: "RESOURCE_NOT_FOUND", error: "execution not found" });
    return { ok: true, execution: publicExecution(row) };
  });

  app.get("/api/connectors/connections/:connectionId", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const { connectionId } = req.params as { connectionId: string };
    const conn = getConnectionForUser(user.userId, connectionId);
    if (!conn) return reply.code(404).send({ error: "connection not found" });
    const provider = getProvider(String(conn.provider));
    const webhookUrl = provider?.webhook ? `${publicBase(req)}/api/connect/webhooks/${conn.provider}/${conn.id}` : undefined;
    return { ok: true, connection: publicConnection(conn, webhookUrl) };
  });

  const setDefaultHandler = async (req: FastifyRequest, reply: import("fastify").FastifyReply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const params = req.params as { id?: string; connectionId?: string };
    const updated = setDefaultConnection(user.userId, String(params.connectionId ?? params.id ?? ""));
    if (!updated) return reply.code(404).send({ error: "connection not found" });
    return { ok: true, connection: publicConnection(updated) };
  };
  app.post("/api/connect/connections/:id/set-default", setDefaultHandler);
  app.post("/api/connectors/connections/:connectionId/set-default", setDefaultHandler);

  app.post("/api/connectors/connections/:connectionId/refresh", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const { connectionId } = req.params as { connectionId: string };
    const conn = getConnectionForUser(user.userId, connectionId);
    if (!conn) return reply.code(404).send({ error: "connection not found" });
    try {
      await getAdapter(String(conn.provider)).refreshCredentials(conn);
      const fresh = getConnectionForUser(user.userId, connectionId);
      return { ok: true, connection: fresh ? publicConnection(fresh) : null };
    } catch (e) {
      return sendProviderError(reply, e);
    }
  });

  app.post("/api/connectors/connections/:connectionId/test", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const { connectionId } = req.params as { connectionId: string };
    const conn = getConnectionForUser(user.userId, connectionId);
    if (!conn) return reply.code(404).send({ error: "connection not found" });
    try {
      const tested = await getAdapter(String(conn.provider)).testConnection(conn);
      const stamp = now();
      db.prepare("UPDATE connect_connections SET status = 'connected', last_verified_at = ?, updated_at = ? WHERE id = ?").run(stamp, stamp, connectionId);
      const fresh = getConnectionForUser(user.userId, connectionId);
      return { ok: true, accountId: tested.accountId, accountLabel: tested.label, connection: fresh ? publicConnection(fresh) : null };
    } catch (e) {
      if (e instanceof ProviderError) {
        db.prepare("UPDATE connect_connections SET status = 'error', updated_at = ? WHERE id = ?").run(now(), connectionId);
        return reply.code(401).send({ error: e.message, errorKind: e.kind === "invalid-grant" ? "AUTH_EXPIRED" : "AUTH_INVALID" });
      }
      return sendProviderError(reply, e);
    }
  });

  app.post("/api/connectors/connections/:connectionId/disconnect", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const { connectionId } = req.params as { connectionId: string };
    const done = await revokeConnection(user.userId, connectionId);
    if (!done) return reply.code(404).send({ error: "connection not found" });
    return { ok: true };
  });

  app.post("/api/connectors/triggers/:subscriptionId/unsubscribe", async (req, reply) => {
    const user = await resolveUser(req);
    if (!user) return reply.code(401).send({ error: "Not authenticated" });
    const { subscriptionId } = req.params as { subscriptionId: string };
    const done = await deleteSubscription(user.userId, subscriptionId);
    if (!done) return reply.code(404).send({ error: "subscription not found" });
    return { ok: true };
  });

  // ── Webhook ingress (signed by the provider, no user auth) ──────────────
  const webhookHandler = async (req: FastifyRequest, reply: any) => {
    const { provider: providerId, id } = req.params as { provider: string; id: string };
    const provider = getProvider(providerId);
    if (!provider?.webhook) return reply.code(404).send({ error: "webhooks not supported for this provider" });
    const conn = db.prepare("SELECT * FROM connect_connections WHERE id = ? AND provider = ?").get(id, providerId) as Row | undefined;
    if (!conn) return reply.code(404).send({ error: "connection not found" });
    const raw = String((req as unknown as { rawBody?: string }).rawBody ?? JSON.stringify(req.body ?? {}));
    const storedSecret = connectionWebhookSecret(conn);
    let signatureOk = false;
    if (provider.webhook.kind === "github-hmac") {
      signatureOk = Boolean(storedSecret) && verifyGithubSignature(storedSecret ?? "", raw, String(req.headers["x-hub-signature-256"] ?? ""));
    } else if (provider.webhook.kind === "slack-signing") {
      const secret = providerSigningSecret(provider.id) || storedSecret || "";
      signatureOk = Boolean(secret) && verifySlackSignature(secret, String(req.headers["x-slack-request-timestamp"] ?? ""), raw, String(req.headers["x-slack-signature"] ?? ""));
    } else if (provider.webhook.kind === "google-drive") {
      // Drive watch channels echo the per-connection token we registered.
      const provided = String(req.headers["x-goog-channel-token"] ?? "");
      signatureOk = Boolean(storedSecret) && timingSafeEqualStr(storedSecret ?? "", provided);
    } else if (provider.webhook.kind === "pubsub-push") {
      const expected = String(process.env.GMAIL_PUSH_VERIFICATION_TOKEN ?? "").trim();
      const q = (req.query ?? {}) as { token?: string };
      const provided = String(q.token ?? req.headers["x-goog-pubsub-verification"] ?? "");
      signatureOk = Boolean(expected) && timingSafeEqualStr(expected, provided);
    } else {
      signatureOk = Boolean(storedSecret) && verifyGenericSignature(storedSecret ?? "", raw, String(req.headers["x-connect-signature"] ?? ""));
    }
    const bodyObj = (req.body ?? {}) as Record<string, unknown>;
    const nestedEvent = (bodyObj.event ?? {}) as Record<string, unknown>;
    const pubsubMessage = (bodyObj.message ?? {}) as Record<string, unknown>;
    const eventType =
      provider.webhook.kind === "github-hmac"
        ? String(req.headers["x-github-event"] ?? "")
        : provider.webhook.kind === "google-drive"
          ? String(req.headers["x-goog-resource-state"] ?? "change")
          : provider.webhook.kind === "pubsub-push"
            ? "gmail_notification"
            : String(bodyObj.type ?? nestedEvent.type ?? "");
    const providerEventId =
      provider.webhook.kind === "github-hmac"
        ? String(req.headers["x-github-delivery"] ?? "")
        : provider.webhook.kind === "google-drive"
          ? `${String(req.headers["x-goog-channel-id"] ?? "")}:${String(req.headers["x-goog-message-number"] ?? "")}`
          : provider.webhook.kind === "pubsub-push"
            ? String(pubsubMessage.messageId ?? req.headers["x-goog-pubsub-message-id"] ?? "")
            : String(bodyObj.event_id ?? req.headers["x-connect-event-id"] ?? "");
    if (!signatureOk) {
      audit(String(conn.user_id), provider.id, id, "webhook.bad-signature", eventType);
      return reply.code(401).send({ error: "invalid webhook signature" });
    }
    if (providerEventId) {
      const dup = db
        .prepare("SELECT id FROM connect_events WHERE connection_id = ? AND provider_event_id = ? LIMIT 1")
        .get(id, providerEventId) as Row | undefined;
      if (dup) return reply.code(200).send({ ok: true, duplicate: true });
    }
    const info = db
      .prepare(
        "INSERT INTO connect_events (user_id, provider, connection_id, event_type, provider_event_id, payload, signature_ok, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)",
      )
      .run(String(conn.user_id), provider.id, id, eventType, providerEventId, raw.slice(0, 65_536), now()) as unknown as { lastInsertRowid: number | bigint };
    audit(String(conn.user_id), provider.id, id, "webhook.received", eventType);
    void mirrorEvent({
      userId: String(conn.user_id),
      provider: provider.id,
      connectionId: id,
      eventType,
      providerEventId,
      payloadRaw: raw,
      signatureOk: true,
    });
    return reply.code(202).send({ ok: true, eventId: Number(info.lastInsertRowid) });
  };
  app.post("/api/connect/webhooks/:provider/:id", webhookHandler);
  app.post("/api/connectors/webhooks/:provider/:id", webhookHandler);
}

export { redactSecrets };
