/** HTTP v1 FCM delivery. Never put account tokens, task inputs, or tool
 * results on the lock screen. The authenticated app fetches the card by id. */
import { createSign } from "node:crypto";
import { db, now, type Row } from "../db.js";

interface ServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
}

function credentials(): ServiceAccount | undefined {
  try {
    const value = JSON.parse(process.env.FCM_SERVICE_ACCOUNT_JSON || "{}") as Partial<ServiceAccount>;
    if (value.project_id && value.client_email && value.private_key) return value as ServiceAccount;
  } catch { /* invalid configuration must not interrupt a task */ }
}

export const pushConfigured = () => Boolean(credentials());
const tokenUrl = "https://oauth2.googleapis.com/token";
let cached: { issuer: string; token: string; expires: number } | undefined;

async function accessToken(account: ServiceAccount) {
  if (cached && cached.issuer === account.client_email && cached.expires > now() + 60_000) return cached.token;
  const iat = Math.floor(now() / 1000);
  const encode = (v: object) => Buffer.from(JSON.stringify(v)).toString("base64url");
  const parts = [encode({ alg: "RS256", typ: "JWT" }), encode({
    iss: account.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: tokenUrl, iat, exp: iat + 3600,
  })].join(".");
  const signature = createSign("RSA-SHA256").update(parts).sign(account.private_key, "base64url");
  const response = await fetch(tokenUrl, {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: parts + "." + signature,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error("FCM token unavailable");
  const data = await response.json() as { access_token: string; expires_in: number };
  if (!data.access_token) throw new Error("FCM token missing");
  cached = { issuer: account.client_email, token: data.access_token, expires: now() + data.expires_in * 1000 };
  return cached.token;
}

export async function pushNotification(
  userId: string, notificationId: string, kind: string, taskId: string, title: string,
): Promise<void> {
  const account = credentials();
  if (!account) return;
  const devices = db.prepare(
    `SELECT p.* FROM slash_push_tokens p LEFT JOIN slash_devices d ON p.device_id = d.device_id
     WHERE p.user_id = ? AND p.platform = 'android'
       AND (d.device_id IS NULL OR (d.user_id = p.user_id AND d.authorized = 1))`,
  ).all(userId) as Row[];
  if (!devices.length) return;
  const token = await accessToken(account);
  await Promise.all(devices.map(async (device) => {
    const data = {
      userId: String(device.recipient_id || userId), deviceId: String(device.device_id),
      notificationId, taskId, title, kind,
      body: taskId ? "Open OpenSlash to view this task." : "Open OpenSlash to review your ring.",
    };
    const response = await fetch(
      "https://fcm.googleapis.com/v1/projects/" + encodeURIComponent(account.project_id) + "/messages:send",
      {
        method: "POST",
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: JSON.stringify({
          message: { token: device.token, data, android: { priority: "high", ttl: "900s" } },
        }),
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (response.ok) return;
    if (response.status === 401) cached = undefined;
    const failure = await response.json().catch(() => ({})) as { error?: { details?: { errorCode?: string }[] } };
    if (failure.error?.details?.some((entry) => entry.errorCode === "UNREGISTERED")) {
      db.prepare("DELETE FROM slash_push_tokens WHERE user_id = ? AND device_id = ? AND token = ?")
        .run(userId, String(device.device_id), String(device.token));
      return;
    }
    throw new Error("FCM delivery failed");
  }));
}
