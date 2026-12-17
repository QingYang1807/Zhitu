const { contextBridge, ipcRenderer } = require("electron")

contextBridge.exposeInMainWorld("zhituDesktop", {
  postMessage: (message) => ipcRenderer.invoke("zhitu", message),
})
