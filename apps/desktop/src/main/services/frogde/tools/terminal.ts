import type { ToolDefinition, ToolContext, ToolResult } from "../agent/types";
import { toolRegistry } from "./registry";
import { exec } from "node:child_process";
import { promisify } from "node:util";
import { join } from "node:path";

export const execAsync = promisify(exec);

const activeProcesses = new Map<string, { process: ReturnType<typeof exec>; startTime: number; cwd: string }>();

const runTerminalTool: ToolDefinition = {
  name: "terminal.run",
  description: "Execute a terminal command in the project directory",
  schema: {
    type: "object",
    properties: {
      command: { type: "string", description: "Command to execute" },
      cwd: { type: "string", description: "Working directory (relative to project root)" },
      timeout: { type: "number", description: "Timeout in milliseconds (default: 60000)" },
      env: { type: "object", description: "Additional environment variables" },
    },
    required: ["command"],
  },
  category: "terminal",
  requiredPermissions: ["terminal.run"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { command: string; cwd?: string; timeout?: number; env?: Record<string, string> };
    const targetCwd = a.cwd ? join(context.projectRoot, a.cwd) : context.projectRoot;
    const timeout = a.timeout || 60000;

    try {
      const { stdout, stderr } = await execAsync(args.command, {
        cwd: targetCwd,
        timeout,
        maxBuffer: 10 * 1024 * 1024,
        env: { ...process.env, ...args.env },
      });
      return {
        callId: `call_${Date.now()}`,
        success: true,
        data: { stdout, stderr, code: 0 },
        durationMs: 0,
      };
    } catch (error: unknown) {
      const err = error as { stdout?: string; stderr?: string; code?: number; message?: string; killed?: boolean };
      return {
        callId: `call_${Date.now()}`,
        success: err.code === 0,
        data: {
          stdout: err.stdout || "",
          stderr: err.stderr || err.message || String(err),
          code: err.code ?? -1,
        },
        error: err.code !== 0 ? err.message : undefined,
        durationMs: 0,
      };
    }
  },
};

const readTerminalTool: ToolDefinition = {
  name: "terminal.read",
  description: "Read output from a running terminal process",
  schema: {
    type: "object",
    properties: {
      processId: { type: "string", description: "ID of the process to read" },
    },
    required: ["processId"],
  },
  category: "terminal",
  requiredPermissions: ["terminal.run"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { processId: string };
    const proc = activeProcesses.get(a.processId);
    if (!proc) {
      return {
        callId: `call_${Date.now()}`,
        success: false,
        error: "Process not found",
        durationMs: 0,
      };
    }
    return {
      callId: `call_${Date.now()}`,
      success: true,
      data: { processId: args.processId, running: true, uptime: Date.now() - proc.startTime },
      durationMs: 0,
    };
  },
};

const killTerminalTool: ToolDefinition = {
  name: "terminal.kill",
  description: "Kill a running terminal process",
  schema: {
    type: "object",
    properties: {
      processId: { type: "string", description: "ID of the process to kill" },
    },
    required: ["processId"],
  },
  category: "terminal",
  requiredPermissions: ["terminal.run"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { processId: string };
    const proc = activeProcesses.get(a.processId);
    if (!proc) {
      return {
        callId: `call_${Date.now()}`,
        success: false,
        error: "Process not found",
        durationMs: 0,
      };
    }
    proc.process.kill();
    activeProcesses.delete(args.processId);
    return {
      callId: `call_${Date.now()}`,
      success: true,
      data: { processId: args.processId, killed: true },
      durationMs: 0,
    };
  },
};

toolRegistry.register(runTerminalTool);
toolRegistry.register(readTerminalTool);
toolRegistry.register(killTerminalTool);