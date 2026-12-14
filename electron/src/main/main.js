const { app, BrowserWindow, ipcMain, dialog, protocol } = require('electron');
const path = require('path');
const fs = require('fs');

function getArchiveEngine() {
  if (!archiveEngine) {
    const { ArchiveEngine } = require('./archive-engine');
    const appCacheDir = path.join(app.getPath('userData'), 'cache');
    archiveEngine = new ArchiveEngine(appCacheDir);
  }
  return archiveEngine;
}

// Register custom scheme privileges before app is ready
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'comic-page',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true
    }
  }
]);

let mainWindow = null;
let currentComic = null;
let archiveEngine = null;
let historyData = { recent: [], progress: {}, settings: {} };
const DEFAULT_SETTINGS = {
  fullscreenByDefault: true,
  askContinueReading: true,
  escClosesApp: true,
  theme: 'dark',
  viewMode: 'single',
  fitMode: 'best',
  coverOffset: true,
  mangaMode: false
};

function getSettings() {
  return { ...DEFAULT_SETTINGS, ...(historyData.settings || {}) };
}
const historyFilePath = () => path.join(app.getPath('userData'), 'kapow_history.json');

function findTargetFile(args) {
  if (!args || !Array.isArray(args)) return null;
  const appDir = path.resolve(__dirname, '..', '..');

  for (let i = 0; i < args.length; i++) {
    const raw = args[i];
    if (!raw || raw.startsWith('-') || raw.startsWith('--')) continue;
    try {
      const resolved = path.resolve(raw);
      if (resolved.toLowerCase().endsWith('.exe')) continue;
      if (resolved === appDir || resolved === path.join(appDir, '.') || resolved === __filename) continue;
      if (resolved.toLowerCase().endsWith('main.js') || resolved.toLowerCase().endsWith('package.json')) continue;

      if (fs.existsSync(resolved)) {
        const st = fs.statSync(resolved);
        if (st.isDirectory()) {
          if (!resolved.startsWith(appDir)) {
            return resolved;
          }
        } else {
          return resolved;
        }
      }
    } catch (e) {
      // ignore path error
    }
  }
  return null;
}

let initialComicPath = findTargetFile(process.argv);

function loadHistory() {
  try {
    const p = historyFilePath();
    if (fs.existsSync(p)) {
      historyData = JSON.parse(fs.readFileSync(p, 'utf8'));
      if (!Array.isArray(historyData.recent)) historyData.recent = [];
      if (!historyData.progress) historyData.progress = {};
    }
  } catch (e) {
    console.warn('Failed to load history:', e.message);
  }
}

function saveHistory() {
  try {
    const p = historyFilePath();
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, JSON.stringify(historyData, null, 2), 'utf8');
  } catch (e) {
    console.warn('Failed to save history:', e.message);
  }
}

function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.jpg':
    case '.jpeg':
    case '.jfif':
      return 'image/jpeg';
    case '.png':
      return 'image/png';
    case '.webp':
      return 'image/webp';
    case '.avif':
      return 'image/avif';
    case '.gif':
      return 'image/gif';
    case '.bmp':
      return 'image/bmp';
    default:
      return 'application/octet-stream';
  }
}

