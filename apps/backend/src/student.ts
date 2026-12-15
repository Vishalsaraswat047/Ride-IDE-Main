import { db, Row, genId, now } from "./db.js";
import { createHash, createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { INSTITUTION_SEED } from "./institutions.data.js";

export const STUDENT_VERIFICATION_TTL_MS = 365 * 24 * 60 * 60 * 1000; // 12 months
export const STUDENT_TRIAL_DAYS = 30;
export const STUDENT_TRIAL_MS = STUDENT_TRIAL_DAYS * 24 * 60 * 60 * 1000;

const DEV_SECRET = "ride-dev-secret-change-me";

/**
 * Secret used to derive the AES key for stored provider credentials. It must
 * not stay on the public development default in production — anyone could
 * decrypt the stored keys.
 */
const KEY_SECRET = (() => {
  const configured = (process.env.RIDE_CREDENTIAL_SECRET ?? process.env.RIDE_JWT_SECRET ?? "").trim();
  if (configured && configured !== DEV_SECRET) return configured;
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "RIDE_CREDENTIAL_SECRET (or RIDE_JWT_SECRET) must be set to a unique random value in production.",
    );
  }
  return DEV_SECRET;
})();

const KEY_SALT = "slash-student-composio-v1";

/** AES-256-GCM. Format: v1:<iv-b64>:<tag-b64>:<ciphertext-b64>. Never logged. */
function encryptSecret(plain: string): string {
  const key = scryptSync(KEY_SECRET, KEY_SALT, 32);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ct = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return `v1:${iv.toString("base64")}:${cipher.getAuthTag().toString("base64")}:${ct.toString("base64")}`;
}

function decryptSecret(stored: string): string | null {
  try {
    const [version, ivB64, tagB64, ctB64] = stored.split(":");
    if (version !== "v1" || !ivB64 || !tagB64 || !ctB64) return null;
    const key = scryptSync(KEY_SECRET, KEY_SALT, 32);
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivB64, "base64"));
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(ctB64, "base64")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

export type VerificationMethod = "email" | "sso" | "id" | "campus" | "manual";

export interface Institution {
  id: string;
  name: string;
  country: string;
  /** Indian state / region the institution is located in (marketplace metadata). */
  state: string;
  verifiedDomains: string[];
  ssoProvider: string;
  verificationMethod: string;
  status: string;
}

export interface StudentStatus {
  verified: boolean;
  institutionId: string | null;
  institutionName: string | null;
  verificationMethod: VerificationMethod | null;
  institutionEmail: string | null;
  verifiedAt: number | null;
  expiresAt: number | null;
  status: "none" | "pending" | "active" | "expired" | "revoked";
  /** Students outside India are not eligible for the subsidy. */
  country: string | null;
  /** One-time 30-day Power trial. Starts only when setup is complete. */
  setupCompleted: boolean;
  trialStartedAt: number | null;
  trialEndsAt: number | null;
  trialActive: boolean;
  trialDaysRemaining: number;
  /** True when the student has stored their own (encrypted) Composio key. */
  composioConnected: boolean;
}

export function institutionFromRow(row: Row): Institution {
  let verifiedDomains: string[] = [];
  try {
    const parsed = JSON.parse(String(row.verified_domains ?? "[]"));
    if (Array.isArray(parsed)) verifiedDomains = parsed.map((d) => String(d));
  } catch {
    /* malformed row — treat as no domains rather than crashing the picker */
  }
  return {
    id: String(row.id),
    name: String(row.name),
    country: String(row.country ?? "IN"),
    state: String(row.state ?? ""),
    verifiedDomains,
    ssoProvider: String(row.sso_provider ?? ""),
    verificationMethod: String(row.verification_method ?? "email"),
    status: String(row.status ?? "verified"),
  };
}

/**
 * Seed the verified-institution database. RIDE only accepts domains that
 * were manually registered and validated here — never arbitrary ".edu".
 *
 * The list itself lives in `institutions.data.ts`, GENERATED from
 * `supabase/institutions-seed.sql` (the curated UGC/AISHE list with the
 * official institutional mail domains) by `node scripts/sync-institutions.mjs`.
 * Re-running the sync keeps the cloud table, this table and the desktop
 * offline bundle identical.
 */
