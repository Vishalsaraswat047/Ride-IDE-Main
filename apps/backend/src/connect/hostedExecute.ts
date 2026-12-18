/**
 * Hosted-lane execution fallback.
 *
 * When a user connected an app through OpenSlash Connect's hosted lanes
 * (Composio / Nango) there is no row in connect_connections, so the native
 * executor used to answer NOT_CONNECTED even though the Connections screen
 * showed the app as active. This module resolves the hosted account and
 * translates the native action into the provider's hosted tool call.
 */
import { composioConfigured, executeComposioTool, ComposioError } from "./composio.js";
import { listComposioConnectedAccounts } from "./providerCatalog.js";
import type { NormalizedErrorCode } from "./executor.js";

export interface HostedResolution {
  /** Present when the action can be executed on a hosted lane. */
  call?: { lane: "composio"; accountId: string; ownerUserId: string; toolSlug: string; args: Record<string, unknown> };
  /** Present when hosted execution failed before building a call. */
  error?: { code: NormalizedErrorCode; message: string; providerStatus?: number };
  /** True when there is no hosted account/mapping, so the native path decides. */
  skip?: boolean;
}

const TOOLKITS: Record<string, string[]> = {
  gmail: ["gmail"],
  google_calendar: ["googlecalendar"],
  googlemeet: ["googlemeet", "google_meet"],
  google_drive: ["googledrive"],
  google_docs: ["googledocs"],
  google_sheets: ["googlesheets"],
  google_contacts: ["googlecontacts"],
  google_tasks: ["googletasks"],
  slack: ["slack"],
  notion: ["notion"],
  github: ["github"],
  dropbox: ["dropbox"],
  linear: ["linear"],
  jira: ["jira", "atlassian"],
  trello: ["trello"],
  asana: ["asana"],
  todoist: ["todoist"],
  airtable: ["airtable"],
  calendly: ["calendly"],
  telegram: ["telegram"],
  discord: ["discord"],
  shopify: ["shopify"],
  stripe: ["stripe"],
  paypal: ["paypal"],
  outlook: ["outlook", "microsoftoutlook"],
  microsoft_graph: ["outlook", "microsoftoutlook"],
  microsoft_teams: ["microsoftteams"],
  one_drive: ["onedrive"],
  excel: ["excel"],
  whatsapp: ["whatsapp"],
};

function norm(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** Composio's unified provider toolkits cover several services in one grant. */
const GOOGLE_APPS = new Set(["gmail", "google_calendar", "google_drive", "google_docs", "google_sheets", "google_tasks", "google_contacts"]);
const GOOGLE_APP_ALIASES = new Set(["gmail", "googlecalendar", "googledrive", "googledocs", "googlesheets", "googletasks", "googlecontacts", "googlemeet"]);

function googleUnifiedCall(appId: string, actionId: string, input: Record<string, unknown>): { slug: string; args: Record<string, unknown> } | null {
  const native = buildHostedTool(appId, actionId, input);
  if (!native) return null;
  const map: Record<string, string> = {
    GOOGLECALENDAR_CREATE_EVENT: "GOOGLESUPER_CREATE_EVENT",
    GOOGLEMEET_CREATE_MEET: "GOOGLESUPER_CREATE_MEET",
    GOOGLEMEET_GET_MEET: "GOOGLESUPER_GET_MEET",
    GOOGLECALENDAR_UPDATE_EVENT: "GOOGLESUPER_UPDATE_EVENT",
    GOOGLECALENDAR_DELETE_EVENT: "GOOGLESUPER_DELETE_EVENT",
    GOOGLECALENDAR_EVENTS_LIST: "GOOGLESUPER_EVENTS_LIST",
    GOOGLECALENDAR_LIST_CALENDARS: "GOOGLESUPER_LIST_CALENDARS",
    GMAIL_SEND_EMAIL: "GOOGLESUPER_SEND_EMAIL",
    GMAIL_CREATE_EMAIL_DRAFT: "GOOGLESUPER_CREATE_EMAIL_DRAFT",
    GMAIL_FETCH_EMAILS: "GOOGLESUPER_FETCH_EMAILS",
    GMAIL_FETCH_MESSAGE_BY_MESSAGE_ID: "GOOGLESUPER_FETCH_MESSAGE_BY_MESSAGE_ID",
    GOOGLEDRIVE_LIST_FILES: "GOOGLESUPER_LIST_FILES",
    GOOGLEDRIVE_CREATE_FILE_FROM_TEXT: "GOOGLESUPER_CREATE_FILE_FROM_TEXT",
    GOOGLESHEETS_VALUES_GET: "GOOGLESUPER_VALUES_GET",
    GOOGLESHEETS_SPREADSHEETS_VALUES_APPEND: "GOOGLESUPER_SPREADSHEETS_VALUES_APPEND",
    GOOGLESHEETS_CREATE_GOOGLE_SHEET1: "GOOGLESUPER_CREATE_GOOGLE_SHEET1",
  };
  const unified = map[native.slug];
  if (!unified) return null;
  return { slug: unified, args: native.args };
}

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : typeof value === "number" ? String(value) : "";
}

