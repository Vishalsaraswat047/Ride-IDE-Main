/**
 * Server-side Supabase connection for the Slash backend.
 *
 * The backend is the only writer for the shared conversation store: the
 * desktop and the phone both sync through it, and it mirrors the thread it
 * already keeps in local SQLite into Supabase. That makes Supabase the
 * single cloud source of truth for conversations without any client ever
 * holding the service-role key.
 *
 * The service-role key stays on the server. Nothing in this module logs it,
 * returns it, or puts it in a response body.
 */

const SERVICE_KEY_PLACEHOLDERS = new Set([
  "your_service_role_key",
  "your-service-role-key",
  "changeme",
  "replace_me",
]);

export function isSupabaseConfigured(): boolean {
  const url = String(process.env.SUPABASE_URL ?? "").trim();
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  if (!url || !key) return false;
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url)) return false;
  if (SERVICE_KEY_PLACEHOLDERS.has(key.toLowerCase())) return false;
  return key.length >= 20;
}

function baseUrl(): string {
  return String(process.env.SUPABASE_URL ?? "").trim().replace(/\/$/, "");
}

function serviceKey(): string {
  return String(process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
}

/** Headers for a service-role call. The key never leaves this module. */
function authHeaders(): Record<string, string> {
  const key = serviceKey();
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
  };
}

export class SupabaseError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "SupabaseError";
    this.status = status;
  }
}

/**
 * One REST call against PostgREST. Returns the parsed body, or throws a
 * SupabaseError with the status and a short, safe message.
 */
export async function sbRest<T = unknown>(
  path: string,
  query = "",
  init: { method?: string; body?: unknown; prefer?: string } = {},
): Promise<T> {
  const url = `${baseUrl()}/rest/v1/${path}${query}`;
  const headers: Record<string, string> = authHeaders();
  if (init.prefer) headers.Prefer = init.prefer;
  const res = await fetch(url, {
    method: init.method ?? "GET",
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(20_000),
  });
  const raw = await res.text();
  if (!res.ok) {
    throw new SupabaseError(res.status, `Supabase ${res.status}: ${raw.slice(0, 200)}`);
  }
  if (!raw) return undefined as T;
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new SupabaseError(res.status, "Supabase returned a body Slash could not read.");
  }
}

/**
 * The Supabase auth user id for an email address, or null when the address
 * is not a cloud identity yet. The admin API is used because the backend
 * holds the service role; the user's password is never touched.
 */
export async function supabaseUserIdByEmail(email: string): Promise<string | null> {
  const clean = email.trim().toLowerCase();
  if (!clean) return null;
  const res = await fetch(`${baseUrl()}/auth/v1/admin/users?per_page=1000`, {
    headers: authHeaders(),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new SupabaseError(res.status, `Supabase ${res.status}: ${(await res.text()).slice(0, 200)}`);
  type Identity = { id?: string; email?: string };
  const data = (await res.json()) as Identity[] | { users?: Identity[] };
  const users = Array.isArray(data) ? data : data.users;
  for (const u of users ?? []) {
    if (u?.email && String(u.email).toLowerCase() === clean) return String(u.id);
  }
  return null;
}

/**
 * Find the cloud identity for an email address, creating it when the
 * account has never been linked. Creating the account sets a random
 * password: the cloud identity exists so the account can own rows, not so
 * anyone can sign in with it.
 */
export async function ensureSupabaseUser(email: string, displayName = ""): Promise<string | null> {
  const clean = email.trim().toLowerCase();
  if (!clean) return null;
  const existing = await supabaseUserIdByEmail(clean);
  if (existing) return existing;
  const res = await fetch(`${baseUrl()}/auth/v1/admin/users`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({
      email: clean,
      email_confirm: true,
      password: `Sl-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`,
      user_metadata: { display_name: displayName || clean.split("@")[0], source: "slash-backend" },
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new SupabaseError(res.status, `Supabase ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const user = (await res.json()) as { id?: string };
  return user?.id ? String(user.id) : null;
}

/**
 * Resolve the verified Supabase user behind an OAuth access token. The token is
 * presented by the client after Google sign-in; Supabase validates it, so the
 * email here is proven, not claimed.
 */
export async function supabaseUserFromAccessToken(accessToken: string): Promise<{ id: string; email: string } | null> {
  const token = accessToken.trim();
  if (!token) return null;
  const key = String(process.env.SUPABASE_ANON_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  if (!key) return null;
  const res = await fetch(`${baseUrl()}/auth/v1/user`, {
    headers: { apikey: key, Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) return null;
  const user = (await res.json()) as { id?: string; email?: string };
  const email = String(user?.email ?? "").trim().toLowerCase();
  if (!user?.id || !email) return null;
  return { id: String(user.id), email };
}

/**
 * Mirror an account into `public.profiles`.
 *
 * Supabase is the cloud source of truth for who a user is; the SQLite `users`
 * table stays the backend's fast local index. Upserting on the auth user id
 * means a profile is created once and refreshed on every sign-in, so a name
 * change or a new email is visible to the desktop, the phone and the Master
 * Panel without any of them talking to each other.
 */
export async function mirrorProfile(
  userId: string,
  email: string,
  displayName = "",
): Promise<boolean> {
  if (!isSupabaseConfigured() || !userId) return false;
  try {
    await sbRest("profiles", "?on_conflict=id", {
      method: "POST",
      prefer: "resolution=merge-duplicates,return=minimal",
      body: {
        id: userId,
        email: email.trim().toLowerCase(),
        display_name: displayName.trim(),
        updated_at: new Date().toISOString(),
      },
    });
    return true;
  } catch {
    // A cloud hiccup must never fail a sign-in: the local account already
    // exists and the next sign-in retries the mirror.
    return false;
  }
}

/**
 * Mirror a device registration into `public.devices`.
 *
 * `device_name`/`platform` are the only facts stored; the link token and any
 * other secret stay on the backend. The row is keyed by the app's device id so
 * re-registering the same phone updates its "last seen" instead of creating a
 * second entry.
 */
export async function mirrorDevice(
  userId: string,
  deviceId: string,
  deviceName: string,
  platform: string,
): Promise<boolean> {
  if (!isSupabaseConfigured() || !userId || !deviceId) return false;
  try {
    await sbRest("devices", "?on_conflict=id", {
      method: "POST",
      prefer: "resolution=merge-duplicates,return=minimal",
      body: {
        id: deviceId,
        user_id: userId,
        device_name: deviceName.trim().slice(0, 120),
        platform: platform.trim().slice(0, 40) || "unknown",
        last_seen_at: new Date().toISOString(),
      },
    });
    return true;
  } catch {
    return false;
  }
}
