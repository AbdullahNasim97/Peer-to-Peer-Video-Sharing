const { app, BrowserWindow, session, desktopCapturer, Menu, ipcMain } = require('electron');
const path = require('path');

const isDev = !app.isPackaged;

// Disable the default menu completely
Menu.setApplicationMenu(null);

// ── Single Instance Lock ───────────────────────────────────────────────────
// This prevents multiple instances from running and clashing on port 3001
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const windows = BrowserWindow.getAllWindows();
    if (windows.length > 0) {
      if (windows[0].isMinimized()) windows[0].restore();
      windows[0].focus();
    }
  });

  // ── Signaling Server Management ──────────────────────────────────────────
  async function startSignalingServer() {
    // In production, we use the unpacked version so the server can write certificates
    const serverPath = app.isPackaged
      ? path.join(process.resourcesPath, 'app.asar.unpacked', 'server', 'index.js')
      : path.join(__dirname, '..', 'server', 'index.js');

    console.log(`[Main] Loading signaling server from: ${serverPath}`);
    
    try {
      const { pathToFileURL } = require('url');
      await import(pathToFileURL(serverPath).href);
      console.log('[Main] Signaling server started successfully');
    } catch (err) {
      console.error('[Main] Failed to start signaling server:', err);
    }
  }

  // ── Security & Media Configuration ───────────────────────────────────────
  app.commandLine.appendSwitch('ignore-certificate-errors');

  function createWindow() {
    const win = new BrowserWindow({
      width: 1280,
      height: 800,
      title: 'Fluxcast',
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        preload: path.join(__dirname, 'preload.cjs')
      },
      icon: path.join(__dirname, '../public/logo.png'),
      autoHideMenuBar: true, // Hide menu bar
    });

    // Also remove menu for the window specifically
    win.setMenu(null);

    const startUrl = isDev 
      ? 'http://localhost:5173' 
      : `file://${path.join(__dirname, '../dist/index.html')}`;

    win.loadURL(startUrl);

    if (isDev) {
      win.webContents.openDevTools();
    }

    win.on('closed', () => {
      app.quit();
    });
  }

  app.whenReady().then(() => {
    // Screen Sharing Source Picker Bridge
    ipcMain.handle('get-desktop-sources', async () => {
      const sources = await desktopCapturer.getSources({ types: ['screen', 'window'] });
      return sources.map(s => ({
        id: s.id,
        name: s.name,
        thumbnail: s.thumbnail.toDataURL(),
      }));
    });

    let selectedSourceId = null;

    ipcMain.on('source-selected', (event, sourceId) => {
      selectedSourceId = sourceId;
    });

    session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
      if (selectedSourceId) {
        desktopCapturer.getSources({ types: ['screen', 'window'] }).then((sources) => {
          const selected = sources.find(s => s.id === selectedSourceId);
          if (selected) {
            callback({ video: selected, audio: selected.id.startsWith('screen') ? 'loopback' : undefined });
          } else {
            callback(null);
          }
          selectedSourceId = null; // Reset
        });
      } else {
        // Fallback to first screen if no source selected (should not happen with our picker)
        desktopCapturer.getSources({ types: ['screen'] }).then((sources) => {
          callback({ video: sources[0], audio: 'loopback' });
        });
      }
    });

    if (!isDev) {
      startSignalingServer();
    }

    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
