'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('luminaDesktop', {
  isDesktop: true,
  getDisplays: () => ipcRenderer.invoke('lumina:get-displays'),
  getOutputs: () => ipcRenderer.invoke('lumina:get-outputs'),
  openOutput: (kind, displayId) => ipcRenderer.invoke('lumina:open-output', kind, displayId),
  closeOutput: (kind) => ipcRenderer.invoke('lumina:close-output', kind),
  onDisplaysChanged: (callback) => {
    const handler = (_event, displays) => callback(displays);
    ipcRenderer.on('lumina:displays-changed', handler);
    return () => ipcRenderer.removeListener('lumina:displays-changed', handler);
  },
  onOutputsChanged: (callback) => {
    const handler = (_event, status) => callback(status);
    ipcRenderer.on('lumina:outputs-changed', handler);
    return () => ipcRenderer.removeListener('lumina:outputs-changed', handler);
  },
});
