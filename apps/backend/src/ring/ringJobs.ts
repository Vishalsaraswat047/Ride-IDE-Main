/** A durable job is keyed by account + request key, not by a browser or socket.
 * Workers may retry planning and reads. An ambiguous external write is never
 * resubmitted after a crash; only a persisted provider receipt can finish it. */
import { createHash } from "node:crypto";
import { redactSecrets } from "@ride/contracts";
import type { FastifyReply } from "fastify";
import { db, genId, now, type Row } from "../db.js";
import { executeAction, type ExecuteResponse } from "../connect/executor.js";
import { CATALOG_ACTIONS } from "../connect/manifests.js";
import { newTaskId } from "../slash/slashDb.js";
import { decideApproval, readApproval, requestApproval, APPROVAL_TTL } from "../slash/slashTaskOutputs.js";
import { ringCloudMirrorTask } from "./ringCloud.js";
import { languagePhrase, type LanguageContext } from "./language.js";

export interface ToolCall {
  appId: string;
  actionId: string;
  args: Record<string, unknown>;
}
export interface Source { title: string; url: string }
interface Plan {
  tool: ToolCall | null;
  tools?: ToolCall[];
  reply: string;
  sources: Source[];
  needsTool: boolean;
  language?: LanguageContext;
  /** English-normalized request used for planning and the task title. */
  normalizedText?: string;
}
export interface Progress {
  originalRequest: string;
  /** English-normalized request after translation / transcript cleanup. */
  englishRequest?: string;
  threadId: string;
  timeline: Array<{ status: string; at: number }>;
  verified: boolean;
  /** Device locale/time zone sent with the request (defaults to India/IST). */
  locale?: { timeZone?: string; locale?: string; country?: string };
  /** Language context for the request (also used for notification text). */
  language?: LanguageContext;
  /** Ordered steps for a multi-app request (single-tool jobs stay as one step). */
  plan?: ToolCall[];
  stepIndex?: number;
  receipts?: Array<{ appId: string; actionId: string; summary: string }>;
  /** Verified results of each completed step, used to resolve placeholders in later steps. */
  stepResults?: unknown[];
  appId?: string;
  actionId?: string;
  args?: Record<string, unknown>;
  result?: unknown;
  approvalId?: string;
  expiresAt?: number;
  decision?: string;
  sources?: Source[];
  executionId?: string;
  errorCode?: string;
}
interface Identity { userId: string; deviceId: string }
interface Job extends Identity {
  id: string;
  progress: Progress;
}
interface Events {
  plan: (
    userId: string,
    threadId: string,
    text: string,
    locale?: { timeZone?: string; locale?: string; country?: string },
    language?: LanguageContext,
  ) => Promise<Plan>;
  /** Rewrite a result into the user's language (falls back to the English text). */
  localize: (userId: string, language: LanguageContext | undefined, english: string, hint: string) => Promise<string>;
  update: (userId: string, deviceId: string, msg: Record<string, unknown>) => void;
  notify: (userId: string, deviceId: string, n: { taskId: string; title: string; body: string; kind: string; type?: string }) => void;
  thread: (userId: string, deviceId: string, threadId: string, title: string, msgs: Array<{ role: string; text: string }>) => void;
}

db.exec(`
  CREATE TABLE IF NOT EXISTS slash_ring_jobs (
    task_id TEXT PRIMARY KEY REFERENCES slash_tasks(task_id) ON DELETE CASCADE,
    user_id TEXT NOT NULL,
    request_key TEXT NOT NULL,
    request_hash TEXT NOT NULL,
    phase TEXT NOT NULL,
    lease_until INTEGER NOT NULL DEFAULT 0,
    UNIQUE(user_id, request_key)
  );
  CREATE INDEX IF NOT EXISTS idx_ring_jobs_pending ON slash_ring_jobs(phase,lease_until);
`);

