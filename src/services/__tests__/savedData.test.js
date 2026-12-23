// The one reader behind the match, the deck box, the persona library and the
// Brew Night rooms (services/savedData.js, 0.101.0), and the persona library's
// own use of it. The deck box and the match have theirs in their own files.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map();
let quotaFull = false;
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => {
    if (quotaFull) throw new Error('exceeded the quota');
    store.set(k, String(v));
  },
  removeItem: (k) => store.delete(k),
  get length() { return store.size; },
  key: (i) => [...store.keys()][i]
};

const { attempt, oneAtATime, readSaved, savedDataNotices, storageAdvice } = await import('../savedData');
const { deletePersona, loadPersonaLibrary, savePersona } = await import('../personas');
const { customOpponent } = await import('../opponents');

const read = (ask, extra = {}) => readSaved({ id: 'decks', key: 'k', ask, holds: data => Array.isArray(data?.decks), ...extra });
const shown = () => savedDataNotices.get().map(one => [one.id, one.kind]);

beforeEach(() => {
  store.clear();
  quotaFull = false;
  savedDataNotices.get().forEach(one => savedDataNotices.dismiss(one.id));
});
afterEach(() => { delete globalThis.window; });

describe('what a read answers, and what the player is told', () => {
  it('nothing saved is `data: null`, and nothing to tell', async () => {
    expect(await read(null)).toEqual({ ok: true, data: null });
    expect(await read(async () => ({ ok: true, contents: null }))).toEqual({ ok: true, data: null });
    expect(shown()).toEqual([]);
  });

  it('passes on that the backup was used', async () => {
    expect(await read(async () => ({ ok: true, recovered: true, contents: '{"decks":[1]}' }))).toEqual({ ok: true, data: { decks: [1] } });
    expect(shown()).toEqual([['decks', 'recovered']]);
    expect(savedDataNotices.get()[0].text).toBe('Your deck box was damaged or missing, so ChuckleMagic went back to its backup. The last change you made may not be in it.');
    // An ordinary read afterwards does not take the notice away: the player has not seen it yet.
    await read(async () => ({ ok: true, contents: '{"decks":[1]}' }));
    expect(shown()).toEqual([['decks', 'recovered']]);
  });

  it('says where a damaged file was kept, and what happens next', async () => {
    const answer = await read(async () => ({ ok: false, damaged: true, kept: '/data/library.unreadable-1.json', error: 'x' }));
    expect(answer).toMatchObject({ ok: false, damaged: true });
    expect(savedDataNotices.get()[0].text).toBe('Your deck box could not be read: the file is damaged and there is no good backup. It was kept as /data/library.unreadable-1.json. New decks will start a new deck box.');
  });

  it('takes a "not just now" back once the file can be read', async () => {
    expect(await read(async () => ({ ok: false, error: 'Could not read deck library: EBUSY: locked' }))).toEqual({ ok: false, error: 'Could not read deck library: EBUSY: locked' });
    expect(shown()).toEqual([['decks', 'unavailable']]);
    expect(savedDataNotices.get()[0].text).not.toMatch(/EBUSY/);
    await read(async () => ({ ok: true, contents: '{"decks":[]}' }));
    expect(shown()).toEqual([]);
  });

  it('keeps one notice a store, tells its listeners, and lets a caller tell it itself', async () => {
    const heard = vi.fn();
    const off = savedDataNotices.subscribe(heard);
    const broken = async () => ({ ok: false, error: 'x' });
    await read(broken);
    await read(broken);
    await read(broken, { id: 'rooms' });
    await read(broken, { id: 'match', tells: false });
    expect(shown()).toEqual([['decks', 'unavailable'], ['rooms', 'unavailable']]);
    expect(heard).toHaveBeenCalledTimes(3);
    off();
    savedDataNotices.dismiss('decks');
    expect(heard).toHaveBeenCalledTimes(3);
    expect(shown()).toEqual([['rooms', 'unavailable']]);
  });

  it('moves a damaged text in the browser to a key of its own', async () => {
    for (const wreck of ['{"decks":[1', '', 'null', '{"decks":"12"}']) {
      store.clear();
      store.set('k', wreck);
      expect((await read(null)).ok, wreck).toBe(false);
      expect(store.has('k')).toBe(false);
      expect([...store.entries()].map(([key, text]) => [key.replace(/\d+$/, ''), text])).toEqual([['k_unreadable_', wreck]]);
    }
  });

  it('leaves it where it is when there is no room to move it, and goes on refusing', async () => {
    store.set('k', '{"decks":[1');
    quotaFull = true;
    expect((await read(null)).ok).toBe(false);
    expect((await read(null)).ok).toBe(false);
    expect([...store.entries()]).toEqual([['k', '{"decks":[1']]);
  });
});

