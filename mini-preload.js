// Ponte mínima do mini player: recebe o estado e manda só os comandos da lista (conferidos de novo no main.js).
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('mini', {
  onState: fn => ipcRenderer.on('miniState', (_e, s) => fn(s)),
  onPos: fn => ipcRenderer.on('miniPos', (_e, pos, dur) => fn(+pos, +dur)),
  cmd: c => ipcRenderer.send('miniCmd', String(c)),
  move: (dx, dy) => ipcRenderer.send('miniMove', +dx, +dy),
  moved: () => ipcRenderer.send('miniMoved'),
  panel: open => ipcRenderer.send('miniPanel', !!open),
  pref: (k, v) => ipcRenderer.send('miniPref', String(k), v),
});
