/**
 * Universal File Transfer Manager (broker side).
 *
 * Bytes are staged in Supabase Storage (`connect-files` bucket, private,
 * owner-folder paths). This service owns staging metadata + integrity
 * (SHA-256 checked on server-side upload), signed URL issuing,
 * retention cleanup, and provider transfer adapters that move staged
 * files into the user's external accounts through official APIs:
 *
 * - Google Drive: resumable upload protocol (session URI, then PUT).
 * - Gmail: MIME multipart with base64 attachment, sent via Gmail API.
 * - Slack: files.getUploadURLExternal → PUT → completeUploadExternal.
 *
 * Other providers return an explicit not-implemented error listing the
 * adapters that exist — never a fake success.
 */
import { createHash } from "node:crypto";
import { db, genId, now, type Row } from "../db.js";
import { audit, findConnection, validAccessToken, ProviderError } from "./service.js";
import { redactSecrets } from "./crypto.js";

export const FILES_BUCKET = "connect-files";
export const MAX_FILE_BYTES = 25 * 1024 * 1024;
const DEFAULT_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

function storageConfig(): { url: string; key: string } {
  const url = String(process.env.SUPABASE_URL ?? "").trim().replace(/\/$/, "");
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  if (!url || !key) throw new ProviderError(503, "storage-not-configured", "Supabase Storage is not configured on this server");
  return { url, key };
}

function storageHeaders(key: string, extra: Record<string, string> = {}): Record<string, string> {
  return { apikey: key, Authorization: `Bearer ${key}`, ...extra };
}

