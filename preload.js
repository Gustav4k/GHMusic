const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('ghm', {
  getText: (url, token) => ipcRenderer.invoke('getText', url, token),
  readClipboard: () => ipcRenderer.invoke('readClipboard'),
  titleBar: light => ipcRenderer.send('titleBar', !!light),
  update: (url, ver) => ipcRenderer.invoke('update', url, ver),
  onOtherMedia: fn => ipcRenderer.on('otherMedia', () => fn()),
  onUpdateProgress: fn => ipcRenderer.on('updProgress', (_e, p) => fn(p)),
  ttsAsset: name => ipcRenderer.invoke('ttsAsset', name),
  ttsVoice: key => ipcRenderer.invoke('ttsVoice', key),
  onTtsProgress: fn => ipcRenderer.on('ttsProgress', (_e, p) => fn(p)),
  mini: (state, mode) => ipcRenderer.send('mini', state, mode),
  onMiniCmd: fn => ipcRenderer.on('miniCmd', (_e, c) => fn(c)),
  miniToggle: () => ipcRenderer.send('miniToggle'),
  onMiniVis: fn => ipcRenderer.on('miniVis', (_e, on) => fn(!!on)),
});
