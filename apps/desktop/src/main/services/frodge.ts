import { app } from "electron";
import { spawn, ChildProcess } from "node:child_process";
import { join, dirname } from "node:path";
import { existsSync, mkdirSync, createWriteStream, statSync, unlinkSync, rmdirSync, readdirSync } from "node:fs";
import { EventEmitter } from "node:events";
import { settingsManager } from "./settings";

export interface FrodgeServerStatus {
  running: boolean;
  port: number;
  pid?: number;
  modelLoaded?: boolean;
  error?: string;
}

export class FrodgeService extends EventEmitter {
  private serverProcess: ChildProcess | null = null;
  private port = 8080;
  private modelPath: string = "";
  private started = false;
  private healthCheckInterval: NodeJS.Timeout | null = null;

  constructor() {
    super();
    this.loadConfig();
  }

  private loadConfig(): void {
    const settings = settingsManager.get();
    this.port = settings.localAi?.frodgePort ?? 8080;
    this.modelPath = settings.localAi?.frodgeModelPath ?? "";
  }

  async start(): Promise<FrodgeServerStatus> {
    if (this.started && this.serverProcess) {
      return this.getStatus();
    }

    // Auto-download model if not present (first launch)
    await this.ensureModelDownloaded();

    // Determine model path
    const modelPath = this.resolveModelPath();
    if (!modelPath) {
      return {
        running: false,
        port: this.port,
        error: "FRODGE model not found. Configure model path in Settings > Local AI."
      };
    }

    this.modelPath = modelPath;

    // Find Python executable
    const pythonExe = this.findPython();
    if (!pythonExe) {
      return {
        running: false,
        port: this.port,
        error: "Python not found. Install Python 3.10+ to run FRODGE."
      };
    }

    // Find frodge_server.py
    const serverScript = this.findServerScript();
    if (!serverScript) {
      return {
        running: false,
        port: this.port,
        error: "FRODGE server script not found."
      };
    }

    try {
      console.log(`[FRODGE] Starting server with model: ${modelPath}`);
      console.log(`[FRODGE] Using Python: ${pythonExe}`);
      console.log(`[FRODGE] Server script: ${serverScript}`);

      this.serverProcess = spawn(pythonExe, [
        serverScript,
        "--model", modelPath,
        "--port", String(this.port),
        "--n-ctx", "256",
        "--n-threads", "2"
      ], {
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"],
        env: { ...process.env, PYTHONUNBUFFERED: "1" }
      });

      // Log server output
      this.serverProcess.stdout?.on("data", (data) => {
        const msg = data.toString().trim();
        if (msg) console.log(`[FRODGE-server] ${msg}`);
      });

      this.serverProcess.stderr?.on("data", (data) => {
        const msg = data.toString().trim();
        if (msg) console.error(`[FRODGE-server-err] ${msg}`);
      });

      this.serverProcess.on("error", (err) => {
        console.error(`[FRODGE] Server process error:`, err);
        this.emit("statusChanged", this.getStatus());
      });

      this.serverProcess.on("exit", (code, signal) => {
        console.log(`[FRODGE] Server exited with code ${code}, signal ${signal}`);
        this.serverProcess = null;
        this.started = false;
        this.emit("statusChanged", this.getStatus());
      });

      // Wait for server to be ready
      const ready = await this.waitForReady(120000); // 2 min timeout for model loading
      this.started = ready;

      if (ready) {
        this.startHealthCheck();
        console.log(`[FRODGE] Server started successfully on port ${this.port}`);
      }

      return this.getStatus();
    } catch (error) {
      console.error(`[FRODGE] Failed to start:`, error);
      return {
        running: false,
        port: this.port,
        error: error instanceof Error ? error.message : String(error)
      };
    }
  }