describe('the small parts', () => {
  it('puts what the system says into words a player can act on', () => {
    expect(storageAdvice('Could not write save: ENOSPC: no space left on device, write')).toBe('There is no storage space left. Free some space, then try again.');
    expect(storageAdvice("Failed to execute 'setItem' on 'Storage': Setting the value of 'x' exceeded the quota.")).toMatch(/^There is no storage space left/);
    expect(storageAdvice('Could not write save: EPERM: operation not permitted')).toMatch(/^Another program may be using the file/);
    expect(storageAdvice('Deck library is too large to write (>4MB).')).toBe('Deck library is too large to write (>4MB).');
    expect(storageAdvice(undefined)).toBe('Restart ChuckleMagic, then try again.');
  });

  it('runs changes one at a time, and goes on after one that throws', async () => {
    const inTurn = oneAtATime();
    const order = [];
    const slow = (name) => async () => { order.push(`${name} in`); await new Promise(resolve => setTimeout(resolve, 3)); order.push(`${name} out`); return name; };
    const all = await Promise.allSettled([inTurn(slow('a')), inTurn(async () => { throw new Error('no'); }), inTurn(slow('b'))]);
    expect(all.map(one => one.status)).toEqual(['fulfilled', 'rejected', 'fulfilled']);
    expect(order).toEqual(['a in', 'a out', 'b in', 'b out']);
  });

  it('answers a write that throws, or answers nothing, as a failure', async () => {
    expect(await attempt(() => { throw new Error('exceeded the quota'); })).toEqual({ ok: false, error: 'exceeded the quota' });
    expect(await attempt(async () => undefined)).toEqual({ ok: false, error: 'The file could not be written.' });
    expect(await attempt(async () => ({ ok: true, path: '/x' }))).toEqual({ ok: true, path: '/x' });
  });
});

describe('the persona library', () => {
  const bridge = (personas) => {
    const file = { text: JSON.stringify({ personas }), writes: 0, answer: null };
    globalThis.window = {
      chuckleNative: {
        readPersonas: async () => { const now = file.answer || { ok: true, contents: file.text }; await new Promise(resolve => setTimeout(resolve, 1)); return now; },
        writePersonas: async (text) => { file.writes += 1; file.text = text; return { ok: true }; }
      }
    };
    return file;
  };
  const names = (file) => JSON.parse(file.text).personas.map(one => one.name).sort();

  it('is not written over after a failed read, and the roster keeps who it had', async () => {
    const file = bridge([{ id: 'custom-a', name: 'Aa' }, { id: 'custom-b', name: 'Bb' }]);
    await loadPersonaLibrary();
    const before = file.text;
    file.answer = { ok: false, error: 'Could not read persona library: EBUSY' };
    await expect(loadPersonaLibrary()).rejects.toThrow(/Another program may be using the file/);
    await expect(savePersona({ name: 'Cc' })).rejects.toThrow(/^Not saved\. Another program/);
    await expect(deletePersona('custom-a')).rejects.toThrow(/^Not deleted\. Another program/);
    expect(file.writes).toBe(0);
    expect(file.text).toBe(before);
    expect(customOpponent('custom-a')?.name).toBe('Aa');
    expect(shown()).toEqual([['personas', 'unavailable']]);
  });

  it('is not written over after a damaged one either', async () => {
    const file = bridge([]);
    file.answer = { ok: true, contents: '{"personas":[{"id"' };
    await expect(savePersona({ name: 'Cc' })).rejects.toThrow(/^Not saved\. Your planeswalker library could not be read/);
    expect(file.writes).toBe(0);
  });

  it('says why a persona was not saved, and does not seat one that was not', async () => {
    bridge([]);
    globalThis.window.chuckleNative.writePersonas = async () => ({ ok: false, error: 'Could not write persona library: ENOSPC' });
    await expect(savePersona({ id: 'custom-unsaved', name: 'Unsaved' })).rejects.toThrow('Not saved. There is no storage space left. Free some space, then try again.');
    expect(customOpponent('custom-unsaved')).toBeNull();
  });

  it('loses none of the changes asked for at the same moment', async () => {
    const file = bridge([{ id: 'custom-a', name: 'Aa' }]);
    await Promise.all([savePersona({ name: 'Bb' }), loadPersonaLibrary(), savePersona({ name: 'Cc' }), deletePersona('custom-a'), savePersona({ name: 'Dd' })]);
    expect(names(file)).toEqual(['Bb', 'Cc', 'Dd']);
    expect(customOpponent('custom-dd')?.name).toBe('Dd');
  });
});