function num(value: unknown): number | undefined {
  const n = typeof value === "number" ? value : Number(str(value));
  return Number.isFinite(n) && n > 0 ? Math.round(n) : undefined;
}

/** Extract an ISO date/datetime string from string or {dateTime|date} objects. */
function when(value: unknown): string | undefined {
  if (!value) return undefined;
  if (typeof value === "string") return value.trim() || undefined;
  if (typeof value === "object") {
    const o = value as Record<string, unknown>;
    const inner = o.dateTime ?? o.datetime ?? o.date ?? o.value;
    return typeof inner === "string" ? inner.trim() || undefined : undefined;
  }
  return undefined;
}

function hasOffset(iso: string): boolean {
  return /(Z|[+-]\d{2}:?\d{2})$/i.test(iso);
}

function addMinutes(iso: string, minutes: number): string | undefined {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return undefined;
  const d = new Date(t + minutes * 60_000);
  const pad = (n: number) => String(n).padStart(2, "0");
  const base = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  const m = iso.match(/(Z|[+-]\d{2}:?\d{2})$/i);
  return m ? base + m[1] : base;
}

function nextDay(dateOnly: string): string | undefined {
  const m = dateOnly.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return undefined;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + 1));
  return d.toISOString().slice(0, 10);
}

function emails(value: unknown): string[] {
  const list = Array.isArray(value) ? value : value == null ? [] : [value];
  const out: string[] = [];
  for (const item of list) {
    const raw = typeof item === "string" ? item : typeof item === "object" && item ? str((item as Record<string, unknown>).email ?? (item as Record<string, unknown>).address) : "";
    const email = raw.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/)?.[0];
    if (email && !out.includes(email)) out.push(email);
  }
  return out;
}

function clean(args: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(args)) {
    if (v === undefined || v === null || v === "") continue;
    if (Array.isArray(v) && v.length === 0) continue;
    out[k] = v;
  }
  return out;
}

