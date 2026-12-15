/**
 * Per-model-call token ledger.
 *
 * The desktop used to keep token counts in memory only, so a restart lost
 * them and nothing was ever billed or displayed. Every model call now lands
 * here as one immutable row, keyed by an idempotency `event_id`, so a retried
 * report cannot double-count and the numbers survive a restart.
 */
import {
  estimateUsageCost,
  makeUsage,
  normalizeModelUsage,
  type NormalizedTokenUsage,
} from "@ride/contracts";
import { db, Row, now, genId } from "./db.js";
import { dayKey, periodKey } from "./period.js";

export interface RecordTokenUsageInput {
  /** Idempotency key for the model call. */
  eventId: string;
  provider?: string;
  model?: string;
  taskId?: string | null;
  sessionId?: string | null;
  /** Normalised counters. Takes precedence over `raw`. */
  usage?: Partial<NormalizedTokenUsage>;
  /** Raw provider payload — normalised when `usage` is absent. */
  raw?: unknown;
  createdAt?: number;
}

export interface RecordTokenUsageResult {
  ok: boolean;
  recorded: boolean;
  eventId: string;
  usage: NormalizedTokenUsage;
  costMicros: number;
  error?: string;
}

function toUsage(input: RecordTokenUsageInput): NormalizedTokenUsage {
  if (input.usage && Object.keys(input.usage).length > 0) {
    return makeUsage(input.usage);
  }
  return normalizeModelUsage(input.raw);
}

/**
 * Store one model call. Idempotent on (user_id, event_id): replaying the
 * same event returns the original record without inserting a second row.
 */
