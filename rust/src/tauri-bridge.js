(function () {
  const { invoke } = window.__TAURI__.core;
  const { getCurrentWindow } = window.__TAURI__.window;
  const { listen } = window.__TAURI__.event;
  const win = getCurrentWindow();

  window.cbViewAPI = {
    getPageUrl: (idx, cacheBust) => `http://comic-page.localhost/${idx}?c=${cacheBust}`,
    getFilePath: (file) => file.path || '',
    getInitialFile: () => invoke('get_initial_file'),
    openFileDialog: () => invoke('open_file_dialog'),
    openFolderDialog: () => invoke('open_folder_dialog'),
    loadComic: (filePath) => invoke('load_comic', { filePath }),
    loadAdjacentComic: (direction) => invoke('load_adjacent_comic', { direction }),
    saveProgress: (filePath, pageIndex) => invoke('save_progress', { filePath, pageIndex }),
    getProgress: (filePath) => invoke('get_progress', { filePath }),
    getRecentList: () => invoke('get_recent_list'),
    getSettings: () => invoke('get_settings'),
    saveSettings: (partial) => invoke('save_settings', { partial }),
    minimize: () => win.minimize(),
    maximize: () => win.toggleMaximize(),
    close: () => win.close(),
    toggleFullscreen: async () => {
      const next = !(await win.isFullscreen());
      await win.setFullscreen(next);
      return next;
    },
    isFullscreen: () => win.isFullscreen(),
    onFullscreenChange: (callback) => {
      const unlisten = win.onResized(async () => {
        callback(await win.isFullscreen());
      });
      return () => unlisten.then((fn) => fn());
    },
    onLoadFileFromArgs: (callback) => {
      const unlisten = listen('comic-open-from-args', (e) => callback(e.payload));
      return () => unlisten.then((fn) => fn());
    }
  };
})();
