import { createSign, createVerify, randomBytes } from "node:crypto";
import { db, now, genId, type Row } from "./db.js";

/** Ed25519 key pair for offline entitlement signing. */
export interface KeyPair {
  publicKey: string;  // base64
  privateKey: string; // base64
}

/** Generate a new Ed25519 key pair. */
export function generateKeyPair(): KeyPair {
  const { publicKey, privateKey } = require("node:crypto").generateKeyPairSync("ed25519", {
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });
  return {
    publicKey: publicKey.toString("base64"),
    privateKey: privateKey.toString("base64"),
  };
}

/** Load key pair from base64 strings. */
export function loadKeyPair(publicKeyB64: string, privateKeyB64: string): { publicKey: string; privateKey: string } {
  return {
    publicKey: publicKeyB64,
    privateKey: privateKeyB64,
  };
}

/** Offline entitlement payload. */
export interface EntitlementPayload {
  userId: string;
  productId: string;
  kind: "deployment" | "app_build" | "template" | "team_seat" | "credits";
  grantedAt: number;
  expiresAt?: number; // optional expiry
  nonce: string;      // prevents replay
  metadata?: Record<string, unknown>;
}

/** Signed entitlement. */
export interface SignedEntitlement {
  payload: EntitlementPayload;
  signature: string;      // base64
  algorithm: "ed25519";
  keyId: string;          // key identifier for rotation
}

/** Sign an entitlement payload. */
export function signEntitlement(payload: EntitlementPayload, privateKeyB64: string, keyId: string = "default"): SignedEntitlement {
  const privateKeyPem = Buffer.from(privateKeyB64, "base64").toString("utf8");
  const sign = createSign("sha256");
  sign.update(JSON.stringify(payload));
  const signature = sign.sign({ key: privateKeyPem, format: "der", type: "pkcs8" }).toString("base64");
  return {
    payload,
    signature,
    algorithm: "ed25519",
    keyId,
  };
}

/** Verify a signed entitlement. */
export function verifyEntitlement(signed: SignedEntitlement, publicKeyB64: string): { valid: boolean; payload?: EntitlementPayload; error?: string } {
  try {
    const publicKeyPem = Buffer.from(publicKeyB64, "base64").toString("utf8");
    const verify = createVerify("sha256");
    verify.update(JSON.stringify(signed.payload));
    const valid = verify.verify({ key: publicKeyPem, format: "der", type: "spki" }, Buffer.from(signed.signature, "base64"));
    if (!valid) return { valid: false, error: "Invalid signature" };
    return { valid: true, payload: signed.payload };
  } catch (err) {
    return { valid: false, error: err instanceof Error ? err.message : "Verification failed" };
  }
}

/** Check if entitlement is expired. */
export function isExpired(payload: EntitlementPayload): boolean {
  if (!payload.expiresAt) return false;
  return Date.now() > payload.expiresAt;
}

/** Check if entitlement is valid for a specific user and product. */
export function isValidFor(payload: EntitlementPayload, userId: string, productId: string): boolean {
  if (payload.userId !== userId) return false;
  if (payload.productId !== productId) return false;
  if (isExpired(payload)) return false;
  return true;
}

/** Generate a secure nonce for replay prevention. */
export function generateNonce(): string {
  return randomBytes(16).toString("hex");
}

/** Entitlement database operations. */
export function saveEntitlement(payload: EntitlementPayload, signed: SignedEntitlement): void {
  db.prepare(`
    INSERT OR REPLACE INTO signed_entitlements (user_id, product_id, payload, signature, key_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(payload.userId, payload.productId, JSON.stringify(payload), signed.signature, signed.keyId, Date.now());
}

export function getEntitlement(userId: string, productId: string): { payload: EntitlementPayload; signature: string; keyId: string } | null {
  const row = db.prepare("SELECT payload, signature, key_id FROM signed_entitlements WHERE user_id = ? AND product_id = ?").get(userId, productId) as any | undefined;
  if (!row) return null;
  return { payload: JSON.parse(row.payload), signature: row.signature, keyId: row.key_id };
}

export function revokeEntitlement(userId: string, productId: string): void {
  db.prepare("DELETE FROM signed_entitlements WHERE user_id = ? AND product_id = ?").run(userId, productId);
}

export function listEntitlements(userId: string): Array<{ payload: EntitlementPayload; signature: string; keyId: string }> {
  return (db.prepare("SELECT payload, signature, key_id FROM signed_entitlements WHERE user_id = ?").all(userId) as any[]).map(r => ({
    payload: JSON.parse(r.payload),
    signature: r.signature,
    keyId: r.key_id,
  }));
}

/** Initialize the signed_entitlements table. */
export function initEntitlementsTable(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS signed_entitlements (
      user_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      payload TEXT NOT NULL,
      signature TEXT NOT NULL,
      key_id TEXT NOT NULL DEFAULT 'default',
      created_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, product_id)
    );
    CREATE INDEX IF NOT EXISTS idx_signed_entitlements_user ON signed_entitlements(user_id);
  `);
}

/** Key rotation support. */
export interface KeyRotation {
  current: { publicKey: string; privateKey: string; keyId: string };
  previous?: { publicKey: string; privateKey: string; keyId: string };
  next?: { publicKey: string; privateKey: string; keyId: string };
}

/** Rotate keys - creates new key pair, archives old. */
export function rotateKeys(currentKeyId: string): KeyRotation {
  const newKeyPair = generateKeyPair();
  const newKeyId = `key-${Date.now().toString(36)}`;
  return {
    current: { publicKey: newKeyPair.publicKey, privateKey: newKeyPair.privateKey, keyId: newKeyId },
    previous: { publicKey: "", privateKey: "", keyId: currentKeyId }, // would be loaded from storage
  };
}