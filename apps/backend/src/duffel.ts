import type { FastifyInstance } from "fastify";

const DUFFEL_BASE = "https://api.duffel.com";

function duffelKey(): string {
  return (process.env.RIDE_DUFFEL_API_KEY || process.env.DUFFEL_API_KEY || "").trim();
}

async function duffelFetch(path: string, init?: RequestInit): Promise<{ status: number; body: any }> {
  const key = duffelKey();
  if (!key) throw new Error("Duffel is not configured on the server.");
  const res = await fetch(`${DUFFEL_BASE}${path}`, {
    ...init,
    headers: {
      "Authorization": `Bearer ${key}`,
      "Duffel-Version": "2023-10-01",
      "Accept": "application/json",
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const text = await res.text();
  let body: any = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = { raw: text }; }
  return { status: res.status, body };
}

export function registerDuffelRoutes(app: FastifyInstance): void {
  app.get("/api/duffel/status", async () => {
    return { configured: Boolean(duffelKey()) };
  });

  app.post("/api/duffel/probe", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    if (!duffelKey()) return reply.code(503).send({ error: "Duffel is not configured on the server." });
    try {
      const r = await duffelFetch("/air/airlines?limit=1", { method: "GET" });
      if (r.status >= 400) return reply.code(r.status).send({ error: r.body?.errors?.[0]?.message ?? "Duffel probe failed", configured: true });
      const count = Array.isArray(r.body?.data) ? r.body.data.length : 0;
      return { ok: true, airlines: count };
    } catch (e: any) {
      return reply.code(502).send({ error: e?.message ?? "Duffel could not be reached." });
    }
  });

  app.get("/api/duffel/places", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    const q = String((req.query as any)?.query ?? "").trim();
    if (!q) return reply.code(400).send({ error: "query is required" });
    if (!duffelKey()) return reply.code(503).send({ error: "Duffel is not configured on the server." });
    try {
      const r = await duffelFetch(`/places/suggestions?query=${encodeURIComponent(q)}`, { method: "GET" });
      if (r.status >= 400) return reply.code(r.status).send({ error: r.body?.errors?.[0]?.message ?? "Place lookup failed" });
      return { data: r.body?.data ?? [] };
    } catch (e: any) {
      return reply.code(502).send({ error: e?.message ?? "Duffel could not be reached." });
    }
  });

  app.post("/api/duffel/offer_requests", async (req, reply) => {
    if (!req.user) return reply.code(401).send({ error: "Not authenticated" });
    if (!duffelKey()) return reply.code(503).send({ error: "Duffel is not configured on the server." });
    const body = (req.body ?? {}) as any;
    try {
      const r = await duffelFetch("/air/offer_requests?return_offers=true&supplier_timeout=10000", {
        method: "POST",
        body: JSON.stringify(body),
      });
      if (r.status >= 400) return reply.code(r.status).send({ error: r.body?.errors?.[0]?.message ?? "Offer request failed", details: r.body });
      return { data: r.body?.data ?? null };
    } catch (e: any) {
      return reply.code(502).send({ error: e?.message ?? "Duffel could not be reached." });
    }
  });
}
