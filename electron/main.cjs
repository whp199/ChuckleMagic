// Electron main process. CommonJS (.cjs) because package.json is "type": "module".
const { app, autoUpdater, BrowserWindow, dialog, shell, Menu, ipcMain, screen } = require('electron');
const { createHash } = require('crypto');
const { closeSync, openSync, realpathSync, statSync } = require('fs');
const { tmpdir } = require('os');
const net = require('net');
const path = require('path');
const { windowGeometryFor, relaxMinimumSizeInFullScreen } = require('./windowGeometry.cjs');
const { registerUpdater } = require('./updater.cjs');
const { createSafeStore } = require('./safeStore.cjs');

const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);

// Every pass of priority builds a table and lays it out, and a moment later
// both are garbage. Left alone, the page's memory grows to three times what is
// in use before that goes: 300 MB and more in a four-seat match. Here it is
// collected sooner, and the space for new objects starts at 16 MB, so that the
// many small collections of the short-lived ones do not cost the time instead.
// The page's process reads this when it starts, so it is set before there is a
// window. A player's own --js-flags wins.
if (!app.commandLine.hasSwitch('js-flags')) app.commandLine.appendSwitch('js-flags', '--memory-saver-mode --min-semi-space-size=16');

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

// Everything the app keeps for the player goes through one kind of file
// (0.101.0, safeStore.cjs): written beside the live one and swapped in, the
// save before it kept as a backup, and "could not be read" never answered as
// "nothing there". No path ever comes from the renderer, each has a size cap,
// and each has a file of its own so that none can harm another.
const inUserData = (...parts) => () => path.join(app.getPath('userData'), ...parts);
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const stores = {
  // Save/resume (0.4.1). One continuous match. What is in it, and whether this
  // version can open it, is the renderer's business (matchPersistence.js).
  save: createSafeStore({
    file: inUserData('saves', 'current.json'), what: 'save', holds: isObject, deletable: true,
    limit: 16 * 1024 * 1024, tooLarge: 'Save is too large to write (>16MB).'
  }),
  // Deck library (0.5.1). Saved decklists.
  decks: createSafeStore({
    file: inUserData('decks', 'library.json'), what: 'deck library', holds: data => Array.isArray(data?.decks),
    limit: 4 * 1024 * 1024, tooLarge: 'Deck library is too large to write (>4MB).'
  }),
  // Persona library (0.8.0 S3). Character cards the user added, portraits
  // included as data URLs — hence the larger cap.
  personas: createSafeStore({
    file: inUserData('personas', 'library.json'), what: 'persona library', holds: data => Array.isArray(data?.personas),
    limit: 48 * 1024 * 1024, tooLarge: 'Persona library is too large to write (>48MB) — use smaller portraits.'
  }),
  // Brew Night rooms (0.96.0). The tables in progress — the cards opened, the
  // deck so far, the conversation.
  hangout: createSafeStore({
    file: inUserData('hangout', 'rooms.json'), what: 'Brew Night rooms', holds: data => Array.isArray(data?.rooms),
    limit: 8 * 1024 * 1024, tooLarge: 'Brew Night rooms are too large to write (>8MB).'
  })
};
for (const [name, store] of Object.entries(stores)) {
  ipcMain.handle(`write-${name}`, (_event, contents) => store.write(contents));
  ipcMain.handle(`read-${name}`, () => store.read());
}
ipcMain.handle('delete-save', () => stores.save.remove());

// A save still on its way to the disk when the last window closes is finished
// before the app goes. Five seconds is for a drive that has stopped answering.
let waitedToQuit = false;
let leaving = false; // on the way out: another copy may wait for this one, but not hand over to it
app.on('will-quit', (event) => {
  leaving = true;
  if (waitedToQuit || !Object.values(stores).some(store => store.busy())) return;
  waitedToQuit = true;
  event.preventDefault();
  Promise.race([
    Promise.all(Object.values(stores).map(store => store.settled())),
    new Promise(resolve => setTimeout(resolve, 5000))
  ]).then(() => app.quit());
});

