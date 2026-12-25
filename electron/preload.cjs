const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld(
  'electron',
  {
    // You can add native bridges here later (e.g. for file system access)
    isDesktop: true,
    // Left out where the system shows its own picker (Linux with Wayland).
    ...(process.argv.includes('--nearcast-system-picker') ? {} : {
      getSources: () => ipcRenderer.invoke('get-desktop-sources'),
      selectSource: (sourceId) => ipcRenderer.send('source-selected', sourceId),
    }),
  }
);
