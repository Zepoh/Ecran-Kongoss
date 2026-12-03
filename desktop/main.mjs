import { app, BrowserWindow, desktopCapturer, dialog, session } from "electron";

let agentModule;
let mainWindow;
let stopping = false;

function isLocalAppOrigin(value) {
  try {
    const origin = new URL(value).origin;
    return origin.startsWith("http://127.0.0.1:") || origin.startsWith("http://localhost:");
  } catch {
    return false;
  }
}

function configureDisplayCapture() {
  session.defaultSession.setPermissionCheckHandler((_webContents, permission, requestingOrigin) => (
    permission === "display-capture" && isLocalAppOrigin(requestingOrigin)
  ));

  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback, details) => {
    if (permission === "display-capture" && isLocalAppOrigin(details?.requestingUrl)) return callback(true);
    callback(false);
  });

  session.defaultSession.setDisplayMediaRequestHandler(async (request, callback) => {
    if (!request.userGesture || !isLocalAppOrigin(request.securityOrigin)) return callback(null);
    try {
      const sources = await desktopCapturer.getSources({
        types: ["screen", "window"],
        thumbnailSize: { width: 320, height: 180 },
      });
      if (!sources.length || !mainWindow || mainWindow.isDestroyed()) return callback(null);
      const result = await dialog.showMessageBox(mainWindow, {
        type: "question",
        title: "Écran-Kongoss — choisir une source",
        message: "Quelle source veux-tu partager ?",
        buttons: [...sources.map((source) => source.name), "Annuler"],
        cancelId: sources.length,
        defaultId: 0,
        noLink: true,
      });
      const selected = sources[result.response];
      callback(selected ? { video: selected } : null);
    } catch {
      callback(null);
    }
  });
}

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
    configureDisplayCapture();
    mainWindow = new BrowserWindow({
      width: 1280,
      height: 900,
      minWidth: 900,
      minHeight: 650,
      show: false,
      autoHideMenuBar: true,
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
