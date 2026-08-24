import { ipcMain } from "electron";
import { IpcChannel } from "@ride/contracts";
import { getRyzenService } from "../services/ryzen";

export function registerRyzenHandlers(): void {
  const service = getRyzenService();
  
  ipcMain.handle(IpcChannel.ryzen.getStatus, async () => service.getStatus());

  ipcMain.handle(IpcChannel.ryzen.start, async () => service.start());

  ipcMain.handle(IpcChannel.ryzen.stop, async () => service.stop());

  ipcMain.handle(IpcChannel.ryzen.restart, async () => service.restart());

  ipcMain.handle(IpcChannel.ryzen.ensureRunning, async () => service.ensureRunning());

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
    return service.downloadModel((progress, total) => {
      const mainWindow = (globalThis as any).mainWindow;
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send(IpcChannel.ryzen.downloadProgress, { progress, total });
      }
    });
  });

  ipcMain.handle(IpcChannel.ryzen.isModelInstalled, async () => service.isModelInstalled());

  ipcMain.handle(IpcChannel.ryzen.deleteModel, async () => service.deleteModel());

  // Forward status changes to renderer
  service.on("statusChanged", (status) => {
    const mainWindow = (globalThis as any).mainWindow;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send(IpcChannel.ryzen.statusChanged, status);
    }
  });

  service.on("downloadProgress", (progress) => {
    const mainWindow = (globalThis as any).mainWindow;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send(IpcChannel.ryzen.downloadProgress, progress);
    }
  });
}