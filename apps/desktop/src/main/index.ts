import { app, BrowserWindow, ipcMain, shell } from "electron";
import { join } from "node:path";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { registerWorkspaceHandlers } from "./handlers/workspace";
import { registerTemplateHandlers } from "./handlers/templates";
import { registerGitHandlers } from "./handlers/git";
import { registerTerminalHandlers } from "./handlers/terminal";
import { registerAgentHandlers } from "./handlers/agent";
import { registerArtifactHandlers } from "./handlers/artifacts";
import { registerEditorHandlers } from "./handlers/editor";
import { registerAppHandlers } from "./handlers/app";
import { registerSettingsHandlers } from "./handlers/settings";
import { registerAuthHandlers } from "./handlers/auth";
import { registerHostingerHandlers } from "./handlers/hostinger";
import { registerProviderHandlers } from "./handlers/providers";
import { registerLocalAiHandlers } from "./handlers/localAi";
import { registerPreviewHandlers } from "./handlers/preview";
import { registerFrodgeHandlers } from "./handlers/frodge";
import { registerRyzenHandlers } from "./handlers/ryzen";
import { registerExtensionHandlers } from "./handlers/extensions";
import { registerPluginHandlers } from "./handlers/plugins";
import { registerTaskHandlers } from "./handlers/tasks";
import { registerMcpHandlers } from "./handlers/mcp";
import { registerShareHandlers } from "./handlers/share";
import { registerGalaxyHandlers } from "./handlers/galaxy";
import { registerShipHandlers } from "./handlers/ship";
import { initAutoUpdater, cleanup } from "./updater";
import { WorkspaceManager } from "./services/workspace";
import { settingsManager } from "./services/settings";
import { schedulerService } from "./services/scheduler";
import { authService } from "./services/auth";
import { pluginService } from "./services/plugins";
import { getFrodgeService } from "./services/frodge";
import { getRyzenService } from "./services/ryzen";

const ICON_PATH = join(__dirname, "../../resources/icon.ico");

// Global error handlers
process.on("uncaughtException", (error) => {
  console.error("[FATAL] Uncaught Exception:", error);
  try {
    const logPath = join(app.getPath("userData"), "crash.log");
    const fs = require("fs");
    fs.appendFileSync(logPath, `\n[${new Date().toISOString()}] UNCAUGHT EXCEPTION:\n${error.stack || error}\n`);
  } catch {}
});

process.on("unhandledRejection", (reason, promise) => {
  console.error("[FATAL] Unhandled Rejection at:", promise, "reason:", reason);
  try {
    const logPath = join(app.getPath("userData"), "crash.log");
    const fs = require("fs");
    fs.appendFileSync(logPath, `\n[${new Date().toISOString()}] UNHANDLED REJECTION:\n${reason}\n`);
  } catch {}
});

app.on("render-process-gone", (event, webContents, details) => {
  console.error("[FATAL] Render process gone:", details);
  try {
    const logPath = join(app.getPath("userData"), "crash.log");
    const fs = require("fs");
    fs.appendFileSync(logPath, `\n[${new Date().toISOString()}] RENDER PROCESS GONE:\n${JSON.stringify(details)}\n`);
  } catch {}
});

app.on("child-process-gone", (event, details) => {
  console.error("[FATAL] Child process gone:", details);
  try {
    const logPath = join(app.getPath("userData"), "crash.log");
    const fs = require("fs");
    fs.appendFileSync(logPath, `\n[${new Date().toISOString()}] CHILD PROCESS GONE:\n${JSON.stringify(details)}\n`);
  } catch {}
});

// Set AppUserModelId BEFORE creating any windows - this ensures Windows
// uses the correct icon and taskbar identity for RIDE
app.setAppUserModelId("com.ride.app");

// Single-instance handling: ensure only one RIDE instance runs
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
  process.exit(0);
}

