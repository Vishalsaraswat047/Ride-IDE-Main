/**
 * Manifest-driven connector catalog (broker side).
 *
 * Every application has a versioned JSON manifest: identity, category,
 * authentication, API base, actions with per-action input/output JSON
 * Schemas, triggers, pagination/retry/rate-limit policy and execution
 * lanes. The desktop executor (`core/connect.rs`) is the runtime mirror
 * for the 18 production connectors below; these manifests are the
 * discoverable source of truth served to Brain/REA and seeded into
 * Supabase (`connect_connector_manifests`).
 *
 * Status honesty: a manifest existing does NOT mean production-ready.
 * Statuses follow planned → imported → implemented → tested → production.
 * The 18 below are `implemented` (executor paths unit-tested; live
 * per-provider smoke is tracked separately). The long tail toward the
 * 2,000+ target is `planned` until built.
 */
import { getProvider, managedAvailable, type ConnectProviderDef } from "./providers.js";

export type ManifestStatus = "planned" | "imported" | "implemented" | "tested" | "production";

interface ActionTuple {
  id: string;
  name: string;
  method: string;
  path: string;
  encoding?: string;
}

interface TriggerTuple {
  id: string;
  name: string;
  path: string;
}

interface CatalogEntry {
  baseUrl: string;
  targetCategory: string;
  actions: ActionTuple[];
  triggers: TriggerTuple[];
}

const A = (id: string, name: string, method: string, path: string, encoding?: string): ActionTuple => ({ id, name, method, path, encoding });
const T = (id: string, name: string, path: string): TriggerTuple => ({ id, name, path });

