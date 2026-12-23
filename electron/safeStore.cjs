// One saved file that survives a bad moment (0.101.0).
//
// THE PROBLEM THIS SOLVES. The match, the deck box, the personas and the Brew
// Night rooms were each written straight onto the live file. A crash or a
// power cut half way through left half a file; the next read could not parse
// it, called that "nothing saved", and the next save wrote a library of one
// deck over the twelve that had been there.
//
// So a save never touches the live file until it is finished somewhere else:
//
//   write   library.json.tmp      the whole text, flushed to the disk
//   keep    library.backup.json   the save it replaces — when that one is good
//   swap    library.json          the temporary file, renamed over the live one
//
// A rename is all or nothing, and the live file is LINKED to the backup's name
// rather than moved there, so at every moment between two lines there is a
// whole, readable library.json on the disk.
//
// A read answers one of four things, and never confuses two of them:
//
//   { ok: true, contents }                    the live file
//   { ok: true, contents, recovered: true }   it was missing or damaged; this is
//                                             the backup, now live again
//   { ok: true, contents: null }              nothing was ever saved
//   { ok: false, error }                      there IS something, and it could
//                                             not be read (`damaged: true` when
//                                             neither copy makes sense)
//
// A damaged file is renamed out of the way (library.unreadable-<when>.json,
// `kept` in the answer), never written over: a person may still get something
// out of it. A file that merely could not be OPENED is left exactly where it is
// — it may be perfectly good, and held for a moment by a virus scanner.
//
// A player may keep the file somewhere else, in a folder that is synced, and
// leave a link to it here. All of the above then happens where the link leads:
// a rename onto the link itself would put an ordinary file in its place, and
// the other one would never be written again.
//
// `deletable` is for a file that versions before 0.101 delete on their own.
// They know nothing of the backup, so a player who goes back to one, ends the
// match there and updates again has a backup and no live file. Nothing here
// ever leaves that behind without a trace of its own (a damaged file set aside,
// a temporary one), so without a trace it means that the match is over. The
// backup itself is not touched: the next match clears it away.
//
// Jobs on one file run one at a time, in the order they were asked for.
// Nothing here knows about Electron; `fs` can be replaced for a test.
const path = require('path');

// What Windows answers while another program has the file open. The same codes
// mean "not allowed" elsewhere, and then the short wait changes nothing.
const SHARING = new Set(['EBUSY', 'EPERM', 'EACCES']);
const WAITS = [20, 50, 100, 200, 400];