// The GPU process can crash on some Windows graphics stacks (drivers, remote
// desktops, VMs), taking the whole app down. Force software rendering so RIDE
// stays stable everywhere.
app.commandLine.appendSwitch("disable-gpu");
app.commandLine.appendSwitch("disable-gpu-compositing");
app.disableHardwareAcceleration();

let mainWindow: BrowserWindow | null = null;
let dashboardWindow: BrowserWindow | null = null;

export const workspaceManager = new WorkspaceManager();

function createDashboardWindow(): void {
  if (dashboardWindow && !dashboardWindow.isDestroyed()) {
    dashboardWindow.focus();
    return;
  }
  dashboardWindow = new BrowserWindow({
    width: 1100,
    height: 760,
    minWidth: 760,
    minHeight: 560,
    show: false,
    title: "RIDE — My Dashboard",
    backgroundColor: "#171717",
    titleBarStyle: process.platform === "darwin" ? "hiddenInset" : "hidden",
    titleBarOverlay:
      process.platform === "win32"
        ? { color: "#1d1d1d", symbolColor: "#a1a1a1", height: 40 }
        : undefined,
    icon: ICON_PATH,
    webPreferences: {
      preload: join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
    },
  });

  dashboardWindow.on("ready-to-show", () => dashboardWindow?.show());

  dashboardWindow.webContents.setWindowOpenHandler((details) => {
    void shell.openExternal(details.url);
    return { action: "deny" };
  });

  dashboardWindow.webContents.on("will-navigate", (e) => e.preventDefault());

  if (process.env["ELECTRON_RENDERER_URL"]) {
    void dashboardWindow.loadURL(`${process.env["ELECTRON_RENDERER_URL"]}#dashboard`);
  } else {
    void dashboardWindow.loadFile(join(__dirname, "../renderer/index.html"), { hash: "dashboard" });
  }

  dashboardWindow.on("closed", () => {
    dashboardWindow = null;
  });
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 980,
    minHeight: 640,
    show: false,
    title: "RIDE",
    backgroundColor: "#171717",
    titleBarStyle: process.platform === "darwin" ? "hiddenInset" : "hidden",
    titleBarOverlay:
      process.platform === "win32"
        ? { color: "#1d1d1d", symbolColor: "#a1a1a1", height: 40 }
        : undefined,
    icon: ICON_PATH,
    webPreferences: {
      preload: join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
    },
  });

  mainWindow.on("ready-to-show", () => mainWindow?.show());

  mainWindow.webContents.setWindowOpenHandler((details) => {
    void shell.openExternal(details.url);
    return { action: "deny" };
  });

  mainWindow.webContents.on("will-navigate", (e) => e.preventDefault());

  if (process.env["ELECTRON_RENDERER_URL"]) {
    void mainWindow.loadURL(process.env["ELECTRON_RENDERER_URL"]);
  } else {
    void mainWindow.loadFile(join(__dirname, "../renderer/index.html"));
  }

  initAutoUpdater(mainWindow);

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

