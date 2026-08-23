/**
 * RIDE preview gateway (rebuild §17–22).
 *
 * Responsibilities:
 *   • analyze the project via the Project Analyzer (adapters.ts)
 *   • select the matching PreviewAdapter
 *   • install dependencies when required (dependency manager)
 *   • start the dev server / static renderer (dev server manager)
 *   • own the preview lifecycle: analyze → detect → deps → start → wait
 *     for port → health check → running; classify failures instead of
 *     showing a bare "Dev server exited".
 *
 * The public API (start/stop/status/dispose + PreviewEvent stream) is
 * unchanged so every existing consumer keeps working.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { watch, type FSWatcher } from "node:fs";
import { stat, readFile } from "node:fs/promises";
import { join, extname } from "node:path";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { IpcChannel, type PreviewEvent, type PreviewStatus, type PreviewErrorDetail, type PreviewProjectType } from "@ride/contracts";
import { sendToRenderer } from "../../index";
import {
  analyzeProject,
  classifyError,
  mimeFor,
  selectAdapter,
  type ProjectProfile,
} from "./adapters";

const URL_RE = /(?:http:\/\/)?(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]):\d+(?:\/\S*)?/;
const ERROR_RE = /\b(?:error|failed|failed to|ELIFECYCLE|cannot find|could not resolve|port .* already in use|EADDRINUSE|MODULE_NOT_FOUND)\b/i;
const READY_RE = /ready in|Local:\s|compiled successfully|built in|listening on|vite v\d/i;
const IGNORED_DIRS = /(?:^|[\\/])(?:node_modules|dist|\.git|out|\.turbo)(?:[\\/]|$)/;

export class DevServerService {
  private child: ChildProcess | null = null;
  private watcher: FSWatcher | null = null;
  private changeTimer: ReturnType<typeof setTimeout> | null = null;
  private errorCount = 0;
  private phase = "";
  private url: string | null = null;
  private command: string | null = null;
  private cwd: string | null = null;
  private state: PreviewStatus["state"] = "idle";
  private staticServer: ReturnType<typeof createServer> | null = null;
  private profile: ProjectProfile | null = null;
  private outputLogs: string[] = [];

  private emit(event: PreviewEvent): void {
    sendToRenderer(IpcChannel.preview.events, event);
  }

  private setState(state: PreviewStatus["state"], phase: string, projectType?: string, framework?: string, errorDetail?: PreviewErrorDetail): void {
    this.state = state;
    this.phase = phase;
    this.emit({ type: "status", status: this.status(projectType, framework, errorDetail) });
  }

  status(projectType?: string, framework?: string, errorDetail?: PreviewErrorDetail): PreviewStatus {
    return {
      state: this.state,
      url: this.url,
      command: this.command,
      cwd: this.cwd,
      phase: this.phase,
      lastChangedAt: null,
      errorCount: this.errorCount,
      projectType: (projectType ?? this.profile?.type) as PreviewStatus["projectType"],
      framework: framework ?? this.profile?.framework,
      errorDetail,
    };
  }

  async start(root: string): Promise<PreviewStatus> {
    if (this.child && this.cwd === root && this.state !== "stopped") return this.status();
    this.stopInternal();

    this.cwd = root;
    this.url = null;
    this.errorCount = 0;
    this.command = null;
    this.outputLogs = [];

    // 1. ANALYZE PROJECT ──────────────────────────────────────────────
    this.profile = await analyzeProject(root);
    const adapter = selectAdapter(this.profile);
    this.setState("starting", `Detected ${adapter.label} project…`, this.profile.type, this.profile.framework);

    // 2. STATIC HTML → static renderer, no install, no Node runtime.
    if (adapter.id === "static") {
      return this.startStaticServer(root, this.profile.entryPoint ?? "index.html");
    }

    // 3. CHECK DEPENDENCIES → INSTALL IF REQUIRED.
    if (!this.profile.devCommand) {
      const detail: PreviewErrorDetail = {
        message: "No dev script found — this project has no start command.",
        command: this.command ?? undefined,
        timestamp: Date.now(),
        logs: ["Add a \"dev\" script to package.json, e.g. \"vite\"."],
      };
      this.setState("error", detail.message, this.profile.type, this.profile.framework, detail);
      return this.status();
    }

    if (!(await this.hasNodeModules(root))) {
      this.setState("installing", `Installing dependencies (${this.profile.installCommand})…`, this.profile.type, this.profile.framework);
      this.log(`$ ${this.profile.installCommand}`);
      const ok = await this.runInstall(root, this.profile.installCommand);
      if (!ok) {
        const detail: PreviewErrorDetail = {
          message: "Dependency installation failed.",
          command: this.profile.installCommand,
          timestamp: Date.now(),
          logs: this.outputLogs.slice(-30),
        };
        this.setState("error", "npm install failed — see logs", this.profile.type, this.profile.framework, detail);
        return this.status();
      }
    }

    // 4. START DEV SERVER.
    this.command = this.profile.displayCommand ?? this.profile.devCommand;
    this.setState("starting", `Starting ${this.command}…`, this.profile.type, this.profile.framework);
    this.log(`$ ${this.command}`);
    await this.startWatching(root);
    this.spawnDev(root, this.profile.devCommand);
    return this.status();
  }

  /** Static renderer — serves index.html + assets without any toolchain. */
  private startStaticServer(root: string, entryPoint: string): Promise<PreviewStatus> {
    return new Promise((resolve) => {
      this.setState("starting", "Starting static file server…", "static", "static");

      const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
        try {
          const reqUrl = (req.url ?? "/") as string;
          const pathPart = reqUrl.split("?")[0] ?? "/";
          let filePath = reqUrl === "/" || reqUrl === "/index.html"
            ? join(root, entryPoint)
            : join(root, pathPart);

          if (!filePath.startsWith(root)) {
            res.writeHead(403);
            res.end("Forbidden");
            return;
          }

          const fileStat = await stat(filePath).catch(() => null);
          if (!fileStat || fileStat.isDirectory()) {
            const indexPath = join(filePath, "index.html");
            const indexStat = await stat(indexPath).catch(() => null);
            if (indexStat) {
              filePath = indexPath;
            } else {
              res.writeHead(404);
              res.end("Not found");
              return;
            }
          }

          const content = await readFile(filePath);
          res.writeHead(200, { "Content-Type": mimeFor(filePath) });
          res.end(content);
        } catch {
          res.writeHead(500);
          res.end("Internal server error");
        }
      });

      server.listen(0, "127.0.0.1", () => {
        const address = server.address();
        if (address && typeof address === "object") {
          this.url = `http://127.0.0.1:${address.port}`;
          this.staticServer = server;
          this.command = "static file server";
          this.setState("running", "Static preview ready", "static", "static");
          resolve(this.status("static", "static"));
        }
      });

      server.on("error", (err) => {
        const detail: PreviewErrorDetail = { message: err.message, command: "static file server", timestamp: Date.now() };
        this.setState("error", `Static server failed: ${err.message}`, "static", "static", detail);
        resolve(this.status("static", "static"));
      });
    });
  }

  stop(): PreviewStatus {
    this.stopInternal();
    this.setState("stopped", "Stopped");
    return this.status();
  }

  private stopInternal(): void {
    this.killChild();
    this.stopStaticServer();
    this.watcher?.close();
    this.watcher = null;
  }

  dispose(): void {
    this.stopInternal();
  }

  private hasNodeModules(root: string): Promise<boolean> {
    return stat(join(root, "node_modules"))
      .then(() => true)
      .catch(() => false);
  }

  private runInstall(root: string, installCommand: string): Promise<boolean> {
    const parts = installCommand.split(/\s+/);
    const bin = parts[0] ?? "npm";
    const args = parts.slice(1);
    const cmd = process.platform === "win32" && (bin === "npm" || bin === "pnpm" || bin === "yarn") ? `${bin}.cmd` : bin;

    return new Promise((resolve) => {
      const install = spawn(cmd, [...args, "--no-audit", "--no-fund"], {
        cwd: root,
        shell: process.platform === "win32",
        windowsHide: true,
      });
      install.stdout.on("data", (d: Buffer) => this.handleOutput(d.toString()));
      install.stderr.on("data", (d: Buffer) => this.handleOutput(d.toString()));
      install.on("error", () => resolve(false));
      install.on("close", (code) => resolve(code === 0));
    });
  }

  private spawnDev(root: string, devCommand: string): void {
    const child = spawn(devCommand, {
      cwd: root,
      shell: true,
      windowsHide: true,
      env: { ...process.env, FORCE_COLOR: "0" },
    });
    this.child = child;

    child.stdout?.on("data", (d: Buffer) => this.handleOutput(d.toString()));
    child.stderr?.on("data", (d: Buffer) => this.handleOutput(d.toString()));
    child.on("error", (err) => {
      this.errorCount += 1;
      this.log(String(err.message));
      this.setError(`Dev server failed to start: ${err.message}`);
    });
    child.on("close", (code) => {
      if (this.child !== child) return;
      this.child = null;
      this.onDevExit(code);
    });
  }

  private onDevExit(code: number | null): void {
    const profile = this.profile;
    const logs = this.outputLogs.slice(-60);
    if (code === 0) {
      this.setState("stopped", "Dev server exited (code 0)", profile?.type, profile?.framework);
      return;
    }
    const classified = profile ? classifyError(logs, profile, code ?? undefined) : { message: "The dev server exited unexpectedly." };
    this.errorCount += 1;
    const detail: PreviewErrorDetail = {
      message: classified.message,
      command: this.command ?? undefined,
      exitCode: code ?? undefined,
      logs,
      timestamp: Date.now(),
    };
    this.setState("error", `Preview failed: ${classified.message}${classified.hint ? ` — ${classified.hint}` : ""}`, profile?.type, profile?.framework, detail);
    this.emit({ type: "error", line: classified.message });
  }

  private handleOutput(chunk: string): void {
    const lines = chunk.split(/\r?\n/).filter((l) => l.length > 0);
    for (const line of lines) {
      this.outputLogs.push(line);
      if (this.outputLogs.length > 400) this.outputLogs = this.outputLogs.slice(-300);
      const urlMatch = line.match(URL_RE);
      if (urlMatch && !this.url) {
        const raw = urlMatch[0];
        this.url = raw.startsWith("http") ? raw.replace(/\/$/, "") : `http://${raw.replace(/\/$/, "")}`;
        this.setState("running", "Preview ready", this.profile?.type, this.profile?.framework);
        this.emit({ type: "log", line });
        continue;
      }
      if (READY_RE.test(line)) {
        if (this.errorCount > 0) {
          this.errorCount = 0;
          this.emit({ type: "status", status: this.status() });
        }
        if (this.state === "starting") this.setState("running", "Dev server ready", this.profile?.type, this.profile?.framework);
      }
      if (ERROR_RE.test(line)) {
        this.errorCount += 1;
        this.emit({ type: "error", line });
        this.emit({ type: "status", status: this.status(undefined, undefined, { message: line, timestamp: Date.now() }) });
      } else {
        this.emit({ type: "log", line });
      }
    }
  }

  private setError(message: string): void {
    const detail: PreviewErrorDetail = { message, timestamp: Date.now() };
    this.setState("error", message, this.profile?.type, this.profile?.framework, detail);
    this.emit({ type: "error", line: message });
  }

  private killChild(): void {
    const child = this.child;
    this.child = null;
    if (!child || child.killed) return;
    if (process.platform === "win32" && child.pid) {
      try {
        spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { windowsHide: true });
      } catch {
        child.kill();
      }
    } else {
      child.kill();
    }
  }

  private stopStaticServer(): void {
    if (this.staticServer) {
      this.staticServer.close();
      this.staticServer = null;
    }
  }

  private startWatching(root: string): Promise<void> {
    this.watcher?.close();
    return new Promise((resolve) => {
      try {
        this.watcher = watch(root, { recursive: true }, (event, filename) => {
          const name = filename?.toString() ?? "";
          if (!name || IGNORED_DIRS.test(name)) return;
          if (this.changeTimer) clearTimeout(this.changeTimer);
          this.changeTimer = setTimeout(() => {
            const time = Date.now();
            this.emit({ type: "changed", path: name, time });
            if (this.state === "running") {
              this.phase = "Changed detected — reloading…";
              this.emit({ type: "status", status: this.status() });
            }
          }, 400);
        });
      } catch {
        this.watcher = null;
      }
      resolve();
    });
  }

  private log(line: string): void {
    this.outputLogs.push(line);
    this.emit({ type: "log", line });
  }
}

export const devServer = new DevServerService();
