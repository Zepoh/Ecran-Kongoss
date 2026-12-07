const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("ecranKongossShell", Object.freeze({
  setFullscreen: (active) => ipcRenderer.invoke("ecran-kongoss:set-fullscreen", Boolean(active)),
}));
