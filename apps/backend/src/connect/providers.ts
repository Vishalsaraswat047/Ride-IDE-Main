/**
 * Connect provider registry (broker side).
 *
 * This mirrors the desktop connector catalog (`apps/slash-tauri/.../
 * core/connect.rs`) but owns only what the broker needs: authorize/token/
 * revoke endpoints, scopes, token-exchange style, PKCE support and the
 * profile endpoint used to verify a connection and learn which upstream
 * account it belongs to.
 *
 * Managed mode uses OpenSlash-owned OAuth apps whose client credentials
 * live in server env (`SLASH_CONNECT_<PROVIDER>_CLIENT_ID/_SECRET`) and
 * NEVER ship in the desktop/Android apps. BYO mode stores the user's own
 * client credentials encrypted per-connection. API-key providers never
 * have OAuth at all.
 */

export type TokenAuthStyle = "form" | "basic" | "json-accept";

export interface ProfileSpec {
  url: string;
  method?: "GET" | "POST";
  /** Dot paths into the profile JSON. */
  accountIdPath: string;
  labelPaths: string[];
}

export interface ConnectProviderDef {
  id: string;
  name: string;
  category: string;
  /** oauth = broker-managed or BYO OAuth; otherwise key/token auth only. */
  auth: "oauth" | "api_key" | "bot_token" | "pat" | "basic";
  authLabel: string;
  authorizeUrl?: string;
  tokenUrl?: string;
  revokeUrl?: string;
  scopes?: string;
  scopeSeparator?: " " | ",";
  extraAuthorizeParams?: Array<[string, string]>;
  pkce?: boolean;
  tokenAuth?: TokenAuthStyle;
  refreshable?: boolean;
  profile?: ProfileSpec;
  /** Webhook signature scheme this provider can verify server-side. */
  webhook?: { kind: "github-hmac" | "slack-signing" | "generic-hmac" | "google-drive" | "pubsub-push"; header: string };
}

const GOOGLE_OPENID = "openid email";

