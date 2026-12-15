/**
 * Token usage normalisation.
 *
 * Every provider reports usage differently:
 *   - OpenAI / OpenRouter / NVIDIA: `prompt_tokens`, `completion_tokens`,
 *     with `prompt_tokens_details.cached_tokens` and
 *     `completion_tokens_details.reasoning_tokens`.
 *   - Anthropic: `input_tokens`, `output_tokens`, `cache_read_input_tokens`,
 *     `cache_creation_input_tokens`.
 *   - Google: `promptTokenCount`, `candidatesTokenCount`,
 *     `cachedContentTokenCount`, `thoughtsTokenCount`.
 *
 * This module folds all of them into one shape so the ledger, the dashboards
 * and the cost estimate agree on what "a token" means.
 */

/** Token counts normalised across providers. */
export interface NormalizedTokenUsage {
  /** All prompt-side tokens (cache reads and cache writes included). */
  inputTokens: number;
  /** All completion-side tokens (reasoning included). */
  outputTokens: number;
  /** Prompt tokens served from the provider's prompt cache (subset of inputTokens). */
  cachedInputTokens: number;
  /** Prompt tokens written into the provider's prompt cache (subset of inputTokens). */
  cacheWriteTokens: number;
  /** Output tokens spent on reasoning (subset of outputTokens). */
  reasoningTokens: number;
  /** inputTokens + outputTokens. */
  totalTokens: number;
  /** True when the numbers were estimated rather than reported by the provider. */
  estimated: boolean;
}

/** A single usage record as reported by a provider. */
export interface ModelUsageReport {
  /** Idempotency key — one report per model call. */
  eventId: string;
  provider: string;
  model: string;
  taskId?: string | null;
  sessionId?: string | null;
  usage: NormalizedTokenUsage;
  /** The untouched provider payload, kept for audits and re-aggregation. */
  raw?: unknown;
  createdAt?: number;
}