function inTransaction<T>(run: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = run();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const actionLabel = (tool: ToolCall) =>
  CATALOG_ACTIONS[tool.appId]?.actions.find(a => a.id === tool.actionId)?.name ?? tool.actionId.replaceAll("_", " ");

/** True when an answer-only result is actually a follow-up question to the user. */
function looksLikeQuestion(text?: string): boolean {
  const s = (text ?? "").trim();
  if (!s || s.length > 600) return false;
  const first = s.split(/\n+/)[0]?.trim() || s;
  if (!/\?["')\]]?$/.test(s) && !/\?["')\]]?$/.test(first)) return false;
  return !/(confirmed:|has been sent|was sent|successfully|order placed|booked|scheduled)/i.test(s);
}

/** Feature flags (env). Defaults keep the pilot workflows enabled; set to "0" to disable. */
const FLAGS = {
  calendarReview: process.env.OS_FLAG_CALENDAR_REVIEW !== "0",
  mailReview: process.env.OS_FLAG_MAIL_REVIEW !== "0",
  calendarWrite: process.env.OS_FLAG_CALENDAR_WRITE !== "0",
  mailSend: process.env.OS_FLAG_MAIL_SEND !== "0",
};

/** True when an action is disabled by a feature flag (rejected before dispatch). */
function featureDisabled(tool: ToolCall): string {
  const app = tool.appId.toLowerCase();
  const act = tool.actionId.toLowerCase();
  if (/google_calendar|calendar|calendly/.test(app) && !/^(get|list|search|read|fetch)/.test(act) && !FLAGS.calendarWrite) {
    return "Calendar changes are disabled in this build.";
  }
  if (/gmail|outlook|microsoft_graph|whatsapp|slack|telegram|discord/.test(app)
    && /send|post_message|reply|forward/.test(act) && !/^(get|list|search|read|fetch)/.test(act) && !FLAGS.mailSend) {
    return "Sending messages is disabled in this build.";
  }
  return "";
}

/**
 * Calendar changes and email/chat sends require an explicit one-time review
 * in the app (approve once or decline). Read-only actions never do.
 */
export function requiresExplicitReview(tool: ToolCall): boolean {
  const app = tool.appId.toLowerCase();
  const act = tool.actionId.toLowerCase();
  if (/google_calendar|calendar|calendly/.test(app)) {
    if (/^(get|list|search|read|fetch)/.test(act)) return false;
    return FLAGS.calendarReview;
  }
  if (/gmail|outlook|microsoft_graph|whatsapp|slack|telegram|discord/.test(app)) {
    if (/^(get|list|search|read|fetch)/.test(act)) return false;
    return /(^|_)(send|reply|post_message|forward)(_|$)|send_message|send_mail|send_email|post_message|create_draft/.test(act)
      ? FLAGS.mailReview
      : false;
  }
  return false;
}

/** Payment / purchase flows always need explicit approval. */
function requiresPaymentApproval(tool: ToolCall): boolean {
  const app = tool.appId.toLowerCase();
  const act = tool.actionId.toLowerCase();
  if (/stripe|paypal|razorpay|square|wise|bank|billing|payment|upi/.test(app)) return true;
  if (/(^|_)(pay|payment|purchase|checkout|order|buy|transfer|refund|charge|invoice|subscribe|payment_link|checkout_session)(_|$)/.test(act)) return true;
  if (/shopify|amazon|walmart|ebay|airbnb|booking|expedia|hotel|flight|travel|uber|lyft|doordash|zomato|swiggy/.test(app)
    && !/^(get|list|search|read|fetch)/.test(act)) return true;
  return false;
}

/** A Google Meet meeting scheduled at a time is a Google Calendar event with a Meet room. */
function isScheduledMeet(tool: ToolCall): boolean {
  const app = tool.appId.toLowerCase();
  const act = tool.actionId.toLowerCase();
  return /google_calendar|calendar/.test(app) && /create_event|update_event/.test(act) && tool.args?.create_meeting_room === true;
}

/** Structured notification type the app's card engine renders. */
export function notificationTypeFor(tool: ToolCall, pending: boolean): string {
  const app = tool.appId.toLowerCase();
  const act = tool.actionId.toLowerCase();
  // Read-only calls answer a question — they never send, schedule or create.
  if (isReadTool(tool)) {
    if (/google_calendar|calendar|calendly/.test(app) || /event/.test(act)) return "calendar_schedule";
    if (/gmail|outlook|microsoft_graph/.test(app) || /message|mail|thread|inbox/.test(act)) return "mail_list";
    if (/todoist|google_tasks|tasks|trello|asana|linear|jira/.test(app) || /task/.test(act)) return "tasks_list";
    return pending ? "approval_required" : "task_completed";
  }
  if (/gmail|whatsapp|slack|telegram|discord|outlook|microsoft_graph/.test(app)
    || /send_message|send_mail|send_email|post_message|create_draft|reply/.test(act)) {
    return pending ? "message_approval" : "message_sent";
  }
  if (app === "googlemeet" || /googlemeet|google_meet/.test(app)) {
    return pending ? "approval_required" : "meeting_created";
  }
  if (isScheduledMeet(tool)) {
    return pending ? "calendar_approval" : "meeting_scheduled";
  }
  if (/google_calendar|calendar|calendly/.test(app) || /event/.test(act)) {
    return pending ? "calendar_approval" : "calendar_event";
  }
  if (/stripe|paypal|quickbooks|xero|square|razorpay|wise/.test(app)
    || /pay|payment|invoice|transfer|refund/.test(act)) {
    return pending ? "payment_approval" : "payment_sent";
  }
  if (/shopify|amazon|walmart|ebay/.test(app) || /order|purchase|checkout|buy/.test(act)) {
    return pending ? "purchase_approval" : "order_placed";
  }
  if (/airbnb|booking|expedia|hotel|flight|travel|uber|lyft/.test(app)) {
    return pending ? "travel_approval" : "travel_booked";
  }
  if (/docs|sheets|drive|notion|dropbox|box/.test(app) || /document|file|spreadsheet/.test(act)) {
    return "document_ready";
  }
  return pending ? "approval_required" : "task_completed";
}
const appLabel = (id: string) => ({"gmail":"Gmail","google_calendar":"Google Calendar","google_drive":"Google Drive",
  "google_sheets":"Google Sheets","github":"GitHub","microsoft-outlook":"Outlook","googlemeet":"Google Meet"} as Record<string, string>)[id]
  ?? id.charAt(0).toUpperCase() + id.slice(1).replaceAll("_", " ");

/** Find a Google Meet join URL anywhere inside an app receipt. */
function deepMeetUrl(value: unknown, depth = 0): string {
  if (depth > 8 || value == null) return "";
  if (typeof value === "string") {
    const m = value.match(/https:\/\/meet\.google\.com\/[A-Za-z0-9_-]+(?:\?[^\s"'<>]*)?/);
    return m ? m[0] : "";
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = deepMeetUrl(item, depth + 1);
      if (found) return found;
    }
    return "";
  }
  if (typeof value === "object") {
    const o = value as Record<string, unknown>;
    const direct = o.meetingUri ?? o.meeting_uri ?? o.meetLink ?? o.meet_link ?? o.hangoutLink ?? o.hangout_link;
    if (typeof direct === "string") {
      const found = deepMeetUrl(direct, depth + 1);
      if (found) return found;
    }
    for (const v of Object.values(o)) {
      const found = deepMeetUrl(v, depth + 1);
      if (found) return found;
    }
  }
  return "";
}

/** Meeting link from a Google Meet receipt, when present. */
function meetLink(tool: ToolCall, result: unknown): string {
  const app = tool.appId.toLowerCase();
  const act = tool.actionId.toLowerCase();
  const relevant = app === "googlemeet" || /googlemeet|google_meet/.test(app)
    || (/google_calendar|calendar/.test(app) && /create_event|update_event/.test(act));
  if (!relevant) return "";
  const direct = deepMeetUrl(result);
  if (direct) return direct;
  try {
    let cur: unknown = result;
    for (let i = 0; i < 4 && cur && typeof cur === "object" && !Array.isArray(cur); i++) {
      const o = cur as Record<string, unknown>;
      const code = o.meetingCode ?? o.meeting_code;
      if (typeof code === "string" && /^[a-z]{3}-[a-z]{4}-[a-z]{3}$/i.test(code)) return "https://meet.google.com/" + code;
      cur = o.data ?? o.response_data ?? o.space ?? o.result;
    }
  } catch { /* ignore */ }
  return "";
}

const READ_ACTION = /^(get|list|search|read|fetch|find|query|retrieve|check|describe|show)_?/i;

/** A connector call that only reads data (never changes anything). */
function isReadTool(tool: ToolCall): boolean {
  const action = CATALOG_ACTIONS[tool.appId]?.actions.find((a) => a.id === tool.actionId);
  if (action) return action.method === "GET";
  return READ_ACTION.test(tool.actionId);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function collectArrays(
  value: unknown,
  depth = 0,
  seen = new Set<unknown>(),
): Array<{ key: string; rows: Record<string, unknown>[] }> {
  const out: Array<{ key: string; rows: Record<string, unknown>[] }> = [];
  if (!value || typeof value !== "object" || depth > 8 || seen.has(value)) return out;
  seen.add(value);
  if (Array.isArray(value)) {
    const rows = value.filter((v): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v));
    if (rows.length) out.push({ key: "", rows });
    return out;
  }
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (Array.isArray(v)) {
      const rows = v.filter((item): item is Record<string, unknown> => !!item && typeof item === "object" && !Array.isArray(item));
      if (rows.length) out.push({ key: k.toLowerCase(), rows });
    } else if (v && typeof v === "object") {
      out.push(...collectArrays(v, depth + 1, seen));
    }
  }
  return out;
}

/** The data rows inside a connector receipt (prefers real list keys over metadata). */
function resultRows(value: unknown, preferred: string[] = []): Record<string, unknown>[] {
  const arrays = collectArrays(value);
  for (const key of preferred) {
    const hit = arrays.find((a) => a.key === key.toLowerCase());
    if (hit) return hit.rows;
  }
  const meta = new Set(["labelids", "labels", "warnings", "errors", "headers", "scopes", "links", "messages_ids"]);
  const best = arrays.find((a) => !meta.has(a.key)) ?? arrays[0];
  return best?.rows ?? [];
}

function validTimeZone(tz?: string): string {
  const t = String(tz ?? "").trim();
  if (!t) return "Asia/Kolkata";
  try { new Intl.DateTimeFormat("en-US", { timeZone: t }); return t; } catch { return "Asia/Kolkata"; }
}

function fmtEventTime(ms: number, tz: string): string {
  try { return new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(new Date(ms)); }
  catch { return new Date(ms).toISOString().slice(11, 16); }
}

function fmtEventDay(ms: number, tz: string): string {
  try { return new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short", month: "short", day: "numeric" }).format(new Date(ms)); }
  catch { return new Date(ms).toISOString().slice(0, 10); }
}

function sameLocalDay(a: number, b: number, tz: string): boolean {
  try {
    const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" });
    return fmt.format(a) === fmt.format(b);
  } catch { return new Date(a).toDateString() === new Date(b).toDateString(); }
}

/**
 * A read action answers a question with real data. Never phrase a read as
 * "confirmed" (nothing was sent or changed) and never leave the user with
 * only an action label like "List events" — summarize the rows returned.
 */
export function readSummary(tool: ToolCall, result: unknown, timeZone?: string, question?: string): { english: string; hint: string } {
  const tz = validTimeZone(timeZone);
  const asked = String(question ?? "");
  const app = tool.appId.toLowerCase();
  const act = tool.actionId.toLowerCase();
  const appTitle = appLabel(tool.appId);

  if (/google_calendar|calendar/.test(app) && /list_events|get_events|events_list|search_events|list_upcoming/.test(act)) {
    const rows = resultRows(result, ["items", "events", "results"]).filter((r) => String(r.status ?? "").toLowerCase() !== "cancelled");
    const events = rows.map((r) => {
      const startObj = asRecord(r.start);
      const rawStart = startObj.dateTime ?? startObj.date ?? r.start_time ?? r.startTime ?? r.start ?? r.begin ?? r.date ?? r.startDate;
      const startMs = typeof rawStart === "number" ? rawStart : Date.parse(String(rawStart ?? ""));
      const allDay = Boolean(startObj.date && !startObj.dateTime) || /^\d{4}-\d{2}-\d{2}$/.test(String(rawStart ?? ""));
      return {
        title: String(r.summary ?? r.title ?? r.name ?? r.eventTitle ?? "").trim() || "Untitled event",
        startMs: Number.isFinite(startMs) ? startMs : null,
        allDay,
        location: String(r.location ?? r.venue ?? "").trim(),
      };
    }).sort((a, b) => (a.startMs ?? 0) - (b.startMs ?? 0));
    if (!events.length) {
      return { english: "Your calendar is clear — no events found.", hint: "The user's calendar has no matching events." };
    }
    const nowMs = Date.now();
    const dated = events.filter((e) => e.startMs != null);
    // "When is my first meeting today?" gets a direct answer with the time,
    // title and source (Google Calendar).
    if (/\b(first|next|earliest)\s+(meeting|event|appointment|call)\b|\bfirst\s+up\b/i.test(asked)) {
      const first = events.find((e) => !e.allDay) ?? events[0]!;
      const when = first.startMs != null
        ? (first.allDay ? fmtEventDay(first.startMs, tz) + " (all day)" : fmtEventTime(first.startMs, tz))
        : "";
      const answer = `Your first ${/\b(event)\b/i.test(asked) && !/\bmeeting\b/i.test(asked) ? "event" : "meeting"} is ${when ? "at " + when + " " : ""}— ${first.title}` +
        (first.location ? " · " + first.location : "") + `. (Source: Google Calendar${events.length > 1 ? ` · ${events.length} events in total` : ""})`;
      return { english: answer, hint: "Direct answer with the time, title and source of the user's first meeting." };
    }
    const allToday = dated.length === events.length && dated.length > 0 && dated.every((e) => sameLocalDay(e.startMs!, nowMs, tz));
    const shown = events.slice(0, 6).map((e) => {
      const when = e.startMs != null
        ? (e.allDay ? fmtEventDay(e.startMs, tz) + " (all day)" : (allToday ? fmtEventTime(e.startMs, tz) : fmtEventDay(e.startMs, tz) + ", " + fmtEventTime(e.startMs, tz)))
        : "";
      return (when ? when + " — " : "") + e.title + (e.location ? " · " + e.location : "");
    });
    const lead = allToday
      ? `You have ${events.length === 1 ? "1 event" : events.length + " events"} today: `
      : `You have ${events.length === 1 ? "1 upcoming event" : events.length + " upcoming events"}: `;
    const tail = events.length > shown.length ? ` …and ${events.length - shown.length} more.` : ".";
    return { english: lead + shown.join("; ") + tail, hint: "Short summary of the user's calendar events with time and title." };
  }

  if (/gmail|outlook|microsoft_graph/.test(app) && /list_messages|search_messages|list_threads|get_message|search/.test(act)) {
    const rows = resultRows(result, ["messages", "emails", "items", "results", "threads"]);
    const mails = rows.map((r) => {
      const headers = asRecord(r.headers);
      const fromRaw = r.from ?? r.sender ?? r.From ?? r.fromEmail ?? r.from_email ?? headers.from ?? headers.From ?? r.email ?? "";
      let from = "";
      if (fromRaw && typeof fromRaw === "object" && !Array.isArray(fromRaw)) {
        const f = fromRaw as Record<string, unknown>;
        from = String(f.name ?? f.displayName ?? f.email ?? f.address ?? "").trim();
      } else {
        from = String(fromRaw).replace(/<[^>]*>/g, "").replace(/"/g, "").trim();
      }
      const subject = String(r.subject ?? r.Subject ?? headers.subject ?? headers.Subject ?? r.title ?? "").trim();
      const labelSrc = Array.isArray(r.labelIds) ? r.labelIds : Array.isArray(r.labels) ? r.labels : [];
      const labels = labelSrc.map((l) => String(l).toUpperCase());
      const unread = r.unread === true || r.isUnread === true || labels.includes("UNREAD");
      return { from, subject, unread };
    }).filter((m) => m.subject || m.from);
    if (!mails.length) {
      const rawCount = rows.length;
      return {
        english: rawCount ? `Found ${rawCount} messages in your inbox. Open Gmail to read them.` : "No matching emails found in your inbox.",
        hint: "Short factual summary of the user's inbox search.",
      };
    }
    const unread = mails.filter((m) => m.unread);
    const list = (unread.length ? unread : mails).slice(0, 5);
    const text = list.map((m) => [m.from ? "from " + m.from : "", m.subject ? "— " + m.subject : ""].filter(Boolean).join(" ")).filter(Boolean).join("; ");
    const lead = unread.length
      ? `You have ${unread.length} unread ${unread.length === 1 ? "email" : "emails"}: `
      : `You have ${mails.length} ${mails.length === 1 ? "email" : "emails"}: `;
    return {
      english: lead + text + (mails.length > list.length ? " …" : "."),
      hint: "Short summary of the user's emails with sender and subject.",
    };
  }

  if (/(todoist|google_tasks|tasks)/.test(app) && /list_tasks/.test(act)) {
    const rows = resultRows(result, ["tasks", "items", "results"]);
    const titles = rows.map((r) => String(r.content ?? r.title ?? r.text ?? r.name ?? r.task ?? "").trim()).filter(Boolean);
    if (!titles.length) return { english: "You have no open tasks.", hint: "The user's task list is empty." };
    return {
      english: `You have ${titles.length} open ${titles.length === 1 ? "task" : "tasks"}: ` + titles.slice(0, 8).join("; ") + (titles.length > 8 ? ` …and ${titles.length - 8} more.` : "."),
      hint: "Short summary of the user's open tasks.",
    };
  }

  if (/calendar/.test(app) && /list_calendars/.test(act)) {
    const names = resultRows(result, ["items", "calendars"]).map((r) => String(r.summary ?? r.name ?? r.title ?? "").trim()).filter(Boolean);
    return {
      english: names.length ? `Your calendars: ${names.slice(0, 6).join("; ")}.` : "No calendars found.",
      hint: "Short summary of the user's calendars.",
    };
  }

  if (/drive/.test(app) && /list_files|search/.test(act)) {
    const names = resultRows(result, ["files", "items", "results"]).map((r) => String(r.name ?? r.title ?? "").trim()).filter(Boolean);
    return {
      english: names.length ? `Found ${names.length} files: ${names.slice(0, 6).join("; ")}.` : "No files found.",
      hint: "Short summary of the user's files.",
    };
  }

  if (/sheets/.test(app) && /get_values|get_spreadsheet|list/.test(act)) {
    const rows = resultRows(result, ["values", "rows", "sheets"]);
    return {
      english: rows.length ? `The spreadsheet returned ${rows.length} row${rows.length === 1 ? "" : "s"} of data.` : "The spreadsheet is empty.",
      hint: "Short summary of the spreadsheet read.",
    };
  }

  const rows = resultRows(result, ["items", "results", "records", "data"]);
  if (rows.length) {
    const names = rows.slice(0, 5).map((r) => String(r.title ?? r.name ?? r.summary ?? r.subject ?? r.content ?? "").trim()).filter(Boolean);
    const base = `${appTitle} returned ${rows.length} result${rows.length === 1 ? "" : "s"}`;
    return { english: base + (names.length ? ": " + names.join("; ") + "." : "."), hint: `Short summary of the ${appTitle} read.` };
  }
  return {
    english: `${appTitle} returned no results for "${actionLabel(tool)}".`,
    hint: `The ${appTitle} read found nothing.`,
  };
}

/** Human wording for a freshly completed tool call (before localization). */
export function confirmationText(tool: ToolCall, result: unknown, timeZone?: string, question?: string): { english: string; hint: string; link: string } {
  if (isReadTool(tool)) {
    const digest = readSummary(tool, result, timeZone, question);
    return { english: digest.english, hint: digest.hint, link: "" };
  }
  const link = meetLink(tool, result);
  if (isScheduledMeet(tool)) {
    const args = tool.args ?? {};
    const title = String(args.summary ?? args.title ?? args.name ?? "").trim() || "Meeting";
    const timeZone = String(args.timeZone ?? args.timezone ?? "Asia/Kolkata");
    const rawStart = typeof args.start === "string" ? args.start
      : args.start && typeof args.start === "object" ? String((args.start as Record<string, unknown>).dateTime ?? (args.start as Record<string, unknown>).date ?? "")
      : String(args.startTime ?? args.start_datetime ?? args.dateTime ?? "");
    let when = "";
    const ms = Date.parse(rawStart);
    if (Number.isFinite(ms)) {
      try {
        when = new Intl.DateTimeFormat("en-US", {
          timeZone, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
        }).format(new Date(ms));
      } catch { when = rawStart; }
    } else if (rawStart) when = rawStart;
    const english = `Scheduled on Google Calendar: ${title}${when ? " — " + when : ""}.${link ? " Google Meet link: " + link : ""}`;
    return { english, hint: "Meeting scheduled on the user's Google Calendar with a Google Meet link.", link };
  }
  const english = appLabel(tool.appId) + " confirmed: " + actionLabel(tool) + "." + (link ? " Join: " + link : "");
  return { english, hint: `${appLabel(tool.appId)} completed "${actionLabel(tool)}" for the user.`, link };
}

function parse(raw: unknown, fallback: unknown) {
  try { return JSON.parse(String(raw)) ?? fallback; } catch { return fallback; }
}

export function publicRingTask(row: Row) {
  const progress = parse(row.progress_json, {}) as Partial<Progress>;
  return {
    taskId: String(row.task_id), title: String(row.title ?? ""), status: String(row.status),
    destination: String(row.destination), originDevice: String(row.origin_device ?? ""),
    execDevice: row.exec_device || null, resultSummary: String(row.result_summary ?? ""),
    error: String(row.error ?? ""), createdAt: Number(row.created_at), updatedAt: Number(row.updated_at),
    progress, steps: parse(row.steps_json, []), files: parse(row.files_json, []),
    appId: progress.appId, actionId: progress.actionId,
    approvalId: row.status === "waiting_for_approval" ? progress.approvalId : undefined,
  };
}

function readJob(userId: string, id: string) {
  return db.prepare(`SELECT t.*, j.phase, j.lease_until FROM slash_tasks t JOIN slash_ring_jobs j
    ON t.task_id=j.task_id AND t.user_id=j.user_id WHERE t.task_id=? AND t.user_id=?`).get(id, userId) as Row | undefined;
}

function jobFrom(row: Row): Job {
  return { id: String(row.task_id), deviceId: String(row.origin_device), userId: String(row.user_id),
    progress: JSON.parse(String(row.progress_json)) as Progress };
}

function response(job: Job) {
  const task = publicRingTask(readJob(job.userId, job.id)!);
  const p = task.progress;
  return {
    task, taskId: job.id, threadId: p.threadId, state: task.status, approvalId: task.approvalId,
    replyText: task.error || task.resultSummary || "Working on your request.",
    approvalRequired: task.status === "waiting_for_approval",
    tool: p.appId ? { appId: p.appId, actionId: p.actionId, args: p.args } : null,
    sources: p.sources ?? [], webUsed: Boolean(p.sources?.length),
  };
}

// The reviewed message stays readable. Build wire-format Gmail MIME only at
// dispatch; do not accept hidden recipients, raw payloads or injected headers.
function gmailInput(args: Record<string, unknown>) {
  const { to, subject = "", body } = args;
  if (Object.keys(args).some(k => !["to","subject","body"].includes(k))
    || typeof to !== "string" || !/^[^\s@,<>;]+@[^\s@,<>;]+\.[^\s@,<>;]+$/.test(to)
    || typeof subject !== "string" || /[\r\n]/.test(subject)
    || typeof body !== "string" || !body.trim()) return null;
  const mime = ["To: " + to, "Subject: =?UTF-8?B?" + Buffer.from(subject).toString("base64") + "?=",
    "MIME-Version: 1.0", "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64",
    "", Buffer.from(body).toString("base64").match(/.{1,76}/g)!.join("\r\n")].join("\r\n");
  return { raw: Buffer.from(mime).toString("base64url") };
}

function isConfirmed(tool: ToolCall, result: ExecuteResponse): boolean {
  if (!result.success || result.result == null) return false;
  const data = result.result as Record<string, unknown>;
  if (data.ok === false || data.error || data.success === false || data._truncated === true) return false;
  if (tool.appId === "gmail" && tool.actionId === "send_message") {
    return !!(data.id || data.messageId || data.message_id || data.threadId);
  }
  if (tool.appId === "googlemeet" && /^(create_meet|create_meeting|create_space)$/.test(tool.actionId)) {
    const nested = data.data && typeof data.data === "object" ? (data.data as Record<string, unknown>) : data;
    return !!(nested.meetingUri || nested.meeting_uri || nested.meetingCode || nested.meeting_code
      || (typeof nested.name === "string" && nested.name.startsWith("spaces/")));
  }
  if (tool.appId === "google_calendar" && /^(create|update)_event$/.test(tool.actionId)) {
    const id = data.id ?? data.eventId ?? data.event_id ?? data.htmlLink;
    return !!id && data.status !== "cancelled";
  }
  if (tool.appId === "slack" && tool.actionId === "post_message") return data.ok === true && !!data.ts;
  if (tool.appId === "telegram" && tool.actionId === "send_message") {
    return data.ok === true && !!(data.result as {message_id?: number} | undefined)?.message_id;
  }
  return result.status === "completed" || result.status === "replay";
}

function safeReceipt(value: unknown) {
  const safe = redactSecrets(value);
  const encoded = JSON.stringify(safe);
  if (encoded && encoded.length <= 48_000) return safe;
  // Never truncate in the middle of JSON or persist multi-MB binary attachments.
  if (Array.isArray(safe)) return { count: safe.length, preview: safe.slice(0, 3).map(v => JSON.stringify(v).slice(0, 500)) };
  const record = safe as Record<string, unknown>;
  return { id: String(record?.id ?? "").slice(0, 200), truncated: true };
}

const LEASE = 240_000;
/** Short spoken approvals / rejections (multilingual, Hinglish included). */
function approvalIntent(text: string): boolean | null {
  const t = text.toLowerCase().replace(/['’]/g, "").replace(/[.!?,;:]+/g, " ").replace(/\s+/g, " ").trim();
  if (!t) return null;
  const words = t.split(" ").filter(Boolean);
  if (!words.length || words.length > 6) return null;
  const positive = new Set([
    "yes","yeah","yep","yup","ok","okay","okey","approve","approved","confirm","confirmed",
    "allow","allowed","do","it","go","ahead","for","proceed","send","buy","book","place","order",
    "the","please","now","sure","definitely","haan","han","ha","ji","kar","karo","kardo","karna",
    "kar","de","do","theek","thik","bilkul","chalega","aage","badh","bhej","bhejo","jaldi",
    "हाँ","हां","ठीक","है","कर","दो","जी","हा","करो","भेज","भेजो",
  ]);
  const negative = new Set([
    "no","nope","nah","reject","rejected","deny","denied","cancel","cancelled","stop","abort",
    "dont","not","never","nahi","nahin","na","mat","ruko","रद्द","नहीं","ना","मत","रोको","बंद",
  ]);
  if (words.every((w) => positive.has(w))) return true;
  if (words.every((w) => positive.has(w) || negative.has(w)) && words.some((w) => negative.has(w))) return false;
  return null;
}

function normKey(value: string): string {
  return value.replace(/[^a-z0-9]/gi, "").toLowerCase();
}

function deepFindKey(value: unknown, key: string, depth = 0): unknown {
  if (depth > 8 || value == null) return undefined;
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = deepFindKey(item, key, depth + 1);
      if (found !== undefined && found !== null && found !== "") return found;
    }
    return undefined;
  }
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const wanted = normKey(key);
    for (const k of Object.keys(obj)) {
      if (normKey(k) === wanted) {
        const v = obj[k];
        if (v !== undefined && v !== null && v !== "" && (typeof v !== "object" || Array.isArray(v))) return v;
      }
    }
    for (const v of Object.values(obj)) {
      const found = deepFindKey(v, key, depth + 1);
      if (found !== undefined && found !== null && found !== "") return found;
    }
  }
  return undefined;
}

function lookupPath(root: unknown, path: string): unknown {
  let cur: unknown = root;
  const parts = path.replace(/\[(\d+)\]/g, ".$1").split(".").filter(Boolean);
  for (const part of parts) {
    if (cur == null) return undefined;
    if (Array.isArray(cur)) {
      cur = cur[Number(part)];
    } else if (typeof cur === "object") {
      const obj = cur as Record<string, unknown>;
      if (part in obj) cur = obj[part];
      else {
        const wanted = normKey(part);
        const foundKey = Object.keys(obj).find((k) => normKey(k) === wanted);
        if (!foundKey) return undefined;
        cur = obj[foundKey];
      }
    } else return undefined;
  }
  return cur;
}

/** Resolve {{steps[0].spreadsheetId}}, {{previous.id}}, {{step1.spreadsheetId}} or {{spreadsheetId}}. */
function resolveExpression(expr: string, results: unknown[]): unknown {
  const raw = expr.trim();
  if (!raw || !results.length) return undefined;
  const normalized = raw.replace(/\[(\d+)\]/g, ".$1").replace(/\s+/g, "");
  let m = normalized.match(/^(?:steps?|results?)\.?(?:step)?(\d+)(?:\.(.*))?$/i);
  if (m) {
    const idx = Number(m[1]);
    const rest = m[2] ?? "";
    const target = results[idx];
    return rest ? lookupPath(target, rest) : target;
  }
  m = normalized.match(/^(?:previous|prev|last)(?:\.(.*))?$/i);
  if (m) {
    const target = results[results.length - 1];
    return m[1] ? lookupPath(target, m[1]) : target;
  }
  m = normalized.match(/^(?:result|output|data)(?:\.(.*))?$/i);
  if (m) {
    const target = results[results.length - 1];
    const rest = m[1] ?? "";
    if (!rest) return target;
    const direct = lookupPath(target, rest);
    return direct !== undefined ? direct : deepFindKey(target, rest.split(".").pop() || rest);
  }
  // Bare key: search previous results newest-first.
  const tail = normalized.split(".").filter(Boolean).pop() || normalized;
  for (let i = results.length - 1; i >= 0; i--) {
    const hit = deepFindKey(results[i], tail);
    if (hit !== undefined) return hit;
  }
  return undefined;
}

function resolveArgs<T>(value: T, results: unknown[]): T {
  if (!results.length) return value;
  if (typeof value === "string") {
    const exact = value.match(/^\{\{\s*([^{}]+?)\s*\}\}$/);
    if (exact) {
      const resolved = resolveExpression(exact[1] ?? "", results);
      return (resolved === undefined ? value : resolved) as T;
    }
    if (!value.includes("{{")) return value;
    return value.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (whole, expr: string) => {
      const resolved = resolveExpression(expr, results);
      if (resolved === undefined || resolved === null) return whole;
      return typeof resolved === "object" ? JSON.stringify(resolved) : String(resolved);
    }) as T;
  }
  if (Array.isArray(value)) return value.map((item) => resolveArgs(item, results)) as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) out[k] = resolveArgs(v, results);
    return out as T;
  }
  return value;
}

function badValue(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === "string") return !value.trim() || /\{\{|\}\}/.test(value);
  return false;
}

function latestId(results: unknown[], keys: string[]): string {
  for (let i = results.length - 1; i >= 0; i--) {
    for (const key of keys) {
      const found = deepFindKey(results[i], key);
      if (typeof found === "string" && found.trim() && !/\{\{|\}\}/.test(found)) return found.trim();
      if (typeof found === "number") return String(found);
    }
  }
  return "";
}

/** Fill placeholders and common IDs (spreadsheetId/documentId/fileId/tasklistId) from earlier steps. */
function prepareStepArgs(tool: ToolCall, results: unknown[]): Record<string, unknown> {
  let args = resolveArgs(tool.args ?? {}, results) as Record<string, unknown>;
  const setIfMissing = (keys: string[], value: string) => {
    if (!value) return;
    const has = keys.some((k) => !badValue(args[k]));
    if (!has) args = { ...args, [keys[0]!]: value };
  };
  if (tool.appId === "google_sheets") {
    if (["get_spreadsheet", "get_values", "append_values", "update_values", "append_row", "append_row_or_values", "write_values"].includes(tool.actionId)) {
      const current = !badValue(args.spreadsheetId) ? String(args.spreadsheetId)
        : !badValue(args.spreadsheet_id) ? String(args.spreadsheet_id) : "";
      if (!current) {
        const id = latestId(results, ["spreadsheetId", "spreadsheet_id"]);
        if (id) {
          args = { ...args, spreadsheetId: id };
          if (tool.actionId === "get_spreadsheet") delete args.spreadsheetId;
          args.spreadsheetId = id;
        }
      }
    }
  }
  if (tool.appId === "google_docs") {
    if (["get_document", "append_text", "append_content", "update_document", "read_document"].includes(tool.actionId)) {
      setIfMissing(["documentId", "document_id", "id"], latestId(results, ["documentId", "document_id", "id"]));
    }
  }
  if (tool.appId === "google_drive") {
    if (["get_file", "share_file", "delete_file", "export_file"].includes(tool.actionId)) {
      setIfMissing(["fileId", "file_id", "id"], latestId(results, ["fileId", "file_id", "spreadsheetId", "spreadsheet_id", "id"]));
    }
  }
  if (tool.appId === "google_tasks") {
    if (["list_tasks", "create_task", "complete_task", "delete_task", "update_task"].includes(tool.actionId)) {
      const current = !badValue(args.tasklistId) ? String(args.tasklistId)
        : !badValue(args.tasklist_id) ? String(args.tasklist_id) : "";
      if (!current) {
        const id = latestId(results, ["tasklistId", "tasklist_id", "taskListId"]) || "@default";
        args = { ...args, tasklistId: id };
      }
    }
  }
  return args;
}

export function createRingJobs(events: Events) {
  function save(job: Job, phase: string, status: string, summary = "", error = "") {
    const { id, userId, progress } = job;
    const stamp = now();
    progress.timeline.push({ status: phase === "done" ? status : phase, at: stamp });
    const steps = progress.timeline.map(item => ({step:item.status, at:item.at}));
    db.prepare(`UPDATE slash_tasks SET status=?, result_summary=?, error=?, steps_json=?, progress_json=?, updated_at=?
      WHERE task_id=? AND user_id=?`).run(status, summary, error, JSON.stringify(steps), JSON.stringify(progress), stamp, id, userId);
    db.prepare("UPDATE slash_ring_jobs SET phase=?, lease_until=? WHERE task_id=? AND user_id=?")
      .run(phase, phase === "waiting_for_approval" ? progress.expiresAt! : stamp + LEASE, id, userId);
  }

  function announce(job: Job, kind?: string, title?: string, type?: string) {
    const { userId, deviceId, id } = job;
    const { task, threadId, replyText } = response(job);
    void ringCloudMirrorTask(userId, id);
    events.update(userId, "", { type: "task.update", taskId: id, title: task.title, threadId, status: task.status, at: task.updatedAt });
    if (!kind || !title) return;
    events.notify(userId, deviceId, { kind, title, body: replyText, taskId: id, type });
    const messages = [{ role: "assistant", text: replyText }];
    if (!job.progress.decision) messages.unshift({ role: "user", text: job.progress.originalRequest });
    events.thread(userId, deviceId, job.progress.threadId, task.title, messages);
  }

  function fail(job: Job, message: string, code: string) {
    job.progress.errorCode = code;
    job.progress.verified = false;
    inTransaction(() => save(job, "done", "failed", "", message));
    announce(job, "task_failed", languagePhrase(job.progress.language, "task_failed"), "task_failed");
  }

  function stepFailure(job: Job, tool: ToolCall, receipt: ExecuteResponse, index: number, total: number) {
    const code = receipt.error?.code ?? "UNVERIFIED";
    const app = appLabel(tool.appId);
    const message = code === "NOT_CONNECTED" ? "Connect " + app + " to continue."
      : code.startsWith("AUTH_") ? "Reconnect " + app + " to continue."
      : code === "UNSUPPORTED_ACTION" ? app + " is connected, but that action isn't supported yet."
      : code === "PERMISSION_DENIED" ? "Reconnect " + app + " to grant the permission needed for that action."
      : code === "VALIDATION_ERROR" ? "Check the details in your request and try again."
      : total > 1 ? "Step " + (index + 1) + " of " + total + " could not be confirmed by " + app + ". Check the app before trying again."
      : "Your action could not be confirmed by " + app + ". Check the app before trying again.";
    return fail(job, message, code);
  }

  function stepKey(job: Job, index: number) {
    return (job.progress.plan?.length ?? 0) > 1 ? "ring:" + job.id + ":step" + index : "ring:" + job.id;
  }

  async function complete(job: Job, tool: ToolCall, receipt: ExecuteResponse): Promise<void> {
    const p = job.progress;
    const plan = p.plan ?? [];
    const index = p.stepIndex ?? 0;
    p.executionId = receipt.execution_id;
    if (!receipt.success) return stepFailure(job, tool, receipt, index, plan.length);
    inTransaction(() => save(job, "verifying", "running"));
    if (!isConfirmed(tool, receipt)) return fail(job, "The app did not confirm the result. Check it before retrying.", "UNVERIFIED");
    const completeResult = safeReceipt(receipt.result);
    p.result = completeResult;
    p.verified = true;
    const read = isReadTool(tool);
    const { english, hint, link } = confirmationText(tool, receipt.result, p.locale?.timeZone, p.englishRequest || p.originalRequest);
    let summary = await events.localize(job.userId, p.language, english, hint).catch(() => english);
    if (link && !summary.includes(link)) summary += " " + link;
    if (plan.length > 1) {
      p.receipts = [...(p.receipts ?? []), { appId: tool.appId, actionId: tool.actionId, summary }];
      p.stepIndex = index + 1;
      p.timeline.push({ status: `step ${p.stepIndex} done`, at: now() });
      inTransaction(() => save(job, "executing", "running", summary));
      announce(job);
      return advance(job);
    }
    inTransaction(() => save(job, "done", "completed", summary));
    announce(job, "task_completed", languagePhrase(p.language, read ? "answer_ready" : "task_completed"),
      notificationTypeFor(tool, false));
  }

  /**
   * Drive an ordered plan across one or more apps. Read-only and routine
   * write steps run immediately; only payment/purchase steps pause for the
   * user's explicit approval, then the plan resumes at the next step.
   */
  async function advance(job: Job): Promise<void> {
    const p = job.progress;
    const plan = p.plan ?? [];
    while ((p.stepIndex ?? 0) < plan.length) {
      const index = p.stepIndex ?? 0;
      const rawTool = plan[index]!;
      const resolvedArgs = prepareStepArgs(rawTool, p.stepResults ?? []);
      const tool: ToolCall = { ...rawTool, args: resolvedArgs };
      plan[index] = tool;
      p.plan = plan;
      const action = CATALOG_ACTIONS[tool.appId]?.actions.find(a => a.id === tool.actionId);
      if (!action) return fail(job, "This action isn’t available yet.", "UNSUPPORTED_ACTION");
      const disabled = featureDisabled(tool);
      if (disabled) return fail(job, disabled, "FEATURE_DISABLED");
      const needsReview = action.method !== "GET" && (requiresPaymentApproval(tool) || requiresExplicitReview(tool));
      if (needsReview) {
        const lead = plan.length > 1 ? `Step ${index + 1} of ${plan.length}: ` : "";
        const english = lead + "Review " + actionLabel(tool).toLowerCase() + " in " + appLabel(tool.appId) +
          ". Nothing has run yet. Approve once to continue, or decline to cancel.";
        const body = await events.localize(job.userId, p.language, english,
          `${appLabel(tool.appId)} wants to run "${actionLabel(tool)}". Ask the user to approve or reject it in the app.`,
        ).catch(() => english);
        inTransaction(() => {
          const approval = requestApproval(job.userId, job.id, {
            action: tool.actionId, target: tool.appId + "." + tool.actionId, scope: hash(tool.args),
          });
          Object.assign(p, { appId: tool.appId, actionId: tool.actionId, args: tool.args,
            approvalId: approval.id, expiresAt: approval.requestedAt + APPROVAL_TTL });
          save(job, "waiting_for_approval", "waiting_for_approval", body);
        });
        const title = languagePhrase(p.language, "approval_required");
        return announce(job, "approval_required",
          plan.length > 1 ? `${title} · ${index + 1}/${plan.length}` : title,
          notificationTypeFor(tool, true));
      }
      const reading = action.method === "GET";
      inTransaction(() => save(job, reading ? "reading" : "executing", "running",
        plan.length > 1
          ? `${reading ? "Reading from" : "Working in"} ${appLabel(tool.appId)} (step ${index + 1} of ${plan.length})…`
          : ""));
      let input = tool.args;
      if (tool.appId === "gmail" && tool.actionId === "send_message") {
        const converted = gmailInput(tool.args);
        if (!converted) return fail(job, "Include the recipient’s email address and message.", "VALIDATION_ERROR");
        input = converted;
      }
      const receipt = await executeAction({
        userId: job.userId, appId: tool.appId, actionId: tool.actionId, input,
        approved: !reading,
        idempotencyKey: "ring:" + job.id + ":step" + index,
      });
      if (!receipt.success) return stepFailure(job, tool, receipt, index, plan.length);
      if (!reading) inTransaction(() => save(job, "verifying", "running"));
      if (!isConfirmed(tool, receipt)) {
        return fail(job, "The app did not confirm the result. Check it before retrying.", "UNVERIFIED");
      }
      const stepResult = safeReceipt(receipt.result);
      p.result = stepResult;
      p.stepResults = [...(p.stepResults ?? []), stepResult];
      p.verified = true;
      const { english: stepEnglish } = confirmationText(tool, receipt.result, p.locale?.timeZone, p.englishRequest || p.originalRequest);
      p.receipts = [...(p.receipts ?? []), { appId: tool.appId, actionId: tool.actionId, summary: stepEnglish }];
      p.stepIndex = index + 1;
      if (plan.length > 1) p.timeline.push({ status: `step ${p.stepIndex} done`, at: now() });
      if ((p.stepIndex ?? 0) < plan.length) inTransaction(() => save(job, "executing", "running"));
    }
    const receipts = p.receipts ?? [];
    p.verified = receipts.length > 0;
    const english = receipts.length ? receipts.map(r => r.summary).join(" ") : "Done.";
    let summary = await events.localize(job.userId, p.language, english,
      `${receipts.length || plan.length} steps were completed across the user's connected apps.`,
    ).catch(() => english);
    const lastMeet = plan[plan.length - 1];
    const lastLink = lastMeet ? meetLink(lastMeet, p.result) : "";
    if (lastLink && !summary.includes(lastLink)) summary += " " + lastLink;
    inTransaction(() => save(job, "done", "completed", summary));
    const lastTool = plan[plan.length - 1];
    const singleRead = plan.length === 1 && !!lastTool && isReadTool(lastTool);
    announce(job, "task_completed",
      languagePhrase(p.language, plan.length > 1 ? "all_steps" : singleRead ? "answer_ready" : "task_completed"),
      plan.length > 1 ? "task_completed" : lastTool ? notificationTypeFor(lastTool, false) : "task_completed");
  }

  async function dispatch(job: Job, tool: ToolCall, approved: boolean) {
    const input = tool.appId === "gmail" && tool.actionId === "send_message" ? gmailInput(tool.args) : tool.args;
    if (!input) return fail(job, "Include the recipient’s email address and message.", "VALIDATION_ERROR");
    const result = await executeAction({
      userId: job.userId, appId: tool.appId, actionId: tool.actionId, input, approved,
      idempotencyKey: stepKey(job, job.progress.stepIndex ?? 0),
    });
    return complete(job, tool, result);
  }

  async function run(job: Job) {
    const p = job.progress;
    try {
      const plan = await events.plan(job.userId, p.threadId, p.originalRequest, p.locale, p.language);
      if (plan.language) p.language = plan.language;
      if (plan.normalizedText && plan.normalizedText !== p.originalRequest) {
        p.englishRequest = plan.normalizedText;
        db.prepare("UPDATE slash_tasks SET title = ? WHERE task_id = ? AND user_id = ?")
          .run(plan.normalizedText.slice(0, 500), job.id, job.userId);
      }
      p.sources = plan.sources;
      p.timeline.push({ status: "planned", at: now() });
      const planned: ToolCall[] = (plan.tools && plan.tools.length ? plan.tools : plan.tool ? [plan.tool] : []).slice(0, 6);
      if (!planned.length) {
        const reply = String(plan.reply ?? "").trim();
        // A reply that claims the action already happened is never accepted
        // without a tool receipt. Clarifications / answers are delivered.
        const claimsDone = /\b(i(\'ve| have)?\s+(sent|scheduled|booked|ordered|paid|created|deleted|posted|made|added)|has been (sent|scheduled|booked|ordered|paid|created|deleted|posted)|successfully (sent|scheduled|booked|ordered|paid|created|deleted|posted)|(is|was) (sent|scheduled|booked|ordered|paid|created|deleted|posted))\b/i.test(reply);
        if (claimsDone || (plan.needsTool && !looksLikeQuestion(reply))) {
          return fail(job, "I couldn’t confirm a supported action for this request. Nothing was sent or changed.", "UNSUPPORTED_ACTION");
        }
        const finalReply = reply || "I need a bit more detail before I can do that. Could you say it another way?";
        const question = looksLikeQuestion(finalReply);
        inTransaction(() => save(job, "done", "completed", finalReply));
        return announce(
          job,
          question ? "clarification" : "task_completed",
          languagePhrase(p.language, question ? "question" : "answer_ready"),
          question ? "clarification" : "task_completed",
        );
      }
      // Validate every step before anything runs.
      const steps: ToolCall[] = [];
      for (const candidate of planned) {
        const action = CATALOG_ACTIONS[candidate.appId]?.actions.find(a => a.id === candidate.actionId);
        if (!action) return fail(job, "This action isn’t available yet.", "UNSUPPORTED_ACTION");
        // Only store and dispatch an action the user can actually review.
        const args = redactSecrets(candidate.args) as Record<string, unknown>;
        if (JSON.stringify(args) !== JSON.stringify(candidate.args) || JSON.stringify(args).length > 16_000) {
          return fail(job, "Remove credentials or sensitive account details from your request.", "VALIDATION_ERROR");
        }
        const hasPlaceholder = JSON.stringify(args).includes("{{");
        if (candidate.appId === "gmail" && candidate.actionId === "send_message" && !hasPlaceholder && !gmailInput(args)) {
          return fail(job, "Include the recipient’s email address and message.", "VALIDATION_ERROR");
        }
        steps.push({ appId: candidate.appId, actionId: candidate.actionId, args });
      }
      p.plan = steps;
      p.stepIndex = 0;
      p.receipts = [];
      p.appId = steps[0]!.appId;
      p.actionId = steps[0]!.actionId;
      p.args = steps[0]!.args;
      inTransaction(() => save(job, "executing", "running",
        steps.length > 1 ? `Working across ${new Set(steps.map(s => appLabel(s.appId))).size === 1 ? appLabel(steps[0]!.appId) : new Set(steps.map(s => appLabel(s.appId))).size + " apps"} · ${steps.length} steps…` : ""));
      announce(job);
      await advance(job);
    } catch {
      if (readJob(job.userId, job.id)?.phase !== "done") {
        fail(job, "OpenSlash couldn’t finish this request. Please try again.", "REQUEST_FAILED");
      }
    }
  }

  async function command(auth: Identity, body: Record<string, unknown>, reply: FastifyReply) {
    const text = String(body.transcript ?? "").trim();
    if (!text || text.length > 4000) return reply.code(400).send({ error: "Use a request of 1–4000 characters." });
    // Voice approvals from the ring: a short approve / reject phrase resolves
    // the user's pending approval instead of starting a new plan.
    const voiceDecision = approvalIntent(text);
    if (voiceDecision !== null) {
      const pending = db.prepare(
        `SELECT a.task_id, a.id, a.action_id, a.target
           FROM slash_task_approvals a
           JOIN slash_ring_jobs j ON j.task_id = a.task_id AND j.user_id = a.user_id
          WHERE a.user_id = ? AND a.decision = 'pending' AND j.phase = 'waiting_for_approval'
          ORDER BY a.requested_at DESC LIMIT 10`,
      ).all(auth.userId) as Row[];
      if (pending.length) {
        const spoke = text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
        const match = pending.find((row) => {
          const hay = `${String(row.action_id ?? "")} ${String(row.target ?? "")}`.toLowerCase().replace(/[^a-z0-9]+/g, " ");
          return hay.split(" ").filter(Boolean).some((word) => word.length > 3 && spoke.includes(word));
        });
        const chosen = match ?? (pending.length === 1 ? pending[0] : null);
        if (chosen) {
          return decide(auth, String(chosen.task_id), { allow: voiceDecision, approvalId: String(chosen.id) }, reply);
        }
      }
    }
    const localeText = (v: unknown, max: number) => {
      const s = typeof v === "string" ? v.trim() : "";
      return s && s.length <= max ? s : undefined;
    };
    const locale = {
      timeZone: localeText(body.timeZone, 64),
      locale: localeText(body.locale, 35),
      country: localeText(body.country, 2),
    };
    const key = String(body.idempotencyKey ?? "").trim() || genId("req");
    const thread = String(body.threadId ?? body.conversationId ?? "").trim();
    if (key.length > 200 || thread.length > 100) return reply.code(400).send({ error: "Request or thread id too long." });
    const signature = hash([text,thread]);
    const result = inTransaction(() => {
      const old = db.prepare("SELECT * FROM slash_ring_jobs WHERE user_id=? AND request_key=?")
        .get(auth.userId, key) as Row | undefined;
      if (old) {
        if (old.request_hash !== signature) return null;
        return { reused: true, job: jobFrom(readJob(auth.userId,String(old.task_id))!) };
      }
      const threadId = thread || genId("thd");
      const owner = db.prepare("SELECT user_id FROM slash_threads WHERE thread_id=?").get(threadId) as Row | undefined;
      if (owner && owner.user_id !== auth.userId) return null;
      const stamp = now();
      const safeText = String(redactSecrets(text));
      const title = safeText.slice(0, 500);
      if (!owner) db.prepare(`INSERT INTO slash_threads (thread_id,user_id,device_id,title,created_at,updated_at)
        VALUES (?,?,?,?,?,?)`).run(threadId,auth.userId,auth.deviceId,title.slice(0,160),stamp,stamp);
      const rawLanguage = body.languageContext;
      const language = rawLanguage && typeof rawLanguage === "object" && !Array.isArray(rawLanguage)
        ? (rawLanguage as LanguageContext)
        : undefined;
      const job: Job = { ...auth, id: newTaskId(), progress: {
        originalRequest: safeText, threadId, timeline: [{ status: "received", at: stamp }], verified: false,
        ...(locale.timeZone || locale.locale || locale.country ? { locale } : {}),
        ...(language ? { language } : {}),
      } };
      db.prepare(`INSERT INTO slash_tasks (task_id,user_id,origin_device,destination,title,status,created_at,updated_at)
        VALUES (?,?,?,'cloud',?,'queued',?,?)`).run(job.id,auth.userId,auth.deviceId,title,stamp,stamp);
      db.prepare("INSERT INTO slash_ring_jobs (task_id,user_id,request_key,request_hash,phase) VALUES (?,?,?,?,'queued')")
        .run(job.id,auth.userId,key,signature);
      save(job,"planning","running");
      return { reused: false, job };
    });
    if (!result) return reply.code(409).send({ error: "This request or conversation id is already in use." });
    if (!result.reused) {
      announce(result.job);
      await run(result.job);
    }
    return { ...response(result.job), deduped: result.reused };
  }

  async function decide(auth: Identity, id: string, body: Record<string, unknown>, reply: FastifyReply) {
    if (typeof body.allow !== "boolean" || typeof body.approvalId !== "string") {
      return reply.code(400).send({ error: "An explicit decision and approval id are required." });
    }
    const claim = inTransaction(() => {
      const row = readJob(auth.userId, id);
      if (!row) return { error: "Task not found.", status: 404 };
      const job = jobFrom(row);
      const p = job.progress;
      const pending = readApproval(auth.userId, id);
      if (row.phase !== "waiting_for_approval" || row.status !== row.phase || !pending || pending.decision !== "pending"
        || !p.appId || !p.actionId || !p.args || !p.approvalId || pending.id !== body.approvalId || pending.id !== p.approvalId) {
        return { error: "This approval is no longer pending.", status: 409 };
      }
      const tool = { appId: p.appId, actionId: p.actionId, args: p.args };
      const decision = decideApproval(auth.userId, id, {
        actionId: tool.actionId, allow: body.allow === true, provider: tool.appId, environment: "live",
        target: tool.appId + "." + tool.actionId, scope: hash(tool.args),
      });
      p.decision = decision.decision;
      delete p.approvalId;
      if (decision.granted) save(job, "executing", "running");
      else if (decision.decision === "denied") save(job, "done", "cancelled", "Cancelled. Nothing was sent or changed.");
      else save(job, "done", "failed", "", decision.reason);
      return { job, tool, decision };
    });
    if ("error" in claim) return reply.code(claim.status!).send({ error: claim.error });
    const { job, tool, decision } = claim;
    if (decision.granted) {
      announce(job);
      try { await dispatch(job, tool, true); }
      catch {
        if (readJob(job.userId, job.id)?.phase !== "done") {
          fail(job, "Confirmation unavailable. Check the app before trying again.", "UNVERIFIED");
        }
      }
    } else {
      const denied = decision.decision === "denied";
      announce(job, denied ? "task_cancelled" : "task_failed",
        languagePhrase(job.progress.language, denied ? "task_cancelled" : "task_failed"),
        denied ? "task_cancelled" : "task_failed");
      if (!denied) return reply.code(decision.stale ? 409 : 403).send({ ...response(job), granted: false, error: decision.reason });
    }
    return { ...response(job), ok: true, granted: decision.granted, result: job.progress.result };
  }

  async function recover() {
    const expired = db.prepare("SELECT * FROM slash_ring_jobs WHERE phase != 'done' AND lease_until <= ? ORDER BY lease_until LIMIT 20")
      .all(now()) as Row[];
    for (const row of expired) {
      const claim = db.prepare("UPDATE slash_ring_jobs SET lease_until=? WHERE task_id=? AND phase=? AND lease_until<=?")
        .run(now()+LEASE, String(row.task_id), String(row.phase), now());
      if (!claim.changes) continue;
      const job = jobFrom(readJob(String(row.user_id), String(row.task_id))!);
      if (row.phase === "planning" || row.phase === "queued") { await run(job); continue; }
      if (row.phase === "executing") { await advance(job); continue; }
      const p = job.progress;
      if (row.phase === "waiting_for_approval") {
        p.decision = "expired";
        delete p.approvalId;
        db.prepare("UPDATE slash_task_approvals SET stale=1,decision='blocked',resolved_at=? WHERE task_id=? AND user_id=? AND decision='pending'")
          .run(now(),job.id,job.userId);
        fail(job, "Approval expired. Submit a fresh request to review it again.", "APPROVAL_EXPIRED");
        continue;
      }
      const tool = { appId:p.appId!, actionId:p.actionId!, args:p.args! };
      const saved = db.prepare("SELECT result FROM connect_execution_jobs WHERE user_id=? AND idempotency_key=? AND status='completed'")
        .get(job.userId, stepKey(job, p.stepIndex ?? 0)) as Row | undefined;
      const receipt = parse(saved?.result, null) as ExecuteResponse | null;
      if (receipt) await complete(job, tool, receipt);
      else if (row.phase === "reading") await dispatch(job, tool, false);
      else fail(job, "The app did not confirm this action before disconnecting. Check the app before retrying.", "UNVERIFIED");
    }
  }

  return { command, decide, recover };
}