function recordRecent(filePath, title, pageCount) {
  historyData.recent = historyData.recent.filter(r => r.filePath !== filePath);
  historyData.recent.unshift({
    filePath,
    title,
    pageCount,
    lastOpened: Date.now()
  });
  if (historyData.recent.length > 20) {
    historyData.recent = historyData.recent.slice(0, 20);
  }
  saveHistory();
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 850,
    minWidth: 800,
    minHeight: 600,
    backgroundColor: getSettings().theme === 'light' ? '#f3f4f6' : '#0f1115',
    fullscreen: getSettings().fullscreenByDefault,
    frame: false,
    titleBarStyle: 'hidden',
    title: 'Kapow',
    icon: path.join(__dirname, '..', '..', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));

  mainWindow.on('enter-full-screen', () => {
    mainWindow.webContents.send('window:fullscreen-changed', true);
  });

  mainWindow.on('leave-full-screen', () => {
    mainWindow.webContents.send('window:fullscreen-changed', false);
  });

  mainWindow.webContents.once('did-finish-load', () => {
    const targetFile = findTargetFile(process.argv);
    if (targetFile) {
      mainWindow.webContents.send('comic:open-from-args', targetFile);
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Single instance lock
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, commandLine) => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();

      const target = findTargetFile(commandLine);
      if (target) {
        mainWindow.webContents.send('comic:open-from-args', target);
      }
    }
  });

  app.whenReady().then(() => {
    loadHistory();

    // Register custom protocol comic-page://page/<index>
    protocol.handle('comic-page', async (request) => {
      try {
        const url = new URL(request.url);
        // Find page index in URL segments
        let pageIdx = -1;
        const segments = [url.hostname, ...url.pathname.replace(/^\/+/, '').split('/')];
        for (const seg of segments) {
          const n = parseInt(seg, 10);
          if (!isNaN(n)) {
            pageIdx = n;
            break;
          }
        }

        if (!currentComic || !currentComic.pages || pageIdx < 0 || pageIdx >= currentComic.pages.length) {
          return new Response('Not found', { status: 404 });
        }

        const imagePath = currentComic.pages[pageIdx];
        const buf = await fs.promises.readFile(imagePath);
        const mimeType = getMimeType(imagePath);

        return new Response(buf, {
          headers: {
            'Content-Type': mimeType,
            'Cache-Control': 'no-store'
          }
        });
      } catch (err) {
        if (err && err.code === 'ENOENT') {
          return new Response('Image not found on disk', { status: 404 });
        }
        console.error('Protocol comic-page error:', err);
        return new Response('Internal error', { status: 500 });
      }
    });

    // Window controls
    ipcMain.on('window:minimize', () => mainWindow?.minimize());
    ipcMain.on('window:maximize', () => {
      if (!mainWindow) return;
      if (mainWindow.isMaximized()) {
        mainWindow.unmaximize();
      } else {
        mainWindow.maximize();
      }
    });
    ipcMain.on('window:close', () => mainWindow?.close());
    ipcMain.handle('window:toggle-fullscreen', () => {
      if (!mainWindow) return false;
      const isFull = !mainWindow.isFullScreen();
      mainWindow.setFullScreen(isFull);
      return isFull;
    });
    ipcMain.handle('window:is-fullscreen', () => {
      return mainWindow ? mainWindow.isFullScreen() : false;
    });

    // Initial comic file passed at startup
    ipcMain.handle('comic:get-initial-file', () => {
      const p = initialComicPath;
      initialComicPath = null;
      return p;
    });

    // Dialogs
    ipcMain.handle('dialog:open-file', async () => {
      const result = await dialog.showOpenDialog(mainWindow, {
        title: 'Open Comic Book',
        properties: ['openFile'],
        filters: [
          { name: 'Comic Book Archives', extensions: ['cbr', 'cbz', 'cb7', 'cbt', 'rar', 'zip', '7z'] },
          { name: 'All Files', extensions: ['*'] }
        ]
      });
      if (!result.canceled && result.filePaths.length > 0) {
        return result.filePaths[0];
      }
      return null;
    });

    ipcMain.handle('dialog:open-folder', async () => {
      const result = await dialog.showOpenDialog(mainWindow, {
        title: 'Open Comic Book Folder',
        properties: ['openDirectory']
      });
      if (!result.canceled && result.filePaths.length > 0) {
        return result.filePaths[0];
      }
      return null;
    });

    // Comic loading
    ipcMain.handle('comic:load', async (_event, filePath) => {
      try {
        const comic = await getArchiveEngine().loadComic(filePath);
        currentComic = comic;
        recordRecent(filePath, comic.title, comic.pageCount);
        return {
          success: true,
          title: comic.title,
          filePath: comic.filePath,
          isFolder: !comic.isArchive,
          pageCount: comic.pageCount,
          adjacent: comic.adjacent,
          lastProgress: historyData.progress[filePath] || 0
        };
      } catch (err) {
        console.error('comic:load error:', err);
        return {
          success: false,
          error: err.message
        };
      }
    });

    ipcMain.handle('comic:load-adjacent', async (_event, direction) => {
      if (!currentComic || !currentComic.filePath) return null;
      const engine = getArchiveEngine();
      const adj = engine.getAdjacentComics(currentComic.filePath);
      const targetPath = direction === 'next' ? adj.next : adj.prev;
      if (!targetPath) return null;

      try {
        const comic = await engine.loadComic(targetPath);
        currentComic = comic;
        recordRecent(targetPath, comic.title, comic.pageCount);
        return {
          success: true,
          title: comic.title,
          filePath: comic.filePath,
          isFolder: !comic.isArchive,
          pageCount: comic.pageCount,
          adjacent: comic.adjacent,
          lastProgress: historyData.progress[targetPath] || 0
        };
      } catch (err) {
        return { success: false, error: err.message };
      }
    });

    // History & Progress
    ipcMain.handle('storage:save-progress', (_event, { filePath, pageIndex }) => {
      if (!filePath) return;
      historyData.progress[filePath] = pageIndex;
      saveHistory();
    });

    ipcMain.handle('storage:get-progress', (_event, filePath) => {
      return historyData.progress[filePath] || 0;
    });

    ipcMain.handle('storage:get-recent', () => {
      return historyData.recent || [];
    });

    ipcMain.handle('settings:get', () => {
      return getSettings();
    });

    ipcMain.handle('settings:save', (_event, partial) => {
      historyData.settings = { ...getSettings(), ...(partial || {}) };
      saveHistory();
      return getSettings();
    });

    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
