import { app, BrowserWindow, dialog } from "electron";

let agentModule;
let mainWindow;
let stopping = false;

const hasLock = app.requestSingleInstanceLock();

if (!hasLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  async function stopApplication() {
    if (stopping) return;
    stopping = true;
    await agentModule?.stopAgent();
  }

  async function createWindow() {
    agentModule = await import("../src/server.js");
    const agent = await agentModule.startAgent();
    mainWindow = new BrowserWindow({
      width: 1280,
      height: 900,
      minWidth: 900,
      minHeight: 650,
      show: false,
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });
    mainWindow.once("ready-to-show", () => mainWindow.show());
    await mainWindow.loadURL(`http://127.0.0.1:${agent.port}`);
  }

  app.whenReady().then(createWindow).catch(async (error) => {
    await stopApplication();
    dialog.showErrorBox("Écran-Kongoss", `Impossible de démarrer l’application : ${error.message}`);
    app.quit();
  });

  app.on("before-quit", (event) => {
    if (stopping) return;
    event.preventDefault();
    stopApplication().finally(() => app.exit(0));
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow().catch((error) => dialog.showErrorBox("Écran-Kongoss", error.message));
  });
}
