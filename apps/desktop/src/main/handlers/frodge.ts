import { ipcMain } from "electron";
import { IpcChannel } from "@ride/contracts";
import { getFrodgeService } from "../services/frodge";

export function registerFrodgeHandlers(): void {
  const service = getFrodgeService();
  
  ipcMain.handle(IpcChannel.frodge.getStatus, async () => service.getStatus());

  ipcMain.handle(IpcChannel.frodge.start, async () => service.start());

  ipcMain.handle(IpcChannel.frodge.stop, async () => service.stop());

  ipcMain.handle(IpcChannel.frodge.restart, async () => service.restart());

  ipcMain.handle(IpcChannel.frodge.ensureRunning, async () => service.ensureRunning());

  ipcMain.handle(IpcChannel.frodge.getModelPath, async () => {
    const settings = (await import("../services/settings")).settingsManager.get();
    return settings.localAi?.frodgeModelPath ?? "";
  });

  ipcMain.handle(IpcChannel.frodge.setModelPath, async (_e, path: string) => {
    const settingsManager = (await import("../services/settings")).settingsManager;
    const current = settingsManager.get();
    await settingsManager.set({
      ...current,
      localAi: {
        ...current.localAi,
        frodgeModelPath: path
      }
    });
    return { ok: true };
  });

  // FRODGE model management

  ipcMain.handle(IpcChannel.frodge.downloadModel, async (_e, onProgress) => {
    return service.downloadModel((progress, total) => {
      const mainWindow = (globalThis as any).mainWindow;
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send(IpcChannel.frodge.downloadProgress, { progress, total });
      }
    });
  });

  ipcMain.handle(IpcChannel.frodge.isModelInstalled, async () => service.isModelInstalled());

  ipcMain.handle(IpcChannel.frodge.deleteModel, async () => service.deleteModel());

  // Forward status changes to renderer
  service.on("statusChanged", (status) => {
    const mainWindow = (globalThis as any).mainWindow;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send(IpcChannel.frodge.statusChanged, status);
    }
  });
}