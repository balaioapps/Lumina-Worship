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
  getOpenModules: () => ipcRenderer.invoke('lumina:get-open-modules'),
  openModule: (moduleId, options) => ipcRenderer.invoke('lumina:open-module', moduleId, options),
  closeModule: (moduleId) => ipcRenderer.invoke('lumina:close-module', moduleId),
  focusMainWindow: () => ipcRenderer.invoke('lumina:focus-main-window'),
  isMainWindowOpen: () => ipcRenderer.invoke('lumina:is-main-window-open'),
  onMainWindowStateChanged: (callback) => {
    const handler = (_event, isOpen) => callback(Boolean(isOpen));
    ipcRenderer.on('lumina:main-window-state-changed', handler);
    return () => ipcRenderer.removeListener('lumina:main-window-state-changed', handler);
  },
  onModulesChanged: (callback) => {
    const handler = (_event, status) => callback(status);
    ipcRenderer.on('lumina:modules-changed', handler);
    return () => ipcRenderer.removeListener('lumina:modules-changed', handler);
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
  openExternalUrl: (url) => ipcRenderer.invoke('lumina:open-external-url', url),
  igLive: {
    getStatus: () => ipcRenderer.invoke('lumina:ig-live-get-status'),
    start: (payload) => ipcRenderer.invoke('lumina:ig-live-start', payload),
    writeChunk: (chunk, spawnSeq) => ipcRenderer.send('lumina:ig-live-write-chunk', chunk, spawnSeq),
    stop: () => ipcRenderer.invoke('lumina:ig-live-stop'),
    onStatusChanged: (callback) => {
      const handler = (_event, state) => callback(state);
      ipcRenderer.on('lumina:ig-live-status', handler);
      return () => ipcRenderer.removeListener('lumina:ig-live-status', handler);
    },
  },
  bluetooth: {
    selectDevice: (deviceId) => ipcRenderer.invoke('lumina:ble-select-device', deviceId),
    cancelScan: () => ipcRenderer.invoke('lumina:ble-cancel-scan'),
    onDevicesUpdated: (callback) => {
      const handler = (_event, devices) => callback(devices);
      ipcRenderer.on('lumina:ble-scan-devices', handler);
      return () => ipcRenderer.removeListener('lumina:ble-scan-devices', handler);
    },
    onScanStopped: (callback) => {
      const handler = (_event, info) => callback(info);
      ipcRenderer.on('lumina:ble-scan-stopped', handler);
      return () => ipcRenderer.removeListener('lumina:ble-scan-stopped', handler);
    },
  },
});