/** Mirrors core/connect.rs CONNECTORS (keep in sync; a test pins counts). */
export const CATALOG_ACTIONS: Record<string, CatalogEntry> = {
  github: {
    baseUrl: "https://api.github.com", targetCategory: "development_and_devops",
    actions: [
      A("get_current_user", "Current user", "GET", "/user"),
      A("list_repos", "List my repositories", "GET", "/user/repos"),
      A("search_repos", "Search repositories", "GET", "/search/repositories"),
      A("get_repo", "Get repository", "GET", "/repos/{owner}/{repo}"),
      A("list_issues", "List issues", "GET", "/repos/{owner}/{repo}/issues"),
      A("create_issue", "Create issue", "POST", "/repos/{owner}/{repo}/issues"),
      A("list_pull_requests", "List pull requests", "GET", "/repos/{owner}/{repo}/pulls"),
      A("create_pull_request", "Create pull request", "POST", "/repos/{owner}/{repo}/pulls"),
      A("list_commits", "List commits", "GET", "/repos/{owner}/{repo}/commits"),
    ],
    triggers: [T("new_issue", "New issue", "/repos/{owner}/{repo}/issues?state=open&sort=created&direction=desc")],
  },
  gmail: {
    baseUrl: "https://gmail.googleapis.com/gmail/v1", targetCategory: "communication",
    actions: [
      A("list_messages", "Search/list messages", "GET", "/users/me/messages"),
      A("get_message", "Read message", "GET", "/users/me/messages/{id}"),
      A("send_message", "Send message", "POST", "/users/me/messages/send"),
      A("create_draft", "Create draft", "POST", "/users/me/messages/drafts"),
      A("trash_message", "Trash message", "POST", "/users/me/messages/{id}/trash"),
      A("modify_message", "Modify message labels", "POST", "/users/me/messages/{id}/modify"),
      A("delete_message", "Delete message", "DELETE", "/users/me/messages/{id}"),
      A("list_threads", "List threads", "GET", "/users/me/threads"),
      A("list_labels", "List labels", "GET", "/users/me/labels"),
      A("get_attachment", "Download attachment metadata", "GET", "/users/me/messages/{id}/attachments/{attachmentId}"),
    ],
    triggers: [T("new_email", "New email", "/users/me/messages?maxResults=10")],
  },
  google_drive: {
    baseUrl: "https://www.googleapis.com/drive/v3", targetCategory: "file_storage",
    actions: [
      A("list_files", "List files", "GET", "/files"),
      A("search_files", "Search files", "GET", "/files"),
      A("get_file", "Get file metadata", "GET", "/files/{fileId}"),
      A("create_folder", "Create folder", "POST", "/files"),
      A("create_text_file", "Create text file", "POST", "/files"),
      A("share_file", "Share file", "POST", "/files/{fileId}/permissions"),
      A("delete_file", "Delete file", "DELETE", "/files/{fileId}"),
      A("export_file", "Export file", "GET", "/files/{fileId}/export"),
      A("list_drives", "List shared drives", "GET", "/drives"),
      A("get_about", "Drive account info", "GET", "/about"),
    ],
    triggers: [T("file_changed", "File changed", "/files?orderBy=modifiedTime%20desc&pageSize=10")],
  },
  googlemeet: {
    baseUrl: "https://meet.googleapis.com", targetCategory: "video_conferencing",
    actions: [
      A("create_meet", "Create Meet link", "POST", "/v2/spaces"),
      A("get_meet", "Get Meet details", "GET", "/v2/spaces/{spaceName}"),
    ],
    triggers: [],
  },
  google_calendar: {
    baseUrl: "https://www.googleapis.com/calendar/v3", targetCategory: "scheduling",
    actions: [
      A("list_events", "List events", "GET", "/calendars/primary/events"),
      A("get_event", "Get event", "GET", "/calendars/primary/events/{eventId}"),
      A("create_event", "Create event", "POST", "/calendars/primary/events"),
      A("update_event", "Update event", "PATCH", "/calendars/primary/events/{eventId}"),
      A("delete_event", "Delete event", "DELETE", "/calendars/primary/events/{eventId}"),
      A("list_calendars", "List calendars", "GET", "/users/me/calendarList"),
    ],
    triggers: [T("event_starting", "Upcoming events", "/calendars/primary/events?singleEvents=true&orderBy=startTime")],
  },
  google_sheets: {
    baseUrl: "https://sheets.googleapis.com/v4", targetCategory: "productivity",
    actions: [
      A("create_spreadsheet", "Create spreadsheet", "POST", "/spreadsheets"),
      A("get_spreadsheet", "Get spreadsheet", "GET", "/spreadsheets/{spreadsheetId}"),
      A("get_values", "Read values", "GET", "/spreadsheets/{spreadsheetId}/values/{range}"),
      A("append_values", "Append values", "POST", "/spreadsheets/{spreadsheetId}/values/{range}:append", "query_json"),
      A("update_values", "Update values", "PUT", "/spreadsheets/{spreadsheetId}/values/{range}", "query_json"),
    ],
    triggers: [],
  },
  google_docs: {
    baseUrl: "https://docs.googleapis.com/v1", targetCategory: "productivity",
    actions: [
      A("create_document", "Create document", "POST", "/documents"),
      A("get_document", "Read document", "GET", "/documents/{documentId}"),
      A("append_text", "Append text", "POST", "/documents/{documentId}:batchUpdate"),
    ],
    triggers: [],
  },
  google_tasks: {
    baseUrl: "https://tasks.googleapis.com/tasks/v1", targetCategory: "productivity",
    actions: [
      A("list_task_lists", "List task lists", "GET", "/users/@me/lists"),
      A("list_tasks", "List tasks", "GET", "/lists/{tasklistId}/tasks"),
      A("create_task", "Create task", "POST", "/lists/{tasklistId}/tasks"),
      A("complete_task", "Complete task", "PATCH", "/lists/{tasklistId}/tasks/{taskId}"),
      A("delete_task", "Delete task", "DELETE", "/lists/{tasklistId}/tasks/{taskId}"),
    ],
    triggers: [],
  },
  slack: {
    baseUrl: "https://slack.com/api", targetCategory: "communication",
    actions: [
      A("list_channels", "List channels", "GET", "/conversations.list"),
      A("post_message", "Post message", "POST", "/chat.postMessage"),
      A("list_history", "Channel history", "GET", "/conversations.history"),
      A("list_users", "List users", "GET", "/users.list"),
      A("update_message", "Edit message", "POST", "/chat.update"),
      A("delete_message", "Delete message", "POST", "/chat.delete"),
      A("invite_to_channel", "Invite to channel", "POST", "/conversations.invite"),
      A("open_conversation", "Open conversation", "POST", "/conversations.open"),
    ],
    triggers: [T("new_message", "New channel message", "/conversations.history")],
  },
  notion: {
    baseUrl: "https://api.notion.com/v1", targetCategory: "productivity",
    actions: [
      A("search", "Search workspace", "POST", "/search"),
      A("get_page", "Get page", "GET", "/pages/{page_id}"),
      A("create_page", "Create page", "POST", "/pages"),
      A("get_database", "Get database", "GET", "/databases/{database_id}"),
      A("query_database", "Query database", "POST", "/databases/{database_id}/query"),
      A("list_users", "List users", "GET", "/users"),
      A("get_block_children", "Get block children", "GET", "/blocks/{block_id}/children"),
      A("append_block_children", "Append block children", "POST", "/blocks/{block_id}/children"),
    ],
    triggers: [],
  },
  discord: {
    baseUrl: "https://discord.com/api/v10", targetCategory: "communication",
    actions: [
      A("list_guilds", "List servers", "GET", "/users/@me/guilds"),
      A("list_channels", "List channels", "GET", "/guilds/{guild.id}/channels"),
      A("send_message", "Send message", "POST", "/channels/{channel.id}/messages"),
      A("get_channel", "Get channel", "GET", "/channels/{channel.id}"),
      A("list_guild_members", "List server members", "GET", "/guilds/{guild.id}/members"),
    ],
    triggers: [],
  },
  telegram: {
    baseUrl: "https://api.telegram.org/bot{token}", targetCategory: "communication",
    actions: [
      A("get_me", "Bot info", "GET", "/getMe"),
      A("send_message", "Send message", "POST", "/sendMessage"),
      A("get_updates", "Get updates", "GET", "/getUpdates"),
    ],
    triggers: [T("new_message", "New message", "/getUpdates")],
  },
  microsoft_graph: {
    baseUrl: "https://graph.microsoft.com/v1.0", targetCategory: "office_applications",
    actions: [
      A("get_me", "My profile", "GET", "/me"),
      A("list_messages", "List mail", "GET", "/me/messages"),
      A("get_message", "Read mail", "GET", "/me/messages/{id}"),
      A("send_mail", "Send mail", "POST", "/me/sendMail"),
      A("list_events", "List calendar events", "GET", "/me/events"),
      A("list_drive_files", "List OneDrive root", "GET", "/me/drive/root/children"),
    ],
    triggers: [T("new_email", "New mail", "/me/messages?$top=10&$orderby=receivedDateTime%20desc")],
  },
  spotify: {
    baseUrl: "https://api.spotify.com/v1", targetCategory: "video_and_audio",
    actions: [
      A("get_me", "My profile", "GET", "/me"),
      A("search", "Search catalog", "GET", "/search"),
      A("play", "Start playback", "PUT", "/me/player/play"),
      A("pause", "Pause playback", "PUT", "/me/player/pause"),
      A("next_track", "Next track", "POST", "/me/player/next"),
      A("list_playlists", "My playlists", "GET", "/me/playlists"),
    ],
    triggers: [],
  },
  openai: {
    baseUrl: "https://api.openai.com/v1", targetCategory: "ai_and_machine_learning",
    actions: [
      A("list_models", "List models", "GET", "/models"),
      A("create_chat_completion", "Chat completion", "POST", "/chat/completions"),
    ],
    triggers: [],
  },
  anthropic: {
    baseUrl: "https://api.anthropic.com/v1", targetCategory: "ai_and_machine_learning",
    actions: [
      A("list_models", "List models", "GET", "/models"),
      A("create_message", "Create message", "POST", "/messages"),
    ],
    triggers: [],
  },
  linear: {
    baseUrl: "https://api.linear.app/graphql", targetCategory: "development_and_devops",
    actions: [A("execute_graphql", "Run GraphQL", "POST", "/")],
    triggers: [],
  },
  airtable: {
    baseUrl: "https://api.airtable.com/v0", targetCategory: "databases",
    actions: [
      A("list_records", "List records", "GET", "/{baseId}/{tableId}"),
      A("create_record", "Create record", "POST", "/{baseId}/{tableId}"),
      A("update_record", "Update record", "PATCH", "/{baseId}/{tableId}"),
      A("delete_record", "Delete record", "DELETE", "/{baseId}/{tableId}"),
    ],
    triggers: [],
  },
  stripe: {
    baseUrl: "https://api.stripe.com/v1", targetCategory: "finance",
    actions: [
      A("list_charges", "List charges", "GET", "/charges"),
      A("list_customers", "List customers", "GET", "/customers"),
      A("list_products", "List products", "GET", "/products"),
      A("create_customer", "Create customer", "POST", "/customers", "form"),
      A("create_payment_link", "Create payment link", "POST", "/payment_links", "form"),
    ],
    triggers: [],
  },
  resend: {
    baseUrl: "https://api.resend.com", targetCategory: "communication",
    actions: [
      A("send_email", "Send email", "POST", "/emails"),
      A("list_domains", "List domains", "GET", "/domains"),
    ],
    triggers: [],
  },
  todoist: {
    baseUrl: "https://api.todoist.com/rest/v2", targetCategory: "productivity",
    actions: [
      A("list_tasks", "List tasks", "GET", "/tasks"),
      A("create_task", "Create task", "POST", "/tasks"),
      A("get_task", "Get task", "GET", "/tasks/{id}"),
      A("update_task", "Update task", "POST", "/tasks/{id}"),
      A("close_task", "Close task", "POST", "/tasks/{id}/close"),
    ],
    triggers: [],
  },
};