export function seedInstitutions(): void {
  const stamp = now();
  const upsert = db.prepare(
    `INSERT INTO institutions (id, name, country, state, verified_domains, sso_provider, verification_method, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, '', ?, 'verified', ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       country = excluded.country,
       state = excluded.state,
       verified_domains = excluded.verified_domains,
       verification_method = excluded.verification_method,
       status = CASE WHEN institutions.status = 'suspended' THEN 'suspended' ELSE 'verified' END,
       updated_at = excluded.updated_at`,
  );
  const ids = new Set<string>();
  for (const inst of INSTITUTION_SEED) {
    ids.add(inst.id);
    upsert.run(
      inst.id,
      inst.name,
      inst.country,
      inst.state,
      JSON.stringify(inst.domains),
      inst.verificationMethod,
      stamp,
      stamp,
    );
  }

  // Rows that are no longer part of the curated list (legacy seeds) stay in
  // the table so historic student_verifications keep resolving, but they are
  // no longer offered in the picker.
  const legacy = db
    .prepare("SELECT id FROM institutions WHERE status = 'verified'")
    .all() as Row[];
  for (const row of legacy) {
    const id = String(row.id);
    if (!ids.has(id)) {
      db.prepare("UPDATE institutions SET status = 'superseded', updated_at = ? WHERE id = ?").run(stamp, id);
    }
  }

  // Campus/workshop codes are issued by the Slash team — they always belong
  // to a real, currently verified institution.
  const galgotias = INSTITUTION_SEED.find((i) => i.name === "Galgotias University");
  if (galgotias) {
    db.prepare(
      `INSERT INTO campuses (id, institution_id, name, code, active, created_at) VALUES (?, ?, ?, ?, 1, ?)
       ON CONFLICT(id) DO UPDATE SET institution_id = excluded.institution_id, active = 1`,
    ).run("campus-galgotias", galgotias.id, "Galgotias University Workshop", "GU-RIDE-2026", stamp);
  }
}

export function listInstitutions(limit = 1000): Institution[] {
  return (
    db
      .prepare("SELECT * FROM institutions WHERE status = 'verified' ORDER BY name LIMIT ?")
      .all(Math.max(1, Math.min(limit, 2000))) as Row[]
  ).map(institutionFromRow);
}

/** Search the verified directory by name, state or mail domain. */
export function searchInstitutions(query: string, limit = 100): Institution[] {
  const q = String(query ?? "").trim().toLowerCase();
  const max = Math.max(1, Math.min(limit, 500));
  if (!q) return listInstitutions(max);
  const rows = db
    .prepare("SELECT * FROM institutions WHERE status = 'verified' ORDER BY name")
    .all() as Row[];
  const scored = rows
    .map(institutionFromRow)
    .map((inst) => {
      const name = inst.name.toLowerCase();
      const domains = inst.verifiedDomains.map((d) => d.toLowerCase());
      // Rank: exact name > name prefix > name contains > exact domain > domain contains.
      if (name === q) return { inst, rank: 0 };
      if (name.startsWith(q)) return { inst, rank: 1 };
      if (name.includes(q)) return { inst, rank: 2 };
      if (domains.some((d) => d === q)) return { inst, rank: 3 };
      if (inst.state.toLowerCase() === q) return { inst, rank: 4 };
      if (domains.some((d) => d.includes(q))) return { inst, rank: 5 };
      if (inst.state.toLowerCase().includes(q)) return { inst, rank: 6 };
      return { inst, rank: 99 };
    })
    .filter((s) => s.rank < 99)
    .sort((a, b) => a.rank - b.rank || a.inst.name.localeCompare(b.inst.name));
  return scored.slice(0, max).map((s) => s.inst);
}

