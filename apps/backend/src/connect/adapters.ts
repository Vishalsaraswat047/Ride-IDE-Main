/**
 * Connector adapter SDK (spec §9).
 *
 * Every provider implements the same ConnectorAdapter interface; the shared
 * platform (executor, auth lifecycle, manifests) owns the common work and
 * each adapter only carries provider-specific configuration/behavior.
 * Adding an application = register its manifest + provider def, then (only
 * if the generic REST shape doesn't fit) subclass this adapter.
 */
import type { Row } from "../db.js";
import { decryptSecret } from "./crypto.js";
import { executeAction, normalizeErrorCode, validateAgainstSchema, type ExecuteRequest, type ExecuteResponse } from "./executor.js";
import { allManifests, type ConnectorManifest } from "./manifests.js";
import { getProvider, managedClientCreds, type ConnectProviderDef } from "./providers.js";
import {
  exchangeCode,
  fetchProfile,
  forceRefresh,
  revokeToken,
  validAccessToken,
  type ConnectionClientCreds,
  type TokenResult,
} from "./service.js";
import { buildAuthorizeUrl } from "./routes.js";
import { createSubscription, deleteSubscription } from "./subscriptions.js";

export interface ConnectorAdapter {
  readonly appId: string;
  getManifest(): ConnectorManifest | null;
  getAuthConfig(): Record<string, unknown>;
  buildAuthorizationUrl(args: { clientId: string; redirectUri: string; state: string; challenge?: string }): string;
  exchangeAuthorizationCode(args: { code: string; redirectUri: string; codeVerifier?: string }, creds: ConnectionClientCreds): Promise<TokenResult>;
  refreshCredentials(conn: Row): Promise<string>;
  revokeCredentials(conn: Row): Promise<void>;
  getAccountIdentity(accessToken: string): Promise<{ accountId: string; label: string }>;
  testConnection(conn: Row): Promise<{ ok: boolean; accountId: string; label: string }>;
  getActions(): Array<Record<string, unknown>>;
  getTriggers(): Array<Record<string, unknown>>;
  validateActionInput(actionId: string, input: Record<string, unknown>): string[];
  executeAction(ctx: ExecuteRequest): Promise<ExecuteResponse>;
  subscribeTrigger(ctx: { userId: string; connectionId?: string; triggerId?: string; webhookAddress?: string }): Promise<Row>;
  unsubscribeTrigger(userId: string, subscriptionId: string): Promise<boolean>;
  normalizeEvent(payload: Record<string, unknown>): { eventType: string; providerEventId: string; payload: Record<string, unknown> };
  normalizeError(status: number, body: unknown): { code: string; message: string; providerStatus: number; providerError: unknown };
}

function credsFromRow(conn: Row): ConnectionClientCreds {
  if (String(conn.mode) === "byo") {
    const decrypt = (enc: unknown) => {
      if (!enc) return "";
      try {
        return decryptSecret(String(enc));
      } catch {
        return "";
      }
    };
    return { clientId: decrypt(conn.client_id_enc), clientSecret: decrypt(conn.client_secret_enc) };
  }
  return managedClientCreds(String(conn.provider));
}

export class GenericRestAdapter implements ConnectorAdapter {
  constructor(public readonly appId: string) {}

  protected def(): ConnectProviderDef {
    const def = getProvider(this.appId);
    if (!def) throw new Error(`unknown provider ${this.appId}`);
    return def;
  }

  getManifest(): ConnectorManifest | null {
    return allManifests().find((m) => m.app_id === this.appId) ?? null;
  }

  getAuthConfig(): Record<string, unknown> {
    const def = this.def();
    return {
      type: def.auth === "oauth" ? "oauth2" : def.auth,
      authorize_url: def.authorizeUrl ?? null,
      token_url: def.tokenUrl ?? null,
      revoke_url: def.revokeUrl ?? null,
      scopes: def.scopes ?? "",
      pkce: Boolean(def.pkce),
      token_auth: def.tokenAuth ?? "form",
      refreshable: Boolean(def.refreshable),
      byo_supported: def.auth === "oauth",
      api_key_supported: def.auth !== "oauth",
    };
  }

  buildAuthorizationUrl(args: { clientId: string; redirectUri: string; state: string; challenge?: string }): string {
    return buildAuthorizeUrl(this.def(), args);
  }

  exchangeAuthorizationCode(
    args: { code: string; redirectUri: string; codeVerifier?: string },
    creds: ConnectionClientCreds,
  ): Promise<TokenResult> {
    return exchangeCode(this.def(), args, creds);
  }

