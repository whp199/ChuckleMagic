// 0.101 — services/recoveryCheckpoints.js. A store that cannot be used must
// never cost a match anything; one that can keeps exactly what it is told.
import { describe, expect, it } from 'vitest';
import { createCheckpointStore } from '../recoveryCheckpoints';

/** As much of IndexedDB as the store uses: one object store, requests that answer later, transactions that complete. */
const fakeIndexedDb = () => {
  const rows = new Map();
  const answer = (work) => { const request = {}; queueMicrotask(() => { request.result = work(); request.onsuccess?.(); }); return request; };
  const database = {
    createObjectStore: () => {},
    transaction: () => {
      const transaction = { objectStore: () => ({
        put: value => answer(() => { rows.set(value.id, structuredClone(value)); }), getAll: () => answer(() => [...rows.values()]),
        getAllKeys: () => answer(() => [...rows.keys()]), delete: id => answer(() => rows.delete(id)), clear: () => answer(() => rows.clear())
      }) };
      setTimeout(() => transaction.oncomplete?.(), 0);
      return transaction;
    }
  };
  return { rows, open: () => { const request = answer(() => database); queueMicrotask(() => {}); request.result = database; return request; } };
};

describe('the points on disk', () => {
  it('come back newest first, and a write drops what is not kept', async () => {
    const idb = fakeIndexedDb();
    const store = createCheckpointStore(() => idb);
    store.write({ id: 1, state: { turn: 1 } });
    store.write({ id: 2, state: { turn: 2 } }, [1]);
    expect((await store.load()).map(point => point.id)).toEqual([2, 1]);
    store.write({ id: 3, state: { turn: 3 } }, [2]);
    expect((await store.load()).map(point => point.id)).toEqual([3, 2]);
  });
  it('a clear asked for after a write is not overtaken by it', async () => {
    const idb = fakeIndexedDb();
    const store = createCheckpointStore(() => idb);
    store.write({ id: 1, state: {} });
    store.clear();
    expect(await store.load()).toEqual([]);
  });
  it('a missing, refusing or failing database is an empty one, and nothing rejects', async () => {
    const refusing = { open: () => { const request = {}; queueMicrotask(() => { request.error = new Error('denied'); request.onerror(); }); return request; } };
    for (const factory of [() => undefined, () => refusing, () => { throw new Error('SecurityError'); }]) {
      const store = createCheckpointStore(factory);
      expect(await store.load()).toEqual([]);
      expect(await store.write({ id: 1, state: {} })).toBe(false);
      expect(await store.clear()).toBe(false);
    }
  });
});