export const CONNECT_PROVIDERS: ConnectProviderDef[] = [
  {
    id: "github", name: "GitHub", category: "Development", auth: "oauth",
    authLabel: "OAuth 2.0 or personal access token",
    authorizeUrl: "https://github.com/login/oauth/authorize",
    tokenUrl: "https://github.com/login/oauth/access_token",
    revokeUrl: "https://github.com/settings/tokens",
    scopes: "repo user", pkce: true, tokenAuth: "json-accept", refreshable: false,
    profile: { url: "https://api.github.com/user", accountIdPath: "id", labelPaths: ["login", "email"] },
    webhook: { kind: "github-hmac", header: "x-hub-signature-256" },
  },
  {
    id: "gmail", name: "Gmail", category: "Communication", auth: "oauth",
    authLabel: "OAuth 2.0 (Google)",
    authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    revokeUrl: "https://oauth2.googleapis.com/revoke",
    scopes: `https://www.googleapis.com/auth/gmail.modify https://www.googleapis.com/auth/gmail.send ${GOOGLE_OPENID}`,
    extraAuthorizeParams: [["access_type", "offline"], ["prompt", "consent"]],
    pkce: true, tokenAuth: "form", refreshable: true,
    profile: { url: "https://openidconnect.googleapis.com/v1/userinfo", accountIdPath: "sub", labelPaths: ["email", "name"] },
    webhook: { kind: "pubsub-push", header: "x-goog-pubsub-verification" },
  },
  {
    id: "google_drive", name: "Google Drive", category: "Productivity", auth: "oauth",
    authLabel: "OAuth 2.0 (Google)",
    authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    revokeUrl: "https://oauth2.googleapis.com/revoke",
    scopes: `https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive.metadata.readonly ${GOOGLE_OPENID}`,
    extraAuthorizeParams: [["access_type", "offline"], ["prompt", "consent"]],
    pkce: true, tokenAuth: "form", refreshable: true,
    profile: { url: "https://openidconnect.googleapis.com/v1/userinfo", accountIdPath: "sub", labelPaths: ["email", "name"] },
    webhook: { kind: "google-drive", header: "x-goog-channel-token" },
  },
  {
    id: "google_docs", name: "Google Docs", category: "Productivity", auth: "oauth",
    authLabel: "OAuth 2.0 (Google)",
    authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    revokeUrl: "https://oauth2.googleapis.com/revoke",
    scopes: `https://www.googleapis.com/auth/documents https://www.googleapis.com/auth/drive.file ${GOOGLE_OPENID}`,
    extraAuthorizeParams: [["access_type", "offline"], ["prompt", "consent"]],
    pkce: true, tokenAuth: "form", refreshable: true,
    profile: { url: "https://openidconnect.googleapis.com/v1/userinfo", accountIdPath: "sub", labelPaths: ["email", "name"] },
  },
  {
    id: "google_tasks", name: "Google Tasks", category: "Productivity", auth: "oauth",
    authLabel: "OAuth 2.0 (Google)",
    authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    revokeUrl: "https://oauth2.googleapis.com/revoke",
    scopes: `https://www.googleapis.com/auth/tasks ${GOOGLE_OPENID}`,
    extraAuthorizeParams: [["access_type", "offline"], ["prompt", "consent"]],
    pkce: true, tokenAuth: "form", refreshable: true,
    profile: { url: "https://openidconnect.googleapis.com/v1/userinfo", accountIdPath: "sub", labelPaths: ["email", "name"] },
  },
  {
    id: "googlemeet", name: "Google Meet", category: "Productivity", auth: "oauth",
    authLabel: "OAuth 2.0 (Google)",
    authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    revokeUrl: "https://oauth2.googleapis.com/revoke",
    scopes: `https://www.googleapis.com/auth/meetings.space.created https://www.googleapis.com/auth/meetings.space.readonly ${GOOGLE_OPENID}`,
    extraAuthorizeParams: [["access_type", "offline"], ["prompt", "consent"]],
    pkce: true, tokenAuth: "form", refreshable: true,
    profile: { url: "https://openidconnect.googleapis.com/v1/userinfo", accountIdPath: "sub", labelPaths: ["email", "name"] },
  },
  {
    id: "google_calendar", name: "Google Calendar", category: "Productivity", auth: "oauth",
    authLabel: "OAuth 2.0 (Google)",
    authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    revokeUrl: "https://oauth2.googleapis.com/revoke",
    scopes: `https://www.googleapis.com/auth/calendar ${GOOGLE_OPENID}`,
    extraAuthorizeParams: [["access_type", "offline"], ["prompt", "consent"]],
    pkce: true, tokenAuth: "form", refreshable: true,
    profile: { url: "https://openidconnect.googleapis.com/v1/userinfo", accountIdPath: "sub", labelPaths: ["email", "name"] },
  },
  {
    id: "google_sheets", name: "Google Sheets", category: "Productivity", auth: "oauth",
    authLabel: "OAuth 2.0 (Google)",
    authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    revokeUrl: "https://oauth2.googleapis.com/revoke",
    scopes: `https://www.googleapis.com/auth/spreadsheets ${GOOGLE_OPENID}`,
    extraAuthorizeParams: [["access_type", "offline"], ["prompt", "consent"]],
    pkce: true, tokenAuth: "form", refreshable: true,
    profile: { url: "https://openidconnect.googleapis.com/v1/userinfo", accountIdPath: "sub", labelPaths: ["email", "name"] },
  },
  {
    id: "slack", name: "Slack", category: "Communication", auth: "oauth",
    authLabel: "OAuth 2.0 or bot token (xoxb-…)",
    authorizeUrl: "https://slack.com/oauth/v2/authorize",
    tokenUrl: "https://slack.com/api/oauth.v2.access",
    scopes: "channels:read,channels:history,chat:write,users:read", scopeSeparator: ",",
    pkce: false, tokenAuth: "form", refreshable: true,
    profile: { url: "https://slack.com/api/auth.test", method: "POST", accountIdPath: "team_id", labelPaths: ["team_name", "user_id"] },
    webhook: { kind: "slack-signing", header: "x-slack-signature" },
  },
  {
    id: "notion", name: "Notion", category: "Productivity", auth: "api_key",
    authLabel: "Integration token (secret_…)",
  },
  {
    id: "discord", name: "Discord", category: "Communication", auth: "bot_token",
    authLabel: "Bot token",
    profile: { url: "https://discord.com/api/v10/users/@me", accountIdPath: "id", labelPaths: ["username"] },
  },
  {
    id: "telegram", name: "Telegram", category: "Communication", auth: "bot_token",
    authLabel: "Bot token (BotFather)",
  },
  {
    id: "microsoft_graph", name: "Microsoft 365", category: "Productivity", auth: "oauth",
    authLabel: "OAuth 2.0 (Microsoft)",
    authorizeUrl: "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
    tokenUrl: "https://login.microsoftonline.com/common/oauth2/v2.0/token",
    revokeUrl: "https://login.microsoftonline.com/common/oauth2/v2.0/revoke",
    scopes: "offline_access Mail.Read Mail.Send Calendars.Read Files.Read User.Read",
    pkce: true, tokenAuth: "form", refreshable: true,
    profile: { url: "https://graph.microsoft.com/v1.0/me", accountIdPath: "id", labelPaths: ["mail", "userPrincipalName", "displayName"] },
  },
  {
    id: "spotify", name: "Spotify", category: "Media", auth: "oauth",
    authLabel: "OAuth 2.0 (Spotify)",
    authorizeUrl: "https://accounts.spotify.com/authorize",
    tokenUrl: "https://accounts.spotify.com/api/token",
    scopes: "user-read-private playlist-read-private user-modify-playback-state user-read-email",
    pkce: true, tokenAuth: "basic", refreshable: true,
    profile: { url: "https://api.spotify.com/v1/me", accountIdPath: "id", labelPaths: ["email", "display_name"] },
  },
  {
    id: "openai", name: "OpenAI", category: "AI", auth: "api_key", authLabel: "API key",
  },
  {
    id: "anthropic", name: "Anthropic", category: "AI", auth: "api_key", authLabel: "API key",
  },
  {
    id: "linear", name: "Linear", category: "Development", auth: "pat", authLabel: "Personal API key",
    profile: { url: "https://api.linear.app/graphql", method: "POST", accountIdPath: "data.viewer.id", labelPaths: ["data.viewer.email", "data.viewer.name"] },
  },
  {
    id: "airtable", name: "Airtable", category: "Productivity", auth: "pat", authLabel: "Personal access token",
  },
  {
    id: "stripe", name: "Stripe", category: "Finance", auth: "basic", authLabel: "Restricted / secret API key",
  },
  {
    id: "resend", name: "Resend", category: "Communication", auth: "api_key", authLabel: "API key",
  },
  {
    id: "todoist", name: "Todoist", category: "Productivity", auth: "api_key", authLabel: "API token",
  },
];

