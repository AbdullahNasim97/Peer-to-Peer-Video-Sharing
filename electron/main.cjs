const { app, BrowserWindow, session, desktopCapturer, Menu, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { pathToFileURL } = require('url');

const isDev = !app.isPackaged;
const HTTPS_PORT = 3001;
const DEV_URL = 'http://localhost:5173';
const APP_URL = isDev ? DEV_URL : `https://127.0.0.1:${HTTPS_PORT}`;
const APP_ORIGIN = new URL(APP_URL).origin;

const serverDir = app.isPackaged
  ? path.join(process.resourcesPath, 'app.asar.unpacked', 'server')
  : path.join(__dirname, '..', 'server');

Menu.setApplicationMenu(null);

// ── Single instance (two copies would fight over the server ports) ──────────
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const [win] = BrowserWindow.getAllWindows();
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });

  /** Electron's fingerprint format for our own server certificate ("sha256/<base64>"). */
  function ownCertificateFingerprint() {
    try {
      const pem = fs.readFileSync(path.join(serverDir, 'certs', 'cert.pem'));
      const der = new crypto.X509Certificate(pem).raw;
      return `sha256/${crypto.createHash('sha256').update(der).digest('base64')}`;
    } catch {
      return null;
    }
  }

  // Trust only our own self-signed certificate, and only on this machine.
  // (Replaces the old app-wide ignore-certificate-errors switch.)
  app.on('certificate-error', (event, _webContents, url, _error, certificate, callback) => {
    const { hostname } = new URL(url);
    const local = hostname === '127.0.0.1' || hostname === 'localhost';
    if (local && certificate.fingerprint === ownCertificateFingerprint()) {
      event.preventDefault();
      callback(true);
    } else {
      callback(false);
    }
  });

  async function startSignalingServer() {
    process.env.STATIC_DIR = path.join(__dirname, '..', 'dist');
    try {
      await import(pathToFileURL(path.join(serverDir, 'index.js')).href);
    } catch (err) {
      console.error('[Main] Failed to start signaling server:', err);
    }
  }

  const fromOurPage = (event) => {
    try {
      return new URL(event.senderFrame.url).origin === APP_ORIGIN;
    } catch {
      return false;
    }
  };

  function createWindow() {
    const win = new BrowserWindow({
      width: 1280,
      height: 800,
      title: 'Nearcast',
      autoHideMenuBar: true,
      icon: path.join(__dirname, '../public/logo.png'),
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,
        preload: path.join(__dirname, 'preload.cjs'),
      },
    });

    // Links (for example in chat) open in the normal browser, never in an app window
    // that would carry the preload bridge.
    win.webContents.setWindowOpenHandler(({ url }) => {
      if (/^https?:\/\//i.test(url)) shell.openExternal(url);
      return { action: 'deny' };
    });
    win.webContents.on('will-navigate', (event, url) => {
      if (new URL(url).origin !== APP_ORIGIN) {
        event.preventDefault();
        if (/^https?:\/\//i.test(url)) shell.openExternal(url);
      }
    });

    win.loadURL(APP_URL);
    if (isDev && process.env.NEARCAST_DEVTOOLS) win.webContents.openDevTools();
    win.on('closed', () => app.quit());
  }

  app.whenReady().then(async () => {
    let selectedSourceId = null;

    ipcMain.handle('get-desktop-sources', async (event) => {
      if (!fromOurPage(event)) return [];
      const sources = await desktopCapturer.getSources({ types: ['screen', 'window'] });
      return sources.map((s) => ({ id: s.id, name: s.name, thumbnail: s.thumbnail.toDataURL() }));
    });

    ipcMain.on('source-selected', (event, sourceId) => {
      if (fromOurPage(event) && typeof sourceId === 'string') selectedSourceId = sourceId;
    });

    // System audio loopback is only available on Windows.
    const loopback = process.platform === 'win32' ? 'loopback' : undefined;
    session.defaultSession.setDisplayMediaRequestHandler(async (_request, callback) => {
      const sources = await desktopCapturer.getSources({ types: ['screen', 'window'] });
      const chosen = selectedSourceId ? sources.find((s) => s.id === selectedSourceId) : null;
      selectedSourceId = null;
      if (!chosen) return callback({});
      callback({ video: chosen, audio: chosen.id.startsWith('screen') ? loopback : undefined });
    });

    if (!isDev) await startSignalingServer();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
