/**
 * OpenSlash Connect cloud provider catalog.
 *
 * Merges the two hosted integration providers behind OpenSlash Connect:
 *   - Composio (toolkits + executable tools)
 *   - Nango (API providers + catalog template tools)
 *
 * Rule: ONE row per app. When the same app exists in both providers, the
 * row keeps the provider that exposes the MOST tools as `chosenProvider`;
 * `providers[]` still records every lane that can serve the app.
 *
 * Both provider keys stay server-side (env): the catalog only exposes
 * public metadata (names, icons, counts, provider ids).
 */
import { composioConfigured } from "./composio.js";
import { nangoConfigured } from "./nango.js";
import { NANGO_TOOL_COUNTS } from "./nangoToolCounts.js";

const COMPOSIO_V3 = "https://backend.composio.dev/api/v3";
const COMPOSIO_V31 = "https://backend.composio.dev/api/v3.1";
const NANGO_API = "https://api.nango.dev";

const CATALOG_TTL_MS = 30 * 60 * 1000;
const TOOL_TTL_MS = 30 * 60 * 1000;

export interface CloudApp {
  /** Canonical app id (prefers the Composio toolkit slug). */
  appId: string;
  /** Normalised dedupe key (lowercase alphanumerics). */
  key: string;
  name: string;
  category: string;
  icon: string;
  /** Every provider that can serve this app. */
  providers: string[];
  /** Provider with the most tools — the lane OpenSlash uses first. */
  chosenProvider: string;
  /** Executable tool count of the chosen provider. */
  toolCount: number;
  toolsByProvider: Record<string, number>;
  composioSlug?: string;
  nangoProvider?: string;
  nangoAuthMode?: string;
  keywords: string;
}

interface ComposioToolkit {
  slug: string;
  name: string;
  meta?: { tools_count?: number; logo?: string; categories?: Array<{ name?: string } | string> };
}

interface NangoProvider {
  name: string;
  display_name?: string;
  logo_url?: string;
  auth_mode?: string;
  categories?: string[];
}

/** Aliases so the same app from different providers collapses to one key. */
const ALIASES: Record<string, string> = {
  googlemail: "gmail",
  googlesheet: "googlesheets",
  googledoc: "googledocs",
  microsoftoutlook: "outlook",
};