/** The 30 catalog categories and their long-tail targets (sum ≥ 2,000). */
export const CATALOG_TARGETS: Record<string, number> = {
  development_and_devops: 180,
  communication: 170,
  productivity: 210,
  office_applications: 120,
  cloud_infrastructure: 150,
  databases: 90,
  file_storage: 60,
  creative_applications: 140,
  video_and_audio: 120,
  "3d_and_animation": 60,
  cad_and_engineering: 50,
  game_development: 80,
  crm: 120,
  marketing: 140,
  social_media: 120,
  e_commerce: 110,
  finance: 100,
  hr_and_recruitment: 50,
  education: 80,
  automation: 100,
  ai_and_machine_learning: 120,
  security: 80,
  scheduling: 60,
  legal: 40,
  travel_and_maps: 60,
  healthcare: 40,
  smart_home_and_iot: 50,
  analytics: 100,
  research: 60,
  industry_specific: 110,
};

const CONSEQUENTIAL_RE = /delete|trash|send|post|create|update|append|modify|close|invite|pay|next_track|play|pause|transfer/i;

/** Measured response shapes for key actions (from provider API docs).
 * Anything not listed here keeps the documented passthrough schema. */
const OUTPUT_SCHEMA_OVERRIDES: Record<string, Record<string, unknown>> = {
  "github.get_current_user": { type: "object", properties: { id: { type: "number" }, login: { type: "string" }, email: { type: ["string", "null"] }, avatar_url: { type: "string" }, name: { type: ["string", "null"] } }, additionalProperties: true },
  "gmail.list_messages": { type: "object", properties: { messages: { type: "array", items: { type: "object", properties: { id: { type: "string" }, threadId: { type: "string" } } } }, resultSizeEstimate: { type: "number" }, nextPageToken: { type: "string" } }, additionalProperties: true },
  "gmail.get_message": { type: "object", properties: { id: { type: "string" }, threadId: { type: "string" }, labelIds: { type: "array", items: { type: "string" } }, snippet: { type: "string" }, payload: { type: "object", properties: { headers: { type: "array", items: { type: "object", properties: { name: { type: "string" }, value: { type: "string" } } } } }, additionalProperties: true } }, additionalProperties: true },
  "google_drive.list_files": { type: "object", properties: { files: { type: "array", items: { type: "object", properties: { id: { type: "string" }, name: { type: "string" }, mimeType: { type: "string" }, modifiedTime: { type: "string" } } } }, nextPageToken: { type: "string" } }, additionalProperties: true },
  "google_drive.search_files": { type: "object", properties: { files: { type: "array", items: { type: "object", properties: { id: { type: "string" }, name: { type: "string" }, mimeType: { type: "string" } } } }, nextPageToken: { type: "string" } }, additionalProperties: true },
  "google_calendar.list_events": { type: "object", properties: { items: { type: "array", items: { type: "object", properties: { id: { type: "string" }, summary: { type: "string" }, status: { type: "string" }, start: { type: "object" }, end: { type: "object" } } } }, nextPageToken: { type: "string" } }, additionalProperties: true },
  "google_sheets.get_values": { type: "object", properties: { range: { type: "string" }, majorDimension: { type: "string" }, values: { type: "array", items: { type: "array", items: { type: "string" } } } }, additionalProperties: true },
  "slack.list_channels": { type: "object", properties: { channels: { type: "array", items: { type: "object", properties: { id: { type: "string" }, name: { type: "string" }, is_private: { type: "boolean" }, num_members: { type: "number" } } } }, response_metadata: { type: "object", properties: { next_cursor: { type: "string" } } } }, additionalProperties: true },
  "notion.search": { type: "object", properties: { results: { type: "array", items: { type: "object", properties: { object: { type: "string" }, id: { type: "string" } } } }, has_more: { type: "boolean" }, next_cursor: { type: ["string", "null"] } }, additionalProperties: true },
  "microsoft_graph.get_me": { type: "object", properties: { id: { type: "string" }, displayName: { type: "string" }, mail: { type: ["string", "null"] }, userPrincipalName: { type: "string" } }, additionalProperties: true },
  "spotify.get_me": { type: "object", properties: { id: { type: "string" }, display_name: { type: ["string", "null"] }, email: { type: ["string", "null"] }, product: { type: "string" } }, additionalProperties: true },
  "stripe.list_customers": { type: "object", properties: { data: { type: "array", items: { type: "object", properties: { id: { type: "string" }, email: { type: ["string", "null"] }, name: { type: ["string", "null"] } } } }, has_more: { type: "boolean" } }, additionalProperties: true },
  "discord.list_guilds": { type: "array", items: { type: "object", properties: { id: { type: "string" }, name: { type: "string" }, owner: { type: "boolean" } } } },
  "telegram.get_me": { type: "object", properties: { id: { type: "number" }, is_bot: { type: "boolean" }, first_name: { type: "string" }, username: { type: "string" } }, additionalProperties: true, description: "Telegram wraps results in {ok, result}; the inner bot object is shown here." },
};

