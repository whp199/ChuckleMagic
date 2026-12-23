// src/services/savedData.js — reading what the app saved for the player, and
// never taking "it could not be read" for "there is nothing there" (0.101.0).
//
// THE PROBLEM THIS SOLVES. The deck box and the persona library each answered
// a failed read, and a file that would not parse, with an empty list. The next
// deck remembered was then written over the twelve that were still on the
// disk. One moment with a virus scanner holding the file was enough.
//
// The four things kept — the match, the decks, the personas, the Brew Night
// rooms — are all read here, so there is one answer to the question:
//
//   { ok: true, data }       what was saved, or `data: null` when nothing was
//   { ok: false, error }     something is there and could not be read
//                            (`damaged: true` when it makes no sense)
//
// A store that means to write must stop at `ok: false`. The desktop's main
// process keeps a backup and falls back to it (electron/safeStore.cjs); this
// only passes on that it did. A plain browser has no room for a second copy of
// everything, and replaces a key all at once anyway, so there a damaged text is
// moved to a key of its own and nothing more.
//
// NOTICES. Most reads happen because a screen opened, not because the player
// asked for one, so nobody is waiting for the answer. What went wrong is left
// here for `SavedDataNotice.jsx` to show, one notice a store, until the player
// has seen it.

const STORES = {
  match: { name: 'Your saved match' },
  decks: { name: 'Your deck box', next: 'New decks will start a new deck box.' },
  personas: { name: 'Your planeswalker library', next: 'Planeswalkers you add now will start a new library.' },
  rooms: { name: 'Your list of Brew Night rooms', next: 'New rooms will start a new list.' }
};

// ── What went wrong ──

let notices = [];
const listeners = new Set();
const setNotices = (next) => {
  notices = next;
  listeners.forEach(fn => fn());
};
const publish = (id, kind, text) => setNotices([...notices.filter(one => one.id !== id), { id, kind, text }]);

/** The notices waiting to be seen, `[{ id, kind, text }]` — in the shape `useSyncExternalStore` reads. */
export const savedDataNotices = {
  get: () => notices,
  subscribe: (fn) => {
    listeners.add(fn);
    return () => { listeners.delete(fn); };
  },
  dismiss: (id) => setNotices(notices.filter(one => one.id !== id))
};

const messageOf = (err) => (typeof err?.message === 'string' ? err.message : '');

/**
 * A storage error as something the player can act on. What the system says
 * ("EBUSY: resource busy or locked, open '…'") is no help to anybody at a table.
 */
export const storageAdvice = (error) => {
  const said = String(error || '');
  if (/ENOSPC|EDQUOT|quota/i.test(said)) return 'There is no storage space left. Free some space, then try again.';
  if (/EBUSY|EPERM|EACCES/.test(said)) return 'Another program may be using the file, or this copy of ChuckleMagic is not allowed to open it. Close other programs, then try again.';
  return said || 'Restart ChuckleMagic, then try again.';
};

// ── Reading ──

/** Where a damaged text goes in a browser. The match's are cleared with the match. */
export const asidePrefix = (key) => `${key}_unreadable_`;

const setAsideInBrowser = (key, text) => {
  const kept = `${asidePrefix(key)}${Date.now()}`;
  try {
    localStorage.setItem(kept, text);
    localStorage.removeItem(key);
    return kept;
  } catch {
    return null; // no room for both: it stays where it is, and every write refuses
  }
};

/**
 * Reads one store. `ask` is the desktop bridge's read, or null in a browser,
 * where `key` is read from localStorage; `holds(data)` says whether parsed JSON
 * is really one of ours. `tells: false` is for a caller that shows a failure
 * itself, in a better place than a notice.
 */
export const readSaved = async ({ id, key, ask, holds, tells = true }) => {
  const { name, next } = STORES[id];
  const damaged = (kept) => {
    const error = [`${name} could not be read: the file is damaged and there is no good backup.`, kept ? `It was kept as ${kept}.` : ''].filter(Boolean).join(' ');
    if (tells) publish(id, 'damaged', [error, kept ? next : ''].filter(Boolean).join(' '));
    return { ok: false, damaged: true, error };
  };
  const unavailable = (error) => {
    if (tells) publish(id, 'unavailable', `${name} could not be read just now. Nothing in it was changed. ${storageAdvice(error)}`);
    return { ok: false, error };
  };

  let text;
  let recovered = false;
  try {
    if (ask) {
      const answer = await ask();
      if (answer?.damaged) return damaged(answer.kept);
      if (!answer?.ok) return unavailable(answer?.error || `Could not read the saved ${id}.`);
      text = answer.contents;
      recovered = answer.recovered === true;
    } else {
      text = localStorage.getItem(key);
    }
  } catch (err) {
    return unavailable(messageOf(err) || `Could not read the saved ${id}.`);
  }

  let data = null;
  if (typeof text === 'string') {
    try { data = JSON.parse(text); } catch { /* damaged, below */ }
    if (!holds(data)) return damaged(ask ? null : setAsideInBrowser(key, text));
  }
  if (recovered) {
    publish(id, 'recovered', `${name} was damaged or missing, so ChuckleMagic went back to its backup. The last change you made may not be in it.`);
  } else if (notices.some(one => one.id === id && one.kind === 'unavailable')) {
    savedDataNotices.dismiss(id); // it can be read again
  }
  return { ok: true, data };
};

// ── Changing ──

/**
 * A queue for one store. A change reads the file, alters what it read and
 * writes it back; two of those at once would each undo the other, so they are
 * run one at a time, in the order they were asked for.
 */
export const oneAtATime = () => {
  let last = Promise.resolve();
  return (job) => {
    const mine = last.then(job);
    last = mine.catch(() => {});
    return mine;
  };
};

/** Runs a write and answers `{ ok, error? }` whatever it does, a bridge that throws or says nothing included. */
export const attempt = async (write) => {
  try {
    const answer = await write();
    return answer?.ok ? answer : { ok: false, error: answer?.error || 'The file could not be written.' };
  } catch (err) {
    return { ok: false, error: messageOf(err) || 'The file could not be written.' };
  }
};
