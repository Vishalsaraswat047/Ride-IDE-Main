/**
 * Composio execution lane (server env key only).
 *
 * Composio is an integration provider behind OpenSlash Connect: the client
 * only ever talks to this backend with the signed-in user's token. The
 * Composio project key lives in COMPOSIO_API_KEY env and is never returned
 * to clients. Execution is scoped to the authenticated user via user_id;
 * callers cannot pick another user's connected account.
 */

const COMPOSIO_BASE = "https://backend.composio.dev/api/v3.1";

export function composioConfigured(): boolean {
  return Boolean(String(process.env.COMPOSIO_API_KEY ?? "").trim());
}

function composioKey(): string {
  return String(process.env.COMPOSIO_API_KEY ?? "").trim();
}

export class ComposioError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface ComposioExecuteInput {
  userId: string;
  slug: string;
  args?: Record<string, unknown>;
  text?: string;
}

export async function executeComposioTool(input: ComposioExecuteInput): Promise<unknown> {
  const key = composioKey();
  if (!key) throw new ComposioError(503, "composio_not_configured");
  const slug = input.slug.trim();
  if (!/^[A-Za-z0-9_.-]{1,160}$/.test(slug)) {
    throw new ComposioError(400, "invalid tool slug");
  }
  const body: Record<string, unknown> = { user_id: input.userId };
  if (input.text && input.text.trim()) body.text = input.text.trim().slice(0, 4000);
  else body.arguments = input.args ?? {};

  let res: Response;
  try {
    res = await fetch(`${COMPOSIO_BASE}/tools/execute/${encodeURIComponent(slug)}`, {
      method: "POST",
      headers: {
        "x-api-key": key,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    throw new ComposioError(502, "composio_unreachable");
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok || data.successful === false || data.error || Object.keys(data).length === 0) {
    const detail =
      (data.error as { message?: string } | undefined)?.message ??
      `composio_http_${res.status}`;
    throw new ComposioError(res.status >= 400 && res.status < 600 ? res.status : 502, String(detail).slice(0, 300));
  }
  return data;
}
