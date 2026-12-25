// The main process as it ships, with Electron itself stood in for (0.101.0):
// one running copy per profile, and nothing on its way to the disk lost when
// the app quits. The files are real, in a throwaway profile.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const Module = require('node:module');
const MAIN = require.resolve('../main.cjs');
const COPY = fileURLToPath(new URL('./fixtures/main-copy.cjs', import.meta.url));

let profile;
const copies = new Set();
beforeEach(() => { profile = mkdtempSync(join(tmpdir(), 'chuckle-main-')); });
afterEach(() => {
  copies.forEach(child => child.kill('SIGKILL'));
  copies.clear();
  rmSync(profile, { recursive: true, force: true });
});

/** A copy in a process of its own. `seen(word)` waits until it has printed that word; `words` is all it has printed. */
const copy = (options = {}) => {
  const child = spawn(process.execPath, [COPY, profile, JSON.stringify(options)], { stdio: ['pipe', 'pipe', 'inherit'] });
  copies.add(child);
  const words = [];
  child.stdout.on('data', data => words.push(...String(data).trim().split('\n')));
  const ended = new Promise(resolve => child.on('close', resolve));
  return {
    words, ended,
    seen: (word) => vi.waitFor(() => expect(words.join()).toContain(word), { timeout: 8000, interval: 10 }),
    tell: async (event) => { child.stdin.write(`${event}\n`); await vi.waitFor(() => expect(words).toContain('told')); },
    kill: () => { child.kill('SIGKILL'); return ended; }
  };
};

/** Loads main.cjs against a stand-in Electron and lets it get as far as a window, or away. */
const start = async ({ first = true, switches = {} } = {}) => {
  const handlers = new Map();
  const events = new Map();
  const updaterEvents = new Map();
  const windows = [];
  class BrowserWindow {
    constructor() {
      Object.assign(this, { minimized: false, calls: [] });
      this.webContents = { setWindowOpenHandler() {}, on() {} };
      windows.push(this);
    }
    static getAllWindows() { return windows; }
    on() {}
    loadFile() {}
    isMinimized() { return this.minimized; }
    restore() { this.calls.push('restore'); }
    show() { this.calls.push('show'); }
    focus() { this.calls.push('focus'); }
  }
  const app = {
    commandLine: { hasSwitch: name => name in switches, appendSwitch: (name, value) => { switches[name] = value; } },
    getPath: () => profile,
    getVersion: () => '0.0.0',
    isPackaged: false,
    whenReady: async () => {},
    on: (name, fn) => events.set(name, fn),
    quit: vi.fn(),
    requestSingleInstanceLock: vi.fn(() => first),
    releaseSingleInstanceLock: vi.fn()
  };
  const electron = {
    app, BrowserWindow, shell: {}, screen: { getPrimaryDisplay: () => ({ workAreaSize: { width: 1280, height: 800 } }) },
    autoUpdater: { on: (name, fn) => updaterEvents.set(name, fn) },
    Menu: { setApplicationMenu() {}, buildFromTemplate() {} },
    ipcMain: { handle: (channel, fn) => handlers.set(channel, fn) }
  };
  const realLoad = Module._load;
  Module._load = function load(request, parent, ...rest) {
    return request === 'electron' ? electron : realLoad.call(this, request, parent, ...rest);
  };
  try {
    for (const file of Object.keys(require.cache)) if (/[\\/]electron[\\/][^\\/]+\.cjs$/.test(file)) delete require.cache[file];
    require(MAIN);
  } finally {
    Module._load = realLoad;
  }
  await vi.waitFor(() => expect(windows.length + app.quit.mock.calls.length).toBeGreaterThan(0), { interval: 1 });
  return { app, windows, emit: (name, ...args) => events.get(name)(...args), emitUpdater: (name) => updaterEvents.get(name)(), ask: (channel, ...args) => handlers.get(channel)({}, ...args) };
};

