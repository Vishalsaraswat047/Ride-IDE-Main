import { db, now, genId, type Row } from "./db.js";

function toNumber(val: unknown): number {
  return typeof val === "bigint" ? Number(val) : Number(val);
}

/** Permission represents a specific action on a resource. */
export type Permission =
  | "users:read" | "users:write" | "users:delete"
  | "orders:read" | "orders:write" | "orders:refund"
  | "products:read" | "products:write"
  | "templates:read" | "templates:write" | "templates:moderate"
  | "plugins:read" | "plugins:write" | "plugins:moderate"
  | "payouts:read" | "payouts:write" | "payouts:approve"
  | "deployments:read" | "deployments:write"
  | "settings:read" | "settings:write"
  | "analytics:read"
  | "audit:read"
  | "admin:manage" | "admin:view"
  | "super:*";

/** Role defines a set of permissions. */
export type Role = "super_admin" | "finance_admin" | "support_admin" | "security_admin" | "analytics_admin" | "content_admin";

/** Role -> Permissions mapping */
export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  super_admin: ["super:*"],
  finance_admin: [
    "orders:read", "orders:write", "orders:refund",
    "payouts:read", "payouts:write", "payouts:approve",
    "analytics:read", "audit:read",
  ],
  support_admin: [
    "users:read", "users:write",
    "orders:read", "orders:refund",
    "audit:read",
  ],
  security_admin: [
    "users:read", "users:write", "users:delete",
    "audit:read",
    "settings:read", "settings:write",
  ],
  analytics_admin: [
    "analytics:read",
    "orders:read", "users:read",
  ],
  content_admin: [
    "templates:read", "templates:write", "templates:moderate",
    "plugins:read", "plugins:write", "plugins:moderate",
    "audit:read",
  ],
};

/** Check if a role has a specific permission (supports wildcards). */
export function roleHasPermission(role: Role, permission: Permission): boolean {
  const perms = ROLE_PERMISSIONS[role];
  if (!perms) return false;
  for (const p of perms) {
    if (p === "super:*") return true;
    if (p.endsWith("*") && permission.startsWith(p.slice(0, -1))) return true;
    if (p === permission) return true;
  }
  return false;
}

/** Check if a user role has permission. */
export function hasPermission(userRole: string, permission: Permission): boolean {
  return roleHasPermission(userRole as Role, permission);
}

