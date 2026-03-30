const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('nativeAPI', {
  copyText: (text) => ipcRenderer.invoke('clipboard:writeText', text),
  confirm: (options) => ipcRenderer.invoke('dialog:confirm', options),
})