  refreshCredentials(conn: Row): Promise<string> {
    return forceRefresh(conn);
  }

  async revokeCredentials(conn: Row): Promise<void> {
    const def = this.def();
    if (!def.revokeUrl || !conn.access_enc) return;
    let token = "";
    try {
      token = decryptSecret(String(conn.access_enc));
    } catch {
      return;
    }
    if (token) await revokeToken(def, token, credsFromRow(conn));
  }

  getAccountIdentity(accessToken: string): Promise<{ accountId: string; label: string }> {
    return fetchProfile(this.def(), accessToken);
  }

  async testConnection(conn: Row): Promise<{ ok: boolean; accountId: string; label: string }> {
    const token = await validAccessToken(conn);
    const profile = await this.getAccountIdentity(token);
    return { ok: true, accountId: profile.accountId, label: profile.label };
  }

  getActions(): Array<Record<string, unknown>> {
    return (this.getManifest()?.actions as Array<Record<string, unknown>> | undefined) ?? [];
  }

  getTriggers(): Array<Record<string, unknown>> {
    const manifest = this.getManifest();
    const triggers = (manifest?.triggers as Array<Record<string, unknown>> | undefined) ?? [];
    // Gmail/Drive triggers are webhook-capable with polling fallback (§7).
    if (this.appId === "gmail" || this.appId === "google_drive") {
      return triggers.map((t) => ({ ...t, kind: "webhook+polling" }));
    }
    return triggers;
  }

  validateActionInput(actionId: string, input: Record<string, unknown>): string[] {
    const action = this.getActions().find((a) => a.id === actionId);
    if (!action) return [`unknown action ${actionId}`];
    return validateAgainstSchema((action.input_schema as Record<string, unknown>) ?? {}, input);
  }

  executeAction(ctx: ExecuteRequest): Promise<ExecuteResponse> {
    return executeAction({ ...ctx, appId: this.appId });
  }

  subscribeTrigger(ctx: { userId: string; connectionId?: string; triggerId?: string; webhookAddress?: string }): Promise<Row> {
    return createSubscription(ctx.userId, {
      provider: this.appId === "microsoft_outlook" ? "microsoft_graph" : this.appId,
      connectionId: ctx.connectionId,
      triggerId: ctx.triggerId,
      webhookAddress: ctx.webhookAddress,
    });
  }

  unsubscribeTrigger(userId: string, subscriptionId: string): Promise<boolean> {
    return deleteSubscription(userId, subscriptionId);
  }

  normalizeEvent(payload: Record<string, unknown>): { eventType: string; providerEventId: string; payload: Record<string, unknown> } {
    const nested = (payload.event ?? {}) as Record<string, unknown>;
    return {
      eventType: String(payload.type ?? nested.type ?? ""),
      providerEventId: String(payload.event_id ?? payload.id ?? ""),
      payload,
    };
  }

  normalizeError(status: number, body: unknown): { code: string; message: string; providerStatus: number; providerError: unknown } {
    return {
      code: normalizeErrorCode(status),
      message: `provider returned HTTP ${status}`,
      providerStatus: status,
      providerError: body,
    };
  }
}

// Provider families (spec §9 examples). Behavior lives in the defs; these
// classes exist so provider-specific overrides have a home per family.
export class GoogleAdapter extends GenericRestAdapter {}
export class MicrosoftAdapter extends GenericRestAdapter {}
export class SlackAdapter extends GenericRestAdapter {}
export class NotionAdapter extends GenericRestAdapter {}
export class GitHubAdapter extends GenericRestAdapter {}
export class DiscordAdapter extends GenericRestAdapter {}
export class TelegramAdapter extends GenericRestAdapter {}

const REGISTRY: Record<string, ConnectorAdapter> = {
  gmail: new GoogleAdapter("gmail"),
  google_drive: new GoogleAdapter("google_drive"),
  google_calendar: new GoogleAdapter("google_calendar"),
  google_sheets: new GoogleAdapter("google_sheets"),
  microsoft_graph: new MicrosoftAdapter("microsoft_graph"),
  slack: new SlackAdapter("slack"),
  notion: new NotionAdapter("notion"),
  github: new GitHubAdapter("github"),
  discord: new DiscordAdapter("discord"),
  telegram: new TelegramAdapter("telegram"),
};

export function getAdapter(appId: string): ConnectorAdapter {
  return REGISTRY[appId] ?? new GenericRestAdapter(appId);
}

export function listAdapters(): ConnectorAdapter[] {
  return allManifests().map((m) => getAdapter(m.app_id));
}
