// The one saved file (electron/safeStore.cjs, 0.101.0), on a real folder. What
// a kill does to it is in safe-store-kill.test.js; here is everything a kill is
// too blunt to show: the order of the steps, the backup, what a read answers
// when something is wrong, and what is never written over.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import realFs from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { createSafeStore } = require('../safeStore.cjs');

let root;
let dir;
let live;
let backup;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'chuckle-store-'));
  dir = join(root, 'decks');
  live = join(dir, 'library.json');
  backup = join(dir, 'library.backup.json');
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const storeOver = (options = {}) => createSafeStore({
  file: () => live, what: 'deck library', limit: 1000, tooLarge: 'Too large.',
  holds: data => Array.isArray(data?.decks), waits: [1, 1, 1], ...options
});
const library = (...decks) => JSON.stringify({ decks });
const onDisk = (text, file = live) => {
  mkdirSync(dir, { recursive: true });
  writeFileSync(file, text);
};
const files = () => readdirSync(dir).sort();
const aside = () => files().filter(name => name.includes('unreadable'));

/** The real file system with some calls replaced, and a record of the ones that change something. */
const fsWith = (replaced = {}) => {
  const steps = [];
  const noting = (name) => async (...args) => {
    steps.push([name, ...args.filter(arg => typeof arg === 'string').map(arg => arg.replace(`${dir}/`, ''))].join(' '));
    return (replaced[name] || realFs[name])(...args);
  };
  const open = async (target, flags) => {
    const handle = await (replaced.open || realFs.open)(target, flags);
    const name = target === dir ? 'folder' : target.replace(`${dir}/`, '');
    return {
      writeFile: async (...args) => { steps.push(`write ${name}`); return handle.writeFile(...args); },
      sync: async () => { steps.push(`flush ${name}`); return handle.sync(); },
      close: () => handle.close()
    };
  };
  return { steps, fs: { ...realFs, ...replaced, open, rename: noting('rename'), link: noting('link') } };
};
const failing = (code, times = Infinity) => {
  let left = times;
  return (real) => async (...args) => {
    if (left > 0) {
      left -= 1;
      throw Object.assign(new Error(`${code}: on purpose`), { code });
    }
    return real(...args);
  };
};