async function ensureFirstRunSetup(): Promise<void> {
  const userDataPath = app.getPath("userData");
  const dataPath = join(userDataPath, "data");
  const modelsPath = join(dataPath, "models");
  const frodgePath = join(modelsPath, "frodge");
  const ryzenPath = join(modelsPath, "ryzen");
  const cachePath = join(dataPath, "cache");
  const frodgeCachePath = join(cachePath, "frodge");
  const ryzenCachePath = join(cachePath, "ryzen");
  const logsPath = join(dataPath, "logs");
  const projectsPath = join(dataPath, "projects");
  const templatesPath = join(dataPath, "templates");
  
  // Create directories
  const dirs = [dataPath, modelsPath, frodgePath, ryzenPath, cachePath, frodgeCachePath, ryzenCachePath, logsPath, projectsPath];
  for (const dir of dirs) {
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }
  }
  
  // Create config.yaml
  const configPath = join(userDataPath, "config.yaml");
  if (!existsSync(configPath)) {
    const config = `# RIDE Configuration with Pre-installed Models
FRODGE_ENABLED=true
FRODGE_MODEL_PATH=${join(modelsPath, "frodge", "model.bin")}
FRODGE_ENDPOINT=http://localhost:11435
FRODGE_VERSION=0.9.2
FRODGE_MAX_CONTEXT=128000
RYZEN_ENABLED=true
RYZEN_MODEL_PATH=${join(modelsPath, "ryzen", "model.bin")}
RYZEN_ENDPOINT=http://localhost:11436
RYZEN_VERSION=0.8.1
RYZEN_MAX_CONTEXT=32000
RIDE_VERSION=${app.getVersion()}
RIDE_DATA_DIR=${dataPath}
LOG_LEVEL=info
RYZEN_REQUIRED_TIER=developer
FRODGE_LOCAL_ENDPOINT=http://localhost:11435
RYZEN_LOCAL_ENDPOINT=http://localhost:11436
MODEL_LOAD_TIMEOUT=30000
FRODGE_LOCAL_START=true
RYZEN_LOCAL_START=true
SKIP_ONBOARDING=true
DIRECT_IDE=true
SKIP_WELCOME_SCREEN=true
`;
    writeFileSync(configPath, config);
  }
  
  // Create .env file
  const envPath = join(userDataPath, ".env");
  if (!existsSync(envPath)) {
    const env = `RIDE_VERSION=${app.getVersion()}
RIDE_DATA_DIR=${dataPath}
FRODGE_MODEL_PATH=${join(modelsPath, "frodge", "model.bin")}
FRODGE_VERSION=0.9.2
RYZEN_MODEL_PATH=${join(modelsPath, "ryzen", "model.bin")}
RYZEN_VERSION=0.8.1
FRODGE_ENDPOINT=http://localhost:11435
RYZEN_ENDPOINT=http://localhost:11436
`;
    writeFileSync(envPath, env);
  }
  
  // Create model download marker
  const markerPath = join(modelsPath, ".download_models");
  if (!existsSync(markerPath)) {
    writeFileSync(markerPath, "1\n");
  }
}

app.whenReady().then(async () => {
  // First-run setup: create directories and config files
  await ensureFirstRunSetup();
  
  // Handle second instance launch - focus the existing window
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  await settingsManager.init();
  await schedulerService.init();
  await pluginService.init();
  await authService.loadPersistedProviderConfigs();
  await authService.loadPersistedSession();
  registerAppHandlers();
  registerSettingsHandlers();
  registerAuthHandlers();
  registerHostingerHandlers();
  registerProviderHandlers();
  registerLocalAiHandlers();
  registerFrodgeHandlers();
  registerRyzenHandlers();
  registerExtensionHandlers();
  registerPluginHandlers();
  registerWorkspaceHandlers(workspaceManager);
  registerTemplateHandlers(workspaceManager);
  registerEditorHandlers(workspaceManager);
  registerGitHandlers(workspaceManager);
  registerTerminalHandlers(workspaceManager);
  registerAgentHandlers(workspaceManager);
  registerArtifactHandlers();
  registerTaskHandlers();
  registerMcpHandlers();
  registerShareHandlers();
  registerGalaxyHandlers();
  registerShipHandlers();
  registerPreviewHandlers(workspaceManager);
  
  // Auto-start FRODGE server on app ready
  try {
    console.log("[Main] Starting FRODGE server...");
    await getFrodgeService().start();
  } catch (error) {
    console.warn("[Main] FRODGE auto-start failed (will retry on first chat):", error);
  }
  
  // Auto-start RYZEN server on app ready
  try {
    console.log("[Main] Starting RYZEN server...");
    await getRyzenService().start();
  } catch (error) {
    console.warn("[Main] RYZEN auto-start failed (will retry on first use):", error);
  }

  ipcMain.handle("dashboard:open", () => {
    createDashboardWindow();
    return { ok: true };
  });
  createWindow();

  // Listen for renderer ready signal
  ipcMain.on("renderer-ready", (event, payload) => {
    console.log("[Main] Renderer ready:", payload);
  });

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  cleanup();
});

export function sendToRenderer(channel: string, payload: unknown): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}