function num(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

function pick(source: Record<string, unknown>, ...keys: string[]): unknown {
  for (const key of keys) {
    const v = source[key];
    if (v !== undefined && v !== null) return v;
  }
  return undefined;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

/**
 * Fold any provider usage payload into the normalised shape.
 * Unknown payloads produce an all-zero, `estimated: true` record rather than
 * throwing — a missing usage block must never break a model call.
 */
export function normalizeModelUsage(raw: unknown): NormalizedTokenUsage {
  const empty: NormalizedTokenUsage = {
    inputTokens: 0,
    outputTokens: 0,
    cachedInputTokens: 0,
    cacheWriteTokens: 0,
    reasoningTokens: 0,
    totalTokens: 0,
    estimated: true,
  };
  if (!raw || typeof raw !== "object") return empty;
  const u = raw as Record<string, unknown>;

  const openAiPrompt = num(pick(u, "prompt_tokens", "promptTokens", "input_tokens", "inputTokens"));
  const openAiCompletion = num(pick(u, "completion_tokens", "completionTokens", "output_tokens", "outputTokens"));
  const promptDetails = asRecord(pick(u, "prompt_tokens_details", "promptTokensDetails"));
  const completionDetails = asRecord(pick(u, "completion_tokens_details", "completionTokensDetails"));
  const cached = num(pick(promptDetails, "cached_tokens", "cachedTokens"));
  const reasoning = num(pick(completionDetails, "reasoning_tokens", "reasoningTokens"));

  const googleInput = num(pick(u, "promptTokenCount"));
  const googleOutput = num(pick(u, "candidatesTokenCount"));
  const googleCached = num(pick(u, "cachedContentTokenCount"));
  const googleThoughts = num(pick(u, "thoughtsTokenCount"));

  const anthropicCacheRead = num(pick(u, "cache_read_input_tokens", "cacheReadInputTokens"));
  const anthropicCacheWrite = num(pick(u, "cache_creation_input_tokens", "cacheCreationInputTokens"));

  // Prefer the Google shape when present (it is unambiguous), otherwise the
  // OpenAI/Anthropic shapes.
  const isGoogle = googleInput > 0 || googleOutput > 0 || googleThoughts > 0 || googleCached > 0;
  const isAnthropic = anthropicCacheRead > 0 || anthropicCacheWrite > 0;

  let inputTokens: number;
  let outputTokens: number;
  let cachedInputTokens: number;
  let cacheWriteTokens: number;
  let reasoningTokens: number;

  if (isGoogle) {
    inputTokens = googleInput;
    outputTokens = googleOutput + googleThoughts;
    cachedInputTokens = googleCached;
    cacheWriteTokens = 0;
    reasoningTokens = googleThoughts;
  } else if (isAnthropic) {
    // Anthropic reports cache tokens outside of input_tokens.
    inputTokens = openAiPrompt + anthropicCacheRead + anthropicCacheWrite;
    outputTokens = openAiCompletion;
    cachedInputTokens = anthropicCacheRead;
    cacheWriteTokens = anthropicCacheWrite;
    reasoningTokens = reasoning;
  } else {
    inputTokens = openAiPrompt;
    outputTokens = openAiCompletion;
    cachedInputTokens = cached;
    cacheWriteTokens = 0;
    reasoningTokens = reasoning;
  }

  const reportedTotal = num(pick(u, "total_tokens", "totalTokens", "totalTokenCount"));
  const totalTokens = reportedTotal > 0 ? reportedTotal : inputTokens + outputTokens;

  if (inputTokens === 0 && outputTokens === 0 && totalTokens === 0) {
    return { ...empty, totalTokens: 0 };
  }

  return {
    inputTokens,
    outputTokens,
    cachedInputTokens,
    cacheWriteTokens,
    reasoningTokens,
    totalTokens,
    estimated: false,
  };
}

/** Build a normalised record from explicit counters (no provider payload). */
export function makeUsage(counts: {
  inputTokens?: number;
  outputTokens?: number;
  cachedInputTokens?: number;
  cacheWriteTokens?: number;
  reasoningTokens?: number;
  totalTokens?: number;
  estimated?: boolean;
}): NormalizedTokenUsage {
  const inputTokens = num(counts.inputTokens);
  const outputTokens = num(counts.outputTokens);
  const cachedInputTokens = num(counts.cachedInputTokens);
  const cacheWriteTokens = num(counts.cacheWriteTokens);
  const reasoningTokens = num(counts.reasoningTokens);
  const totalTokens = num(counts.totalTokens) || inputTokens + outputTokens;
  return {
    inputTokens,
    outputTokens,
    cachedInputTokens,
    cacheWriteTokens,
    reasoningTokens,
    totalTokens,
    estimated: counts.estimated === true,
  };
}

export interface ModelPricing {
  /** Micro-dollars per 1M input tokens. */
  input: number;
  /** Micro-dollars per 1M cached-input tokens. */
  cachedInput: number;
  /** Micro-dollars per 1M cache-write tokens. */
  cacheWrite: number;
  /** Micro-dollars per 1M output tokens. */
  output: number;
}

const DEFAULT_PRICING: ModelPricing = {
  input: 200_000,
  cachedInput: 50_000,
  cacheWrite: 250_000,
  output: 2_000_000,
};

/**
 * Price table in micro-dollars per 1M tokens. Keys are matched as prefixes
 * against the model id, longest key first.
 */
export const MODEL_PRICING: Record<string, ModelPricing> = {
  "gpt-4o-mini": { input: 150_000, cachedInput: 75_000, cacheWrite: 150_000, output: 600_000 },
  "gpt-4o": { input: 250_000, cachedInput: 125_000, cacheWrite: 250_000, output: 1_000_000 },
  "gpt-4.1-mini": { input: 400_000, cachedInput: 100_000, cacheWrite: 400_000, output: 1_600_000 },
  "gpt-4.1": { input: 2_000_000, cachedInput: 500_000, cacheWrite: 2_000_000, output: 8_000_000 },
  "o3-mini": { input: 1_100_000, cachedInput: 550_000, cacheWrite: 1_100_000, output: 4_400_000 },
  "o3": { input: 2_000_000, cachedInput: 500_000, cacheWrite: 2_000_000, output: 8_000_000 },
  "claude-3-5-haiku": { input: 800_000, cachedInput: 80_000, cacheWrite: 1_000_000, output: 4_000_000 },
  "claude-3-5-sonnet": { input: 3_000_000, cachedInput: 300_000, cacheWrite: 3_750_000, output: 15_000_000 },
  "claude-3-7-sonnet": { input: 3_000_000, cachedInput: 300_000, cacheWrite: 3_750_000, output: 15_000_000 },
  "claude-sonnet-4": { input: 3_000_000, cachedInput: 300_000, cacheWrite: 3_750_000, output: 15_000_000 },
  "gemini-1.5-flash": { input: 75_000, cachedInput: 18_750, cacheWrite: 75_000, output: 375_000 },
  "gemini-2.0-flash": { input: 100_000, cachedInput: 25_000, cacheWrite: 100_000, output: 400_000 },
  "gemini-2.5-flash": { input: 300_000, cachedInput: 75_000, cacheWrite: 300_000, output: 2_500_000 },
  "gemini-2.5-pro": { input: 1_250_000, cachedInput: 312_500, cacheWrite: 1_250_000, output: 10_000_000 },
  "llama-3.1-8b": { input: 55_000, cachedInput: 27_500, cacheWrite: 55_000, output: 55_000 },
  "llama-3.3-70b": { input: 120_000, cachedInput: 60_000, cacheWrite: 120_000, output: 120_000 },
  "deepseek-chat": { input: 270_000, cachedInput: 70_000, cacheWrite: 270_000, output: 1_100_000 },
  "deepseek-v4.1-flash": { input: 310_000, cachedInput: 80_000, cacheWrite: 310_000, output: 1_200_000 },
  "deepseek": { input: 310_000, cachedInput: 80_000, cacheWrite: 310_000, output: 1_200_000 },
  "gpt-6.1-sol": { input: 1_250_000, cachedInput: 312_500, cacheWrite: 1_250_000, output: 10_000_000 },
  "gpt-6.1": { input: 1_250_000, cachedInput: 312_500, cacheWrite: 1_250_000, output: 10_000_000 },
  "kimi-k3.1-pro": { input: 600_000, cachedInput: 150_000, cacheWrite: 600_000, output: 2_500_000 },
  "kimi-k3": { input: 600_000, cachedInput: 150_000, cacheWrite: 600_000, output: 2_500_000 },
  "qwen": { input: 200_000, cachedInput: 50_000, cacheWrite: 200_000, output: 600_000 },
  "mistral": { input: 250_000, cachedInput: 25_000, cacheWrite: 250_000, output: 900_000 },
};

/** Resolve the price row for a model id (prefix match, case-insensitive). */
export function pricingFor(model: string): ModelPricing {
  const id = String(model ?? "").toLowerCase();
  if (!id) return DEFAULT_PRICING;
  const keys = Object.keys(MODEL_PRICING).sort((a, b) => b.length - a.length);
  for (const key of keys) {
    if (id.includes(key)) return MODEL_PRICING[key]!;
  }
  return DEFAULT_PRICING;
}

export interface UsageCost {
  /** Estimated cost in micro-dollars (1e-6 USD). */
  costMicros: number;
  pricing: ModelPricing;
}

/**
 * Estimate the upstream cost of one usage record. Cached input is billed at
 * the discounted rate; cache writes at the premium rate; reasoning tokens are
 * billed as output.
 */
export function estimateUsageCost(usage: NormalizedTokenUsage, model: string): UsageCost {
  const pricing = pricingFor(model);
  const billableInput = Math.max(0, usage.inputTokens - usage.cachedInputTokens - usage.cacheWriteTokens);
  const costMicros =
    (billableInput * pricing.input +
      usage.cachedInputTokens * pricing.cachedInput +
      usage.cacheWriteTokens * pricing.cacheWrite +
      usage.outputTokens * pricing.output) /
    1_000_000;
  return { costMicros: Math.round(costMicros), pricing };
}