// One running copy per profile (0.101.0): two would each write over what the
// other had just saved. A second launch hands over to the first and goes.
//
// Electron's own lock does the handing over, but it cannot decide. It says no
// when another copy has the profile, and also when it could not make its lock
// file: a read-only folder, a drive without links, no temporary folder. Going
// away on that left a player with an app that never opened and never said why.
//
// What decides is a name that one process at a time can hold: a named pipe on
// Windows, an abstract socket on Linux. It needs no file, so nothing is left
// behind, and the system takes it back when its holder ends, however it ends.
// A new copy calls the name first. An answer means that another copy is in use,
// and has come forward. No answer and the name still taken means that the other
// is closing: this one waits for it, and says so if that takes too long.
const PATIENCE_MS = 10000; // longer than a closing copy may take over its saves

const comeForward = () => {
  const [win] = BrowserWindow.getAllWindows();
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
};
app.on('second-instance', comeForward);

const profileName = () => {
  let folder = app.getPath('userData');
  try {
    folder = realpathSync.native(folder);
    // A sandbox can have a folder of its own at the same path.
    if (process.platform === 'linux') folder += `:${statSync(folder).dev}`;
  } catch { /* not there and cannot be made */ }
  const id = `chucklemagic-${createHash('sha256').update(folder).digest('hex').slice(0, 32)}`;
  return process.platform === 'win32' ? `\\\\.\\pipe\\${id}` : `\0${id}`;
};

/** Takes the name for as long as this process lives. Resolves to the error when it cannot. */
const takeName = (name) => new Promise(resolve => {
  const server = net.createServer(caller => {
    caller.on('error', () => {});
    if (leaving) { caller.destroy(); return; }
    comeForward();
    caller.end('open');
  });
  server.on('error', resolve);
  server.listen(name, () => resolve(null));
});

/** Is there a copy behind the name that is staying? */
const isAnswered = (name) => new Promise(resolve => {
  const call = net.connect(name);
  call.setTimeout(2000, () => call.destroy());
  call.on('error', () => {});
  call.on('data', () => { resolve(true); call.destroy(); });
  call.on('close', () => resolve(false));
});

// A name does not reach another computer, and a Windows profile can be on a
// folder that two of them share. There Electron's lock file is held open, and
// opening it for writing (never for reading) is refused as busy.
const isHeldElsewhere = () => {
  if (process.platform !== 'win32') return false;
  try {
    closeSync(openSync(path.join(app.getPath('userData'), 'lockfile'), 'r+'));
    return false;
  } catch (err) {
    return err.code === 'EBUSY';
  }
};

const claimProfile = async () => {
  // On Linux Electron makes a socket in the temporary folder for this, and the
  // whole process ends without a word when that path is too long for one.
  const fits = process.platform !== 'linux' || Buffer.byteLength(tmpdir()) <= 74;
  const locked = fits && app.requestSingleInstanceLock();
  const name = profileName();
  const until = Date.now() + PATIENCE_MS;
  let named = false;
  while (Date.now() < until) {
    if (!named) {
      if (await isAnswered(name)) return false;
      const refusal = await takeName(name);
      if (refusal && refusal.code !== 'EADDRINUSE') { // no such names here: the lock is all there is to go by
        if (locked) return true;
        break;
      }
      named = !refusal;
    }
    if (named && (locked || !isHeldElsewhere())) return true;
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  await app.whenReady(); // no dialog can be shown before
  dialog.showErrorBox('ChuckleMagic could not open', [
    'Another copy of ChuckleMagic seems to be using your saved data, and it does not answer. Two copies at once would write over each other\'s saves.',
    'Close the other copy, here or on any other computer that shares this folder, then start ChuckleMagic again. If you cannot find it, restart the computer.',
    app.getPath('userData')
  ].join('\n\n'));
  return false;
};
const isOnlyCopy = claimProfile();
isOnlyCopy.then(only => { if (!only) app.quit(); });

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

app.whenReady().then(async () => {
  if (!await isOnlyCopy) return;
  // Minimal hidden menu: keeps Ctrl+= / Ctrl+- / Ctrl+0 zoom and F11
  // fullscreen accelerators working (important on 4K displays)
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { role: 'viewMenu' }
  ]));
  // The update checker (0.25.0): IPC only — the renderer decides when to ask.
  registerUpdater();
  // "Restart to update" on Linux starts the new version while this one is still
  // closing. It would be answered and leave, and nothing would come back: so
  // this copy stops answering as soon as it is told to go, and the new one
  // waits until it has gone.
  autoUpdater.on('before-quit-for-update', () => {
    leaving = true;
    app.releaseSingleInstanceLock();
  });
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