export async function storageUpload(path: string, bytes: Buffer, contentType: string): Promise<void> {
  const { url, key } = storageConfig();
  const res = await fetch(`${url}/storage/v1/object/${FILES_BUCKET}/${path}`, {
    method: "PUT",
    headers: storageHeaders(key, { "Content-Type": contentType || "application/octet-stream", "x-upsert": "true" }),
    body: new Uint8Array(bytes),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new ProviderError(502, "storage-error", `storage upload HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

export async function storageDownload(path: string): Promise<Buffer> {
  const { url, key } = storageConfig();
  const res = await fetch(`${url}/storage/v1/object/${FILES_BUCKET}/${path}`, {
    headers: storageHeaders(key),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new ProviderError(502, "storage-error", `storage download HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

export async function storageSignedUploadUrl(path: string, expiresInSec = 3600): Promise<string> {
  const { url, key } = storageConfig();
  const res = await fetch(`${url}/storage/v1/object/upload/sign/${FILES_BUCKET}/${path}`, {
    method: "POST",
    headers: storageHeaders(key, { "Content-Type": "application/json" }),
    body: JSON.stringify({}),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new ProviderError(502, "storage-error", `signed upload HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = (await res.json()) as { signedURL?: string };
  if (!data.signedURL) throw new ProviderError(502, "storage-error", "storage returned no signed URL");
  void expiresInSec;
  return `${url}/storage/v1${data.signedURL.startsWith("/") ? "" : "/"}${data.signedURL}`;
}

export async function storageSignedDownloadUrl(path: string, expiresInSec = 3600): Promise<string> {
  const { url, key } = storageConfig();
  const res = await fetch(`${url}/storage/v1/object/sign/${FILES_BUCKET}/${path}`, {
    method: "POST",
    headers: storageHeaders(key, { "Content-Type": "application/json" }),
    body: JSON.stringify({ expiresIn: expiresInSec }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new ProviderError(502, "storage-error", `signed download HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = (await res.json()) as { signedURL?: string };
  if (!data.signedURL) throw new ProviderError(502, "storage-error", "storage returned no signed URL");
  return `${url}/storage/v1${data.signedURL.startsWith("/") ? "" : "/"}${data.signedURL}`;
}

export async function storageDelete(path: string): Promise<void> {
  const { url, key } = storageConfig();
  const res = await fetch(`${url}/storage/v1/object/${FILES_BUCKET}`, {
    method: "DELETE",
    headers: storageHeaders(key, { "Content-Type": "application/json" }),
    body: JSON.stringify({ prefixes: [path] }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new ProviderError(502, "storage-error", `storage delete HTTP ${res.status}`);
}

export function sha256HexOf(bytes: Buffer): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function safeFileName(name: string): string {
  return name.replace(/[^A-Za-z0-9._-]+/g, "_").slice(0, 120) || "file";
}

export interface StagedFile {
  id: string;
  userId: string;
  storagePath: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  status: string;
  providerRef: Record<string, unknown>;
  expiresAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export function publicFile(row: Row): StagedFile {
  let providerRef: Record<string, unknown> = {};
  try {
    providerRef = JSON.parse(String(row.provider_ref ?? "{}")) as Record<string, unknown>;
  } catch {
    providerRef = {};
  }
  return {
    id: String(row.id),
    userId: String(row.user_id),
    storagePath: String(row.storage_path),
    fileName: String(row.file_name ?? ""),
    mimeType: String(row.mime_type ?? "application/octet-stream"),
    sizeBytes: Number(row.size_bytes ?? 0),
    sha256: String(row.sha256 ?? ""),
    status: String(row.status ?? "staged"),
    providerRef,
    expiresAt: typeof row.expires_at === "number" ? row.expires_at : null,
    createdAt: Number(row.created_at ?? 0),
    updatedAt: Number(row.updated_at ?? 0),
  };
}

export function createFileRow(args: {
  userId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  ttlMs?: number;
}): Row {
  const id = genId("file");
  const stamp = now();
  const storagePath = `${args.userId}/${id}-${safeFileName(args.fileName)}`;
  db.prepare(
    `INSERT INTO connect_file_objects (id, user_id, bucket, storage_path, file_name, mime_type, size_bytes, sha256, status, provider_ref, expires_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'staged', '{}', ?, ?, ?)`,
  ).run(
    id,
    args.userId,
    FILES_BUCKET,
    storagePath,
    args.fileName.slice(0, 200),
    args.mimeType || "application/octet-stream",
    args.sizeBytes,
    args.sha256,
    stamp + (args.ttlMs ?? DEFAULT_RETENTION_MS),
    stamp,
    stamp,
  );
  return db.prepare("SELECT * FROM connect_file_objects WHERE id = ?").get(id) as Row;
}

export function getFileForUser(userId: string, fileId: string): Row | null {
  const row = db.prepare("SELECT * FROM connect_file_objects WHERE id = ? AND user_id = ?").get(fileId, userId) as Row | undefined;
  return row ?? null;
}

export function listFiles(userId: string): Row[] {
  return db.prepare("SELECT * FROM connect_file_objects WHERE user_id = ? ORDER BY created_at DESC LIMIT 100").all(userId) as Row[];
}

function setFileStatus(id: string, status: string, providerRef?: Record<string, unknown>, error?: string): void {
  db.prepare("UPDATE connect_file_objects SET status = ?, provider_ref = ?, updated_at = ? WHERE id = ?").run(
    status,
    JSON.stringify(providerRef ?? {}),
    now(),
    id,
  );
  void error;
}

/** Stage bytes server-side (verifies size + checksum before accepting). */
export async function stageBytesFromBase64(
  userId: string,
  args: { fileName: string; mimeType: string; contentBase64: string; expectedSha256?: string; ttlMs?: number },
): Promise<Row> {
  const bytes = Buffer.from(args.contentBase64, "base64");
  if (bytes.length === 0) throw new ProviderError(400, "validation", "file content is empty");
  if (bytes.length > MAX_FILE_BYTES) throw new ProviderError(413, "too-large", `file exceeds ${MAX_FILE_BYTES / 1024 / 1024}MB limit`);
  const sha = sha256HexOf(bytes);
  if (args.expectedSha256 && args.expectedSha256 !== sha) {
    throw new ProviderError(400, "checksum-mismatch", "sha256 does not match the uploaded bytes");
  }
  const row = createFileRow({ userId, fileName: args.fileName, mimeType: args.mimeType, sizeBytes: bytes.length, sha256: sha, ttlMs: args.ttlMs });
  try {
    await storageUpload(String(row.storage_path), bytes, args.mimeType);
  } catch (e) {
    setFileStatus(String(row.id), "failed");
    throw e;
  }
  audit(userId, "", String(row.id), "file.staged", `${args.fileName} ${bytes.length}B`);
  return row;
}

/** Verify a client-uploaded (signed URL) object: size + optional checksum. */
export async function completeStagedUpload(userId: string, fileId: string, expectedSha256?: string): Promise<Row> {
  const row = getFileForUser(userId, fileId);
  if (!row) throw new ProviderError(404, "not-found", "file not found");
  const bytes = await storageDownload(String(row.storage_path));
  const sha = sha256HexOf(bytes);
  if (Number(row.size_bytes) > 0 && bytes.length !== Number(row.size_bytes)) {
    setFileStatus(fileId, "failed");
    throw new ProviderError(400, "validation", `uploaded size ${bytes.length} does not match declared ${row.size_bytes}`);
  }
  if (expectedSha256 && expectedSha256 !== sha) {
    setFileStatus(fileId, "failed");
    throw new ProviderError(400, "checksum-mismatch", "sha256 does not match the uploaded bytes");
  }
  db.prepare("UPDATE connect_file_objects SET sha256 = ?, size_bytes = ?, status = 'staged', updated_at = ? WHERE id = ?").run(sha, bytes.length, now(), fileId);
  audit(userId, "", fileId, "file.staged", "signed upload verified");
  return getFileForUser(userId, fileId) as Row;
}

async function providerFetch(url: string, init: RequestInit, token: string): Promise<Response> {
  const headers = { ...(init.headers as Record<string, string> | undefined), Authorization: `Bearer ${token}` };
  const res = await fetch(url, { ...init, headers, signal: AbortSignal.timeout(60_000) });
  return res;
}

async function transferToDrive(token: string, row: Row, bytes: Buffer, opts: { name?: string; parents?: string[] }): Promise<Record<string, unknown>> {
  const initRes = await providerFetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Upload-Content-Type": String(row.mime_type), "X-Upload-Content-Length": String(bytes.length) },
      body: JSON.stringify({ name: opts.name ?? String(row.file_name), mimeType: String(row.mime_type), ...(opts.parents?.length ? { parents: opts.parents } : {}) }),
    },
    token,
  );
  if (!initRes.ok) throw new ProviderError(502, "provider-error", `drive resumable init HTTP ${initRes.status}: ${(await initRes.text()).slice(0, 200)}`);
  const sessionUri = initRes.headers.get("location");
  if (!sessionUri) throw new ProviderError(502, "provider-error", "drive resumable init returned no session URI");
  const putRes = await fetch(sessionUri, {
    method: "PUT",
    headers: { "Content-Type": String(row.mime_type), "Content-Length": String(bytes.length) },
    body: new Uint8Array(bytes),
    signal: AbortSignal.timeout(120_000),
  });
  if (!putRes.ok) throw new ProviderError(502, "provider-error", `drive resumable PUT HTTP ${putRes.status}: ${(await putRes.text()).slice(0, 200)}`);
  const data = (await putRes.json()) as Record<string, unknown>;
  return { driveFileId: String(data.id ?? ""), name: String(data.name ?? row.file_name) };
}

async function transferToGmail(token: string, row: Row, bytes: Buffer, opts: { to?: string; subject?: string; body?: string }): Promise<Record<string, unknown>> {
  const boundary = `openslash-${createHash("sha256").update(String(row.id)).digest("hex").slice(0, 16)}`;
  const textBody = opts.body ?? "";
  const mime = [
    `To: ${opts.to ?? ""}`,
    `Subject: ${opts.subject ?? row.file_name}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "",
    textBody,
    `--${boundary}`,
    `Content-Type: ${row.mime_type}; name="${String(row.file_name).replace(/"/g, "")}"`,
    "Content-Transfer-Encoding: base64",
    `Content-Disposition: attachment; filename="${String(row.file_name).replace(/"/g, "")}"`,
    "",
    bytes.toString("base64"),
    `--${boundary}--`,
    "",
  ].join("\r\n");
  const raw = Buffer.from(mime, "utf8").toString("base64url");
  const res = await providerFetch(
    "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ raw }) },
    token,
  );
  if (!res.ok) throw new ProviderError(502, "provider-error", `gmail send HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = (await res.json()) as Record<string, unknown>;
  return { messageId: String(data.id ?? ""), threadId: String(data.threadId ?? "") };
}

async function transferToSlack(token: string, row: Row, bytes: Buffer, opts: { channelId?: string; title?: string }): Promise<Record<string, unknown>> {
  const form = new URLSearchParams({ filename: String(row.file_name), length: String(bytes.length) });
  const initRes = await providerFetch("https://slack.com/api/files.getUploadURLExternal", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form.toString(),
  }, token);
  const initData = (await initRes.json()) as { ok?: boolean; upload_url?: string; file_id?: string; error?: string };
  if (!initData.ok || !initData.upload_url || !initData.file_id) {
    throw new ProviderError(502, "provider-error", `slack getUploadURLExternal failed: ${initData.error ?? initRes.status}`);
  }
  const putRes = await fetch(initData.upload_url, { method: "PUT", body: new Uint8Array(bytes), signal: AbortSignal.timeout(120_000) });
  if (!putRes.ok) throw new ProviderError(502, "provider-error", `slack upload PUT HTTP ${putRes.status}`);
  const doneForm = new URLSearchParams({
    files: JSON.stringify([{ id: initData.file_id, title: opts.title ?? String(row.file_name) }]),
    ...(opts.channelId ? { channel_id: opts.channelId } : {}),
  });
  const doneRes = await providerFetch("https://slack.com/api/files.completeUploadExternal", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: doneForm.toString(),
  }, token);
  const doneData = (await doneRes.json()) as { ok?: boolean; error?: string };
  if (!doneData.ok) throw new ProviderError(502, "provider-error", `slack completeUploadExternal failed: ${doneData.error ?? doneRes.status}`);
  return { fileId: initData.file_id };
}

export interface TransferOpts {
  provider: string;
  approved?: boolean;
  channelId?: string;
  to?: string;
  subject?: string;
  body?: string;
  name?: string;
  parents?: string[];
}

export const IMPLEMENTED_ADAPTERS = ["google_drive", "gmail", "slack"];

/** Move a staged file into the user's external account. */
export async function transferFile(userId: string, fileId: string, opts: TransferOpts): Promise<Row> {
  const row = getFileForUser(userId, fileId);
  if (!row) throw new ProviderError(404, "not-found", "file not found");
  const provider = opts.provider;
  if (provider === "gmail" && opts.approved !== true) {
    throw new ProviderError(403, "approval-required", "sending email with an attachment is consequential — pass approved:true after user confirmation");
  }
  const conn = findConnection(userId, provider);
  if (!conn) throw new ProviderError(404, "not-connected", `${provider} is not connected`);
  setFileStatus(fileId, "transferring");
  try {
    const token = await validAccessToken(conn);
    const bytes = await storageDownload(String(row.storage_path));
    let ref: Record<string, unknown>;
    if (provider === "google_drive") ref = await transferToDrive(token, row, bytes, opts);
    else if (provider === "gmail") ref = await transferToGmail(token, row, bytes, opts);
    else if (provider === "slack") ref = await transferToSlack(token, row, bytes, opts);
    else {
      setFileStatus(fileId, row.status ? String(row.status) : "staged");
      throw new ProviderError(501, "adapter-not-implemented", `no transfer adapter for ${provider} yet (implemented: ${IMPLEMENTED_ADAPTERS.join(", ")})`);
    }
    setFileStatus(fileId, "completed", ref);
    audit(userId, provider, fileId, "file.transferred", JSON.stringify(ref).slice(0, 200));
    return getFileForUser(userId, fileId) as Row;
  } catch (e) {
    if (e instanceof ProviderError && e.kind === "adapter-not-implemented") throw e;
    setFileStatus(fileId, "failed");
    if (e instanceof ProviderError) throw new ProviderError(e.status, e.kind, redactSecrets(e.message, [String(row.sha256 ?? "")]));
    throw e;
  }
}

export async function deleteFile(userId: string, fileId: string): Promise<boolean> {
  const row = getFileForUser(userId, fileId);
  if (!row) return false;
  try {
    await storageDelete(String(row.storage_path));
  } catch {
    /* storage delete is best-effort; metadata row is the source of truth */
  }
  db.prepare("DELETE FROM connect_file_objects WHERE id = ?").run(fileId);
  audit(userId, "", fileId, "file.deleted");
  return true;
}

/** Retention sweep: delete staged files past their expiry. Returns count. */
export async function cleanupExpiredFiles(): Promise<number> {
  const stamp = now();
  const rows = db
    .prepare("SELECT * FROM connect_file_objects WHERE expires_at IS NOT NULL AND expires_at <= ? AND status NOT IN ('completed')")
    .all(stamp) as Row[];
  let removed = 0;
  for (const row of rows) {
    try {
      await storageDelete(String(row.storage_path));
    } catch {
      /* best effort */
    }
    db.prepare("UPDATE connect_file_objects SET status = 'expired', updated_at = ? WHERE id = ?").run(stamp, String(row.id));
    removed += 1;
  }
  return removed;
}

let cleanupTimer: ReturnType<typeof setInterval> | null = null;
export function startFileCleanup(): void {
  if (cleanupTimer) return;
  cleanupTimer = setInterval(() => {
    void cleanupExpiredFiles().catch(() => undefined);
  }, 60 * 60 * 1000);
  cleanupTimer.unref?.();
}
