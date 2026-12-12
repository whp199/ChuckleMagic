// The update checker and installer (0.25.0): electron-updater against the
// releases on GitHub, driven from the renderer over IPC. The rules — which
// copies can install, the test feed, the state after each event — are in
// updateCore.cjs. Nothing downloads until the player asks: the check only
// reads the newest release's manifest; "Download" fetches the installer or
// AppImage and verifies its SHA-512; "Restart to update" installs it (and a
// downloaded update also installs when the app quits).
const { app, ipcMain, shell, BrowserWindow } = require('electron');
const core = require('./updateCore.cjs');

let updater = null;
let state = null;

const broadcast = () => {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send('updater-state', state);
  }
};
const dispatch = (event) => { state = core.reduce(state, event); broadcast(); };
const messageOf = (err) => (err && (err.message || String(err))) || 'The update could not be completed.';

const copyFacts = () => ({ platform: process.platform, isPackaged: app.isPackaged, appImagePath: process.env.APPIMAGE });
const currentMode = () => core.installModeFor(copyFacts());

// The updater class is chosen here rather than by electron-updater's own
// detection: a copy that is not an AppImage checks through the AppImage
// updater (forced active) and never downloads, which is what 'download' mode
// means — the .deb's own updater would install the package as root.
const getUpdater = () => {
  if (updater) return updater;
  const { NsisUpdater, AppImageUpdater } = require('electron-updater');
  // With no loopback override, electron-updater reads the packaged app-update.yml.
  const feed = core.testFeedFrom(process.env.CHUCKLEMAGIC_UPDATE_FEED);
  updater = process.platform === 'win32' ? new NsisUpdater(feed) : new AppImageUpdater(feed);
  updater.autoDownload = false;
  updater.autoInstallOnAppQuit = true;
  updater.allowDowngrade = false;
  if (state.mode === 'download') updater.forceDevUpdateConfig = true;
  updater.logger = { info() {}, debug() {}, warn: (...a) => console.warn('[updater]', ...a), error: (...a) => console.error('[updater]', ...a) };
  updater.on('checking-for-update', () => dispatch({ type: 'checking' }));
  updater.on('update-available', info => dispatch({ type: 'available', info }));
  updater.on('update-not-available', info => dispatch({ type: 'none', info }));
  updater.on('download-progress', progress => dispatch({ type: 'progress', progress }));
  updater.on('update-downloaded', info => dispatch({ type: 'downloaded', info }));
  updater.on('error', err => dispatch({ type: 'error', message: messageOf(err) }));
  return updater;
};

const registerUpdater = () => {
  state = core.initialState(currentMode(), app.getVersion(), core.targetFor(copyFacts()));

  ipcMain.handle('updater-state', () => state);

  ipcMain.handle('updater-check', async () => {
    if (state.mode === 'none' || ['checking', 'downloading', 'downloaded'].includes(state.status)) return state;
    try {
      await getUpdater().checkForUpdates();
    } catch (err) {
      dispatch({ type: 'error', message: messageOf(err) });
    }
    return state;
  });

  ipcMain.handle('updater-download', () => {
    if (state.mode !== 'install' || state.status !== 'available') return state;
    dispatch({ type: 'download-started' });
    getUpdater().downloadUpdate().catch(err => dispatch({ type: 'error', message: messageOf(err) }));
    return state;
  });

  ipcMain.handle('updater-install', () => {
    if (state.status !== 'downloaded') return false;
    // Silent, and the new version starts once it is in place.
    setImmediate(() => getUpdater().quitAndInstall(true, true));
    return true;
  });

  // The page is always the project's own release list — no URL comes from
  // the renderer.
  ipcMain.handle('updater-open-page', async () => {
    await shell.openExternal(core.releasePageFor(state.latest && state.latest.version));
    return true;
  });
};

module.exports = { registerUpdater };
