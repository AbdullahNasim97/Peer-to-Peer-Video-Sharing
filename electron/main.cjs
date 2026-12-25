const { app, BrowserWindow, session, desktopCapturer, Menu, ipcMain, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { pathToFileURL } = require('url');

const isDev = !app.isPackaged;
const HTTPS_PORT = 3001;
const DEV_URL = 'http://localhost:5173';
const APP_URL = isDev ? DEV_URL : `https://127.0.0.1:${HTTPS_PORT}`;
const APP_ORIGIN = new URL(APP_URL).origin;

const serverDir = path.join(__dirname, '..', 'server');
// The app folder is read-only once packaged, so the certificate lives with the user's data.
const certDir = app.isPackaged
  ? path.join(app.getPath('userData'), 'certs')
  : path.join(serverDir, 'certs');

Menu.setApplicationMenu(null);

const isLinux = process.platform === 'linux';
// Wayland only lets apps capture through the system's own picker, so ours is skipped there.
const systemPicker = isLinux && (process.env.XDG_SESSION_TYPE === 'wayland' || !!process.env.WAYLAND_DISPLAY);
if (isLinux) {
  // Lets a shared screen include the computer's sound (PulseAudio or PipeWire).
  app.commandLine.appendSwitch('enable-features', 'PulseaudioLoopbackForScreenShare,WebRTCPipeWireCapturer');
}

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
      const pem = fs.readFileSync(path.join(certDir, 'cert.pem'));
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
    try {
      const { startServer } = await import(pathToFileURL(path.join(serverDir, 'createServer.js')).href);
      await startServer({ httpsPort: HTTPS_PORT, certDir });
      return true;
    } catch (err) {
      console.error('[Main] Failed to start signaling server:', err);
      dialog.showErrorBox('Nearcast could not start', err.code === 'EADDRINUSE'
        ? `Another program is already using port ${err.port}. Close it (it may be another copy of the Nearcast server) and open Nearcast again.`
        : String(err.message ?? err));
      return false;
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
      backgroundColor: '#090d16', // the page's own colour, so the window never flashes white
      icon: path.join(__dirname, app.isPackaged ? '../dist/logo.png' : '../public/logo.png'),
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,
        preload: path.join(__dirname, 'preload.cjs'),
        additionalArguments: systemPicker ? ['--nearcast-system-picker'] : [],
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

    // In a room, the page asks before it is closed. Electron shows no dialog for
    // that by itself: without this the close button would silently do nothing.
    win.webContents.on('will-prevent-unload', (event) => {
      const choice = dialog.showMessageBoxSync(win, {
        type: 'question',
        buttons: ['Leave and close', 'Stay'],
        defaultId: 1,
        cancelId: 1,
        title: 'Nearcast',
        message: 'Leave the room and close Nearcast?',
        detail: 'If you are hosting, the session ends for everyone, and devices using this computer as their server are disconnected.',
      });
      if (choice === 0) event.preventDefault();
    });

    win.loadFile(path.join(__dirname, 'loading.html')); // replaced once the server is up
    if (isDev && process.env.NEARCAST_DEVTOOLS) win.webContents.openDevTools();
    win.on('closed', () => app.quit());
    return win;
  }

  app.whenReady().then(async () => {
    let selectedSourceId = null;

    /**
     * Screens and windows that can be shared. On Linux with X11 the first try
     * sometimes comes back without the screens, or not at all, so it is repeated.
     */
    async function listSources() {
      const get = () => desktopCapturer.getSources({ types: ['screen', 'window'] });
      if (!isLinux || systemPicker) return get();
      let sources = [];
      for (let attempt = 1; attempt <= 4; attempt++) {
        const late = new Promise((resolve) => { setTimeout(resolve, 4000, null); });
        const found = await Promise.race([get().catch(() => null), late]);
        if (found?.some((s) => s.id.startsWith('screen'))) return found;
        console.warn(`[Capture] Try ${attempt}: ${found ? 'no screens listed' : 'no answer'}`);
        if (found?.length) sources = found;
      }
      return sources;
    }

    ipcMain.handle('get-desktop-sources', async (event) => {
      if (!fromOurPage(event)) return [];
      const sources = await listSources();
      return sources.map((s) => ({ id: s.id, name: s.name, thumbnail: s.thumbnail.toDataURL() }));
    });

    ipcMain.on('source-selected', (event, sourceId) => {
      if (fromOurPage(event) && typeof sourceId === 'string') selectedSourceId = sourceId;
    });

    // Chromium can record the computer's sound on Windows and, more recently, Linux.
    const loopback = process.platform === 'win32' || isLinux ? 'loopback' : undefined;
    session.defaultSession.setDisplayMediaRequestHandler(async (_request, callback) => {
      let sources = [];
      try {
        sources = await listSources();
      } catch { /* the system picker was cancelled */ }
      // Wayland already asked: what comes back is what the person chose.
      if (systemPicker) return callback(sources[0] ? { video: sources[0], audio: loopback } : {});
      const chosen = selectedSourceId ? sources.find((s) => s.id === selectedSourceId) : null;
      selectedSourceId = null;
      if (!chosen) return callback({});
      callback({ video: chosen, audio: chosen.id.startsWith('screen') ? loopback : undefined });
    });

    // The window opens first: making the certificate can take a few seconds.
    const win = createWindow();
    if (!isDev && !(await startSignalingServer())) return app.quit();
    if (!win.isDestroyed()) win.loadURL(APP_URL);

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow().loadURL(APP_URL);
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
