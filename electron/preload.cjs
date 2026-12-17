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
  getUpdateState: () => ipcRenderer.invoke('lumina:updater-get-state'),
  saveUpdaterConfig: (payload) => ipcRenderer.invoke('lumina:updater-save-config', payload),
  checkForUpdates: () => ipcRenderer.invoke('lumina:updater-check'),
  downloadUpdate: () => ipcRenderer.invoke('lumina:updater-download'),
  installUpdate: () => ipcRenderer.invoke('lumina:updater-install'),
  onUpdateStateChanged: (callback) => {
    const handler = (_event, state) => callback(state);
    ipcRenderer.on('lumina:updater-state-changed', handler);
    return () => ipcRenderer.removeListener('lumina:updater-state-changed', handler);
  },
});
