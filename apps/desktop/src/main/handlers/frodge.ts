import { ipcMain } from "electron";
import { IpcChannel } from "@ride/contracts";
import { frodgeService } from "../services/frodge";

export function registerFrodgeHandlers(): void {
  ipcMain.handle(IpcChannel.frodge.getStatus, async () => frodgeService.getStatus());

  ipcMain.handle(IpcChannel.frodge.start, async () => frodgeService.start());

  ipcMain.handle(IpcChannel.frodge.stop, async () => frodgeService.stop());

  ipcMain.handle(IpcChannel.frodge.restart, async () => frodgeService.restart());

  ipcMain.handle(IpcChannel.frodge.ensureRunning, async () => frodgeService.ensureRunning());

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
    // Handle progress via event emission
    return frodgeService.downloadModel((progress, total) => {
      const mainWindow = (globalThis as any).mainWindow;
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send(IpcChannel.frodge.downloadProgress, { progress, total });
      }
    });
  });

  ipcMain.handle(IpcChannel.frodge.isModelInstalled, async () => frodgeService.isModelInstalled());

  ipcMain.handle(IpcChannel.frodge.deleteModel, async () => frodgeService.deleteModel());

  // Forward status changes to renderer
  frodgeService.on("statusChanged", (status) => {
    const mainWindow = (globalThis as any).mainWindow;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send(IpcChannel.frodge.statusChanged, status);
    }
  });
}