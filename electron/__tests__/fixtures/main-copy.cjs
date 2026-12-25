// One copy of the main process in a process of its own, for main-process.test.js
// to start beside another, to close and to kill. Electron is stood in for; what
// two copies share (the profile, the name one of them holds) is real. It prints
// a word for everything the player would notice.
//
//   node main-copy.cjs <profile> [options as JSON]
//     locked    what Electron's own lock answers
//     hurry     how many times faster its clock runs
//     windows   takes itself for Windows, where another computer holds the lock file
const fs = require('fs');
const path = require('path');
const Module = require('module');

const [profile, options = '{}'] = process.argv.slice(2);
const { locked = true, hurry = 1, windows: asWindows = false } = JSON.parse(options);
const say = (word) => fs.writeSync(1, `${word}\n`);

const began = Date.now();
const clock = Date.now;
Date.now = () => began + (clock() - began) * hurry;

if (asWindows) {
  process.chdir(fs.mkdtempSync(path.join(profile, 'pipes-'))); // elsewhere a pipe's name is a file's, and stays
  Object.defineProperty(process, 'platform', { value: 'win32' });
  const open = fs.openSync;
  fs.openSync = (file, how) => {
    if (path.basename(file) !== 'lockfile' || how === 'r') return open(file, how);
    throw Object.assign(new Error('EBUSY: resource busy or locked'), { code: 'EBUSY' });
  };
}

const events = {};
const windows = [];
class BrowserWindow {
  constructor() {
    this.webContents = { setWindowOpenHandler() {}, on() {} };
    windows.push(this);
    say('window');
  }
  static getAllWindows() { return windows; }
  on() {}
  loadFile() {}
  isMinimized() { return false; }
  show() {}
  focus() { say('forward'); }
}
const electron = {
  app: {
    commandLine: { hasSwitch: () => false, appendSwitch() {} },
    getPath: () => profile, getVersion: () => '0.0.0', isPackaged: false, whenReady: async () => {},
    on: (name, fn) => { events[name] = fn; },
    quit: () => { say('quit'); process.exit(0); },
    requestSingleInstanceLock: () => locked, releaseSingleInstanceLock() {}
  },
  BrowserWindow, shell: {}, screen: { getPrimaryDisplay: () => ({ workAreaSize: { width: 1280, height: 800 } }) },
  autoUpdater: { on: (name, fn) => { events[name] = fn; } },
  dialog: { showErrorBox: (title, text) => say(`dialog ${title} ${text.replace(/\n+/g, ' ')}`) },
  Menu: { setApplicationMenu() {}, buildFromTemplate() {} },
  ipcMain: { handle() {} }
};
const load = Module._load;
Module._load = function (request, ...rest) { return request === 'electron' ? electron : load.call(this, request, ...rest); };
require('../../main.cjs');

// What the parent writes is an event of Electron's: its window closed, or it was told to restart into an update.
process.stdin.on('data', data => String(data).trim().split('\n').forEach(name => {
  events[name]({ preventDefault() {} });
  say('told');
}));
