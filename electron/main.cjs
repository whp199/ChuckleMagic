// Electron main process. CommonJS (.cjs) because package.json is "type": "module".
const { app, BrowserWindow, shell, Menu, ipcMain, screen } = require('electron');
const path = require('path');
const { windowGeometryFor, relaxMinimumSizeInFullScreen } = require('./windowGeometry.cjs');
const { registerUpdater } = require('./updater.cjs');

const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);

// Debug capture (0.4.0). The renderer has no filesystem access, so it hands
// the serialised capture here. Written under userData/debug/, plus a stable
// `latest.json` so a bug report can be read without naming a timestamp.
//
// Writes ONLY to that directory and only what the renderer sends — no path
// comes from the renderer at all.
ipcMain.handle('write-debug-log', async (_event, contents) => {
  if (typeof contents !== 'string' || contents.length === 0) {
    return { ok: false, error: 'Nothing to write.' };
  }
  if (contents.length > 32 * 1024 * 1024) {
    return { ok: false, error: 'Debug capture is too large to write (>32MB).' };
  }
  try {
    const fs = require('fs/promises');
    const dir = path.join(app.getPath('userData'), 'debug');
    await fs.mkdir(dir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const file = path.join(dir, `debug-${stamp}.json`);
    await fs.writeFile(file, contents, 'utf8');
    await fs.writeFile(path.join(dir, 'latest.json'), contents, 'utf8');
    return { ok: true, path: file, latest: path.join(dir, 'latest.json') };
  } catch (err) {
    return { ok: false, error: `Could not write debug log: ${err.message}` };
  }
});

// Save/resume (0.4.1). One continuous match, written under
// userData/saves/current.json — same directory-scoping discipline as the
// debug log: no renderer-supplied path, a size cap, writes confined to this
// one file. Unlike the debug log, this also has to be READ back by the app.
const saveFilePath = () => path.join(app.getPath('userData'), 'saves', 'current.json');

ipcMain.handle('write-save', async (_event, contents) => {
  if (typeof contents !== 'string' || contents.length === 0) {
    return { ok: false, error: 'Nothing to save.' };
  }
  if (contents.length > 16 * 1024 * 1024) {
    return { ok: false, error: 'Save is too large to write (>16MB).' };
  }
  try {
    const fs = require('fs/promises');
    const file = saveFilePath();
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, contents, 'utf8');
    return { ok: true, path: file };
  } catch (err) {
    return { ok: false, error: `Could not write save: ${err.message}` };
  }
});

ipcMain.handle('read-save', async () => {
  try {
    const fs = require('fs/promises');
    const contents = await fs.readFile(saveFilePath(), 'utf8');
    return { ok: true, contents };
  } catch (err) {
    if (err.code === 'ENOENT') return { ok: true, contents: null };
    return { ok: false, error: `Could not read save: ${err.message}` };
  }
});

ipcMain.handle('delete-save', async () => {
  try {
    const fs = require('fs/promises');
    await fs.unlink(saveFilePath());
    return { ok: true };
  } catch (err) {
    if (err.code === 'ENOENT') return { ok: true }; // already gone is success
    return { ok: false, error: `Could not delete save: ${err.message}` };
  }
});

// Deck library (0.5.1). Saved decklists, written under
// userData/decks/library.json — deliberately a SEPARATE file from the match
// slot so neither can corrupt the other. Same discipline: no renderer-supplied
// path, a size cap, ENOENT reads as empty.
const decksFilePath = () => path.join(app.getPath('userData'), 'decks', 'library.json');

ipcMain.handle('write-decks', async (_event, contents) => {
  if (typeof contents !== 'string' || contents.length === 0) {
    return { ok: false, error: 'Nothing to save.' };
  }
  if (contents.length > 4 * 1024 * 1024) {
    return { ok: false, error: 'Deck library is too large to write (>4MB).' };
  }
  try {
    const fs = require('fs/promises');
    const file = decksFilePath();
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, contents, 'utf8');
    return { ok: true, path: file };
  } catch (err) {
    return { ok: false, error: `Could not write deck library: ${err.message}` };
  }
});

ipcMain.handle('read-decks', async () => {
  try {
    const fs = require('fs/promises');
    const contents = await fs.readFile(decksFilePath(), 'utf8');
    return { ok: true, contents };
  } catch (err) {
    if (err.code === 'ENOENT') return { ok: true, contents: null };
    return { ok: false, error: `Could not read deck library: ${err.message}` };
  }
});

