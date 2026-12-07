import { app, BrowserWindow, desktopCapturer, dialog, ipcMain, session } from "electron";
import { fileURLToPath } from "node:url";

let agentModule;
let mainWindow;
let stopping = false;
let creatingWindow;
let reopenAfterStop = false;

function isLocalAppOrigin(value) {
  try {
    const origin = new URL(value).origin;
    return origin.startsWith("http://127.0.0.1:") || origin.startsWith("http://localhost:");
  } catch {
    return false;
  }
}

ipcMain.handle("ecran-kongoss:set-fullscreen", (event, requested) => {
  const senderUrl = event.senderFrame?.url || event.sender.getURL();
  if (event.sender !== mainWindow?.webContents || !isLocalAppOrigin(senderUrl)) {
    throw new Error("Commande plein écran refusée pour cette fenêtre.");
  }
  if (!mainWindow || mainWindow.isDestroyed()) throw new Error("La fenêtre principale n’est plus disponible.");
  const fullscreen = Boolean(requested);
  mainWindow.setFullScreen(fullscreen);
  return { ok: true, fullscreen };
});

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
    if (stopping) { reopenAfterStop = true; return; }
    if (!mainWindow || mainWindow.isDestroyed()) {
      app.whenReady().then(createWindow).catch(reportStartupError);
      return;
    }
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });

  async function stopApplication() {
    if (stopping) return;
    stopping = true;
    await agentModule?.stopAgent();
  }

  function createWindow() {
    if (stopping) return Promise.resolve();
    if (creatingWindow) return creatingWindow;
    creatingWindow = openWindow().finally(() => { creatingWindow = undefined; });
    return creatingWindow;
  }

  async function openWindow() {
    agentModule = await import("../src/server.js");
    const agent = await agentModule.startAgent();
    if (stopping) return;
    configureDisplayCapture();
    mainWindow = new BrowserWindow({
      width: 1280,
      height: 900,
      minWidth: 900,
      minHeight: 650,
      show: false,
      autoHideMenuBar: true,
      webPreferences: {
        preload: fileURLToPath(new URL("./preload.cjs", import.meta.url)),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });
    const window = mainWindow;
    window.once("closed", () => { if (mainWindow === window) mainWindow = undefined; });
    window.once("ready-to-show", () => { if (!stopping && !window.isDestroyed()) window.show(); });
    try {
      await window.loadURL(`http://127.0.0.1:${agent.port}`);
    } catch (error) {
      if (!window.isDestroyed() && !stopping) throw error;
    }
  }

  async function reportStartupError(error) {
    if (stopping) return;
    await stopApplication();
    dialog.showErrorBox("Écran-Kongoss", `Impossible de démarrer l’application : ${error.message}`);
    app.quit();
  }
  app.whenReady().then(createWindow).catch(reportStartupError);

  app.on("before-quit", (event) => {
    if (stopping) return;
    event.preventDefault();
    // A remote HTTP request must never keep a closed desktop instance alive.
    let exited = false;
    const finish = () => {
      if (exited) return;
      exited = true;
      clearTimeout(deadline);
      if (reopenAfterStop) app.relaunch();
      app.exit(0);
    };
    const deadline = setTimeout(finish, 3000);
    stopApplication().then(finish, finish);
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });

  app.on("activate", () => {
    if (!stopping && BrowserWindow.getAllWindows().length === 0) createWindow().catch(reportStartupError);
  });
}
