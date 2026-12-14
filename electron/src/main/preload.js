const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('cbViewAPI', {
  // File drag & drop path resolution (Electron 28+)
  getFilePath: (file) => {
    try {
      if (webUtils && typeof webUtils.getPathForFile === 'function') {
        return webUtils.getPathForFile(file);
      }
    } catch (e) {
      console.warn('webUtils.getPathForFile error:', e);
    }
    return file.path || '';
  },

  // Initial file passed via command line
  getInitialFile: () => ipcRenderer.invoke('comic:get-initial-file'),

  // Dialogs
  openFileDialog: () => ipcRenderer.invoke('dialog:open-file'),
  openFolderDialog: () => ipcRenderer.invoke('dialog:open-folder'),

  // Comic loading
  loadComic: (filePath) => ipcRenderer.invoke('comic:load', filePath),
  loadAdjacentComic: (direction) => ipcRenderer.invoke('comic:load-adjacent', direction),
  
  // Progress & History
  saveProgress: (filePath, pageIndex) => ipcRenderer.invoke('storage:save-progress', { filePath, pageIndex }),
  getProgress: (filePath) => ipcRenderer.invoke('storage:get-progress', filePath),
  getRecentList: () => ipcRenderer.invoke('storage:get-recent'),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (partial) => ipcRenderer.invoke('settings:save', partial),

  // Window actions
  minimize: () => ipcRenderer.send('window:minimize'),
  maximize: () => ipcRenderer.send('window:maximize'),
  close: () => ipcRenderer.send('window:close'),
  toggleFullscreen: () => ipcRenderer.invoke('window:toggle-fullscreen'),
  isFullscreen: () => ipcRenderer.invoke('window:is-fullscreen'),

  // Events from main process
  onFullscreenChange: (callback) => {
    const handler = (_event, isFull) => callback(isFull);
    ipcRenderer.on('window:fullscreen-changed', handler);
    return () => ipcRenderer.removeListener('window:fullscreen-changed', handler);
  },
  onLoadFileFromArgs: (callback) => {
    const handler = (_event, filePath) => callback(filePath);
    ipcRenderer.on('comic:open-from-args', handler);
    return () => ipcRenderer.removeListener('comic:open-from-args', handler);
  }
});