function inputSchemaFor(path: string, method: string): Record<string, unknown> {
  const params = [...path.matchAll(/\{([^}]+)\}/g)].map((m) => m[1] as string);
  const properties: Record<string, unknown> = {};
  for (const p of params) properties[p] = { type: "string" };
  return {
    type: "object",
    required: params,
    properties,
    additionalProperties: true,
    description:
      method === "GET" || method === "DELETE"
        ? "Path parameters are required; remaining properties become the query string."
        : "Path parameters are required; remaining properties are serialized per the action encoding.",
  };
}

export interface ConnectorManifest {
  app_id: string;
  name: string;
  description: string;
  category: string;
  target_category: string;
  version: string;
  status: ManifestStatus;
  maturity: { level: number; label: string };
  website: string;
  documentation_url: string;
  icon_asset: string;
  platforms: string[];
  capabilities: { actions: boolean; triggers: boolean; webhooks: boolean; search: boolean; files: boolean };
  authentication: {
    type: string;
    provider: string;
    auth_label: string;
    scopes: string;
    pkce: boolean;
    token_auth: string;
    managed_available: boolean;
    byo_supported: boolean;
    api_key_supported: boolean;
  };
  api: { base_url: string };
  actions: Array<Record<string, unknown>>;
  triggers: Array<Record<string, unknown>>;
  execution: { primary: string; fallback: string };
  pagination: { supported: boolean };
  retry: { max_attempts: number; backoff: string; respect_retry_after: boolean };
  rate_limits: { respect_retry_after: boolean };
  file_capabilities: string[];
  webhook: string | null;
}

