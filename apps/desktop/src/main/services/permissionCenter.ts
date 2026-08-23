import type { RideTemplate } from "@ride/contracts";

export type PermissionId =
  | "files.read"
  | "files.write"
  | "files.delete"
  | "terminal.run"
  | "browser.access"
  | "email.send"
  | "external.message"
  | "purchase"
  | "publish"
  | "deploy"
  | "github.read"
  | "github.write"
  | "github.pr"
  | "github.issues"
  | "system.exec";

export type PermissionDecision = "allow" | "deny" | "ask";

export interface PermissionRule {
  id: PermissionId;
  label: string;
  description: string;
  defaultDecision: PermissionDecision;
  category: "files" | "terminal" | "browser" | "external" | "destructive" | "github" | "system";
  destructive: boolean;
  externalAction: boolean;
  requiresExplicitConsent: boolean;
}

export const PERMISSION_RULES: PermissionRule[] = [
  {
    id: "files.read",
    label: "Read files",
    description: "Allow FROGDE to read project files",
    defaultDecision: "allow",
    category: "files",
    destructive: false,
    externalAction: false,
    requiresExplicitConsent: false,
  },
  {
    id: "files.write",
    label: "Write files",
    description: "Allow FROGDE to create and modify project files",
    defaultDecision: "allow",
    category: "files",
    destructive: false,
    externalAction: false,
    requiresExplicitConsent: false,
  },
  {
    id: "files.delete",
    label: "Delete files",
    description: "Allow FROGDE to delete project files",
    defaultDecision: "ask",
    category: "files",
    destructive: true,
    externalAction: false,
    requiresExplicitConsent: true,
  },
  {
    id: "terminal.run",
    label: "Run terminal commands",
    description: "Allow FROGDE to execute terminal commands",
    defaultDecision: "ask",
    category: "terminal",
    destructive: false,
    externalAction: false,
    requiresExplicitConsent: true,
  },
  {
    id: "browser.access",
    label: "Browser access",
    description: "Allow FROGDE to control the browser (Developer only)",
    defaultDecision: "ask",
    category: "browser",
    destructive: false,
    externalAction: true,
    requiresExplicitConsent: true,
  },
  {
    id: "email.send",
    label: "Send email",
    description: "Allow FROGDE to send emails on your behalf",
    defaultDecision: "ask",
    category: "external",
    destructive: false,
    externalAction: true,
    requiresExplicitConsent: true,
  },
  {
    id: "external.message",
    label: "Send external messages",
    description: "Allow FROGDE to send messages via external services (Slack, Discord, etc.)",
    defaultDecision: "ask",
    category: "external",
    destructive: false,
    externalAction: true,
    requiresExplicitConsent: true,
  },
  {
    id: "purchase",
    label: "Make purchases",
    description: "Allow FROGDE to make purchases (domains, services, etc.)",
    defaultDecision: "ask",
    category: "destructive",
    destructive: true,
    externalAction: true,
    requiresExplicitConsent: true,
  },
  {
    id: "publish",
    label: "Publish content",
    description: "Allow FROGDE to publish projects, templates, or content",
    defaultDecision: "ask",
    category: "external",
    destructive: false,
    externalAction: true,
    requiresExplicitConsent: true,
  },
  {
    id: "deploy",
    label: "Deploy applications",
    description: "Allow FROGDE to deploy applications to hosting providers",
    defaultDecision: "ask",
    category: "external",
    destructive: false,
    externalAction: true,
    requiresExplicitConsent: true,
  },
  {
    id: "github.read",
    label: "Read GitHub repositories",
    description: "Allow FROGDE to read GitHub repositories",
    defaultDecision: "allow",
    category: "github",
    destructive: false,
    externalAction: true,
    requiresExplicitConsent: false,
  },
  {
    id: "github.write",
    label: "Write to GitHub repositories",
    description: "Allow FROGDE to push commits, create branches",
    defaultDecision: "ask",
    category: "github",
    destructive: false,
    externalAction: true,
    requiresExplicitConsent: true,
  },
  {
    id: "github.pr",
    label: "Create pull requests",
    description: "Allow FROGDE to create and manage pull requests",
    defaultDecision: "ask",
    category: "github",
    destructive: false,
    externalAction: true,
    requiresExplicitConsent: true,
  },
  {
    id: "github.issues",
    label: "Manage GitHub issues",
    description: "Allow FROGDE to create, update, close issues",
    defaultDecision: "ask",
    category: "github",
    destructive: false,
    externalAction: true,
    requiresExplicitConsent: true,
  },
  {
    id: "system.exec",
    label: "Execute system commands",
    description: "Allow FROGDE to execute arbitrary system commands (Computer Agent)",
    defaultDecision: "deny",
    category: "system",
    destructive: true,
    externalAction: false,
    requiresExplicitConsent: true,
  },
];

export function getPermissionRules(): PermissionRule[] {
  return PERMISSION_RULES;
}

export function getPermissionRule(id: PermissionId): PermissionRule | undefined {
  return PERMISSION_RULES.find((r) => r.id === id);
}

export function getDefaultDecision(id: PermissionId): PermissionDecision {
  return getPermissionRule(id)?.defaultDecision ?? "ask";
}

export function getRulesByCategory(category: PermissionRule["category"]): PermissionRule[] {
  return PERMISSION_RULES.filter((r) => r.category === category);
}

export function getDestructiveRules(): PermissionRule[] {
  return PERMISSION_RULES.filter((r) => r.destructive);
}

export function getExternalActionRules(): PermissionRule[] {
  return PERMISSION_RULES.filter((r) => r.externalAction);
}

export type UserPermissionState = Record<PermissionId, PermissionDecision>;

const DEFAULT_PERMISSION_STATE: UserPermissionState = {
  "files.read": "allow",
  "files.write": "allow",
  "files.delete": "ask",
  "terminal.run": "ask",
  "browser.access": "ask",
  "email.send": "ask",
  "external.message": "ask",
  "purchase": "ask",
  "publish": "ask",
  "deploy": "ask",
  "github.read": "allow",
  "github.write": "ask",
  "github.pr": "ask",
  "github.issues": "ask",
  "system.exec": "deny",
};

export function getDefaultPermissionState(): UserPermissionState {
  return { ...DEFAULT_PERMISSION_STATE };
}

export function isAllowed(state: UserPermissionState, permission: PermissionId): boolean {
  const decision = state[permission] ?? "ask";
  return decision === "allow";
}

export function requiresConsent(state: UserPermissionState, permission: PermissionId): boolean {
  const decision = state[permission] ?? "ask";
  return decision === "ask";
}