import type { ToolDefinition, ToolContext, ToolResult } from "../agent/types";
import { toolRegistry } from "./registry";

const execTool: ToolDefinition = {
  name: "system.exec",
  description: "Execute a system command with full shell access",
  schema: {
    type: "object",
    properties: {
      command: { type: "string", description: "Command to execute" },
      args: { type: "array", items: { type: "string" }, description: "Command arguments" },
      cwd: { type: "string", description: "Working directory" },
      timeout: { type: "number", description: "Timeout in ms" },
      shell: { type: "boolean" },
    },
    required: ["command"],
  },
  category: "system",
  requiredPermissions: ["system.exec"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { command: string; args?: string[]; cwd?: string; timeout?: number; shell?: boolean };
    const { spawn } = await import("node:child_process");
    const cwd = a.cwd || context.projectRoot;
    const timeout = a.timeout || 60000;

    return new Promise((resolve) => {
      const child = spawn(a.command, a.args || [], {
        cwd: a.cwd || context.projectRoot,
        shell: a.shell ?? true,
        timeout,
        stdio: ["pipe", "pipe", "pipe"],
      });

      let stdout = "";
      let stderr = "";

      child.stdout?.on("data", (data) => { stdout += data.toString(); });
      child.stderr?.on("data", (data) => { stderr += data.toString(); });

      child.on("close", (code) => {
        resolve({
          callId: `call_${Date.now()}`,
          success: code === 0,
          data: { stdout, stderr, code: code ?? -1 },
          error: code !== 0 ? `Process exited with code ${code}` : undefined,
          durationMs: 0,
        });
      });

      child.on("error", (err) => {
        resolve({
          callId: `call_${Date.now()}`,
          success: false,
          error: err.message,
          durationMs: 0,
        });
      });

      setTimeout(() => {
        if (!child.killed) {
          child.kill("SIGKILL");
          resolve({
            callId: `call_${Date.now()}`,
            success: false,
            error: "Process timed out",
            durationMs: 0,
          });
        }
      }, a.timeout || 60000);
    });
  },
};

const openAppTool: ToolDefinition = {
  name: "system.openApp",
  description: "Open an application",
  schema: {
    type: "object",
    properties: {
      app: { type: "string", description: "Application name or path" },
      args: { type: "array", items: { type: "string" }, description: "Application arguments" },
    },
    required: ["app"],
  },
  category: "system",
  requiredPermissions: ["system.exec"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { app: string; args?: string[] };
    const { spawn } = await import("node:child_process");
    try {
      const child = spawn(a.app, a.args || [], { detached: true, stdio: "ignore" });
      child.unref();
      return { callId: `call_${Date.now()}`, success: true, data: { opened: true, app: a.app }, durationMs: 0 };
    } catch (error) {
      return { callId: `call_${Date.now()}`, success: false, error: error instanceof Error ? error.message : String(error), durationMs: 0 };
    }
  },
};

const switchAppTool: ToolDefinition = {
  name: "system.switchApp",
  description: "Switch to an application",
  schema: {
    type: "object",
    properties: {
      app: { type: "string", description: "Application name or window title" },
    },
    required: ["app"],
  },
  category: "system",
  requiredPermissions: ["system.exec"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { app: string };
    return { callId: `call_${Date.now()}`, success: false, error: "Platform-specific implementation required", durationMs: 0 };
  },
};

const clickTool: ToolDefinition = {
  name: "system.click",
  description: "Click at screen coordinates",
  schema: {
    type: "object",
    properties: {
      x: { type: "number", description: "X coordinate" },
      y: { type: "number", description: "Y coordinate" },
      button: { type: "string", enum: ["left", "right", "middle"] },
      count: { type: "number" },
    },
    required: ["x", "y"],
  },
  category: "system",
  requiredPermissions: ["system.exec"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { x: number; y: number; button?: string; count?: number };
    return { callId: `call_${Date.now()}`, success: false, error: "Platform-specific implementation required (requires native module)", durationMs: 0 };
  },
};

const typeTool: ToolDefinition = {
  name: "system.type",
  description: "Type text at system level",
  schema: {
    type: "object",
    properties: {
      text: { type: "string", description: "Text to type" },
      delay: { type: "number" },
    },
    required: ["text"],
  },
  category: "system",
  requiredPermissions: ["system.exec"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { text: string; delay?: number };
    return { callId: `call_${Date.now()}`, success: false, error: "Platform-specific implementation required (requires native module)", durationMs: 0 };
  },
};

const scrollTool: ToolDefinition = {
  name: "system.scroll",
  description: "Scroll at system level",
  schema: {
    type: "object",
    properties: {
      direction: { type: "string", enum: ["up", "down", "left", "right"] },
      amount: { type: "number" },
    },
    required: ["direction"],
  },
  category: "system",
  requiredPermissions: ["system.exec"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { direction: string; amount?: number };
    return { callId: `call_${Date.now()}`, success: false, error: "Platform-specific implementation required (requires native module)", durationMs: 0 };
  },
};

const keypressTool: ToolDefinition = {
  name: "system.keypress",
  description: "Press a keyboard key or combination",
  schema: {
    type: "object",
    properties: {
      key: { type: "string", description: "Key to press (e.g., 'Enter', 'Ctrl+C', 'Alt+Tab')" },
      modifiers: { type: "array", items: { type: "string", enum: ["ctrl", "alt", "shift", "meta"] } },
    },
    required: ["key"],
  },
  category: "system",
  requiredPermissions: ["system.exec"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { key: string; modifiers?: string[] };
    return { callId: `call_${Date.now()}`, success: false, error: "Platform-specific implementation required (requires native module)", durationMs: 0 };
  },
};

const screenshotTool: ToolDefinition = {
  name: "system.screenshot",
  description: "Take a system screenshot",
  schema: {
    type: "object",
    properties: {
      path: { type: "string", description: "Path to save screenshot" },
      region: {
        type: "object",
        properties: {
          x: { type: "number" },
          y: { type: "number" },
          width: { type: "number" },
          height: { type: "number" },
        },
      },
    },
    required: [],
  },
  category: "system",
  requiredPermissions: ["system.exec"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { path?: string; region?: { x: number; y: number; width: number; height: number } };
    return { callId: `call_${Date.now()}`, success: false, error: "Platform-specific implementation required (requires native module)", durationMs: 0 };
  },
};

const accessibilityTreeTool: ToolDefinition = {
  name: "system.accessibilityTree",
  description: "Get the accessibility tree for the current application",
  schema: {
    type: "object",
    properties: {
      app: { type: "string", description: "Application name or bundle ID" },
      depth: { type: "number" },
    },
    required: [],
  },
  category: "system",
  requiredPermissions: ["system.exec"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { app?: string; depth?: number };
    return { callId: `call_${Date.now()}`, success: false, error: "Platform-specific implementation required (requires native module)", durationMs: 0 };
  },
};

toolRegistry.register(execTool);
toolRegistry.register(openAppTool);
toolRegistry.register(switchAppTool);
toolRegistry.register(clickTool);
toolRegistry.register(typeTool);
toolRegistry.register(scrollTool);
toolRegistry.register(keypressTool);
toolRegistry.register(screenshotTool);
toolRegistry.register(accessibilityTreeTool);