const PROVIDER_META: Record<string, { description: string; website: string; docs: string }> = {
  github: { description: "Repositories, issues and pull requests for the connected GitHub account.", website: "https://github.com", docs: "https://docs.github.com" },
  gmail: { description: "Search, read, send and organize mail in the connected Gmail account.", website: "https://mail.google.com", docs: "https://developers.google.com/gmail/api" },
  google_drive: { description: "Find, read and organize files in the connected Google Drive account.", website: "https://drive.google.com", docs: "https://developers.google.com/drive/api/v3" },
  google_calendar: { description: "List and manage events on the connected Google Calendar.", website: "https://calendar.google.com", docs: "https://developers.google.com/calendar/api/v3" },
  google_sheets: { description: "Read and append rows in connected Google Sheets spreadsheets.", website: "https://sheets.google.com", docs: "https://developers.google.com/sheets/api" },
  slack: { description: "Read channels and post messages in the connected Slack workspace.", website: "https://slack.com", docs: "https://api.slack.com" },
  notion: { description: "Search and read pages/databases in the connected Notion workspace.", website: "https://www.notion.so", docs: "https://developers.notion.com" },
  discord: { description: "List servers/channels and post messages as the connected Discord bot.", website: "https://discord.com", docs: "https://discord.com/developers/docs" },
  telegram: { description: "Send messages and read updates for a Telegram bot you control.", website: "https://telegram.org", docs: "https://core.telegram.org/bots/api" },
  microsoft_graph: { description: "Mail, calendar and files in the connected Microsoft 365 account.", website: "https://www.microsoft.com/microsoft-365", docs: "https://learn.microsoft.com/en-us/graph/api/overview-index" },
  spotify: { description: "Read profile/playlists and control playback on the connected Spotify account.", website: "https://www.spotify.com", docs: "https://developer.spotify.com/documentation/web-api" },
  openai: { description: "List models and run chat completions with your OpenAI API key.", website: "https://openai.com", docs: "https://platform.openai.com/docs" },
  anthropic: { description: "List models and create messages with your Anthropic API key.", website: "https://www.anthropic.com", docs: "https://docs.anthropic.com" },
  linear: { description: "Run GraphQL against the connected Linear workspace with a personal API key.", website: "https://linear.app", docs: "https://developers.linear.app" },
  airtable: { description: "List and create records in connected Airtable bases.", website: "https://www.airtable.com", docs: "https://airtable.com/developers/web/api/introduction" },
  stripe: { description: "List customers/charges and create billing objects with a Stripe key.", website: "https://stripe.com", docs: "https://docs.stripe.com/api" },
  resend: { description: "Send transactional email and list domains with a Resend API key.", website: "https://resend.com", docs: "https://resend.com/docs" },
  todoist: { description: "List and create tasks in the connected Todoist account.", website: "https://todoist.com", docs: "https://developer.todoist.com/rest/v2" },
};

