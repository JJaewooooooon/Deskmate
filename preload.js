const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('deskAPI', {
  loadData: () => ipcRenderer.invoke('data:load'),
  saveData: (data) => ipcRenderer.invoke('data:save', data),
  minimize: () => ipcRenderer.send('window:minimize'),
  closeWindow: (hideToTray) => ipcRenderer.send('window:close', hideToTray),
  setPin: (pinned) => ipcRenderer.invoke('window:set-pin', pinned),
  setCompact: (compact) => ipcRenderer.invoke('window:set-compact', compact),
  setOpacity: (opacity) => ipcRenderer.send('window:set-opacity', opacity),
  getAutoStart: () => ipcRenderer.invoke('app:get-autostart'),
  setAutoStart: (enabled) => ipcRenderer.invoke('app:set-autostart', enabled),
  getImages: () => ipcRenderer.invoke('assets:get-images'),
  pickImage: (slot) => ipcRenderer.invoke('assets:pick-image', slot),
  resetImage: (slot) => ipcRenderer.invoke('assets:reset-image', slot),
  openAssetsFolder: () => ipcRenderer.send('assets:open-folder'),
  onPinChanged: (cb) => ipcRenderer.on('tray:pin-changed', (_e, v) => cb(v)),
  onCompactChanged: (cb) => ipcRenderer.on('tray:compact-changed', (_e, v) => cb(v)),
  onAutoStartChanged: (cb) => ipcRenderer.on('tray:autostart-changed', (_e, v) => cb(v)),
  onVisibilityChanged: (cb) => ipcRenderer.on('window:visibility-changed', (_e, v) => cb(v)),

  // Google Calendar MCP
  gcalGetStatus: () => ipcRenderer.invoke('gcal:status'),
  gcalSaveConfig: (cfg) => ipcRenderer.invoke('gcal:save-config', cfg),
  gcalLogin: (cfg) => ipcRenderer.invoke('gcal:login', cfg),
  gcalLogout: () => ipcRenderer.invoke('gcal:logout'),
  gcalListEvents: (year, month) => ipcRenderer.invoke('gcal:list-events', { year, month }),
  gcalCreateEvent: (payload) => ipcRenderer.invoke('gcal:create-event', payload),
  gcalDeleteEvent: (eventId) => ipcRenderer.invoke('gcal:delete-event', eventId)
});