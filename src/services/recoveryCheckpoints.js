// Earlier points of the match in progress, on disk (0.101).
//
// The autosave (services/matchPersistence.js) holds ONE state: the latest.
// When that is the board with a spell on the stack the program cannot
// resolve, resuming it meets the same failure, and after a reload there is
// no undo history to go back through. These are the points to go back to
// then. They are a second copy, never the save: nothing here is offered as
// "Resume match", and losing them costs nothing but the way back.
//
// IndexedDB, not localStorage: a pod's state is one to three megabytes, and
// localStorage's five are shared with the autosave and the card cache. It
// takes the state as an object, so writing a point costs no JSON text, but it
// refuses one that holds a function. Where there is no IndexedDB every call
// quietly does nothing; a point it refuses is told to the console and answered
// with false, so that nobody counts on it.

import { matchReadAgain, notedStamps } from '../engine/savedAbilities';
import { canRestorePendingRequests } from './captureEligibility';

const DB_NAME = 'chucklemagic_recovery';
const STORE = 'points';

const settled = (request) => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
  if ('onblocked' in request) request.onblocked = () => reject(new Error('blocked'));
});

const finished = (transaction) => new Promise((resolve, reject) => {
  transaction.oncomplete = () => resolve();
  transaction.onerror = () => reject(transaction.error);
  transaction.onabort = () => reject(transaction.error);
});

/**
 * The store. A point is `{ id, state }`; ids grow, so the newest is the
 * highest. Calls run one after another — a clear asked for after a write
 * must not be overtaken by it — and none of them ever rejects.
 */
export const createCheckpointStore = (factory = () => globalThis.indexedDB) => {
  let db = null;
  let queue = Promise.resolve();
  let refused = false; // the last point was, and that has been told

  const open = async () => {
    if (db) return db;
    const idb = factory();
    if (!idb) return null;
    const request = idb.open(DB_NAME, 1);
    request.onupgradeneeded = () => { request.result.createObjectStore(STORE, { keyPath: 'id' }); };
    db = await settled(request);
    db.onclose = () => { db = null; };
    return db;
  };

  const inTurn = (work, otherwise) => {
    const run = queue.then(async () => {
      const database = await open();
      return database ? work(database) : otherwise;
    }).catch(() => otherwise);
    queue = run;
    return run;
  };

  return {
    /** Every point on disk, newest first. */
    load: () => inTurn(async database => {
      const points = await settled(database.transaction(STORE, 'readonly').objectStore(STORE).getAll());
      // The version that wrote them may not be this one, as with the save.
      return points.filter(point => point?.state).sort((a, b) => b.id - a.id)
        .map(({ stamps, ...point }) => ({ ...point, state: matchReadAgain(point.state, { stamps, playable: canRestorePendingRequests }) }));
    }, []),
    /** Write one point and drop every point whose id is not in `keep`. */
    write: (point, keep = []) => inTurn(async database => {
      try {
        const transaction = database.transaction(STORE, 'readwrite');
        const store = transaction.objectStore(STORE);
        const kept = new Set([...keep, point.id]);
        const stamps = notedStamps(point.state);
        store.put(stamps ? { ...point, stamps } : point);
        const listed = store.getAllKeys();
        listed.onsuccess = () => listed.result.forEach(id => { if (!kept.has(id)) store.delete(id); });
        await finished(transaction);
        refused = false;
        return true;
      } catch (error) {
        if (!refused) console.error('An earlier point of the match could not be written to disk', error);
        refused = true;
        return false;
      }
    }, false),
    clear: () => inTurn(async database => {
      const transaction = database.transaction(STORE, 'readwrite');
      transaction.objectStore(STORE).clear();
      await finished(transaction);
      return true;
    }, false)
  };
};

export const checkpointStore = createCheckpointStore();