/** AI-consumption descriptions for key actions (spec §6: what it does,
 * when to use it, limitations, side effects). Others get a generated
 * template naming method + side-effect profile. */
const ACTION_DESCRIPTIONS: Record<string, string> = {
  "gmail.list_messages": "Search emails in the connected Gmail account using Gmail query syntax (from:, subject:, after:, has:attachment). Returns message IDs and thread IDs. Use this when the user asks to find, locate, or search emails — for example the latest invoice. Optional parameters: q, maxResults, labelIds, pageToken.",
  "gmail.get_message": "Read one Gmail message by id, including headers, snippet, labels and payload. Use after search to inspect a specific email or extract its attachment IDs.",
  "gmail.send_message": "Send an email through the connected Gmail account. Provide raw (RFC822 base64url) or to/subject/body — the executor encodes the raw form. Side effect: sends mail as the user; confirm with the user when the content is consequential.",
  "gmail.create_draft": "Create a Gmail draft (never sends). Provide raw or to/subject/body. Use when the user wants a draft prepared for review.",
  "google_drive.list_files": "List files in the connected Google Drive account. Optional Drive query in q (for example \"name contains 'invoice'\"). Returns file id, name, mimeType and modified time.",
  "google_drive.search_files": "Search Google Drive files by name/content using the Drive query syntax in q. Returns matching file metadata.",
  "google_calendar.list_events": "List upcoming events from the connected primary calendar. Optional timeMin/timeMax (RFC3339), maxResults and q search. Use to answer availability questions.",
  "google_calendar.create_event": "Create an event on the connected Google Calendar. Requires summary plus start/end (dateTime or date). Optional description and attendees. Side effect: creates a calendar event.",
  "slack.list_channels": "List channels visible to the connected Slack bot/user. Returns channel ids needed by post/history actions.",
  "slack.post_message": "Post a message to a Slack channel. Requires channel id and text. Side effect: publishes to the workspace; confirm first when the message is consequential.",
  "github.list_issues": "List issues for a repository (owner and repo required). Optional state=open|closed and per_page. Use to triage repository work.",
  "github.create_issue": "Create a GitHub issue in owner/repo. Requires title; body optional. Side effect: files a public issue — confirm with the user first.",
  "notion.search": "Search the connected Notion workspace by title query. Returns matching page and database objects with ids.",
  "microsoft_graph.send_mail": "Send mail through the connected Microsoft 365 account. Provide message with subject, toRecipients and body. Side effect: sends mail as the user.",
  "spotify.play": "Start or resume Spotify playback on the user's active device.",
  "stripe.create_customer": "Create a Stripe customer (form-encoded fields: email, name, description). Side effect: creates a billing record.",
};