export function recordTokenUsage(userId: string, input: RecordTokenUsageInput): RecordTokenUsageResult {
  const eventId = String(input.eventId ?? "").trim();
  if (!eventId) {
    return {
      ok: false,
      recorded: false,
      eventId: "",
      usage: makeUsage({}),
      costMicros: 0,
      error: "eventId is required (idempotency key)",
    };
  }

  const existing = db
    .prepare("SELECT * FROM model_usage_events WHERE user_id = ? AND event_id = ?")
    .get(userId, eventId) as Row | undefined;
  if (existing) {
    return {
      ok: true,
      recorded: false,
      eventId,
      usage: rowToUsage(existing),
      costMicros: Number(existing.cost_micros ?? 0),
    };
  }

  const usage = toUsage(input);
  const provider = String(input.provider ?? "unknown").slice(0, 60);
  const model = String(input.model ?? "unknown").slice(0, 120);
  const { costMicros } = estimateUsageCost(usage, model);
  const ts = Number(input.createdAt ?? now());
  const period = periodKey(ts);

  let raw = "{}";
  try {
    raw = JSON.stringify(input.raw ?? {});
  } catch {
    raw = "{}";
  }

  try {
    db.prepare(
      `INSERT INTO model_usage_events
        (id, event_id, user_id, task_id, session_id, provider, model,
         input_tokens, output_tokens, cached_input_tokens, cache_write_tokens,
         reasoning_tokens, total_tokens, estimated, cost_micros, raw, period, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      genId("mue"),
      eventId,
      userId,
      input.taskId ?? null,
      input.sessionId ?? null,
      provider,
      model,
      usage.inputTokens,
      usage.outputTokens,
      usage.cachedInputTokens,
      usage.cacheWriteTokens,
      usage.reasoningTokens,
      usage.totalTokens,
      usage.estimated ? 1 : 0,
      costMicros,
      raw,
      period,
      ts,
    );
  } catch (err) {
    // A concurrent insert of the same event wins the race — not an error.
    const again = db
      .prepare("SELECT * FROM model_usage_events WHERE user_id = ? AND event_id = ?")
      .get(userId, eventId) as Row | undefined;
    if (again) {
      return {
        ok: true,
        recorded: false,
        eventId,
        usage: rowToUsage(again),
        costMicros: Number(again.cost_micros ?? 0),
      };
    }
    return {
      ok: false,
      recorded: false,
      eventId,
      usage,
      costMicros,
      error: err instanceof Error ? err.message : String(err),
    };
  }

  return { ok: true, recorded: true, eventId, usage, costMicros };
}

function rowToUsage(row: Row): NormalizedTokenUsage {
  return {
    inputTokens: Number(row.input_tokens ?? 0),
    outputTokens: Number(row.output_tokens ?? 0),
    cachedInputTokens: Number(row.cached_input_tokens ?? 0),
    cacheWriteTokens: Number(row.cache_write_tokens ?? 0),
    reasoningTokens: Number(row.reasoning_tokens ?? 0),
    totalTokens: Number(row.total_tokens ?? 0),
    estimated: Number(row.estimated ?? 0) === 1,
  };
}

export interface TokenUsageTotals {
  inputTokens: number;
  outputTokens: number;
  cachedInputTokens: number;
  cacheWriteTokens: number;
  reasoningTokens: number;
  totalTokens: number;
  costMicros: number;
  calls: number;
  estimatedCalls: number;
}

export interface TokenUsageQuery {
  /** Month key (UTC). Defaults to the current month. */
  period?: string;
  provider?: string;
  model?: string;
  taskId?: string;
  /** Restrict to the last N days (UTC). */
  days?: number;
}

export interface TokenUsageBreakdown {
  key: string;
  inputTokens: number;
  outputTokens: number;
  cachedInputTokens: number;
  reasoningTokens: number;
  totalTokens: number;
  costMicros: number;
  calls: number;
}

export interface TokenUsageSummary {
  period: string;
  totals: TokenUsageTotals;
  byProvider: TokenUsageBreakdown[];
  byModel: TokenUsageBreakdown[];
  byDay: TokenUsageBreakdown[];
  recent: Array<{
    eventId: string;
    provider: string;
    model: string;
    taskId: string | null;
    sessionId: string | null;
    usage: NormalizedTokenUsage;
    costMicros: number;
    createdAt: number;
  }>;
}

function emptyTotals(): TokenUsageTotals {
  return {
    inputTokens: 0,
    outputTokens: 0,
    cachedInputTokens: 0,
    cacheWriteTokens: 0,
    reasoningTokens: 0,
    totalTokens: 0,
    costMicros: 0,
    calls: 0,
    estimatedCalls: 0,
  };
}

function buildWhere(userId: string, q: TokenUsageQuery): { sql: string; params: Array<string | number> } {
  const clauses: string[] = ["user_id = ?"];
  const params: Array<string | number> = [userId];
  if (q.period) {
    clauses.push("period = ?");
    params.push(q.period);
  }
  if (q.provider) {
    clauses.push("provider = ?");
    params.push(q.provider);
  }
  if (q.model) {
    clauses.push("model = ?");
    params.push(q.model);
  }
  if (q.taskId) {
    clauses.push("task_id = ?");
    params.push(q.taskId);
  }
  if (q.days && q.days > 0) {
    clauses.push("created_at >= ?");
    params.push(now() - q.days * 86_400_000);
  }
  return { sql: clauses.join(" AND "), params };
}

function aggregate(rows: Row[]): TokenUsageTotals {
  const totals = emptyTotals();
  for (const row of rows) {
    totals.inputTokens += Number(row.input_tokens ?? 0);
    totals.outputTokens += Number(row.output_tokens ?? 0);
    totals.cachedInputTokens += Number(row.cached_input_tokens ?? 0);
    totals.cacheWriteTokens += Number(row.cache_write_tokens ?? 0);
    totals.reasoningTokens += Number(row.reasoning_tokens ?? 0);
    totals.totalTokens += Number(row.total_tokens ?? 0);
    totals.costMicros += Number(row.cost_micros ?? 0);
    totals.calls += 1;
    if (Number(row.estimated ?? 0) === 1) totals.estimatedCalls += 1;
  }
  return totals;
}

function breakdown(rows: Row[], key: "provider" | "model"): TokenUsageBreakdown[] {
  const map = new Map<string, TokenUsageBreakdown>();
  for (const row of rows) {
    const k = String(row[key] ?? "unknown");
    let entry = map.get(k);
    if (!entry) {
      entry = {
        key: k,
        inputTokens: 0,
        outputTokens: 0,
        cachedInputTokens: 0,
        reasoningTokens: 0,
        totalTokens: 0,
        costMicros: 0,
        calls: 0,
      };
      map.set(k, entry);
    }
    entry.inputTokens += Number(row.input_tokens ?? 0);
    entry.outputTokens += Number(row.output_tokens ?? 0);
    entry.cachedInputTokens += Number(row.cached_input_tokens ?? 0);
    entry.reasoningTokens += Number(row.reasoning_tokens ?? 0);
    entry.totalTokens += Number(row.total_tokens ?? 0);
    entry.costMicros += Number(row.cost_micros ?? 0);
    entry.calls += 1;
  }
  return [...map.values()].sort((a, b) => b.totalTokens - a.totalTokens);
}

/** Aggregated token usage for a user. */
export function tokenUsageSummary(userId: string, q: TokenUsageQuery = {}): TokenUsageSummary {
  const period = q.period ?? periodKey();
  const where = buildWhere(userId, { ...q, period });
  const rows = db
    .prepare(`SELECT * FROM model_usage_events WHERE ${where.sql} ORDER BY created_at DESC`)
    .all(...where.params) as Row[];

  const byDayRows = db
    .prepare(`SELECT * FROM model_usage_events WHERE ${where.sql}`)
    .all(...where.params) as Row[];
  const byDayMap = new Map<string, TokenUsageBreakdown>();
  for (const row of byDayRows) {
    const k = dayKey(Number(row.created_at ?? now()));
    let entry = byDayMap.get(k);
    if (!entry) {
      entry = {
        key: k,
        inputTokens: 0,
        outputTokens: 0,
        cachedInputTokens: 0,
        reasoningTokens: 0,
        totalTokens: 0,
        costMicros: 0,
        calls: 0,
      };
      byDayMap.set(k, entry);
    }
    entry.inputTokens += Number(row.input_tokens ?? 0);
    entry.outputTokens += Number(row.output_tokens ?? 0);
    entry.cachedInputTokens += Number(row.cached_input_tokens ?? 0);
    entry.reasoningTokens += Number(row.reasoning_tokens ?? 0);
    entry.totalTokens += Number(row.total_tokens ?? 0);
    entry.costMicros += Number(row.cost_micros ?? 0);
    entry.calls += 1;
  }

  return {
    period,
    totals: aggregate(rows),
    byProvider: breakdown(rows, "provider"),
    byModel: breakdown(rows, "model"),
    byDay: [...byDayMap.values()].sort((a, b) => (a.key < b.key ? 1 : -1)),
    recent: rows.slice(0, 25).map((row) => ({
      eventId: String(row.event_id),
      provider: String(row.provider),
      model: String(row.model),
      taskId: row.task_id ? String(row.task_id) : null,
      sessionId: row.session_id ? String(row.session_id) : null,
      usage: rowToUsage(row),
      costMicros: Number(row.cost_micros ?? 0),
      createdAt: Number(row.created_at ?? 0),
    })),
  };
}

/** Total tokens recorded for a user across all time. */
export function lifetimeTokenTotals(userId: string): TokenUsageTotals {
  const rows = db.prepare("SELECT * FROM model_usage_events WHERE user_id = ?").all(userId) as Row[];
  return aggregate(rows);
}