describe('the page\'s memory', () => {
  it('is collected sooner, unless the player has flags of their own', async () => {
    const ours = {};
    await start({ switches: ours });
    expect(ours).toEqual({ 'js-flags': '--memory-saver-mode --min-semi-space-size=16' });
    const theirs = { 'js-flags': '--max-old-space-size=8192' };
    await start({ switches: theirs });
    expect(theirs).toEqual({ 'js-flags': '--max-old-space-size=8192' });
  });
});

describe('one running copy per profile', () => {
  it('opens a window in the first copy', async () => {
    const { app, windows } = await start();
    expect(app.requestSingleInstanceLock).toHaveBeenCalledTimes(1);
    expect(windows).toHaveLength(1);
    expect(app.quit).not.toHaveBeenCalled();
  });

  it('quits a second copy before it opens anything', async () => {
    const first = await start();
    const { app, windows } = await start({ first: false });
    expect(app.quit).toHaveBeenCalledTimes(1);
    expect(windows).toHaveLength(0);
    expect(first.windows[0].calls).toEqual(['show', 'focus']);
    expect(first.app.quit).not.toHaveBeenCalled();
  });

  // A folder that is read-only or has no links, no temporary folder: Electron's
  // lock says no for these exactly as it does for a second copy.
  it('opens when the lock could not be made and nobody has the profile', async () => {
    const { app, windows } = await start({ first: false });
    expect(windows).toHaveLength(1);
    expect(app.quit).not.toHaveBeenCalled();
  });

  it('still lets only one copy in where no lock can be made, or where one can be made again', async () => {
    const first = copy({ locked: false });
    await first.seen('window');
    for (const locked of [false, true]) {
      const second = copy({ locked });
      await second.ended;
      expect(second.words, `locked: ${locked}`).toEqual(['quit']);
    }
    expect(first.words).toEqual(['window', 'forward', 'forward']);
  });

  it('lets in only one of several started at the same moment', async () => {
    const all = Array.from({ length: 5 }, () => copy({ locked: false }));
    await vi.waitFor(() => expect(all.map(one => one.words[0]).sort()).toEqual(['quit', 'quit', 'quit', 'quit', 'window']), { timeout: 8000 });
  });

  it('opens after a copy that was killed', async () => {
    const first = copy();
    await first.seen('window');
    await first.kill();
    const next = copy({ locked: false });
    await next.seen('window');
    expect(next.words).toEqual(['window']);
  });

  it('waits for a copy that is closing or restarting into an update, then opens', async () => {
    for (const event of ['will-quit', 'before-quit-for-update']) {
      const first = copy();
      await first.seen('window');
      await first.tell(event);
      const next = copy({ locked: event !== 'will-quit' });
      await new Promise(resolve => setTimeout(resolve, 700));
      expect(next.words, event).toEqual([]);
      await first.kill();
      await next.seen('window');
      expect(next.words, event).toEqual(['window']);
      await next.kill();
    }
  });

  it('says why when the other copy neither answers nor goes', async () => {
    const first = copy();
    await first.seen('window');
    await first.tell('will-quit');
    const second = copy({ locked: false, hurry: 20 });
    await second.ended;
    expect(second.words).toHaveLength(2);
    expect(second.words[0]).toMatch(/^dialog ChuckleMagic could not open Another copy of ChuckleMagic seems to be using your saved data/);
    expect(second.words[0]).toContain(profile);
    expect(second.words[1]).toBe('quit');
  });

  it('says the same on Windows when another computer has the lock file of a shared profile', async () => {
    const second = copy({ locked: false, windows: true, hurry: 20 });
    await second.ended;
    expect(second.words[0]).toMatch(/^dialog ChuckleMagic could not open/);
    expect(second.words.slice(1)).toEqual(['quit']);
    // With the lock its own, the file is held by this very copy.
    const only = copy({ locked: true, windows: true });
    await only.seen('window');
  });

  it('brings the first window forward when a second copy is started', async () => {
    const { windows, emit } = await start();
    emit('second-instance');
    expect(windows[0].calls).toEqual(['show', 'focus']);
    windows[0].minimized = true;
    emit('second-instance');
    expect(windows[0].calls.slice(2)).toEqual(['restore', 'show', 'focus']);
    windows.length = 0;
    expect(() => emit('second-instance')).not.toThrow();
  });

  it('gives the profile up when it restarts into an update, or the new version would find it taken', async () => {
    const { app, emitUpdater } = await start();
    expect(app.releaseSingleInstanceLock).not.toHaveBeenCalled();
    emitUpdater('before-quit-for-update');
    expect(app.releaseSingleInstanceLock).toHaveBeenCalledTimes(1);
  });
});