/** Translate native app action + args into a Composio tool call. */
export function buildHostedTool(
  appId: string,
  actionId: string,
  input: Record<string, unknown>,
): { slug: string; args: Record<string, unknown> } | null {
  const args = input ?? {};
  if (appId === "googlemeet" || appId === "google_meet") {
    if (actionId === "create_meet" || actionId === "create_meeting" || actionId === "create_space") {
      const rawConfig = args.config && typeof args.config === "object" && !Array.isArray(args.config)
        ? (args.config as Record<string, unknown>)
        : {};
      const config: Record<string, unknown> = { ...rawConfig };
      if (!config.accessType) config.accessType = str(args.accessType) || "OPEN";
      return { slug: "GOOGLEMEET_CREATE_MEET", args: { config } };
    }
    if (actionId === "get_meet" || actionId === "get_space") {
      const space = str(args.spaceName ?? args.space_name ?? args.spaceId ?? args.name);
      if (!space) return null;
      return { slug: "GOOGLEMEET_GET_MEET", args: { space_name: space } };
    }
    return null;
  }
  if (appId === "google_calendar") {
    if (actionId === "list_events") {
      const timeZone = str(args.timeZone ?? args.timezone) || undefined;
      return {
        slug: "GOOGLECALENDAR_EVENTS_LIST",
        args: clean({
          calendarId: str(args.calendarId) || "primary",
          singleEvents: true,
          orderBy: "startTime",
          showDeleted: false,
          timeMin: when(args.timeMin ?? args.from),
          timeMax: when(args.timeMax ?? args.to),
          maxResults: num(args.maxResults) ?? 25,
          query: str(args.q ?? args.query) || undefined,
          timeZone,
        }),
      };
    }
    if (actionId === "create_event" || actionId === "update_event") {
      const startRaw = when(args.start ?? args.startTime ?? args.start_datetime);
      const endRaw = when(args.end ?? args.endTime ?? args.end_datetime);
      const allDay = Boolean(startRaw && /^\d{4}-\d{2}-\d{2}$/.test(startRaw));
      const timezone = str(args.timeZone ?? args.timezone) || undefined;
      const tzProp = timezone ?? (!allDay && startRaw && !hasOffset(startRaw) ? "Asia/Kolkata" : undefined);
      const attendees = emails(args.attendees);
      const common = clean({
        summary: str(args.summary ?? args.title ?? args.name) || undefined,
        calendar_id: str(args.calendarId) || "primary",
        location: str(args.location) || undefined,
        description: str(args.description ?? args.notes) || undefined,
        attendees: attendees.length ? attendees : undefined,
        timezone: tzProp,
        create_meeting_room: typeof args.create_meeting_room === "boolean" ? args.create_meeting_room
          : typeof args.createMeetingRoom === "boolean" ? args.createMeetingRoom : undefined,
      });
      if (actionId === "create_event") {
        if (allDay && startRaw) {
          return {
            slug: "GOOGLECALENDAR_CREATE_EVENT",
            args: clean({ ...common, start_date: startRaw, end_date: endRaw || nextDay(startRaw) }),
          };
        }
        const end = endRaw || (startRaw ? addMinutes(startRaw, 60) : undefined);
        return {
          slug: "GOOGLECALENDAR_CREATE_EVENT",
          args: clean({
            ...common,
            summary: common.summary || "New event",
            start_datetime: startRaw,
            end_datetime: end,
          }),
        };
      }
      const end = endRaw || (startRaw ? addMinutes(startRaw, 60) : undefined);
      return {
        slug: "GOOGLECALENDAR_UPDATE_EVENT",
        args: clean({
          ...common,
          event_id: str(args.eventId ?? args.event_id ?? args.id),
          start_datetime: startRaw,
          end_datetime: end,
        }),
      };
    }
    if (actionId === "delete_event") {
      const id = str(args.eventId ?? args.event_id ?? args.id);
      if (!id) return null;
      return { slug: "GOOGLECALENDAR_DELETE_EVENT", args: { event_id: id } };
    }
    if (actionId === "list_calendars") return { slug: "GOOGLECALENDAR_LIST_CALENDARS", args: {} };
    return null;
  }
  if (appId === "gmail") {
    if (actionId === "send_message" || actionId === "create_draft") {
      const to = emails(args.to ?? args.toRecipients ?? args.recipient ?? args.recipient_email);
      const subject = str(args.subject) || "(no subject)";
      const body = str(args.body ?? args.text ?? args.message ?? args.html);
      const cc = emails(args.cc);
      const bcc = emails(args.bcc);
      const base = clean({
        recipient_email: to[0],
        extra_recipients: to.length > 1 ? to.slice(1) : undefined,
        cc: cc.length ? cc : undefined,
        bcc: bcc.length ? bcc : undefined,
        subject,
        body,
        is_html: false,
      });
      if (actionId === "send_message") return { slug: "GMAIL_SEND_EMAIL", args: base };
      return { slug: "GMAIL_CREATE_EMAIL_DRAFT", args: base };
    }
    if (actionId === "list_messages" || actionId === "search_messages" || actionId === "search") {
      return {
        slug: "GMAIL_FETCH_EMAILS",
        args: clean({
          user_id: "me",
          query: str(args.q ?? args.query) || undefined,
          max_results: num(args.maxResults) ?? 10,
        }),
      };
    }
    if (actionId === "get_message") {
      const id = str(args.id ?? args.messageId ?? args.message_id);
      if (!id) return null;
      return { slug: "GMAIL_FETCH_MESSAGE_BY_MESSAGE_ID", args: { message_id: id } };
    }
    return null;
  }
  if (appId === "google_sheets") {
    if (actionId === "get_values") {
      const spreadsheetId = str(args.spreadsheetId ?? args.spreadsheet_id ?? args.id);
      const range = str(args.range) || "A1:Z100";
      if (!spreadsheetId) return null;
      return { slug: "GOOGLESHEETS_VALUES_GET", args: { spreadsheetId, range } };
    }
    if (actionId === "append_row" || actionId === "append_row_or_values" || actionId === "append_values") {
      const spreadsheetId = str(args.spreadsheetId ?? args.spreadsheet_id ?? args.id);
      const range = str(args.range) || "Sheet1!A:Z";
      const rows = Array.isArray(args.values) ? args.values : Array.isArray(args.row) ? [args.row] : null;
      if (!spreadsheetId || !rows) return null;
      return {
        slug: "GOOGLESHEETS_SPREADSHEETS_VALUES_APPEND",
        args: { spreadsheetId, range, valueInputOption: "USER_ENTERED", values: rows },
      };
    }
    if (actionId === "create_spreadsheet") {
      return { slug: "GOOGLESHEETS_CREATE_GOOGLE_SHEET1", args: clean({ title: str(args.title) || "Untitled sheet" }) };
    }
    return null;
  }
  if (appId === "google_drive") {
    if (actionId === "list_files" || actionId === "search_files") {
      return {
        slug: "GOOGLEDRIVE_LIST_FILES",
        args: clean({
          q: str(args.q ?? args.query) || undefined,
          pageSize: num(args.pageSize ?? args.maxResults) ?? 20,
        }),
      };
    }
    if (actionId === "create_file" || actionId === "create_text_file") {
      const file_name = str(args.name ?? args.fileName ?? args.title);
      const text_content = str(args.content ?? args.text ?? args.body);
      if (!file_name) return null;
      return {
        slug: "GOOGLEDRIVE_CREATE_FILE_FROM_TEXT",
        args: clean({ file_name, text_content: text_content || " ", mime_type: str(args.mimeType) || "text/plain" }),
      };
    }
    return null;
  }
  if (appId === "slack") {
    if (actionId === "post_message") {
      const channel = str(args.channel ?? args.channelId ?? args.channel_id);
      const text = str(args.text ?? args.message ?? args.body);
      if (!channel || !text) return null;
      return { slug: "SLACK_CHAT_POST_MESSAGE", args: clean({ channel, text, markdown_text: text }) };
    }
    if (actionId === "list_channels") return { slug: "SLACK_LIST_CHANNELS", args: {} };
    return null;
  }
  if (appId === "notion") {
    if (actionId === "search") {
      return { slug: "NOTION_SEARCH_NOTION_PAGE", args: clean({ query: str(args.query ?? args.q) || undefined, page_size: num(args.pageSize) ?? 20 }) };
    }
    return null;
  }
  return null;
}