/** Find the institution owning an email domain. Domain match is exact + subdomain. */
export function findInstitutionByEmail(email: string): Institution | null {
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  if (!domain) return null;
  const rows = db.prepare("SELECT * FROM institutions WHERE status = 'verified'").all() as Row[];
  for (const row of rows) {
    const inst = institutionFromRow(row);
    for (const d of inst.verifiedDomains) {
      const dLower = d.toLowerCase();
      if (domain === dLower || domain.endsWith(`.${dLower}`) || domain.endsWith(`@${dLower}`)) return inst;
    }
  }
  return null;
}

export function getInstitution(id: string): Institution | null {
  const row = db.prepare("SELECT * FROM institutions WHERE id = ?").get(id) as Row | undefined;
  return row ? institutionFromRow(row) : null;
}

/** Hash an OTP so the DB never holds the plaintext code. */
function codeHash(code: string): string {
  return createHash("sha256").update(`ride-otp:${code}`).digest("hex");
}

/** Level 1 — university email: issue a 6-digit OTP for a recognized institution domain. */
export function sendStudentCode(email: string): { ok: boolean; institution?: Institution; error?: string; devCode?: string } {
  const normalized = email.trim().toLowerCase();
  const institution = findInstitutionByEmail(normalized);
  if (!institution) {
    return { ok: false, error: "This email domain is not a verified university. Contact ridecodeeditor@gmail.com to register your institution." };
  }
  // One live code per email at a time.
  db.prepare("DELETE FROM verification_codes WHERE email = ? AND purpose = 'student'").run(normalized);
  const code = String(Math.floor(100000 + Math.random() * 900000));
  db.prepare(
    "INSERT INTO verification_codes (id, email, code, purpose, expires_at, created_at) VALUES (?, ?, ?, 'student', ?, ?)",
  ).run(genId("otp"), normalized, codeHash(code), now() + 10 * 60 * 1000, now());
  audit(null, "student.otp.send", `email=${normalized} institution=${institution.id}`);
  // Dev short-circuit: no mail server yet — print to the backend console.
  console.log(`[ride-student] OTP for ${normalized}: ${code} (institution: ${institution.name})`);
  return { ok: true, institution, devCode: code };
}

/** Verify the OTP and activate student status for 12 months. */
export function verifyStudentCode(userId: string, email: string, code: string): { ok: boolean; status?: StudentStatus; error?: string } {
  const normalized = email.trim().toLowerCase();
  const institution = findInstitutionByEmail(normalized);
  if (!institution) return { ok: false, error: "Email domain is not a verified institution." };
  const row = db.prepare(
    "SELECT * FROM verification_codes WHERE email = ? AND purpose = 'student' AND used = 0 ORDER BY created_at DESC LIMIT 1",
  ).get(normalized) as Row | undefined;
  if (!row) return { ok: false, error: "No pending verification for this email — request a code first." };
  if (Number(row.expires_at) < now()) return { ok: false, error: "Code expired — request a new one." };
  if (codeHash(code.trim()) !== String(row.code)) return { ok: false, error: "Wrong code." };

  db.prepare("UPDATE verification_codes SET used = 1 WHERE id = ?").run(String(row.id));
  activateStudent(userId, institution.id, "email", normalized);
  audit(userId, "student.verified.email", `institution=${institution.id} email=${normalized}`);
  return { ok: true, status: getStudentStatus(userId) };
}

/** Level 4 — campus/workshop code. The code must match a real campus AND the email must belong to that institution. */
export function verifyCampusCode(userId: string, email: string, code: string): { ok: boolean; status?: StudentStatus; error?: string } {
  const normalized = email.trim().toLowerCase();
  const campus = db.prepare("SELECT * FROM campuses WHERE code = ? AND active = 1").get(code.trim().toUpperCase()) as Row | undefined;
  if (!campus) return { ok: false, error: "Unknown campus code. Codes are issued at RIDE university workshops." };
  const institution = getInstitution(String(campus.institution_id));
  if (!institution) return { ok: false, error: "Campus has no registered institution." };

  const domain = normalized.split("@")[1]?.toLowerCase() ?? "";
  const domainOk = institution.verifiedDomains.some((d) => {
    const dLower = d.toLowerCase();
    return domain === dLower || domain.endsWith(`.${dLower}`);
  });
  if (!domainOk) {
    return { ok: false, error: `Campus code ${code} belongs to ${institution.name}, but your email isn't from ${institution.name}.` };
  }

  activateStudent(userId, institution.id, "campus", normalized);
  audit(userId, "student.verified.campus", `institution=${institution.id} campus=${code}`);
  return { ok: true, status: getStudentStatus(userId) };
}

