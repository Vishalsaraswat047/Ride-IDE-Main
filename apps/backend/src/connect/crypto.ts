/**
 * Connect vault cryptography — AES-256-GCM envelope encryption for stored
 * OAuth access/refresh tokens, BYO client secrets and webhook secrets.
 *
 * Master key comes from `CONNECT_MASTER_KEY` (base64 or base64url, 32 bytes:
 * `openssl rand -base64 32`). Production fails closed without it. In dev a
 * key file is generated once under the data dir so local OAuth connections
 * survive restarts.
 *
 * Ciphertext format: `v1.<iv>.<tag>.<ciphertext>` (all base64url). A fresh
 * IV per record; the version prefix leaves room for key rotation later.
 */
import { createCipheriv, createDecipheriv, randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DATA_DIR } from "../db.js";

let cachedKey: Buffer | null = null;

function masterKey(): Buffer {
  if (cachedKey) return cachedKey;
  const env = String(process.env.CONNECT_MASTER_KEY ?? "").trim();
  if (env) {
    const key = Buffer.from(env, "base64url");
    if (key.length !== 32) {
      throw new Error("CONNECT_MASTER_KEY must decode to 32 bytes (openssl rand -base64 32)");
    }
    cachedKey = key;
    return key;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("CONNECT_MASTER_KEY must be set in production (openssl rand -base64 32)");
  }
  mkdirSync(DATA_DIR, { recursive: true });
  const keyFile = join(DATA_DIR, "connect-master.key");
  if (existsSync(keyFile)) {
    const key = Buffer.from(readFileSync(keyFile, "utf8").trim(), "base64url");
    if (key.length === 32) {
      cachedKey = key;
      return key;
    }
  }
  const key = randomBytes(32);
  writeFileSync(keyFile, key.toString("base64url") + "\n", { mode: 0o600 });
  console.warn("[connect] generated a development vault key (set CONNECT_MASTER_KEY for production)");
  cachedKey = key;
  return key;
}

/** True when a master key is usable (env set, or dev mode). Routes refuse
 * to store secrets otherwise — fail closed rather than writing plaintext. */
export function vaultReady(): boolean {
  try {
    masterKey();
    return true;
  } catch {
    return false;
  }
}

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", masterKey(), iv);
  const ct = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1.${iv.toString("base64url")}.${tag.toString("base64url")}.${ct.toString("base64url")}`;
}

export function decryptSecret(enc: string): string {
  const parts = String(enc).split(".");
  if (parts.length !== 4 || parts[0] !== "v1") throw new Error("unsupported vault ciphertext");
  const [, ivB, tagB, ctB] = parts as [string, string, string, string];
  const decipher = createDecipheriv("aes-256-gcm", masterKey(), Buffer.from(ivB, "base64url"));
  decipher.setAuthTag(Buffer.from(tagB, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(ctB, "base64url")), decipher.final()]).toString("utf8");
}

export function sha256Hex(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** Replace every occurrence of each secret with a placeholder. Provider
 * error strings can embed tokens (e.g. Telegram bot URLs) — never let one
 * reach a log, audit row or HTTP response. */
export function redactSecrets(text: string, secrets: Array<string | null | undefined>): string {
  let out = String(text);
  for (const secret of secrets) {
    if (secret && secret.length >= 6) out = out.split(secret).join("[redacted]");
  }
  return out;
}

/** PKCE (RFC 7636) helpers — S256 only. */
export function makePkcePair(): { verifier: string; challenge: string } {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("hex");
}
