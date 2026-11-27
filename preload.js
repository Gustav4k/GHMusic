const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('ghm', {
  getText: (url, token) => ipcRenderer.invoke('getText', url, token),
  readClipboard: () => ipcRenderer.invoke('readClipboard'),
  titleBar: light => ipcRenderer.send('titleBar', !!light),
  update: (url, ver) => ipcRenderer.invoke('update', url, ver),
  onUpdateProgress: fn => ipcRenderer.on('updProgress', (_e, p) => fn(p)),
});