describe('writing', () => {
  it('flushes a temporary file, keeps the save before it, and only then swaps', async () => {
    const { fs, steps } = fsWith();
    const store = storeOver({ fs });
    expect(await store.write(library('a'))).toEqual({ ok: true, path: live });
    expect(steps).toEqual(['write library.json.tmp', 'flush library.json.tmp', 'rename library.json.tmp library.json', 'flush folder']);
    steps.length = 0;
    await store.write(library('a', 'b'));
    expect(steps).toEqual([
      'write library.json.tmp', 'flush library.json.tmp',
      'link library.json library.backup.json.tmp', 'rename library.backup.json.tmp library.backup.json',
      'rename library.json.tmp library.json', 'flush folder'
    ]);
    expect(readFileSync(live, 'utf8')).toBe(library('a', 'b'));
    expect(readFileSync(backup, 'utf8')).toBe(library('a'));
    expect(files()).toEqual(['library.backup.json', 'library.json']);
  });

  it('copies the backup on a drive that cannot give a file two names', async () => {
    const { fs, steps } = fsWith({ link: failing('ENOTSUP')(realFs.link) });
    const store = storeOver({ fs });
    await store.write(library('a'));
    await store.write(library('b'));
    expect(readFileSync(backup, 'utf8')).toBe(library('a'));
    expect(steps).toContain('flush library.backup.json.tmp');
    expect(files()).toEqual(['library.backup.json', 'library.json']);
  });

  it('runs writes one at a time, in the order they were asked for', async () => {
    let open = 0;
    let most = 0;
    const store = storeOver({
      fs: {
        ...realFs,
        mkdir: async (...args) => { open += 1; most = Math.max(most, open); return realFs.mkdir(...args); },
        rename: async (from, to) => { await realFs.rename(from, to); if (to === live) open -= 1; }
      }
    });
    const answers = await Promise.all(Array.from({ length: 30 }, (_one, i) => store.write(library(i))));
    expect(answers.every(one => one.ok)).toBe(true);
    expect(most).toBe(1);
    expect(readFileSync(live, 'utf8')).toBe(library(29));
    expect(readFileSync(backup, 'utf8')).toBe(library(28));
  });

  it('answers a read in its turn, after the writes asked for before it', async () => {
    const store = storeOver();
    store.write(library('a'));
    store.write(library('b'));
    const read = store.read();
    store.write(library('c'));
    expect(await read).toEqual({ ok: true, contents: library('b') });
    await store.settled();
    expect(readFileSync(live, 'utf8')).toBe(library('c'));
  });

  it('knows when it is busy, and settles when it is not', async () => {
    const store = storeOver();
    expect(store.busy()).toBe(false);
    store.write(library('a'));
    expect(store.busy()).toBe(true);
    await store.settled();
    expect(store.busy()).toBe(false);
    expect(readFileSync(live, 'utf8')).toBe(library('a'));
  });

  it('waits out a program that holds the file for a moment, as Windows reports it', async () => {
    for (const code of ['EPERM', 'EACCES', 'EBUSY']) {
      const { fs } = fsWith({ rename: failing(code, 3)(realFs.rename) });
      expect((await storeOver({ fs }).write(library(code))).ok, code).toBe(true);
      expect(readFileSync(live, 'utf8')).toBe(library(code));
    }
  });

  it('gives up on one that holds it for good, and leaves what was saved alone', async () => {
    onDisk(library('kept'));
    const rename = async (from, to) => {
      if (to === live) throw Object.assign(new Error('EBUSY: held'), { code: 'EBUSY' });
      return realFs.rename(from, to);
    };
    expect(await storeOver({ fs: { ...realFs, rename } }).write(library('new'))).toEqual({ ok: false, error: 'Could not write deck library: EBUSY: held' });
    expect(readFileSync(live, 'utf8')).toBe(library('kept'));
    expect(files()).toEqual(['library.backup.json', 'library.json']);
  });

  it('leaves both copies alone when the disk is full', async () => {
    const store = storeOver();
    await store.write(library('a'));
    await store.write(library('b'));
    const open = async (target, flags) => {
      const handle = await realFs.open(target, flags);
      if (flags === 'w') handle.writeFile = async () => { throw Object.assign(new Error('ENOSPC: no space left on device'), { code: 'ENOSPC' }); };
      return handle;
    };
    const full = storeOver({ fs: { ...realFs, open } });
    expect(await full.write(library('c'))).toEqual({ ok: false, error: 'Could not write deck library: ENOSPC: no space left on device' });
    expect([readFileSync(live, 'utf8'), readFileSync(backup, 'utf8')]).toEqual([library('b'), library('a')]);
    expect(files()).toEqual(['library.backup.json', 'library.json']);
    // And it goes on saving once there is room.
    expect((await store.write(library('d'))).ok).toBe(true);
  });

  it('does not let a damaged file push the last good backup out', async () => {
    const store = storeOver();
    await store.write(library('a'));
    await store.write(library('b'));
    onDisk('{"decks":["b"');
    expect((await store.write(library('c'))).ok).toBe(true);
    expect(readFileSync(live, 'utf8')).toBe(library('c'));
    expect(readFileSync(backup, 'utf8')).toBe(library('a'));
    // Moved out of the way, not written over.
    expect(aside()).toHaveLength(1);
    expect(readFileSync(join(dir, aside()[0]), 'utf8')).toBe('{"decks":["b"');
  });

  it('will not write over a damaged file it cannot move', async () => {
    onDisk('half a fi');
    const rename = async (from, to) => {
      if (from === live) throw Object.assign(new Error('EPERM: not moving'), { code: 'EPERM' });
      return realFs.rename(from, to);
    };
    expect((await storeOver({ fs: { ...realFs, rename } }).write(library('new'))).ok).toBe(false);
    expect(readFileSync(live, 'utf8')).toBe('half a fi');
  });

  it('refuses what is not text, and more than it may hold', async () => {
    const store = storeOver();
    for (const nothing of [undefined, null, '', 7, {}]) expect(await store.write(nothing)).toEqual({ ok: false, error: 'Nothing to save.' });
    expect(await store.write('x'.repeat(1001))).toEqual({ ok: false, error: 'Too large.' });
    expect(existsSync(dir)).toBe(false);
  });
});