/**
 * Level 3 — student ID verification (document). RIDE does not store the ID:
 * only verification metadata (name of the document, academic year) is kept.
 *
 * SECURITY: the applicant can never grant their own student status. The
 * request is stored as `pending` and only an authenticated reviewer (Master
 * Panel admin session) can approve it via activateStudent().
 */
export function requestStudentIdVerification(
  userId: string,
  institutionId: string,
  documentMeta: { name?: string; academicYear?: string; institutionEmail?: string },
): { ok: boolean; status?: StudentStatus; error?: string } {
  const institution = getInstitution(institutionId);
  if (!institution) return { ok: false, error: "Unknown institution." };
  if (institution.status !== "verified") return { ok: false, error: "That institution is not verified." };
  if (!String(documentMeta.name ?? "").trim()) return { ok: false, error: "Document name is required for verification." };
  const email = String(documentMeta.institutionEmail ?? "").trim().toLowerCase();
  if (email && !email.includes("@")) return { ok: false, error: "Enter a valid university email." };
  // NOTE: the uploaded document is NOT retained. Only metadata is stored.
  savePendingRequest(userId, institution.id, "id", email, {
    documentName: String(documentMeta.name).trim().slice(0, 120),
    academicYear: String(documentMeta.academicYear ?? "").trim().slice(0, 40),
  });
  audit(userId, "student.verify.request", `method=id institution=${institution.id}`);
  return { ok: true, status: getStudentStatus(userId) };
}

/**
 * Manual review request — the applicant has no (reachable) institutional
 * mailbox. Same rule as the ID path: stored as `pending`, never self-granted.
 */
export function requestManualVerification(
  userId: string,
  institutionId: string | null,
  institutionEmail: string,
  details?: { firstName?: string; surname?: string },
): { ok: boolean; status?: StudentStatus; error?: string } {
  const email = String(institutionEmail ?? "").trim().toLowerCase();
  if (!email || !email.includes("@")) return { ok: false, error: "Enter a valid university email." };
  let institution: Institution | null = null;
  if (institutionId) {
    institution = getInstitution(institutionId);
    if (!institution) return { ok: false, error: "Unknown institution." };
    if (institution.status !== "verified") return { ok: false, error: "That institution is not verified." };
  }
  savePendingRequest(userId, institution?.id ?? "", "manual", email, {
    firstName: String(details?.firstName ?? "").trim().slice(0, 80),
    surname: String(details?.surname ?? "").trim().slice(0, 80),
  });
  audit(userId, "student.verify.request", `method=manual institution=${institution?.id ?? "unknown"}`);
  return { ok: true, status: getStudentStatus(userId) };
}

/**
 * Store a pending verification request. Repeated requests update the same
 * row (one request per user) instead of creating duplicates.
 */
function savePendingRequest(
  userId: string,
  institutionId: string,
  method: VerificationMethod,
  institutionEmail: string,
  meta: Record<string, unknown>,
): void {
  const ts = now();
  db.prepare(
    `INSERT INTO student_verifications (user_id, institution_id, verification_method, institution_email, verified_at, expires_at, status, updated_at)
     VALUES (?, ?, ?, ?, 0, 0, 'pending', ?)
     ON CONFLICT(user_id) DO UPDATE SET
       institution_id = CASE WHEN excluded.institution_id <> '' THEN excluded.institution_id ELSE student_verifications.institution_id END,
       verification_method = excluded.verification_method,
       institution_email = excluded.institution_email,
       status = 'pending',
       verified_at = 0,
       expires_at = 0,
       updated_at = excluded.updated_at`,
  ).run(userId, institutionId, method, institutionEmail, ts);
  try {
    db.prepare(
      "INSERT INTO student_verification_meta (user_id, meta, created_at, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET meta = excluded.meta, updated_at = excluded.updated_at",
    ).run(userId, JSON.stringify(meta), ts, ts);
  } catch {
    /* metadata table may not exist in a partially initialised database */
  }
}