// Persona library (0.8.0 S3). Character cards the user added, portraits
// included as data URLs — hence the larger cap. Same discipline as the deck
// box: its own file, no renderer-supplied path, ENOENT reads as empty.
const personasFilePath = () => path.join(app.getPath('userData'), 'personas', 'library.json');

ipcMain.handle('write-personas', async (_event, contents) => {
  if (typeof contents !== 'string' || contents.length === 0) {
    return { ok: false, error: 'Nothing to save.' };
  }
  if (contents.length > 48 * 1024 * 1024) {
    return { ok: false, error: 'Persona library is too large to write (>48MB) — use smaller portraits.' };
  }
  try {
    const fs = require('fs/promises');
    const file = personasFilePath();
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, contents, 'utf8');
    return { ok: true, path: file };
  } catch (err) {
    return { ok: false, error: `Could not write persona library: ${err.message}` };
  }
});

ipcMain.handle('read-personas', async () => {
  try {
    const fs = require('fs/promises');
    const contents = await fs.readFile(personasFilePath(), 'utf8');
    return { ok: true, contents };
  } catch (err) {
    if (err.code === 'ENOENT') return { ok: true, contents: null };
    return { ok: false, error: `Could not read persona library: ${err.message}` };
  }
});

// Brew Night rooms (0.96.0). The tables in progress — the cards opened, the
// deck so far, the conversation — written under userData/hangout/rooms.json.
// Same discipline as the deck box: its own file, no renderer-supplied path, a
// size cap, ENOENT reads as empty.
const hangoutFilePath = () => path.join(app.getPath('userData'), 'hangout', 'rooms.json');

ipcMain.handle('write-hangout', async (_event, contents) => {
  if (typeof contents !== 'string' || contents.length === 0) {
    return { ok: false, error: 'Nothing to save.' };
  }
  if (contents.length > 8 * 1024 * 1024) {
    return { ok: false, error: 'Brew Night rooms are too large to write (>8MB).' };
  }
  try {
    const fs = require('fs/promises');
    const file = hangoutFilePath();
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, contents, 'utf8');
    return { ok: true, path: file };
  } catch (err) {
    return { ok: false, error: `Could not write Brew Night rooms: ${err.message}` };
  }
});

ipcMain.handle('read-hangout', async () => {
  try {
    const fs = require('fs/promises');
    const contents = await fs.readFile(hangoutFilePath(), 'utf8');
    return { ok: true, contents };
  } catch (err) {
    if (err.code === 'ENOENT') return { ok: true, contents: null };
    return { ok: false, error: `Could not read Brew Night rooms: ${err.message}` };
  }
});

const createWindow = () => {
  // Sized to the display the window opens on (a window given no position is
  // centred on the primary display), so neither the window nor its minimum
  // is ever taller than the work area — and the minimum is lifted while the
  // window is fullscreen. Bug report #2 on the tracker (Windows 10): with a
  // fixed 1280×800 minimum, a display shorter than that had the maximized or
  // fullscreen window laid out taller than the screen, the hand under the
  // taskbar. The rules are in windowGeometry.cjs, with their test.
  const geometry = windowGeometryFor(screen.getPrimaryDisplay().workAreaSize);
  const win = new BrowserWindow({
    ...geometry,
    backgroundColor: '#07050a',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  relaxMinimumSizeInFullScreen(win, () =>
    windowGeometryFor(screen.getDisplayMatching(win.getBounds()).workAreaSize));

  // External links (setup-wizard guides etc.) open in the system browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    const isAppUrl = isDev
      ? url.startsWith(process.env.VITE_DEV_SERVER_URL)
      : url.startsWith('file://');
    if (!isAppUrl) {
      event.preventDefault();
      if (url.startsWith('http://') || url.startsWith('https://')) {
        shell.openExternal(url);
      }
    }
  });

  if (isDev) {
    win.loadURL(process.env.VITE_DEV_SERVER_URL);
    win.webContents.openDevTools({ mode: 'detach' });
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
};

app.whenReady().then(() => {
  // Minimal hidden menu: keeps Ctrl+= / Ctrl+- / Ctrl+0 zoom and F11
  // fullscreen accelerators working (important on 4K displays)
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { role: 'viewMenu' }
  ]));
  // The update checker (0.25.0): IPC only — the renderer decides when to ask.
  registerUpdater();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
