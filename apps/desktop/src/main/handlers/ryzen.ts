import { ipcMain } from "electron";
import { IpcChannel } from "@ride/contracts";
import { ryzenService } from "../services/ryzen";

export function registerRyzenHandlers(): void {
  ipcMain.handle(IpcChannel.ryzen.getStatus, async () => ryzenService.getStatus());

  ipcMain.handle(IpcChannel.ryzen.start, async () => ryzenService.start());

  ipcMain.handle(IpcChannel.ryzen.stop, async () => ryzenService.stop());

  ipcMain.handle(IpcChannel.ryzen.restart, async () => ryzenService.restart());

  ipcMain.handle(IpcChannel.ryzen.ensureRunning, async () => ryzenService.ensureRunning());

  ipcMain.handle(IpcChannel.ryzen.getModelPath, async () => {
    const settings = (await import("../services/settings")).settingsManager.get();
    return settings.localAi?.ryzenModelPath ?? "";
  });

  ipcMain.handle(IpcChannel.ryzen.setModelPath, async (_e, path: string) => {
    const settingsManager = (await import("../services/settings")).settingsManager;
    const current = settingsManager.get();
    await settingsManager.set({
      ...current,
      localAi: {
        ...current.localAi,
        ryzenModelPath: path
      }
    });
    return { ok: true };
  });

  // RYZEN model management
  ipcMain.handle(IpcChannel.ryzen.downloadModel, async (_e, onProgress) => {
    return ryzenService.downloadModel((progress, total) => {
      const mainWindow = (globalThis as any).mainWindow;
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send(IpcChannel.ryzen.downloadProgress, { progress, total });
      }
    });
  });

  ipcMain.handle(IpcChannel.ryzen.isModelInstalled, async () => ryzenService.isModelInstalled());

  ipcMain.handle(IpcChannel.ryzen.deleteModel, async () => ryzenService.deleteModel());

  // Forward status changes to renderer
  ryzenService.on("statusChanged", (status) => {
    const mainWindow = (globalThis as any).mainWindow;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send(IpcChannel.ryzen.statusChanged, status);
    }
  });

  ryzenService.on("downloadProgress", (progress) => {
    const mainWindow = (globalThis as any).mainWindow;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send(IpcChannel.ryzen.downloadProgress, progress);
    }
  });
}