/** Shared activation path — stores only metadata, expires in 12 months. */
export function activateStudent(userId: string, institutionId: string, method: VerificationMethod, institutionEmail: string): StudentStatus {
  const verifiedAt = now();
  const expiresAt = verifiedAt + STUDENT_VERIFICATION_TTL_MS;
  db.prepare(
    `INSERT INTO student_verifications (user_id, institution_id, verification_method, institution_email, verified_at, expires_at, status, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'active', ?)
     ON CONFLICT(user_id) DO UPDATE SET
       institution_id = excluded.institution_id,
       verification_method = excluded.verification_method,
       institution_email = excluded.institution_email,
       verified_at = excluded.verified_at,
       expires_at = excluded.expires_at,
       status = 'active',
       updated_at = excluded.updated_at`,
  ).run(userId, institutionId, method, institutionEmail, verifiedAt, expiresAt, verifiedAt);
  bustEntitlementCache(userId);
  return getStudentStatus(userId);
}

/** Force the next resolveEntitlements() to recompute (plan/credits changed). */
function bustEntitlementCache(userId: string): void {
  try {
    db.prepare("DELETE FROM user_entitlements WHERE user_id = ?").run(userId);
  } catch { /* cache table may not exist in partial schemas */ }
}

/**
 * Store the student's own Composio key (encrypted at rest). The plaintext is
 * never logged, never returned by any status endpoint, and never sent to the
 * renderer. Only the backend tool proxy may decrypt it at call time.
 */
export function saveComposioKey(userId: string, rawKey: string): { ok: boolean; error?: string } {
  const student = getStudentStatus(userId);
  if (!student.verified) return { ok: false, error: "Student verification required before connecting Composio." };
  const key = rawKey.trim();
  if (key.length < 16 || /\s/.test(key)) return { ok: false, error: "That does not look like a valid Composio key." };
  db.prepare("UPDATE student_verifications SET composio_key_enc = ?, updated_at = ? WHERE user_id = ?")
    .run(encryptSecret(key), now(), userId);
  audit(userId, "student.composio.connect", "key stored (encrypted)");
  bustEntitlementCache(userId);
  return { ok: true };
}

/** Decrypt for server-side use only. Returns null when unset/unreadable. */
export function getComposioKey(userId: string): string | null {
  const row = db.prepare("SELECT composio_key_enc FROM student_verifications WHERE user_id = ?").get(userId) as Row | undefined;
  const enc = row?.composio_key_enc ? String(row.composio_key_enc) : "";
  return enc ? decryptSecret(enc) : null;
}

export function clearComposioKey(userId: string): void {
  db.prepare("UPDATE student_verifications SET composio_key_enc = NULL, updated_at = ? WHERE user_id = ?").run(now(), userId);
  bustEntitlementCache(userId);
  audit(userId, "student.composio.disconnect", "");
}

/**
 * Final onboarding step. Verification alone does not start the trial — the
 * 30-day clock starts only once the student has finished setup (Composio key
 * connected). Calling this repeatedly is safe and never restarts the clock.
 */
export function completeStudentSetup(userId: string, composioKey?: string): { ok: boolean; error?: string; status?: StudentStatus } {
  if (composioKey) {
    const saved = saveComposioKey(userId, composioKey);
    if (!saved.ok) return saved;
  }
  const student = getStudentStatus(userId);
  if (!student.verified) return { ok: false, error: "Student verification required." };
  if (!getComposioKey(userId)) return { ok: false, error: "Connect your own Composio key to finish setup." };
  if (student.country && student.country.toUpperCase() !== "IN") {
    return { ok: false, error: "The student offer is available in India only." };
  }
  const ts = now();
  const row = db.prepare("SELECT trial_started_at, trial_ends_at, setup_completed_at FROM student_verifications WHERE user_id = ?").get(userId) as Row;
  if (!row.trial_started_at && !row.trial_ends_at) {
    db.prepare("UPDATE student_verifications SET setup_completed_at = COALESCE(setup_completed_at, ?), trial_started_at = ?, trial_ends_at = ?, updated_at = ? WHERE user_id = ?")
      .run(ts, ts, ts + STUDENT_TRIAL_MS, ts, userId);
    audit(userId, "student.trial.start", `ends=${ts + STUDENT_TRIAL_MS}`);
  } else {
    db.prepare("UPDATE student_verifications SET setup_completed_at = COALESCE(setup_completed_at, ?), updated_at = ? WHERE user_id = ?")
      .run(ts, ts, userId);
  }
  bustEntitlementCache(userId);
  return { ok: true, status: getStudentStatus(userId) };
}

