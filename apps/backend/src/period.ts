/**
 * Billing periods.
 *
 * Every quota, credit balance and usage counter uses the same UTC month key
 * (`YYYY-MM`). Local-timezone months made the credit balance and the usage
 * counters disagree around month boundaries, so the key is derived from UTC
 * everywhere.
 */

/** Month key (UTC) for a timestamp. */
export function periodKey(ts: number = Date.now()): string {
  const d = new Date(ts);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** First instant of the next month (UTC). */
export function nextPeriodStart(ts: number = Date.now()): number {
  const d = new Date(ts);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1, 0, 0, 0);
}

/** Day key (UTC) for a timestamp. */
export function dayKey(ts: number = Date.now()): string {
  const d = new Date(ts);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}
