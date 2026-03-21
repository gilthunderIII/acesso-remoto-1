const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  getDesktopSources: (opts) => ipcRenderer.invoke('DESKTOP_CAPTURER_GET_SOURCES', opts),
  sendInput: (data) => ipcRenderer.send('AGENT_INPUT', data),
  showCredentials: (data) => ipcRenderer.send('SHOW_CREDENTIALS', data)
});