export function isStudentTrialActive(userId: string): boolean {
  return getStudentStatus(userId).trialActive;
}

/** Current student status — auto-expires verification and the 30-day trial. */
export function getStudentStatus(userId: string): StudentStatus {
  const row = db.prepare("SELECT * FROM student_verifications WHERE user_id = ?").get(userId) as Row | undefined;
  if (!row) {
    return {
      verified: false, institutionId: null, institutionName: null, verificationMethod: null,
      institutionEmail: null, verifiedAt: null, expiresAt: null, status: "none",
      country: null, setupCompleted: false, trialStartedAt: null, trialEndsAt: null,
      trialActive: false, trialDaysRemaining: 0, composioConnected: false,
    };
  }
  const status = String(row.status);
  const expiresAt = Number(row.expires_at);
  const expired = status === "active" && expiresAt < now();
  if (expired) {
    db.prepare("UPDATE student_verifications SET status = 'expired', updated_at = ? WHERE user_id = ?").run(now(), userId);
  }
  const institution = row.institution_id ? getInstitution(String(row.institution_id)) : null;
  const final = expired ? "expired" : status;
  const verified = final === "active";
  const trialStartedAt = row.trial_started_at ? Number(row.trial_started_at) : null;
  const trialEndsAt = row.trial_ends_at ? Number(row.trial_ends_at) : null;
  const trialActive = Boolean(verified && trialEndsAt && trialEndsAt > now());
  const trialDaysRemaining = trialActive && trialEndsAt
    ? Math.max(0, Math.ceil((trialEndsAt - now()) / (24 * 60 * 60 * 1000)))
    : 0;
  return {
    verified,
    institutionId: row.institution_id ? String(row.institution_id) : null,
    institutionName: institution?.name ?? null,
    verificationMethod: row.verification_method ? (String(row.verification_method) as VerificationMethod) : null,
    institutionEmail: row.institution_email ? String(row.institution_email) : null,
    verifiedAt: row.verified_at ? Number(row.verified_at) : null,
    expiresAt: row.expires_at ? Number(row.expires_at) : null,
    status: final as StudentStatus["status"],
    country: institution?.country ?? null,
    setupCompleted: Boolean(row.setup_completed_at),
    trialStartedAt,
    trialEndsAt,
    trialActive,
    trialDaysRemaining,
    composioConnected: Boolean(row.composio_key_enc),
  };
}

/** Remaining validity in days (0 when not verified/expired). */
export function studentDaysRemaining(userId: string): number {
  const s = getStudentStatus(userId);
  if (!s.verified || !s.expiresAt) return 0;
  return Math.max(0, Math.ceil((s.expiresAt - now()) / (24 * 60 * 60 * 1000)));
}

/** Re-verification deadline helper — used for the "expires soon" notice. */
export function studentExpiresSoon(userId: string): boolean {
  const s = getStudentStatus(userId);
  if (!s.verified || !s.expiresAt) return false;
  return s.expiresAt - now() < 30 * 24 * 60 * 60 * 1000;
}

export function revokeStudentStatus(userId: string): void {
  db.prepare("UPDATE student_verifications SET status = 'revoked', updated_at = ? WHERE user_id = ?").run(now(), userId);
}

function audit(userId: string | null, action: string, detail = ""): void {
  db.prepare("INSERT INTO audit_log (user_id, action, detail, created_at) VALUES (?, ?, ?, ?)").run(userId, action, detail, now());
}