describe('reading', () => {
  it('says nothing was saved only when neither copy is there', async () => {
    expect(await storeOver().read()).toEqual({ ok: true, contents: null });
    await storeOver().write(library('a'));
    expect(await storeOver().read()).toEqual({ ok: true, contents: library('a') });
  });

  it('goes back to the backup for a file cut short, emptied, or not one of ours, and says so once', async () => {
    for (const wreck of [library('a', 'b').slice(0, 9), '', '\0\0\0\0', 'null', '{"decks":"twelve"}', '[]']) {
      rmSync(dir, { recursive: true, force: true });
      const store = storeOver();
      await store.write(library('a'));
      await store.write(library('a', 'b'));
      onDisk(wreck);
      const answer = await store.read();
      expect(answer, wreck).toMatchObject({ ok: true, recovered: true, contents: library('a') });
      expect(readFileSync(answer.kept, 'utf8'), wreck).toBe(wreck);
      // The backup is live again, and still the backup.
      expect(await store.read(), wreck).toEqual({ ok: true, contents: library('a') });
      expect(readFileSync(backup, 'utf8')).toBe(library('a'));
      // And the next save is an ordinary one.
      expect((await store.write(library('c'))).ok).toBe(true);
      expect([readFileSync(live, 'utf8'), readFileSync(backup, 'utf8')]).toEqual([library('c'), library('a')]);
    }
  });

  it('goes back to the backup when the file itself is gone', async () => {
    onDisk(library('a'), backup);
    expect(await storeOver().read()).toEqual({ ok: true, recovered: true, contents: library('a') });
    expect(readFileSync(live, 'utf8')).toBe(library('a'));
  });

  // Versions before 0.101 delete the match by its live file alone.
  it('does not bring back a file that an older version deleted, when it is one that gets deleted', async () => {
    const saves = () => storeOver({ deletable: true });
    await saves().write(library('a'));
    await saves().write(library('b'));
    unlinkSync(live);
    for (let i = 0; i < 2; i += 1) expect(await saves().read()).toEqual({ ok: true, contents: null });
    expect(readFileSync(backup, 'utf8')).toBe(library('a'));
    // Anything else that is missing has been lost.
    expect(await storeOver().read()).toEqual({ ok: true, recovered: true, contents: library('a') });
  });

  it('still goes back to the backup when a save was cut short, whatever may be deleted', async () => {
    for (const trace of ['library.unreadable-2026-01-01.json', 'library.json.tmp']) {
      rmSync(dir, { recursive: true, force: true });
      onDisk(library('a'), backup);
      onDisk('half a fi', join(dir, trace));
      expect(await storeOver({ deletable: true }).read(), trace).toEqual({ ok: true, recovered: true, contents: library('a') });
    }
    // Nor when the folder cannot be listed, and so nothing is known.
    rmSync(dir, { recursive: true, force: true });
    onDisk(library('a'), backup);
    const readdir = failing('EACCES')(realFs.readdir);
    expect(await storeOver({ deletable: true, fs: { ...realFs, readdir } }).read()).toMatchObject({ recovered: true });
  });

  it('never calls two damaged copies "nothing saved", and keeps both', async () => {
    onDisk('{"decks":[1,');
    onDisk('{"dec', backup);
    const answer = await storeOver().read();
    expect(answer).toMatchObject({ ok: false, damaged: true, error: 'Could not read deck library: the file is damaged and there is no good backup.' });
    expect(readFileSync(answer.kept, 'utf8')).toBe('{"decks":[1,');
    expect(aside().map(name => readFileSync(join(dir, name), 'utf8')).sort()).toEqual(['{"dec', '{"decks":[1,']);
    // What is written from now on touches neither.
    await storeOver().write(library('new'));
    expect(aside()).toHaveLength(2);
  });

  it('keeps a damaged file from an older version that never made a backup', async () => {
    onDisk('{"decks":[{"name":"Lath');
    const answer = await storeOver().read();
    expect(answer.ok).toBe(false);
    expect(readFileSync(answer.kept, 'utf8')).toBe('{"decks":[{"name":"Lath');
  });

  it('goes on failing while a damaged file cannot be moved', async () => {
    onDisk('half a fi');
    const store = storeOver({ fs: { ...realFs, rename: failing('EPERM')(realFs.rename) } });
    for (let i = 0; i < 2; i += 1) expect(await store.read()).toMatchObject({ ok: false, damaged: true });
    expect(readFileSync(live, 'utf8')).toBe('half a fi');
  });

  it('does not touch, or go behind, a file that is there and cannot be opened', async () => {
    const store = storeOver();
    await store.write(library('a'));
    await store.write(library('a', 'b'));
    const locked = storeOver({ fs: { ...realFs, readFile: failing('EIO')(realFs.readFile) } });
    // The backup is older than what is there: offering it would invite a save over the newer one.
    expect(await locked.read()).toEqual({ ok: false, error: 'Could not read deck library: EIO: on purpose' });
    expect(files()).toEqual(['library.backup.json', 'library.json']);
    expect(await store.read()).toEqual({ ok: true, contents: library('a', 'b') });
  });

  it('waits out a program that holds the file for a moment', async () => {
    onDisk(library('a'));
    const store = storeOver({ fs: { ...realFs, readFile: failing('EBUSY', 3)(realFs.readFile) } });
    expect(await store.read()).toEqual({ ok: true, contents: library('a') });
  });
});