const createSafeStore = ({ file, what, limit, tooLarge, holds, deletable = false, fs = require('fs/promises'), waits = WAITS }) => {
  const followed = async (target) => {
    const link = await fs.readlink(target).catch(() => null); // null: no link, or nothing there
    if (link === null) return target;
    // What it leads to may be missing for now, and the link is still the player's.
    return fs.realpath(target)
      .catch(async () => path.resolve(await fs.realpath(path.dirname(target)), link))
      .catch(() => target);
  };
  const names = async () => {
    const asked = file();
    const live = await followed(asked);
    const { dir, name, ext } = path.parse(live);
    const backup = path.join(dir, `${name}.backup${ext}`);
    return { home: path.dirname(asked), live, dir, name, ext, backup, temp: `${live}.tmp`, spare: `${backup}.tmp` };
  };

  let last = Promise.resolve();
  let waiting = 0;
  const inTurn = (job) => {
    waiting += 1;
    const mine = last.then(job).finally(() => { waiting -= 1; });
    last = mine.catch(() => {});
    return mine;
  };

  const patiently = async (action) => {
    for (const wait of waits) {
      try {
        return await action();
      } catch (err) {
        if (!SHARING.has(err.code)) throw err;
        await new Promise(resolve => setTimeout(resolve, wait));
      }
    }
    return action();
  };

  // The live file as this process last knew it to be good, so that keeping it
  // as the backup does not mean parsing three megabytes again on every save.
  let trusted = null;
  const printOf = async (target) => {
    const { ino, size, mtimeMs } = await fs.stat(target);
    return `${ino}:${size}:${mtimeMs}`;
  };
  const trustLive = async (live) => { trusted = await printOf(live).catch(() => null); };

  const look = async (target) => {
    let contents;
    try {
      contents = await patiently(() => fs.readFile(target, 'utf8'));
    } catch (err) {
      return err.code === 'ENOENT' ? { state: 'missing' } : { state: 'unreadable', err };
    }
    try {
      if (holds(JSON.parse(contents))) return { state: 'good', contents };
    } catch { /* not JSON: damaged, like JSON that is not one of ours */ }
    return { state: 'damaged' };
  };

  const writeThrough = async (target, contents) => {
    const handle = await fs.open(target, 'w');
    try {
      await handle.writeFile(contents, 'utf8');
      await handle.sync();
    } finally {
      await handle.close();
    }
  };

  // The rename itself is only safe from a power cut once the folder is on the
  // disk too. Windows does not open folders, and does not need it.
  const syncFolder = async (dir) => {
    try {
      const handle = await fs.open(dir, 'r');
      try { await handle.sync(); } finally { await handle.close(); }
    } catch { /* not on this system */ }
  };

  const setAside = async (target, { dir, name, ext }, label) => {
    const kept = path.join(dir, `${name}.${label}-${new Date().toISOString().replace(/[:.]/g, '-')}${ext}`);
    await patiently(() => fs.rename(target, kept));
    return kept;
  };

  // The live file becomes the backup, if it is worth having: a damaged one must
  // not push the last good backup out. It is moved aside instead, and when it
  // cannot be, this throws and the save does not go ahead over it.
  const keepLive = async (at) => {
    let print;
    try {
      print = await printOf(at.live);
    } catch (err) {
      if (err.code === 'ENOENT') return;
    }
    if (!print || print !== trusted) {
      const { state } = await look(at.live);
      if (state === 'missing') return;
      if (state !== 'good') {
        await setAside(at.live, at, 'unreadable');
        return;
      }
    }
    try {
      await fs.unlink(at.spare).catch(() => {});
      // A second name for the same file costs nothing and is already on the
      // disk. A drive that has no such thing (FAT) gets a copy.
      await fs.link(at.live, at.spare)
        .catch(async () => writeThrough(at.spare, await fs.readFile(at.live, 'utf8')));
      await patiently(() => fs.rename(at.spare, at.backup));
    } catch {
      // No new backup. The older one is still there and the swap that follows
      // is still all or nothing, so the player's newest save goes ahead.
    }
    await fs.unlink(at.spare).catch(() => {}); // left behind when both were already one file
  };

  const swapIn = async (at, contents) => {
    await writeThrough(at.temp, contents);
    await keepLive(at);
    await patiently(() => fs.rename(at.temp, at.live));
    await syncFolder(at.dir);
    await trustLive(at.live);
  };

  const write = async (contents) => {
    if (typeof contents !== 'string' || contents.length === 0) return { ok: false, error: 'Nothing to save.' };
    if (contents.length > limit) return { ok: false, error: tooLarge };
    return inTurn(async () => {
      const at = await names();
      try {
        await fs.mkdir(at.home, { recursive: true });
        await swapIn(at, contents);
        return { ok: true, path: at.live };
      } catch (err) {
        await fs.unlink(at.temp).catch(() => {});
        return { ok: false, error: `Could not write ${what}: ${err.message}` };
      }
    });
  };

  // The live file is missing: was it deleted by a version that leaves the backup behind?
  const wasDeleted = async (at) => {
    if (!deletable) return false;
    const inFolder = await fs.readdir(at.dir).catch(() => null);
    return inFolder !== null && !inFolder.some(one => one.startsWith(`${at.name}.unreadable-`) || one === path.basename(at.temp));
  };

  const read = () => inTurn(async () => {
    const at = await names();
    const cannot = (err) => ({ ok: false, error: `Could not read ${what}: ${err.message}` });
    const live = await look(at.live);
    if (live.state === 'good') {
      await trustLive(at.live);
      return { ok: true, contents: live.contents };
    }
    if (live.state === 'unreadable') return cannot(live.err);

    const backup = await look(at.backup);
    if (backup.state === 'unreadable') return cannot(backup.err);
    if (live.state === 'missing' && (backup.state === 'missing' || await wasDeleted(at))) return { ok: true, contents: null };

    // From here something is wrong. What is damaged moves aside; what cannot be
    // moved stays put, and the next save will refuse to write over it.
    const aside = (one, target, label) => (one.state === 'damaged' ? setAside(target, at, label).catch(() => null) : null);
    const kept = await aside(live, at.live, 'unreadable');
    if (backup.state === 'good') {
      if (live.state === 'missing' || kept) {
        // Live again, so the player hears about this once and not at every read.
        await swapIn(at, backup.contents).catch(() => {});
      }
      return { ok: true, contents: backup.contents, recovered: true, ...(kept ? { kept } : {}) };
    }
    const keptBackup = await aside(backup, at.backup, 'backup-unreadable');
    const where = kept || keptBackup;
    return {
      ok: false,
      damaged: true,
      ...(where ? { kept: where } : {}),
      error: `Could not read ${what}: the file is damaged and there is no good backup.`
    };
  });

  // Gone means gone: the backup, and anything that was set aside. The live file
  // goes last, so if this stops half way the player finds the save they had,
  // never an older one come back.
  const remove = () => inTurn(async () => {
    const at = await names();
    const drop = (target) => patiently(() => fs.unlink(target)).catch(err => { if (err.code !== 'ENOENT') throw err; });
    try {
      const inFolder = await fs.readdir(at.dir).catch(() => []);
      const aside = inFolder.filter(one => one.startsWith(`${at.name}.unreadable-`) || one.startsWith(`${at.name}.backup-unreadable-`));
      for (const target of [at.backup, at.spare, at.temp, ...aside.map(one => path.join(at.dir, one)), at.live]) await drop(target);
      await syncFolder(at.dir);
      trusted = null;
      return { ok: true };
    } catch (err) {
      return { ok: false, error: `Could not delete ${what}: ${err.message}` };
    }
  });

  return {
    write, read, remove,
    /** Whether a job is running or waiting. */
    busy: () => waiting > 0,
    /** Resolves when every job asked for so far is done. */
    settled: () => last
  };
};

module.exports = { createSafeStore };
