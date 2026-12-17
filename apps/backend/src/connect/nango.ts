/**
 * Nango execution lane (server env secret key only).
 *
 * Nango is an integration provider behind OpenSlash Connect: the client
 * only talks to this backend with the signed-in user's token. The Nango
 * secret key lives in NANGO_SECRET_KEY env and is never returned to
 * clients. Proxy calls carry the caller-scoped provider config key +
 * connection id; every call is audit-logged.
 */

export function nangoConfigured(): boolean {
  return Boolean(String(process.env.NANGO_SECRET_KEY ?? "").trim());
}

function nangoKey(): string {
  return String(process.env.NANGO_SECRET_KEY ?? "").trim();
}

export class NangoError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface NangoProxyInput {
  providerConfigKey: string;
  connectionId: string;
  endpoint: string;
  method?: string;
  data?: unknown;
}

export async function executeNangoProxy(input: NangoProxyInput): Promise<unknown> {
  const key = nangoKey();
  if (!key) throw new NangoError(503, "nango_not_configured");
  const providerConfigKey = input.providerConfigKey.trim();
  const connectionId = input.connectionId.trim();
  const endpoint = input.endpoint.trim().replace(/^\/+/, "");
  const target = new URL(`https://api.nango.dev/proxy/${endpoint}`);
  if (!target.pathname.startsWith("/proxy/") || endpoint.includes("\\") || /%2f|%5c|%2e/i.test(endpoint.split("?")[0] ?? "")) {
    throw new NangoError(400, "invalid provider endpoint");
  }
  if (!providerConfigKey || !connectionId || !endpoint) {
    throw new NangoError(400, "providerConfigKey, connectionId and endpoint are required");
  }
  const method = String(input.method ?? "GET").trim().toUpperCase();
  if (!["GET", "POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    throw new NangoError(400, "unsupported method");
  }

  let res: Response;
  try {
    res = await fetch(target, {
      method,
      redirect: "error",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        "Provider-Config-Key": providerConfigKey,
        "Connection-Id": connectionId,
      },
      body: method === "GET" ? undefined : JSON.stringify(input.data ?? {}),
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    throw new NangoError(502, "nango_unreachable");
  }
  const text = await res.text().catch(() => "");
  let parsed: unknown = text;
  try {
    parsed = JSON.parse(text);
  } catch {
    /* keep raw text */
  }
  if (!res.ok) {
    throw new NangoError(res.status, `nango_http_${res.status}`);
  }
  return parsed;
}