/** Admin session with device tracking. */
export interface AdminSession {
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

/** Device registry entry. */
export interface Device {
  deviceId: string;
  adminId: string;
  name: string;
  firstSeenAt: number;
  lastSeenAt: number;
  trusted: boolean;
}

/** Create a new admin session with device tracking. */
export function createAdminSession(
  adminId: string,
  ip: string,
  userAgent: string,
  deviceName?: string
): { token: string; deviceId: string } {
  const deviceId = genId("dev");
  const token = genId("ses");
  const nowMs = Date.now();
  const expiresAt = Date.now() + 30 * 24 * 60 * 60 * 1000; // 30 days

  db.prepare(`
    INSERT INTO admin_sessions (token, admin_id, device_id, device_name, ip, user_agent, created_at, last_seen_at, expires_at, revoked)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
  `).run(token, adminId, deviceId, deviceName || parseDeviceName(userAgent), ip, userAgent, Date.now(), Date.now(), Date.now() + 30 * 24 * 60 * 60 * 1000, 0);

  // Register device
  registerDevice(adminId, deviceId, parseDeviceName(userAgent));

  return { token, deviceId };
}

/** Register or update a device. */
export function registerDevice(adminId: string, deviceId: string, name: string): void {
  const existing = db.prepare("SELECT device_id FROM devices WHERE device_id = ?").get(deviceId) as Row | undefined;
  const nowMs = Date.now();
  if (existing) {
    db.prepare("UPDATE devices SET last_seen_at = ?, name = ? WHERE device_id = ?").run(Date.now(), name, deviceId);
  } else {
    db.prepare("INSERT INTO devices (device_id, admin_id, name, first_seen_at, last_seen_at, trusted) VALUES (?, ?, ?, ?, ?, 0)")
      .run(deviceId, adminId, name, Date.now(), Date.now());
  }
}

/** Validate and update admin session. Returns session info or null if invalid. */
export function validateAdminSession(token: string, ip?: string): { adminId: string; deviceId: string; role: string } | null {
  const session = db.prepare("SELECT * FROM admin_sessions WHERE token = ? AND revoked = 0 AND expires_at > ?").get(token, Date.now()) as Record<string, unknown> | undefined;
  if (!session) return null;

  // Update last seen
  db.prepare("UPDATE admin_sessions SET last_seen_at = ? WHERE token = ?").run(Date.now(), String(session.token));

  // Get admin role
  const admin = db.prepare("SELECT role FROM admins WHERE id = ?").get(String(session.admin_id)) as Record<string, unknown> | undefined;
  if (!admin) return null;

  return { adminId: String(session.admin_id), deviceId: String(session.device_id), role: String(session.role) };
}

/** Revoke a specific session. */
export function revokeSession(token: string, revokerId: string): boolean {
  const session = db.prepare("SELECT * FROM admin_sessions WHERE token = ?").get(token) as Record<string, unknown> | undefined;
  if (!session) return false;
  db.prepare("UPDATE admin_sessions SET revoked = 1 WHERE token = ?").run(token);
  return true;
}

/** Revoke all sessions for an admin (single-session enforcement). */
export function revokeAllSessionsForAdmin(adminId: string, exceptToken?: string): number {
  if (exceptToken) {
    return Number(db.prepare("UPDATE admin_sessions SET revoked = 1 WHERE admin_id = ? AND token != ?").run(adminId, exceptToken).changes);
  }
  return Number(db.prepare("UPDATE admin_sessions SET revoked = 1 WHERE admin_id = ?").run(adminId).changes);
}

/** Get all active sessions for an admin. */
export function listAdminSessions(adminId: string): Array<{ token: string; deviceId: string; deviceName: string; ip: string; userAgent: string; createdAt: number; lastSeenAt: number; expiresAt: number }> {
  const rows = db.prepare("SELECT token, device_id as deviceId, device_name as deviceName, ip, user_agent as userAgent, created_at as createdAt, last_seen_at as lastSeenAt, expires_at as expiresAt FROM admin_sessions WHERE admin_id = ? AND revoked = 0 AND expires_at > ? ORDER BY last_seen_at DESC").all(adminId, Date.now()) as Array<{ token: string; deviceId: string; deviceName: string; ip: string; userAgent: string; createdAt: number; lastSeenAt: number; expiresAt: number }>;
  return rows;
}

/** Check if user has required permission. */
export function requirePermission(userRole: string, permission: Permission): boolean {
  return hasPermission(userRole, permission);
}

/** Authorization middleware factory. */
export function requireAuth(permission?: Permission) {
  return async (req: any, reply: any) => {
    // This will be called after auth hook sets req.auth/req.user
    // For admin panel, we check admin sessions
    const auth = req.headers.authorization;
    if (!auth?.startsWith("Bearer ")) {
      return { error: "Not authenticated" };
    }
    const token = auth.slice(7);
    const session = validateAdminSession(token);
    if (!session) {
      return { error: "Invalid or expired session" };
    }
    if (permission && !hasPermission(session.role, permission)) {
      return { error: "Insufficient permissions" };
    }
    return { adminId: session.adminId, deviceId: session.deviceId, role: session.role };
  };
}

/** Middleware to require specific permission for admin endpoints. */
export function requireAdminPermission(permission: Permission) {
  return async (req: any, reply: any) => {
    const auth = req.headers.authorization;
    if (!auth?.startsWith("Bearer ")) {
      return reply.code(401).send({ error: "Not authenticated" });
    }
    const token = auth.slice(7);
    const session = validateAdminSession(token);
    if (!session) {
      return reply.code(401).send({ error: "Invalid or expired session" });
    }
    if (!hasPermission(session.role, permission)) {
      return reply.code(403).send({ error: "Insufficient permissions" });
    }
    return { adminId: session.adminId, deviceId: session.deviceId, role: session.role };
  };
}

/** Revoke all other sessions when a new login occurs (single-session enforcement). */
export function enforceSingleSession(adminId: string, currentToken: string): number {
  return Number(db.prepare("UPDATE admin_sessions SET revoked = 1 WHERE admin_id = ? AND token != ? AND revoked = 0").run(adminId, currentToken).changes);
}

function parseDeviceName(userAgent: string): string {
  if (userAgent.includes("Electron")) return "RIDE Desktop";
  if (userAgent.includes("Chrome")) return "Chrome";
  if (userAgent.includes("Firefox")) return "Firefox";
  if (userAgent.includes("Safari")) return "Safari";
  if (userAgent.includes("Edge")) return "Edge";
  return "Unknown Device";
}

export function audit(adminId: string | null, action: string, detail: string, ip: string = "unknown"): void {
  db.prepare("INSERT INTO audit_log (user_id, action, detail, ip, created_at) VALUES (?, ?, ?, ?, ?)").run(
    adminId ?? "system", "admin." + action, detail, "master", Date.now()
  );
}