export function getProvider(id: string): ConnectProviderDef | null {
  return CONNECT_PROVIDERS.find((p) => p.id === id) ?? null;
}

function envKey(provider: string, part: "CLIENT_ID" | "CLIENT_SECRET" | "SIGNING_SECRET"): string {
  return `SLASH_CONNECT_${provider.toUpperCase().replace(/-/g, "_")}_${part}`;
}

/** OpenSlash-owned OAuth app credentials (managed mode), server env only. */
export function managedClientCreds(providerId: string): { clientId: string; clientSecret: string } {
  return {
    clientId: String(process.env[envKey(providerId, "CLIENT_ID")] ?? "").trim(),
    clientSecret: String(process.env[envKey(providerId, "CLIENT_SECRET")] ?? "").trim(),
  };
}

export function managedAvailable(providerId: string): boolean {
  const p = getProvider(providerId);
  if (!p || p.auth !== "oauth") return false;
  return managedClientCreds(providerId).clientId.length > 0;
}

/** Per-app webhook signing secret (Slack signs with the app signing secret). */
export function providerSigningSecret(providerId: string): string {
  return String(process.env[envKey(providerId, "SIGNING_SECRET")] ?? "").trim();
}

/** Sanitized catalog for clients — never includes secrets. */
export function publicProviderCatalog() {
  return CONNECT_PROVIDERS.map((p) => ({
    id: p.id,
    name: p.name,
    category: p.category,
    auth: p.auth,
    authLabel: p.authLabel,
    oauth: p.auth === "oauth",
    managedAvailable: managedAvailable(p.id),
    pkce: Boolean(p.pkce),
    refreshable: Boolean(p.refreshable),
    webhook: p.webhook ? p.webhook.kind : null,
    scopes: p.scopes ?? "",
  }));
}
