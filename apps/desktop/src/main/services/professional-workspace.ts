import type { RideSettings } from "@ride/contracts";

/** Custom workspace rule. */
export interface CustomRule {
  id: string;
  name: string;
  type: "coding" | "formatting" | "agent" | "workflow" | "template" | "skill";
  /** Language/framework this rule applies to (empty = all). */
  language?: string;
  /** Rule body / instruction. */
  instruction: string;
  /** When true, this rule is enabled. */
  enabled: boolean;
  /** Priority - higher priority rules apply first. */
  priority: number;
  /** Created by the user. */
  createdBy: string;
  createdAt: number;
  updatedAt: number;
}

/** Workspace configuration for a project. */
export interface WorkspaceConfig {
  id: string;
  name: string;
  projectRoot: string;
  rules: CustomRule[];
  shortcuts: Record<string, string>; // shortcut -> command mapping
  agentInstructions?: string; // Custom instructions for the agent
  coding conventions?: string[]; // Coding conventions for the project
  template?: string; // Default template for new files
  colorScheme?: "ride-dark" | "ride-light" | "custom";
  fontSize?: number;
  fontFamily?: string;
}

/** Multiple workspace support. */
export type WorkspaceId = "default" | string;

/** Professional Workspace manager. */
export class ProfessionalWorkspace {
  private workspaces: Map<WorkspaceId, WorkspaceConfig> = new Map();
  private currentWorkspace: WorkspaceId = "default";

  /** Get the current workspace config. */
  getCurrent(): WorkspaceConfig | null {
    return this.workspaces.get(this.currentWorkspace) ?? null;
  }

  /** Set the current workspace. */
  setCurrent(workspaceId: WorkspaceId): WorkspaceConfig | null {
    const workspace = this.workspaces.get(workspaceId);
    if (workspace) {
      this.currentWorkspace = workspaceId;
    }
    return workspace ?? null;
  }

  /** Get a workspace by ID. */
  getWorkspace(workspaceId: WorkspaceId): WorkspaceConfig | null {
    return this.workspaces.get(workspaceId) ?? null;
  }

  /** Create a new workspace. */
  createWorkspace(name: string, projectRoot: string, userId: string): WorkspaceConfig {
    const workspace: WorkspaceConfig = {
      id: workspaceIdGenerator(),
      name,
      projectRoot,
      rules: [],
      shortcuts: {},
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    this.workspaces.set(workspace.id, workspace);
    this.currentWorkspace = workspace.id;
    return workspace;
  }

  /** Update workspace rules. */
  updateRules(workspaceId: WorkspaceId, rules: CustomRule[]): WorkspaceConfig | null {
    const workspace = this.workspaces.get(workspaceId);
    if (!workspace) return null;

    workspace.rules = rules;
    workspace.updatedAt = Date.now();
    return workspace;
  }

  /** Add a custom rule. */
  addRule(workspaceId: WorkspaceId, rule: CustomRule): WorkspaceConfig | null {
    const workspace = this.workspaces.get(workspaceId);
    if (!workspace) return null;

    workspace.rules.push(rule);
    workspace.updatedAt = Date.now();
    // Sort by priority (highest first)
    workspace.rules.sort((a, b) => b.priority - a.priority);
    return workspace;
  }

  /** Get rules filtered by language. */
  getRulesByLanguage(workspaceId: WorkspaceId, language?: string): CustomRule[] {
    const workspace = this.workspaces.get(workspaceId);
    if (!workspace) return [];

    if (language) {
      return workspace.rules.filter((rule) => rule.language === language || rule.language === "");
    }
    return workspace.rules;
  }

  /** Execute a shortcut. */
  executeShortcut(workspaceId: WorkspaceId, shortcut: string): string | null {
    const workspace = this.workspaces.get(workspaceId);
    if (!workspace) return null;

    const command = workspace.shortcuts[shortcut];
    if (command) return command;

    // Try default shortcuts
    return this.executeShortcut("default", shortcut) ?? null;
  }

  /** Set a shortcut. */
  setShortcut(workspaceId: WorkspaceId, shortcut: string, command: string): WorkspaceConfig | null {
    const workspace = this.workspaces.get(workspaceId);
    if (!workspace) return null;

    workspace.shortcuts[shortcut] = command;
    workspace.updatedAt = Date.now();
    return workspace;
  }

  /** Update workspace config. */
  updateConfig(workspaceId: WorkspaceId, config: Partial<WorkspaceConfig>): WorkspaceConfig | null {
    const workspace = this.workspaces.get(workspaceId);
    if (!workspace) return null;

    const updated = { ...workspace, ...config, updatedAt: Date.now() };
    this.workspaces.set(workspaceId, updated);
    return updated;
  }

  /** List all workspaces. */
  listWorkspaces(): WorkspaceConfig[] {
    return Array.from(this.workspaces.values());
  }
}

/** Generate a unique workspace ID. */
function workspaceIdGenerator(): string {
  return `ws_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

/** Apply custom rules to a prompt/context. */
export function applyCustomRules(
  prompt: string,
  rules: CustomRule[],
  language?: string
): string {
  const applicableRules = rules.filter((rule) => rule.language === language || rule.language === "");

  const instructionLines: string[] = [];
  for (const rule of applicableRules) {
    if (rule.enabled) {
      instructionLines.push(`Rule: ${rule.instruction}`);
    }
  }

  if (instructionLines.length > 0) {
    return `Custom workspace rules:\n${instructionLines.join("\n")}\n\n${prompt}`;
  }

  return prompt;
}

export function createProfessionalWorkspace(): ProfessionalWorkspace {
  return new ProfessionalWorkspace();
}