function unwrapComposio(data: unknown): Record<string, unknown> {
  let cur = data;
  for (let i = 0; i < 4; i++) {
    if (cur && typeof cur === "object" && !Array.isArray(cur)) {
      const obj = cur as Record<string, unknown>;
      const inner = obj.response_data ?? obj.data;
      if (inner && typeof inner === "object" && !Array.isArray(inner)) {
        cur = inner;
        continue;
      }
    }
    break;
  }
  if (cur && typeof cur === "object" && !Array.isArray(cur)) return cur as Record<string, unknown>;
  return { value: cur };
}

function codeForStatus(status: number): NormalizedErrorCode {
  if (status === 400 || status === 422) return "VALIDATION_ERROR";
  if (status === 401) return "AUTH_EXPIRED";
  if (status === 403) return "PERMISSION_DENIED";
  if (status === 404) return "RESOURCE_NOT_FOUND";
  if (status === 408 || status === 429) return "RATE_LIMITED";
  return "PROVIDER_UNAVAILABLE";
}

export async function resolveHostedCall(args: {
  userId: string;
  appId: string;
  actionId: string;
  input: Record<string, unknown>;
}): Promise<HostedResolution> {
  if (!composioConfigured()) return { skip: true };
  const aliases = TOOLKITS[args.appId] ?? [norm(args.appId)];
  let accounts: Array<{ id: string; toolkit: string; status: string; owner: string }> = [];
  try {
    accounts = await listComposioConnectedAccounts(args.userId);
  } catch (e) {
    const status = e instanceof ComposioError ? e.status : 502;
    return { error: { code: codeForStatus(status), message: "Could not verify the connected account" } };
  }
  const isActive = (a: { status: string }) => !a.status || /active|connected|enabled/i.test(a.status);

  // Google Meet: always use the dedicated googlemeet grant. The unified
  // googlesuper OAuth grant does not include meetings.space.created, so
  // routing Meet through it fails with 403 insufficient scopes even when a
  // working googlemeet account is connected.
  if (args.appId === "googlemeet" || args.appId === "google_meet") {
    const builtMeet = buildHostedTool(args.appId, args.actionId, args.input);
    const directMeet = accounts.find((a) => /^google_?meet$/.test(norm(a.toolkit)) && isActive(a));
    if (builtMeet && directMeet) {
      return {
        call: {
          lane: "composio",
          accountId: directMeet.id,
          ownerUserId: directMeet.owner || args.userId,
          toolSlug: builtMeet.slug,
          args: builtMeet.args,
        },
      };
    }
    if (builtMeet) {
      return { error: { code: "NOT_CONNECTED", message: "Connect Google Meet in Connections to create Meet links" } };
    }
    return { skip: true };
  }
  // Unified Google provider grant (one Google sign-in covers every service).
  if (GOOGLE_APPS.has(args.appId)) {
    const unified = googleUnifiedCall(args.appId, args.actionId, args.input);
    const superAccount = unified ? accounts.find((a) => norm(a.toolkit) === "googlesuper" && isActive(a)) : undefined;
    if (unified && superAccount) {
      return { call: { lane: "composio", accountId: superAccount.id, ownerUserId: superAccount.owner || args.userId, toolSlug: unified.slug, args: unified.args } };
    }
  }
  const built = buildHostedTool(args.appId, args.actionId, args.input);
  if (!built) return { skip: true };
  const active = accounts.find((a) => aliases.includes(norm(a.toolkit)) && isActive(a));
  if (!active) return { skip: true };
  return {
    call: {
      lane: "composio",
      accountId: active.id,
      ownerUserId: active.owner || args.userId,
      toolSlug: built.slug,
      args: built.args,
    },
  };
}

