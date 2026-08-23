import type { ToolDefinition, ToolContext, ToolResult } from "../agent/types";
import { toolRegistry } from "./registry";
import { execAsync } from "./terminal";

const buildTool: ToolDefinition = {
  name: "deploy.build",
  description: "Build a project for deployment",
  schema: {
    type: "object",
    properties: {
      projectRoot: { type: "string", description: "Project root directory (relative to context)" },
      buildCommand: { type: "string", description: "Build command to run" },
      env: { type: "object", description: "Build environment variables" },
    },
    required: ["buildCommand"],
  },
  category: "deploy",
  requiredPermissions: ["deploy"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { projectRoot?: string; buildCommand: string; env?: Record<string, string> };
    try {
      const targetRoot = a.projectRoot ? require("node:path").join(context.projectRoot, a.projectRoot) : context.projectRoot;
      const { stdout, stderr } = await execAsync(a.buildCommand, {
        cwd: targetRoot,
        timeout: 300000,
        maxBuffer: 50 * 1024 * 1024,
        env: { ...process.env, ...a.env },
      });
      return {
        callId: `call_${Date.now()}`,
        success: true,
        data: { stdout, stderr, built: true },
        durationMs: 0,
      };
    } catch (error: unknown) {
      const err = error as { stdout?: string; stderr?: string; code?: number; message?: string };
      return {
        callId: `call_${Date.now()}`,
        success: err.code === 0,
        data: { stdout: err.stdout || "", stderr: err.stderr || err.message || String(err), code: err.code ?? -1 },
        error: err.code !== 0 ? err.message : undefined,
        durationMs: 0,
      };
    }
  },
};

const deployTool: ToolDefinition = {
  name: "deploy.deploy",
  description: "Deploy a built project to a hosting provider",
  schema: {
    type: "object",
    properties: {
      provider: { type: "string", description: "Deployment provider", enum: ["hostinger", "vercel", "netlify", "aws", "gcp", "azure", "custom"] },
      projectRoot: { type: "string", description: "Project root directory" },
      config: { type: "object", description: "Deployment configuration" },
    },
    required: ["provider"],
  },
  category: "deploy",
  requiredPermissions: ["deploy"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { provider: string; projectRoot?: string; config?: Record<string, unknown> };
    try {
      const targetRoot = a.projectRoot ? require("node:path").join(context.projectRoot, a.projectRoot) : context.projectRoot;

      if (a.provider === "hostinger") {
        const { stdout } = await execAsync(`npx @hostinger/deploy --project ${a.config?.projectId || "."}`, {
          cwd: context.projectRoot,
          timeout: 300000,
        });
        return {
          callId: `call_${Date.now()}`,
          success: true,
          data: { deployed: true, provider: "hostinger", output: stdout },
          durationMs: 0,
        };
      }

      return {
        callId: `call_${Date.now()}`,
        success: false,
        error: `Provider ${a.provider} not yet implemented`,
        durationMs: 0,
      };
    } catch (error) {
      return {
        callId: `call_${Date.now()}`,
        success: false,
        error: error instanceof Error ? error.message : String(error),
        durationMs: 0,
      };
    }
  },
};

const statusTool: ToolDefinition = {
  name: "deploy.status",
  description: "Check deployment status",
  schema: {
    type: "object",
    properties: {
      provider: { type: "string", description: "Deployment provider" },
      deploymentId: { type: "string", description: "Deployment ID" },
    },
    required: ["provider", "deploymentId"],
  },
  category: "deploy",
  requiredPermissions: ["deploy"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { provider: string; deploymentId: string };
    return {
      callId: `call_${Date.now()}`,
      success: false,
      error: "Not yet implemented",
      durationMs: 0,
    };
  },
};

const logsTool: ToolDefinition = {
  name: "deploy.logs",
  description: "Get deployment logs",
  schema: {
    type: "object",
    properties: {
      provider: { type: "string", description: "Deployment provider" },
      deploymentId: { type: "string", description: "Deployment ID" },
      lines: { type: "number", description: "Number of lines to fetch" },
    },
    required: ["provider", "deploymentId"],
  },
  category: "deploy",
  requiredPermissions: ["deploy"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { provider: string; deploymentId: string; lines?: number };
    return {
      callId: `call_${Date.now()}`,
      success: false,
      error: "Not yet implemented",
      durationMs: 0,
    };
  },
};

toolRegistry.register(buildTool);
toolRegistry.register(deployTool);
toolRegistry.register(statusTool);
toolRegistry.register(logsTool);