describe('quitting', () => {
  it('finishes the saves still on their way, then quits', async () => {
    const { app, emit, ask } = await start();
    const match = JSON.stringify({ gameState: { pad: 'x'.repeat(3 * 1024 * 1024) } });
    ask('write-save', match);
    ask('write-decks', '{"decks":[1]}');
    const event = { preventDefault: vi.fn() };
    emit('will-quit', event);
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
    expect(app.quit).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(app.quit).toHaveBeenCalledTimes(1), { timeout: 5000 });
    expect(readFileSync(join(profile, 'saves', 'current.json'), 'utf8')).toBe(match);
    expect(readFileSync(join(profile, 'decks', 'library.json'), 'utf8')).toBe('{"decks":[1]}');
    // The quit it asked for itself goes straight through.
    const again = { preventDefault: vi.fn() };
    emit('will-quit', again);
    expect(again.preventDefault).not.toHaveBeenCalled();
  });

  it('does not hold up a quit with nothing to finish', async () => {
    const { emit, ask } = await start();
    await ask('write-save', '{"gameState":{}}');
    const event = { preventDefault: vi.fn() };
    emit('will-quit', event);
    expect(event.preventDefault).not.toHaveBeenCalled();
  });
});

describe('the saved files', () => {
  it('keeps a backup of each of the four, and falls back to it', async () => {
    const { ask } = await start();
    const { writeFileSync } = await import('node:fs');
    const places = { save: ['saves', 'current'], decks: ['decks', 'library'], personas: ['personas', 'library'], hangout: ['hangout', 'rooms'] };
    const textOf = { save: '{"gameState":{}}', decks: '{"decks":[]}', personas: '{"personas":[]}', hangout: '{"rooms":[]}' };
    for (const [name, [folder, file]] of Object.entries(places)) {
      const live = join(profile, folder, `${file}.json`);
      expect(await ask(`read-${name}`)).toEqual({ ok: true, contents: null });
      expect(await ask(`write-${name}`, textOf[name])).toEqual({ ok: true, path: live });
      await ask(`write-${name}`, `${textOf[name]} `);
      writeFileSync(live, textOf[name].slice(0, 5));
      expect(await ask(`read-${name}`), name).toMatchObject({ ok: true, recovered: true, contents: textOf[name] });
    }
  });

  it('counts a match deleted by an older version as over, and nothing else', async () => {
    const { ask } = await start();
    for (const name of ['save', 'decks']) for (const n of [1, 2]) await ask(`write-${name}`, JSON.stringify({ decks: [n] }));
    rmSync(join(profile, 'saves', 'current.json'));
    rmSync(join(profile, 'decks', 'library.json'));
    expect(await ask('read-save')).toEqual({ ok: true, contents: null });
    expect(await ask('read-decks')).toEqual({ ok: true, recovered: true, contents: '{"decks":[1]}' });
  });

  it('deletes the saved match together with its backup', async () => {
    const { ask } = await start();
    await ask('write-save', '{"gameState":{"turnNumber":1}}');
    await ask('write-save', '{"gameState":{"turnNumber":2}}');
    expect(readdirSync(join(profile, 'saves'))).toHaveLength(2);
    expect(await ask('delete-save')).toEqual({ ok: true });
    expect(readdirSync(join(profile, 'saves'))).toEqual([]);
    expect(await ask('read-save')).toEqual({ ok: true, contents: null });
  });
});