export interface HostedExecution {
  success: boolean;
  lane: "composio";
  accountId: string;
  slug: string;
  result: unknown;
  error: { code: NormalizedErrorCode; message: string; providerStatus?: number } | null;
}

export async function runHostedCall(args: {
  userId: string;
  call: { lane: "composio"; accountId: string; ownerUserId?: string; toolSlug: string; args: Record<string, unknown> };
}): Promise<HostedExecution> {
  const { call } = args;
  try {
    // Execute against the Composio user that owns the connected account.
    const raw = await executeComposioTool({ userId: call.ownerUserId || args.userId, slug: call.toolSlug, args: call.args });
    const result = unwrapComposio(raw);
    if (result && (result.ok === false || result.successful === false || result.error)) {
      const msg = typeof result.error === "string" ? result.error : JSON.stringify(result.error ?? "provider_failed").slice(0, 300);
      return { success: false, lane: call.lane, accountId: call.accountId, slug: call.toolSlug, result: null, error: { code: "PROVIDER_UNAVAILABLE", message: msg } };
    }
    return { success: true, lane: call.lane, accountId: call.accountId, slug: call.toolSlug, result, error: null };
  } catch (e) {
    if (e instanceof ComposioError) {
      return { success: false, lane: call.lane, accountId: call.accountId, slug: call.toolSlug, result: null, error: { code: codeForStatus(e.status), message: e.message.slice(0, 300), providerStatus: e.status } };
    }
    return { success: false, lane: call.lane, accountId: call.accountId, slug: call.toolSlug, result: null, error: { code: "NETWORK_ERROR", message: "Could not reach the integration provider" } };
  }
}
