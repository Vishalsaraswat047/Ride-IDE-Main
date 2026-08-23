import type { ToolDefinition, ToolContext, ToolResult } from "../agent/types";
import { toolRegistry } from "./registry";
import { readFile, writeFile, unlink, readdir, stat } from "node:fs/promises";
import { join, relative, basename } from "node:path";

const isWithinProject = (projectRoot: string, targetPath: string): boolean => {
  const resolvedRoot = require("node:path").resolve(projectRoot);
  const resolvedTarget = require("node:path").resolve(targetPath);
  return resolvedTarget.startsWith(resolvedRoot + require("node:path").sep) || resolvedTarget === resolvedRoot;
};

const readFileTool: ToolDefinition = {
  name: "files.read",
  description: "Read the contents of a file in the project",
  schema: {
    type: "object",
    properties: {
      path: { type: "string", description: "Relative path to the file from project root" },
      encoding: { type: "string", description: "File encoding", enum: ["utf-8", "base64"] },
    },
    required: ["path"],
  },
  category: "files",
  requiredPermissions: ["files.read"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { path: string; encoding?: "utf-8" | "base64" };
    const targetPath = join(context.projectRoot, a.path);
    if (!isWithinProject(context.projectRoot, targetPath)) {
      return { callId: `call_${Date.now()}`, success: false, error: "Path outside project root", durationMs: 0 };
    }
    try {
      const encoding = args.encoding === "base64" ? "base64" : "utf-8";
      const content = await readFile(targetPath, encoding);
      return {
        callId: `call_${Date.now()}`,
        success: true,
        data: { content, path: args.path },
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

const writeFileTool: ToolDefinition = {
  name: "files.write",
  description: "Write content to a file in the project (creates directories if needed)",
  schema: {
    type: "object",
    properties: {
      path: { type: "string", description: "Relative path to the file from project root" },
      content: { type: "string", description: "Content to write" },
      encoding: { type: "string", description: "Content encoding", enum: ["utf-8", "base64"] },
    },
    required: ["path", "content"],
  },
  category: "files",
  requiredPermissions: ["files.write"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { path: string; content: string; encoding?: "utf-8" | "base64" };
    const targetPath = join(context.projectRoot, a.path);
    if (!isWithinProject(context.projectRoot, targetPath)) {
      return { callId: `call_${Date.now()}`, success: false, error: "Path outside project root", durationMs: 0 };
    }
    try {
      const { mkdir } = await import("node:fs/promises");
      const { dirname } = await import("node:path");
      await mkdir(dirname(targetPath), { recursive: true });
      const encoding = args.encoding === "base64" ? "base64" : "utf-8";
      await writeFile(targetPath, args.content, encoding);
      return {
        callId: `call_${Date.now()}`,
        success: true,
        data: { path: args.path, written: true },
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

const deleteFileTool: ToolDefinition = {
  name: "files.delete",
  description: "Delete a file or directory from the project",
  schema: {
    type: "object",
    properties: {
      path: { type: "string", description: "Relative path to the file or directory from project root" },
      recursive: { type: "boolean", description: "Delete recursively if directory" },
    },
    required: ["path"],
  },
  category: "files",
  requiredPermissions: ["files.delete"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { path: string; recursive?: boolean };
    const targetPath = join(context.projectRoot, a.path);
    if (!isWithinProject(context.projectRoot, targetPath)) {
      return { callId: `call_${Date.now()}`, success: false, error: "Path outside project root", durationMs: 0 };
    }
    try {
      const statResult = await stat(targetPath);
      if (statResult.isDirectory()) {
        if (!args.recursive) {
          return { callId: `call_${Date.now()}`, success: false, error: "Directory not empty, use recursive: true", durationMs: 0 };
        }
        const { rm } = await import("node:fs/promises");
        await rm(targetPath, { recursive: true, force: true });
      } else {
        await unlink(targetPath);
      }
      return {
        callId: `call_${Date.now()}`,
        success: true,
        data: { path: args.path, deleted: true },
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

const listFilesTool: ToolDefinition = {
  name: "files.list",
  description: "List files in a directory",
  schema: {
    type: "object",
    properties: {
      path: { type: "string", description: "Relative path to directory from project root (default: root)" },
      recursive: { type: "boolean", description: "List recursively" },
      includeDirs: { type: "boolean", description: "Include directories in results" },
    },
    required: [],
  },
  category: "files",
  requiredPermissions: ["files.read"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { path?: string; recursive?: boolean; includeDirs?: boolean };
    const targetPath = a.path ? join(context.projectRoot, a.path) : context.projectRoot;
    if (!isWithinProject(context.projectRoot, targetPath)) {
      return { callId: `call_${Date.now()}`, success: false, error: "Path outside project root", durationMs: 0 };
    }
    try {
      const files: string[] = [];
      const scan = async (dir: string, prefix = "") => {
        const entries = await readdir(dir, { withFileTypes: true });
        for (const entry of entries) {
          const fullPath = join(dir, entry.name);
          const relPath = relative(context.projectRoot, fullPath);
          if (entry.isDirectory()) {
            if (args.includeDirs) files.push(relPath + "/");
            if (args.recursive) await scan(fullPath, prefix + "  ");
          } else {
            files.push(relPath);
          }
        }
      };
      await scan(targetPath);
      return {
        callId: `call_${Date.now()}`,
        success: true,
        data: { files, count: files.length },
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

const searchFilesTool: ToolDefinition = {
  name: "files.search",
  description: "Search for files matching a pattern",
  schema: {
    type: "object",
    properties: {
      pattern: { type: "string", description: "Glob pattern to match (e.g., **/*.ts, src/**/*.test.ts)" },
      path: { type: "string", description: "Base directory to search from (default: project root)" },
    },
    required: ["pattern"],
  },
  category: "files",
  requiredPermissions: ["files.read"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { pattern: string; path?: string };
    const targetPath = a.path ? join(context.projectRoot, a.path) : context.projectRoot;
    if (!isWithinProject(context.projectRoot, targetPath)) {
      return { callId: `call_${Date.now()}`, success: false, error: "Path outside project root", durationMs: 0 };
    }
    try {
      const { glob } = await import("glob");
      const matches = await glob(args.pattern, { cwd: targetPath, nodir: true, absolute: false });
      const fullMatches = matches.map((m) => relative(context.projectRoot, join(targetPath, m)));
      return {
        callId: `call_${Date.now()}`,
        success: true,
        data: { matches: fullMatches, count: fullMatches.length },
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

toolRegistry.register(readFileTool);
toolRegistry.register(writeFileTool);
toolRegistry.register(deleteFileTool);
toolRegistry.register(listFilesTool);
toolRegistry.register(searchFilesTool);