describe('deleting', () => {
  it('takes the backup, the leftovers and the damaged copies with it, and nothing else', async () => {
    const store = storeOver();
    await store.write(library('a'));
    await store.write(library('b'));
    onDisk('wreck');
    await store.read();
    onDisk('half', `${live}.tmp`);
    onDisk('theirs', join(dir, 'library-copy.json'));
    expect(await store.remove()).toEqual({ ok: true });
    expect(files()).toEqual(['library-copy.json']);
    expect(await store.read()).toEqual({ ok: true, contents: null });
  });

  it('counts a save that is not there as deleted', async () => {
    expect(await storeOver().remove()).toEqual({ ok: true });
  });

  it('leaves the save there, not an older one, when it cannot finish', async () => {
    const store = storeOver();
    await store.write(library('old'));
    await store.write(library('new'));
    const unlink = async (target) => {
      if (target === live) throw Object.assign(new Error('EIO: on purpose'), { code: 'EIO' });
      return realFs.unlink(target);
    };
    expect(await storeOver({ fs: { ...realFs, unlink } }).remove()).toEqual({ ok: false, error: 'Could not delete deck library: EIO: on purpose' });
    expect(await store.read()).toEqual({ ok: true, contents: library('new') });
  });
});

// Windows gives links only to those it trusts with them.
const canLink = (() => {
  const at = mkdtempSync(join(tmpdir(), 'chuckle-link-'));
  try { symlinkSync(join(at, 'a'), join(at, 'b')); return true; } catch { return false; } finally { rmSync(at, { recursive: true, force: true }); }
})();

describe.skipIf(!canLink)('a file kept elsewhere, with a link to it here', () => {
  let elsewhere;
  let target;
  beforeEach(() => {
    elsewhere = join(realpathSync(root), 'synced');
    target = join(elsewhere, 'decks.json');
    mkdirSync(elsewhere);
    mkdirSync(dir);
  });
  const isLink = () => lstatSync(live).isSymbolicLink();

  it('is written where it is, with its backup beside it, and the link stays', async () => {
    for (const link of [target, join('..', 'synced', 'decks.json')]) {
      rmSync(live, { force: true });
      writeFileSync(target, library('a'));
      symlinkSync(link, live);
      expect(await storeOver().write(library('a', 'b'))).toEqual({ ok: true, path: target });
      expect(isLink(), link).toBe(true);
      expect(readFileSync(target, 'utf8')).toBe(library('a', 'b'));
      expect(readdirSync(elsewhere).sort()).toEqual(['decks.backup.json', 'decks.json']);
      expect(files()).toEqual(['library.json']);
      writeFileSync(target, 'half a fi');
      expect(await storeOver().read()).toMatchObject({ ok: true, recovered: true, contents: library('a') });
      expect(isLink()).toBe(true);
      await storeOver().remove();
      expect(readdirSync(elsewhere)).toEqual([]);
    }
  });

  it('is written there again after it was deleted, and never beside the link while its folder is away', async () => {
    symlinkSync(target, live);
    expect((await storeOver().write(library('a'))).ok).toBe(true);
    expect(readFileSync(target, 'utf8')).toBe(library('a'));
    rmSync(elsewhere, { recursive: true });
    expect((await storeOver().write(library('b'))).ok).toBe(false);
    expect(existsSync(elsewhere)).toBe(false);
    expect(isLink()).toBe(true);
    expect(files()).toEqual(['library.json']);
  });
});