export function appKey(raw: string): string {
  const k = String(raw ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return ALIASES[k] ?? k;
}

function firstCategory(value: unknown, fallback: string): string {
  if (Array.isArray(value)) {
    for (const c of value) {
      if (typeof c === "string" && c.trim()) return c.trim().toLowerCase();
      if (c && typeof c === "object" && typeof (c as { name?: unknown }).name === "string") {
        const n = (c as { name: string }).name.trim();
        if (n) return n.toLowerCase();
      }
    }
  }
  return fallback;
}

function composioKey(): string {
  return String(process.env.COMPOSIO_API_KEY ?? "").trim();
}

function nangoKey(): string {
  return String(process.env.NANGO_SECRET_KEY ?? "").trim();
}

async function fetchComposioToolkits(): Promise<ComposioToolkit[]> {
  const key = composioKey();
  if (!key) return [];
  const out: ComposioToolkit[] = [];
  let cursor = "";
  for (let page = 0; page < 5; page++) {
    const url = `${COMPOSIO_V3}/toolkits?limit=1000${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`;
    const res = await fetch(url, {
      headers: { "x-api-key": key, Accept: "application/json" },
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) break;
    const data = (await res.json().catch(() => ({}))) as {
      items?: ComposioToolkit[];
      next_cursor?: string | null;
    };
    const items = Array.isArray(data.items) ? data.items : [];
    out.push(...items);
    cursor = String(data.next_cursor ?? "");
    if (!cursor || items.length === 0) break;
  }
  return out;
}

async function fetchNangoProviders(): Promise<NangoProvider[]> {
  const key = nangoKey();
  if (!key) return [];
  const res = await fetch(`${NANGO_API}/providers`, {
    headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) return [];
  const data = (await res.json().catch(() => ({}))) as { data?: NangoProvider[] };
  return Array.isArray(data.data) ? data.data : [];
}

/** Live Nango tool count override (snapshot in nangoToolCounts.ts is the
 *  offline baseline). */
const nangoCountCache = new Map<string, { count: number; at: number }>();

function nangoToolCount(provider: string): number {
  const cached = nangoCountCache.get(provider);
  if (cached && Date.now() - cached.at < TOOL_TTL_MS) return cached.count;
  const known = NANGO_TOOL_COUNTS[provider];
  return typeof known === "number" ? known : 0;
}

interface CloudCatalog {
  apps: CloudApp[];
  byKey: Map<string, CloudApp>;
  at: number;
  composio: boolean;
  nango: boolean;
}

let catalogCache: CloudCatalog | null = null;
let catalogInFlight: Promise<CloudCatalog> | null = null;

function buildCloudCatalog(toolkits: ComposioToolkit[], providers: NangoProvider[]): CloudApp[] {
  const byKey = new Map<string, CloudApp>();

  const ensure = (key: string, seed: { appId: string; name: string; category: string; icon: string }): CloudApp => {
    let app = byKey.get(key);
    if (!app) {
      app = {
        appId: seed.appId,
        key,
        name: seed.name,
        category: seed.category,
        icon: seed.icon,
        providers: [],
        chosenProvider: "",
        toolCount: 0,
        toolsByProvider: {},
        keywords: "",
      };
      byKey.set(key, app);
    }
    return app;
  };

  for (const tk of toolkits) {
    const slug = String(tk.slug ?? "").trim();
    if (!slug) continue;
    const key = appKey(slug);
    const tools = Math.max(0, Number(tk.meta?.tools_count ?? 0) || 0);
    const app = ensure(key, {
      appId: slug,
      name: String(tk.name ?? slug),
      category: firstCategory(tk.meta?.categories, "integrations"),
      icon: String(tk.meta?.logo ?? ""),
    });
    app.composioSlug = slug;
    app.toolsByProvider.composio = tools;
    if (!app.providers.includes("composio")) app.providers.push("composio");
    if (!app.icon) app.icon = String(tk.meta?.logo ?? "");
  }

  for (const p of providers) {
    const name = String(p.name ?? "").trim();
    if (!name) continue;
    const key = appKey(name);
    const tools = nangoToolCount(name);
    const app = ensure(key, {
      appId: name,
      name: String(p.display_name ?? name),
      category: firstCategory(p.categories, "integrations"),
      icon: String(p.logo_url ?? ""),
    });
    app.nangoProvider = name;
    app.nangoAuthMode = String(p.auth_mode ?? "");
    app.toolsByProvider.nango = tools;
    if (!app.providers.includes("nango")) app.providers.push("nango");
    if (!app.icon) app.icon = String(p.logo_url ?? "");
    if (!app.name) app.name = String(p.display_name ?? name);
  }

  for (const app of byKey.values()) {
    // Provider with the most tools wins. Tie → composio, then nango.
    const ranked = [...app.providers].sort((a, b) => {
      const diff = (app.toolsByProvider[b] ?? 0) - (app.toolsByProvider[a] ?? 0);
      if (diff !== 0) return diff;
      return a === "composio" ? -1 : b === "composio" ? 1 : 0;
    });
    app.chosenProvider = ranked[0] ?? "";
    app.toolCount = app.toolsByProvider[app.chosenProvider] ?? 0;
    app.keywords = `${app.appId} ${app.composioSlug ?? ""} ${app.nangoProvider ?? ""} ${app.name}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  return [...byKey.values()];
}

export async function getCloudCatalog(): Promise<CloudCatalog> {
  const fresh = catalogCache && Date.now() - catalogCache.at < CATALOG_TTL_MS;
  if (fresh && catalogCache) return catalogCache;
  if (catalogInFlight) return catalogInFlight;
  catalogInFlight = (async () => {
    const composio = composioConfigured();
    const nango = nangoConfigured();
    const [toolkits, providers] = await Promise.all([
      composio ? fetchComposioToolkits().catch(() => []) : Promise.resolve([]),
      nango ? fetchNangoProviders().catch(() => []) : Promise.resolve([]),
    ]);
    const apps = buildCloudCatalog(toolkits, providers);
    const catalog: CloudCatalog = {
      apps,
      byKey: new Map(apps.map((a) => [a.key, a])),
      at: Date.now(),
      composio,
      nango,
    };
    if (apps.length > 0) catalogCache = catalog;
    return catalog;
  })();
  try {
    return await catalogInFlight;
  } finally {
    catalogInFlight = null;
  }
}

export async function searchCloudApps(opts: { q?: string; limit?: number; offset?: number; provider?: string; excludeKeys?: Set<string> }) {
  const catalog = await getCloudCatalog();
  const q = String(opts.q ?? "").trim().toLowerCase();
  let apps = catalog.apps;
  if (opts.excludeKeys) apps = apps.filter(a => !opts.excludeKeys?.has(a.key));
  if (opts.provider) {
    const p = opts.provider.toLowerCase();
    apps = apps.filter((a) => a.providers.includes(p));
  }
  if (q) {
    const terms = q.split(/\s+/).filter(Boolean);
    apps = apps.filter((a) => terms.every((t) => a.keywords.includes(t)));
  }
  const sorted = [...apps].sort((a, b) => b.toolCount - a.toolCount);
  const limit = Math.min(200, Math.max(1, Number(opts.limit ?? 60) || 60));
  const offset = Math.max(0, Number(opts.offset ?? 0) || 0);
  return {
    total: sorted.length,
    totalAll: catalog.apps.length,
    offset,
    limit,
    apps: sorted.slice(offset, offset + limit),
    providers: {
      composio: { configured: catalog.composio },
      nango: { configured: catalog.nango },
    },
  };
}

/* ── Composio connect + tools ─────────────────────────────────────────── */

interface ComposioAuthConfig {
  id?: string;
  auth_config?: { id?: string };
}

export async function listComposioTools(slug: string): Promise<Array<{ slug: string; name: string; description?: string }>> {
  const key = composioKey();
  if (!key) return [];
  const res = await fetch(`${COMPOSIO_V31}/tools?toolkit_slug=${encodeURIComponent(slug)}&limit=200`, {
    headers: { "x-api-key": key, Accept: "application/json" },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) return [];
  const data = (await res.json().catch(() => ({}))) as {
    items?: Array<{ slug?: string; name?: string; description?: string }>;
  };
  return (data.items ?? [])
    .filter((t) => t.slug)
    .map((t) => ({ slug: String(t.slug), name: String(t.name ?? t.slug), description: t.description }));
}

async function ensureComposioAuthConfig(slug: string, displayName: string): Promise<string> {
  const key = composioKey();
  const headers = { "x-api-key": key, "Content-Type": "application/json", Accept: "application/json" };
  // Reuse an existing auth config for the toolkit when present.
  const existing = await fetch(`${COMPOSIO_V31}/auth_configs?toolkit_slug=${encodeURIComponent(slug)}&limit=20`, {
    headers,
    signal: AbortSignal.timeout(30_000),
  }).catch(() => null);
  if (existing?.ok) {
    const data = (await existing.json().catch(() => ({}))) as { items?: ComposioAuthConfig[] };
    const first = (data.items ?? [])[0];
    const id = String(first?.id ?? first?.auth_config?.id ?? "");
    if (id) return id;
  }
  const created = await fetch(`${COMPOSIO_V31}/auth_configs`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      toolkit: { slug },
      auth_config: { name: displayName.slice(0, 60), type: "use_composio_managed_auth" },
    }),
    signal: AbortSignal.timeout(30_000),
  });
  const data = (await created.json().catch(() => ({}))) as ComposioAuthConfig & { error?: { message?: string } };
  if (!created.ok) {
    throw new ComposioConnectError(created.status, String(data.error?.message ?? `composio_auth_config_http_${created.status}`).slice(0, 240));
  }
  const id = String(data.id ?? data.auth_config?.id ?? "");
  if (!id) throw new ComposioConnectError(502, "composio_auth_config_missing_id");
  return id;
}

export class ComposioConnectError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function createComposioConnectLink(
  userId: string,
  slug: string,
  displayName: string,
  callbackUrl?: string,
): Promise<{ redirectUrl: string; authConfigId: string }> {
  const key = composioKey();
  if (!key) throw new ComposioConnectError(503, "composio_not_configured");
  const authConfigId = await ensureComposioAuthConfig(slug, displayName || slug);
  const res = await fetch(`${COMPOSIO_V31}/connected_accounts/link`, {
    method: "POST",
    headers: { "x-api-key": key, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      auth_config_id: authConfigId,
      user_id: userId,
      ...(callbackUrl ? { callback_url: callbackUrl } : {}),
    }),
    signal: AbortSignal.timeout(30_000),
  });
  const data = (await res.json().catch(() => ({}))) as {
    redirect_url?: string;
    redirectUrl?: string;
    error?: { message?: string };
  };
  if (!res.ok) {
    throw new ComposioConnectError(res.status, String(data.error?.message ?? `composio_link_http_${res.status}`).slice(0, 240));
  }
  const redirectUrl = String(data.redirect_url ?? data.redirectUrl ?? "");
  if (!redirectUrl) throw new ComposioConnectError(502, "composio_link_missing_redirect");
  return { redirectUrl, authConfigId };
}

/** Decode the email claim from a Google/OIDC id_token without exposing it. */
function emailFromAccount(item: { data?: unknown }): string {
  try {
    const data = item.data as Record<string, unknown> | undefined;
    if (!data) return "";
    const direct = data.email ?? data.username;
    if (typeof direct === "string" && direct.includes("@")) return direct.trim().toLowerCase();
    const idToken = data.id_token ?? data.idToken;
    if (typeof idToken !== "string") return "";
    const part = idToken.split(".")[1];
    if (!part) return "";
    const json = Buffer.from(part.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
    const claims = JSON.parse(json) as { email?: string };
    return String(claims.email ?? "").trim().toLowerCase();
  } catch {
    return "";
  }
}

const emailCache = new Map<string, string>();

/** Resolve the verified email for a `supa:<uuid>` identity via Supabase admin. */
export async function emailForConnectUser(userId: string): Promise<string> {
  const rawId = userId.startsWith("supa:") ? userId.slice(5) : userId;
  if (!/^[0-9a-f-]{20,}$/i.test(rawId)) return "";
  const cached = emailCache.get(rawId);
  if (cached) return cached;
  const base = String(process.env.SUPABASE_URL ?? "").trim().replace(/\/+$/, "");
  const service = String(process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  const id = rawId;
  if (!base || !service) return "";
  try {
    const res = await fetch(`${base}/auth/v1/admin/users/${encodeURIComponent(id)}`, {
      headers: { apikey: service, Authorization: `Bearer ${service}`, Accept: "application/json" },
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) return "";
    const user = (await res.json().catch(() => ({}))) as { email?: string };
    const email = String(user.email ?? "").trim().toLowerCase();
    if (email) emailCache.set(rawId, email);
    return email;
  } catch {
    return "";
  }
}

export interface ComposioAccount {
  id: string;
  toolkit: string;
  status: string;
  /** Composio user id that owns the account (may be a legacy local id). */
  owner: string;
}

/** Legacy identity aliases configured on the server (old local ids that
 * still own provider connections for a stable Supabase identity). */
function identityCandidates(userId: string): string[] {
  const out = [userId];
  if (userId.startsWith("supa:")) out.push(userId.slice(5));
  else if (/^[0-9a-f-]{20,}$/i.test(userId)) out.push(`supa:${userId}`);
  return out;
}

function connectUserAliases(userId: string): string[] {
  const out = identityCandidates(userId);
  const raw = String(process.env.CONNECT_USER_ALIASES ?? "").trim();
  if (!raw) return out;
  for (const pair of raw.split(";")) {
    const eq = pair.indexOf("=");
    if (eq < 1) continue;
    const who = pair.slice(0, eq).trim();
    if (!out.includes(who)) continue;
    for (const id of pair.slice(eq + 1).split(",")) {
      const clean = id.trim();
      if (clean && !out.includes(clean)) out.push(clean);
    }
  }
  return out;
}

export async function listComposioConnectedAccounts(userId: string, email?: string): Promise<ComposioAccount[]> {
  const key = composioKey();
  if (!key) return [];
  const aliases = connectUserAliases(userId);
  const wantedEmail = (email ?? await emailForConnectUser(userId)).trim().toLowerCase();
  // Composio's user_ids query filter misses accounts, so list and match by
  // our identity id OR the verified provider email (recovers accounts created
  // before a local database reset).
  const res = await fetch(`${COMPOSIO_V31}/connected_accounts?limit=100`, {
    headers: { "x-api-key": key, Accept: "application/json" },
    signal: AbortSignal.timeout(30_000),
  }).catch(() => null);
  if (!res?.ok) throw new ComposioConnectError(502, "Could not check connected accounts");
  const data = (await res.json().catch(() => ({}))) as {
    items?: Array<{
      id?: string; user_id?: string; status?: string; is_disabled?: boolean;
      toolkit?: { slug?: string } | string; data?: unknown;
    }>;
  };
  return (data.items ?? [])
    .filter((item) => {
      if (!item.id || item.is_disabled === true) return false;
      if (aliases.includes(String(item.user_id ?? ""))) return true;
      if (!wantedEmail) return false;
      return emailFromAccount(item) === wantedEmail;
    })
    .map((item) => ({
      id: String(item.id),
      toolkit: typeof item.toolkit === "string" ? item.toolkit : String(item.toolkit?.slug ?? ""),
      status: String(item.status ?? ""),
      owner: String(item.user_id ?? ""),
    }))
    .filter((x) => x.toolkit);
}

/** Never return credentials, metadata or other tenants' connection IDs. */
export async function listNangoAccounts(userId: string) {
  const key = nangoKey();
  if (!key) return [];
  const query = new URLSearchParams({ "tags[end_user_id]": userId, limit: "100" });
  const res = await fetch(`${NANGO_API}/connections?${query}`, {
    headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) throw new NangoConnectError(502, "Could not check connected accounts");
  const data = await res.json() as { connections?: Array<{
    connection_id: string; provider_config_key: string; provider?: string;
    tags?: { end_user_id?: string }; errors?: Array<{ type: string }>;
  }> };
  return (data.connections ?? [])
    .filter(c => c.tags?.end_user_id === userId && c.connection_id && c.provider_config_key)
    .map(c => ({
      id: c.connection_id, integration: c.provider_config_key, toolkit: c.provider || c.provider_config_key,
      status: c.errors?.some(e => e.type === "auth") ? "EXPIRED" : "ACTIVE",
    }));
}

/** Recheck ownership at mutation time, including the exact integration for Nango. */
export async function disconnectHostedAccount(userId: string, lane: string, id: string, integration?: string) {
  if (!id || id === "." || id === "..") return false;
  let url: string;
  let headers: Record<string, string>;
  if (lane === "nango") {
    const accounts = await listNangoAccounts(userId);
    if (!integration || !accounts.some(c => c.id === id && c.integration === integration)) return false;
    url = `${NANGO_API}/connections/${encodeURIComponent(id)}?provider_config_key=${encodeURIComponent(integration)}`;
    headers = { Authorization: `Bearer ${nangoKey()}` };
  } else if (lane === "composio") {
    const accounts = await listComposioConnectedAccounts(userId);
    if (!accounts.some(c => c.id === id)) return false;
    url = `${COMPOSIO_V31}/connected_accounts/${encodeURIComponent(id)}`;
    headers = { "x-api-key": composioKey() };
  } else return false;
  const result = await fetch(url, { method: "DELETE", headers, signal: AbortSignal.timeout(15_000) });
  if (!result.ok) throw new Error("Could not disconnect account");
  return true;
}

/* ── Nango connect ────────────────────────────────────────────────────── */

export async function listNangoIntegrations(): Promise<string[]> {
  const key = nangoKey();
  if (!key) return [];
  const res = await fetch(`${NANGO_API}/integrations`, {
    headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
    signal: AbortSignal.timeout(30_000),
  }).catch(() => null);
  if (!res?.ok) return [];
  const data = (await res.json().catch(() => ({}))) as { data?: Array<{ unique_key?: string }> } | Array<{ unique_key?: string }>;
  const list = Array.isArray(data) ? data : Array.isArray(data.data) ? data.data : [];
  return list.map((i) => String(i.unique_key ?? "")).filter(Boolean);
}

export class NangoConnectError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Ensure the Nango integration exists for a provider (creating a
 *  Nango-managed OAuth app where Nango offers one). */
export async function ensureNangoIntegration(provider: string, authMode: string): Promise<string> {
  const key = nangoKey();
  if (!key) throw new NangoConnectError(503, "nango_not_configured");
  const existing = await listNangoIntegrations();
  if (existing.includes(provider)) return provider;
  const body: Record<string, unknown> = { provider, unique_key: provider };
  const mode = authMode.toUpperCase();
  if (["OAUTH2", "OAUTH1", "APP"].includes(mode)) body.credentials = { type: "NANGO_MANAGED" };
  const res = await fetch(`${NANGO_API}/integrations`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: { message?: string; code?: string } };
  if (!res.ok) {
    const msg = String(data.error?.message ?? data.error?.code ?? `nango_integration_http_${res.status}`);
    if (/exist/i.test(msg)) return provider;
    throw new NangoConnectError(res.status === 400 ? 400 : 502, msg.slice(0, 240));
  }
  return provider;
}

export async function createNangoConnectSession(
  userId: string,
  provider: string,
  authMode: string,
): Promise<{ connectUrl: string; sessionToken: string; integrationKey: string }> {
  const key = nangoKey();
  if (!key) throw new NangoConnectError(503, "nango_not_configured");
  const integrationKey = await ensureNangoIntegration(provider, authMode);
  const res = await fetch(`${NANGO_API}/connect/sessions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      allowed_integrations: [integrationKey],
      tags: { end_user_id: userId },
    }),
    signal: AbortSignal.timeout(30_000),
  });
  const data = (await res.json().catch(() => ({}))) as {
    sessionToken?: string;
    token?: string;
    data?: { sessionToken?: string; token?: string };
    error?: { message?: string };
  };
  if (!res.ok) {
    throw new NangoConnectError(res.status === 400 ? 400 : 502, String(data.error?.message ?? `nango_session_http_${res.status}`).slice(0, 240));
  }
  const sessionToken = String(data.sessionToken ?? data.token ?? data.data?.sessionToken ?? data.data?.token ?? "");
  if (!sessionToken) throw new NangoConnectError(502, "nango_session_missing_token");
  return { connectUrl: `https://connect.nango.dev/?session_token=${encodeURIComponent(sessionToken)}`, sessionToken, integrationKey };
}