function riskFor(actionId: string, method: string): { risk_level: string; approval_policy: string; requires_approval: boolean } {
  if (method === "GET") return { risk_level: "low", approval_policy: "never", requires_approval: false };
  if (/delete|trash|close_task/i.test(actionId)) return { risk_level: "high", approval_policy: "always", requires_approval: true };
  return { risk_level: "medium", approval_policy: "configurable", requires_approval: false };
}

export const NORMALIZED_ERRORS = [
  "AUTH_EXPIRED", "AUTH_INVALID", "PERMISSION_DENIED", "RESOURCE_NOT_FOUND",
  "VALIDATION_ERROR", "RATE_LIMITED", "PROVIDER_UNAVAILABLE", "NETWORK_ERROR",
  "APPROVAL_REQUIRED", "UNSUPPORTED_ACTION", "NOT_CONNECTED",
] as const;

function buildManifest(provider: ConnectProviderDef, entry: CatalogEntry): ConnectorManifest {
  const isOauth = provider.auth === "oauth";
  const meta = PROVIDER_META[provider.id] ?? { description: provider.name, website: "", docs: "" };
  return {
    app_id: provider.id,
    name: provider.name,
    description: meta.description,
    category: provider.category,
    target_category: entry.targetCategory,
    version: "1.0.0",
    status: "implemented",
    maturity: { level: 3, label: "Basic Integration" },
    website: meta.website,
    documentation_url: meta.docs,
    icon_asset: `app-logos/${provider.id}.png`,
    platforms: ["web", "desktop", "android"],
    capabilities: {
      actions: true,
      triggers: entry.triggers.length > 0,
      webhooks: Boolean(provider.webhook),
      search: entry.actions.some((a) => /search|list/i.test(a.id)),
      files: provider.id === "google_drive" || provider.id === "gmail",
    },
    authentication: {
      type: isOauth ? "oauth2" : provider.auth,
      provider: provider.id,
      auth_label: provider.authLabel,
      scopes: provider.scopes ?? "",
      pkce: Boolean(provider.pkce),
      token_auth: provider.tokenAuth ?? "form",
      managed_available: managedAvailable(provider.id),
      byo_supported: isOauth,
      api_key_supported: !isOauth,
    },
    api: { base_url: entry.baseUrl },
    actions: entry.actions.map((a) => {
      const risk = riskFor(a.id, a.method);
      const requiredParams = [...a.path.matchAll(/\{([^}]+)\}/g)].map((m) => m[1] as string);
      return {
        id: a.id,
        qualified_id: `${provider.id}_${a.id}`,
        name: a.name,
        description:
          ACTION_DESCRIPTIONS[`${provider.id}.${a.id}`] ??
          `${a.name} via the ${provider.name} official API. ${
            a.method === "GET"
              ? "Read-only operation; no side effects."
              : `Creates or modifies data in ${provider.name}; confirm with the user when consequential.`
          } Required path parameters: ${requiredParams.length ? requiredParams.join(", ") : "none"}; other properties follow input_schema.`,
        method: a.method,
        path: a.path,
        encoding: a.encoding ?? "json",
        consequential: CONSEQUENTIAL_RE.test(a.id),
        risk_level: risk.risk_level,
        approval_policy: risk.approval_policy,
        requires_approval: risk.requires_approval,
        required_scopes: provider.scopes ?? "",
        idempotency_supported: a.method === "GET" || a.method === "PUT" || a.method === "DELETE",
        input_schema: inputSchemaFor(a.path, a.method),
        output_schema: OUTPUT_SCHEMA_OVERRIDES[`${provider.id}.${a.id}`] ?? {
          type: "object",
          additionalProperties: true,
          description: "Provider response passthrough; measured per-action schemas are added as connectors reach tested status.",
        },
        pagination: { supported: a.method === "GET" },
        retry: { max_attempts: 3, backoff: "exponential", respect_retry_after: true },
        rate_limit: { respect_retry_after: true },
        error_mapping: [...NORMALIZED_ERRORS],
      };
    }),
    triggers: entry.triggers.map((t) => ({
      id: t.id,
      name: t.name,
      kind: "polling",
      path: t.path,
    })),
    execution: { primary: "official_api", fallback: "rea" },
    pagination: { supported: entry.actions.some((a) => a.method === "GET") },
    retry: { max_attempts: 3, backoff: "exponential", respect_retry_after: true },
    rate_limits: { respect_retry_after: true },
    file_capabilities: provider.id === "google_drive" || provider.id === "gmail" ? ["metadata", "export"] : [],
    webhook: provider.webhook ? provider.webhook.kind : null,
  };
}

export function allManifests(): ConnectorManifest[] {
  return Object.entries(CATALOG_ACTIONS)
    .map(([id, entry]) => {
      const provider = getProvider(id);
      return provider ? buildManifest(provider, entry) : null;
    })
    .filter((m): m is ConnectorManifest => m !== null);
}

export function catalogTargets() {
  const manifests = allManifests();
  const implementedByCategory: Record<string, number> = {};
  for (const m of manifests) {
    implementedByCategory[m.target_category] = (implementedByCategory[m.target_category] ?? 0) + 1;
  }
  const categories = Object.entries(CATALOG_TARGETS).map(([category, target]) => ({
    category,
    target,
    implemented: implementedByCategory[category] ?? 0,
    status: (implementedByCategory[category] ?? 0) > 0 ? "implemented" : "planned",
  }));
  const totalTarget = categories.reduce((s, c) => s + c.target, 0);
  return {
    targetTotal: totalTarget,
    implementedTotal: manifests.length,
    categories,
  };
}
