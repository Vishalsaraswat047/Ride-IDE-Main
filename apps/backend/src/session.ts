import { db, now, genId, type Row } from "./db.js";

/** Device registry entry. */
export interface Device {
  deviceId: string;
  adminId: string;
  name: string;
  firstSeenAt: number;
  lastSeenAt: number;
  trusted: boolean;
}

/** Session data. */
export interface Session {
  token: string;
  adminId: string;
  deviceId: string;
  deviceName: string;
  ip: string;
  userAgent: string;
  createdAt: number;
  lastSeenAt: number;
  expiresAt: number;
  revoked: boolean;
}

/** Register or update a device. */
export function registerDevice(adminId: string, deviceId: string, name: string): void {
  const existing = db.prepare("SELECT device_id FROM devices WHERE device_id = ?").get(deviceId) as any | undefined;
  const nowMs = Date.now();
  if (existing) {
    db.prepare("UPDATE devices SET last_seen_at = ?, name = ? WHERE device_id = ?").run(Date.now(), name, deviceId);
  } else {
    db.prepare("INSERT INTO devices (device_id, admin_id, name, first_seen_at, last_seen_at, trusted) VALUES (?, ?, ?, ?, ?, 0)")
      .run(deviceId, adminId, name, Date.now(), Date.now());
  }
}

/** Create a new session for an admin. */
export function createSession(adminId: string, ip: string, userAgent: string, deviceName?: string): { token: string; deviceId: string } {
  const deviceId = genId("dev");
  const token = genId("ses");
  const nowMs = Date.now();
  const expiresAt = Date.now() + 30 * 24 * 60 * 60 * 1000; // 30 days

  db.prepare(`
    INSERT INTO admin_sessions (token, admin_id, device_id, device_name, ip, user_agent, created_at, last_seen_at, expires_at, revoked)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
  `).run(token, adminId, deviceId, deviceName || parseDeviceName(userAgent), ip, userAgent, now(), now(), now() + 30 * 24 * 60 * 60 * 1000, 0);

  // Register device
  registerDevice(adminId, deviceId, parseDeviceName(userAgent));

  return { token, deviceId };
}

/** Validate and update session last_seen. Returns session info or null if invalid. */
export function validateSession(token: string): { adminId: string; deviceId: string; role: string } | null {
  const session = db.prepare("SELECT * FROM admin_sessions WHERE token = ? AND revoked = 0 AND expires_at > ?").get(token, Date.now()) as any | undefined;
  if (!session) return null;

  // Update last seen
  db.prepare("UPDATE admin_sessions SET last_seen_at = ? WHERE token = ?").run(Date.now(), session.token);

  return { adminId: String(session.admin_id), deviceId: String(session.device_id), role: String(session.role) };
}

/** Revoke a specific session. */
export function revokeSession(token: string): boolean {
  const session = db.prepare("SELECT * FROM admin_sessions WHERE token = ?").get(token) as any | undefined;
  if (!session) return false;
  db.prepare("UPDATE admin_sessions SET revoked = 1 WHERE token = ?").run(token);
  return true;
}

/** Revoke all sessions for an admin (single-session enforcement). */
export function revokeAllSessionsForAdmin(adminId: string, exceptToken?: string): number {
  if (exceptToken) {
    return Number(db.prepare("UPDATE admin_sessions SET revoked = 1 WHERE admin_id = ? AND token != ?").run(adminId).changes);
  }
  return Number(db.prepare("UPDATE admin_sessions SET revoked = 1 WHERE admin_id = ?").run(adminId).changes);
}

/** Get all active sessions for an admin. */
export function listSessions(adminId: string): Array<{ token: string; deviceId: string; deviceName: string; ip: string; userAgent: string; createdAt: number; lastSeenAt: number; expiresAt: number }> {
  return (db.prepare("SELECT token, device_id as deviceId, device_name as deviceName, ip, user_agent as userAgent, created_at as createdAt, last_seen_at as lastSeenAt, expires_at as expiresAt FROM admin_sessions WHERE admin_id = ? AND revoked = 0 AND expires_at > ? ORDER BY last_seen_at DESC").all(Date.now()) as any[]);
}

/** Revoke all other sessions for single-session enforcement. */
export function enforceSingleSession(adminId: string, currentToken: string): number {
  return Number(db.prepare("UPDATE admin_sessions SET revoked = 1 WHERE admin_id = ? AND token != ? AND revoked = 0").run(adminId, currentToken).changes);
}

/** Get device info. */
export function getDevice(deviceId: string): { deviceId: string; adminId: string; name: string; firstSeenAt: number; lastSeenAt: number; trusted: boolean } | null {
  return db.prepare("SELECT device_id as deviceId, admin_id as adminId, name, first_seen_at as firstSeenAt, last_seen_at as lastSeenAt, trusted FROM devices WHERE device_id = ?").get(deviceId) as any | null;
}

/** List all devices for an admin. */
export function listDevices(adminId: string): Array<{ deviceId: string; name: string; firstSeenAt: number; lastSeenAt: number; trusted: boolean }> {
  return (db.prepare("SELECT device_id as deviceId, name, first_seen_at as firstSeenAt, last_seen_at as lastSeenAt, trusted FROM devices WHERE admin_id = ? ORDER BY last_seen_at DESC").all(adminId) as any[]);
}

/** Trust a device (allow without re-auth). */
export function trustDevice(deviceId: string, trusted: boolean): boolean {
  const result = db.prepare("UPDATE devices SET trusted = ? WHERE device_id = ?").run(trusted ? 1 : 0, deviceId);
  return result.changes > 0;
}

function parseDeviceName(userAgent: string): string {
  if (userAgent.includes("Electron")) return "RIDE Desktop";
  if (userAgent.includes("Chrome")) return "Chrome";
  if (userAgent.includes("Firefox")) return "Firefox";
  if (userAgent.includes("Safari")) return "Safari";
  if (userAgent.includes("Edge")) return "Edge";
  return "Unknown Device";
}