  private async waitForReady(timeoutMs: number): Promise<boolean> {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      try {
        const res = await fetch(`http://127.0.0.1:${this.port}/health`, { 
          signal: AbortSignal.timeout(2000) 
        });
        if (res.ok) {
          const data = await res.json() as { model_loaded?: boolean };
          if (data.model_loaded) {
            return true;
          }
        }
      } catch {
        // Server not ready yet
      }
      await new Promise(r => setTimeout(r, 2000));
    }
    return false;
  }

  private startHealthCheck(): void {
    this.healthCheckInterval = setInterval(async () => {
      try {
        const res = await fetch(`http://127.0.0.1:${this.port}/health`, { 
          signal: AbortSignal.timeout(3000) 
        });
        if (!res.ok) {
          console.warn("[FRODGE] Health check failed, server may have stopped");
          this.handleServerStopped();
        }
      } catch {
        console.warn("[FRODGE] Health check failed, server may have stopped");
        this.handleServerStopped();
      }
    }, 30000); // Check every 30 seconds
  }

  private handleServerStopped(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = null;
    }
    this.serverProcess = null;
    this.started = false;
    this.emit("statusChanged", this.getStatus());
  }

  async stop(): Promise<void> {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = null;
    }
    if (this.serverProcess) {
      this.serverProcess.kill();
      this.serverProcess = null;
    }
    this.started = false;
    this.emit("statusChanged", this.getStatus());
  }

  getStatus(): FrodgeServerStatus {
    return {
      running: this.started && this.serverProcess !== null,
      port: this.port,
      pid: this.serverProcess?.pid,
      modelLoaded: this.started
    };
  }

  private resolveModelPath(): string {
    if (this.modelPath && existsSync(this.modelPath)) {
      return this.modelPath;
    }

    // Default locations to check
    const possiblePaths = [
      join(app.getPath("userData"), "models", "frodge-1.5b-q4", "model.gguf"),
      join(process.resourcesPath, "models", "frodge-1.5b-q4", "model.gguf"),
      join(__dirname, "..", "..", "..", "..", "models", "frodge-1.5b-q4", "model.gguf"),
      join(app.getAppPath(), "..", "models", "frodge-1.5b-q4", "model.gguf"),
    ];

    for (const path of possiblePaths) {
      if (existsSync(path)) {
        return path;
      }
    }

    return "";
  }

  private findPython(): string | null {
    const candidates = [
      "python3",
      "python",
      join(process.execPath, "..", "python.exe"),
      join(process.resourcesPath, "python", "python.exe"),
      "C:\\Python311\\python.exe",
      "C:\\Python310\\python.exe",
      "C:\\Python312\\python.exe",
    ];

    for (const cmd of candidates) {
      try {
        const { execFileSync } = require("node:child_process");
        execFileSync(cmd, ["--version"], { timeout: 2000, windowsHide: true });
        return cmd;
      } catch {
        // Try next
      }
    }
    return null;
  }

  private findServerScript(): string | null {
    const candidates = [
      join(__dirname, "..", "..", "..", "..", "model", "frodge_server.py"),
      join(app.getAppPath(), "..", "model", "frodge_server.py"),
      join(process.resourcesPath, "app.asar.unpacked", "model", "frodge_server.py"),
    ];

    for (const path of candidates) {
      if (existsSync(path)) {
        return path;
      }
    }
    return null;
  }

  async ensureRunning(): Promise<FrodgeServerStatus> {
    const status = this.getStatus();
    if (!status.running) {
      return this.start();
    }
    return status;
  }

  async restart(): Promise<FrodgeServerStatus> {
    await this.stop();
    return this.start();
  }

  /** FRODGE model management ────────────────────────────────────────────── */

  /** Get the FRODGE model path. */
  getModelPath(): string {
    return this.modelPath;
  }

  /** Set the FRODGE model path. */
  setModelPath(path: string): void {
    this.modelPath = path;
  }

  /** Download the FRODGE model from Hugging Face. */
  async downloadModel(onProgress?: (progress: number, total: number) => void): Promise<{ ok: boolean; path?: string; error?: string }> {
    const modelDir = join(app.getPath("userData"), "models", "frodge-1.5b-q4");
    const modelPath = join(modelDir, "model.gguf");
    const url = "https://huggingface.co/RIDE/frodge-1.5b-q4_km/resolve/main/frodge-1.5b-q4_km.gguf";
    
    try {
      await mkdir(modelDir, { recursive: true });
      
      const controller = new AbortController();
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      
      const total = Number(res.headers.get("content-length") ?? "0");
      const fileStream = require("node:fs").createWriteStream(modelPath);
      
      if (res.body) {
        const reader = res.body.getReader();
        let downloaded = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          fileStream.write(value);
          downloaded += value.length;
          if (onProgress && total > 0) onProgress(downloaded, total);
        }
      }
      
      await new Promise<void>((resolve, reject) => {
        fileStream.on("finish", resolve);
        fileStream.on("error", reject);
      });
      
      this.modelPath = modelPath;
      return { ok: true, path: modelPath };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  /** Check if FRODGE model is installed. */
  async isModelInstalled(): Promise<boolean> {
    if (!this.modelPath) return false;
    try {
      const { statSync } = require("node:fs");
      return statSync(this.modelPath).isFile();
    } catch {
      return false;
    }
  }

  /** Delete the FRODGE model. */
  async deleteModel(): Promise<{ ok: boolean; error?: string }> {
    if (!this.modelPath) return { ok: false, error: "Model not found" };
    try {
      unlinkSync(this.modelPath);
      const modelDir = dirname(this.modelPath);
      if (readdirSync(modelDir).length === 0) {
        rmdirSync(modelDir);
      }
      this.modelPath = "";
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  /** Ensure model is downloaded (auto-download on first launch). */
  private async ensureModelDownloaded(): Promise<void> {
    const modelPath = this.resolveModelPath();
    if (modelPath && existsSync(modelPath)) {
      return; // Already exists
    }

    console.log("[FRODGE] Model not found, auto-downloading...");
    const result = await this.downloadModel((downloaded, total) => {
      if (total > 0) {
        const pct = Math.round((downloaded / total) * 100);
        this.emit("downloadProgress", { progress: downloaded, total, percent: pct });
      }
    });

    if (result.ok) {
      console.log("[FRODGE] Model downloaded successfully");
      // Update settings with the new model path
      const settings = settingsManager.get();
      await settingsManager.set({
        ...settings,
        localAi: {
          ...settings.localAi,
          frodgeModelPath: result.path ?? ""
        }
      });
    } else {
      console.error("[FRODGE] Auto-download failed:", result.error);
    }
  }
}

export const frodgeService = new FrodgeService();

// Lazy getter to ensure settingsManager is initialized
let _frodgeServiceInstance: FrodgeService | null = null;
export function getFrodgeService(): FrodgeService {
  if (!_frodgeServiceInstance) {
    _frodgeServiceInstance = new FrodgeService();
  }
  return _frodgeServiceInstance;
}