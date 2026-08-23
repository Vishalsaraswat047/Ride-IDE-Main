import type { ToolDefinition, ToolContext, ToolResult } from "../agent/types";
import { toolRegistry } from "./registry";
import { execAsync } from "./terminal";

const getRepoTool: ToolDefinition = {
  name: "github.getRepo",
  description: "Get repository information",
  schema: {
    type: "object",
    properties: {
      owner: { type: "string", description: "Repository owner" },
      repo: { type: "string", description: "Repository name" },
    },
    required: ["owner", "repo"],
  },
  category: "github",
  requiredPermissions: ["github.read"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { owner: string; repo: string };
    try {
      const { stdout } = await execAsync(`gh repo view ${a.owner}/${a.repo} --json name,owner,description,url,defaultBranchRef,isPrivate`, {
        cwd: context.projectRoot,
      });
      return {
        callId: `call_${Date.now()}`,
        success: true,
        data: JSON.parse(stdout),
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
  name: "github.listFiles",
  description: "List files in a GitHub repository",
  schema: {
    type: "object",
    properties: {
      owner: { type: "string", description: "Repository owner" },
      repo: { type: "string", description: "Repository name" },
      path: { type: "string", description: "Path within repository" },
      ref: { type: "string", description: "Branch/tag/commit reference" },
    },
    required: ["owner", "repo"],
  },
  category: "github",
  requiredPermissions: ["github.read"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { owner: string; repo: string; path?: string; ref?: string };
    try {
      const path = a.path || "";
      const ref = a.ref ? `--ref ${a.ref}` : "";
      const { stdout } = await execAsync(`gh api repos/${a.owner}/${a.repo}/contents/${path} ${ref}`, {
        cwd: context.projectRoot,
      });
      return {
        callId: `call_${Date.now()}`,
        success: true,
        data: JSON.parse(stdout),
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

const readFileTool: ToolDefinition = {
  name: "github.readFile",
  description: "Read a file from GitHub repository",
  schema: {
    type: "object",
    properties: {
      owner: { type: "string", description: "Repository owner" },
      repo: { type: "string", description: "Repository name" },
      path: { type: "string", description: "File path in repository" },
      ref: { type: "string", description: "Branch/tag/commit reference" },
    },
    required: ["owner", "repo", "path"],
  },
  category: "github",
  requiredPermissions: ["github.read"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { owner: string; repo: string; path: string; ref?: string };
    try {
      const ref = a.ref ? `--ref ${a.ref}` : "";
      const { stdout } = await execAsync(`gh api repos/${a.owner}/${a.repo}/contents/${a.path} ${ref} --jq .content`, {
        cwd: context.projectRoot,
      });
      const content = Buffer.from(stdout.trim(), "base64").toString("utf-8");
      return {
        callId: `call_${Date.now()}`,
        success: true,
        data: { content, path: a.path },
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

const createBranchTool: ToolDefinition = {
  name: "github.createBranch",
  description: "Create a new branch in GitHub repository",
  schema: {
    type: "object",
    properties: {
      owner: { type: "string", description: "Repository owner" },
      repo: { type: "string", description: "Repository name" },
      branch: { type: "string", description: "New branch name" },
      from: { type: "string", description: "Source branch or commit SHA" },
    },
    required: ["owner", "repo", "branch"],
  },
  category: "github",
  requiredPermissions: ["github.write"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { owner: string; repo: string; branch: string; from?: string };
    try {
      const from = a.from || "main";
      const { stdout } = await execAsync(`gh api repos/${a.owner}/${a.repo}/git/refs/heads/${from} --jq .object.sha`, {
        cwd: context.projectRoot,
      });
      const sha = stdout.trim();
      await execAsync(`gh api repos/${a.owner}/${a.repo}/git/refs -X POST -f ref=refs/heads/${a.branch} -f sha=${sha}`, {
        cwd: context.projectRoot,
      });
      return {
        callId: `call_${Date.now()}`,
        success: true,
        data: { branch: a.branch, from, created: true },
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

const commitTool: ToolDefinition = {
  name: "github.commit",
  description: "Create a commit in GitHub repository",
  schema: {
    type: "object",
    properties: {
      owner: { type: "string", description: "Repository owner" },
      repo: { type: "string", description: "Repository name" },
      branch: { type: "string", description: "Branch name" },
      message: { type: "string", description: "Commit message" },
      files: {
        type: "array",
        items: {
          type: "object",
          properties: {
            path: { type: "string" },
            content: { type: "string" },
          },
          required: ["path", "content"],
        },
      },
    },
    required: ["owner", "repo", "branch", "message", "files"],
  },
  category: "github",
  requiredPermissions: ["github.write"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { owner: string; repo: string; branch: string; message: string; files: Array<{ path: string; content: string }> };
    try {
      for (const file of a.files) {
        const content = Buffer.from(file.content).toString("base64");
        await execAsync(`gh api repos/${a.owner}/${a.repo}/contents/${file.path} -X PUT -f branch=${a.branch} -f message="${a.message}" -f content=${content} -f committer[name]=FROGDE -f committer[email]=frogde@ride.app`, {
          cwd: context.projectRoot,
        });
      }
      return {
        callId: `call_${Date.now()}`,
        success: true,
        data: { committed: true, files: a.files.length },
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

const pushTool: ToolDefinition = {
  name: "github.push",
  description: "Push commits to GitHub",
  schema: {
    type: "object",
    properties: {
      owner: { type: "string", description: "Repository owner" },
      repo: { type: "string", description: "Repository name" },
      branch: { type: "string", description: "Branch to push" },
      force: { type: "boolean", description: "Force push" },
    },
    required: ["owner", "repo", "branch"],
  },
  category: "github",
  requiredPermissions: ["github.write"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { owner: string; repo: string; branch: string; force?: boolean };
    try {
      const force = a.force ? "--force" : "";
      await execAsync(`git push origin ${a.branch} ${force}`, { cwd: context.projectRoot });
      return {
        callId: `call_${Date.now()}`,
        success: true,
        data: { pushed: true, branch: a.branch },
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

const createPRTool: ToolDefinition = {
  name: "github.createPR",
  description: "Create a pull request",
  schema: {
    type: "object",
    properties: {
      owner: { type: "string", description: "Repository owner" },
      repo: { type: "string", description: "Repository name" },
      title: { type: "string", description: "PR title" },
      body: { type: "string", description: "PR description" },
      head: { type: "string", description: "Source branch" },
      base: { type: "string", description: "Target branch" },
      draft: { type: "boolean", description: "Create as draft PR" },
    },
    required: ["owner", "repo", "title", "head", "base"],
  },
  category: "github",
  requiredPermissions: ["github.pr"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { owner: string; repo: string; title: string; body?: string; head: string; base: string; draft?: boolean };
    try {
      const draft = a.draft ? "--draft" : "";
      const { stdout } = await execAsync(`gh pr create --repo ${a.owner}/${a.repo} --title "${a.title}" --body "${a.body || ""}" --head ${a.head} --base ${a.base} ${draft} --json number,url`, {
        cwd: context.projectRoot,
      });
      return {
        callId: `call_${Date.now()}`,
        success: true,
        data: JSON.parse(stdout),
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

const getIssuesTool: ToolDefinition = {
  name: "github.getIssues",
  description: "Get issues from GitHub repository",
  schema: {
    type: "object",
    properties: {
      owner: { type: "string", description: "Repository owner" },
      repo: { type: "string", description: "Repository name" },
      state: { type: "string", description: "Issue state", enum: ["open", "closed", "all"] },
      labels: { type: "array", items: { type: "string" } },
    },
    required: ["owner", "repo"],
  },
  category: "github",
  requiredPermissions: ["github.issues"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { owner: string; repo: string; state?: string; labels?: string[] };
    try {
      const state = a.state ? `--state ${a.state}` : "--state open";
      const labels = a.labels?.map((l) => `--label ${l}`).join(" ") || "";
      const { stdout } = await execAsync(`gh issue list --repo ${a.owner}/${a.repo} ${state} ${labels} --json number,title,body,state,labels,assignees,createdAt`, {
        cwd: context.projectRoot,
      });
      return {
        callId: `call_${Date.now()}`,
        success: true,
        data: JSON.parse(stdout),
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

const createIssueTool: ToolDefinition = {
  name: "github.createIssue",
  description: "Create a GitHub issue",
  schema: {
    type: "object",
    properties: {
      owner: { type: "string", description: "Repository owner" },
      repo: { type: "string", description: "Repository name" },
      title: { type: "string", description: "Issue title" },
      body: { type: "string", description: "Issue body" },
      labels: { type: "array", items: { type: "string" } },
      assignees: { type: "array", items: { type: "string" } },
    },
    required: ["owner", "repo", "title"],
  },
  category: "github",
  requiredPermissions: ["github.issues"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { owner: string; repo: string; title: string; body?: string; labels?: string[]; assignees?: string[] };
    try {
      const labels = a.labels?.map((l) => `-l "${l}"`).join(" ") || "";
      const assignees = a.assignees?.map((a) => `-a "${a}"`).join(" ") || "";
      const { stdout } = await execAsync(`gh issue create --repo ${a.owner}/${a.repo} --title "${a.title}" --body "${a.body || ""}" ${labels} ${assignees} --json number,url`, {
        cwd: context.projectRoot,
      });
      return {
        callId: `call_${Date.now()}`,
        success: true,
        data: JSON.parse(stdout),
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

const updateIssueTool: ToolDefinition = {
  name: "github.updateIssue",
  description: "Update a GitHub issue",
  schema: {
    type: "object",
    properties: {
      owner: { type: "string", description: "Repository owner" },
      repo: { type: "string", description: "Repository name" },
      number: { type: "number", description: "Issue number" },
      title: { type: "string", description: "New title" },
      body: { type: "string", description: "New body" },
      state: { type: "string", description: "New state", enum: ["open", "closed"] },
      labels: { type: "array", items: { type: "string" } },
    },
    required: ["owner", "repo", "number"],
  },
  category: "github",
  requiredPermissions: ["github.issues"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { owner: string; repo: string; number: number; title?: string; body?: string; state?: string; labels?: string[] };
    try {
      const updates: string[] = [];
      if (a.title) updates.push(`--title "${a.title}"`);
      if (a.body) updates.push(`--body "${a.body}"`);
      if (a.state) updates.push(`--state ${a.state}`);
      if (a.labels) updates.push(`--add-label ${a.labels.join(",")}`);
      await execAsync(`gh issue edit ${a.number} --repo ${a.owner}/${a.repo} ${updates.join(" ")}`, {
        cwd: context.projectRoot,
      });
      return {
        callId: `call_${Date.now()}`,
        success: true,
        data: { updated: true, number: a.number },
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

const getPRTool: ToolDefinition = {
  name: "github.getPR",
  description: "Get pull request details",
  schema: {
    type: "object",
    properties: {
      owner: { type: "string", description: "Repository owner" },
      repo: { type: "string", description: "Repository name" },
      number: { type: "number", description: "PR number" },
    },
    required: ["owner", "repo", "number"],
  },
  category: "github",
  requiredPermissions: ["github.read"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { owner: string; repo: string; number: number };
    try {
      const { stdout } = await execAsync(`gh pr view ${a.number} --repo ${a.owner}/${a.repo} --json number,title,body,state,headRefName,baseRefName,reviews,commits,files,additions,deletions`, {
        cwd: context.projectRoot,
      });
      return {
        callId: `call_${Date.now()}`,
        success: true,
        data: JSON.parse(stdout),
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

const mergePRTool: ToolDefinition = {
  name: "github.mergePR",
  description: "Merge a pull request",
  schema: {
    type: "object",
    properties: {
      owner: { type: "string", description: "Repository owner" },
      repo: { type: "string", description: "Repository name" },
      number: { type: "number", description: "PR number" },
      method: { type: "string", description: "Merge method", enum: ["merge", "squash", "rebase"] },
      deleteBranch: { type: "boolean", description: "Delete head branch after merge" },
    },
    required: ["owner", "repo", "number"],
  },
  category: "github",
  requiredPermissions: ["github.pr"],
  async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const a = args as { owner: string; repo: string; number: number; method?: "merge" | "squash" | "rebase"; deleteBranch?: boolean };
    try {
      const method = a.method ? `--${a.method}` : "--merge";
      const deleteBranch = a.deleteBranch ? "--delete-branch" : "";
      await execAsync(`gh pr merge ${a.number} --repo ${a.owner}/${a.repo} ${method} ${deleteBranch}`, {
        cwd: context.projectRoot,
      });
      return {
        callId: `call_${Date.now()}`,
        success: true,
        data: { merged: true, number: a.number },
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

toolRegistry.register(getRepoTool);
toolRegistry.register(listFilesTool);
toolRegistry.register(readFileTool);
toolRegistry.register(createBranchTool);
toolRegistry.register(commitTool);
toolRegistry.register(pushTool);
toolRegistry.register(createPRTool);
toolRegistry.register(getIssuesTool);
toolRegistry.register(createIssueTool);
toolRegistry.register(updateIssueTool);
toolRegistry.register(getPRTool);
toolRegistry.register(mergePRTool);