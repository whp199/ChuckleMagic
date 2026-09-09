import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// In-memory filesystem: these tests never read or populate the real cache.
const memory = vi.hoisted(() => ({ files: new Map(), readFile: vi.fn(), writeFile: vi.fn(), mkdir: vi.fn() }));
vi.mock('node:fs/promises', () => ({ readFile: memory.readFile, writeFile: memory.writeFile, mkdir: memory.mkdir }));
import { fetchCards } from '../deck-source.mjs';

const doubleFaced = {
  name: 'Front Face // Back Face', id: 'double-faced-fixture',
  card_faces: [{ name: 'Front Face' }, { name: 'Back Face' }]
};
const ordinary = { name: 'Ordinary Card', id: 'ordinary-fixture' };
const response = (data, not_found = []) => ({ ok: true, status: 200, json: async () => ({ data, not_found }) });
const requestNames = index => JSON.parse(fetch.mock.calls[index][1].body).identifiers.map(i => i.name);
const cachedValues = () => [...memory.files.values()].map(text => JSON.parse(text));

beforeEach(() => {
  memory.files.clear();
  memory.readFile.mockReset().mockImplementation(async filename => {
    if (!memory.files.has(filename)) throw Object.assign(new Error('Cache miss'), { code: 'ENOENT' });
    return memory.files.get(filename);
  });
  memory.writeFile.mockReset().mockImplementation(async (filename, value) => { memory.files.set(filename, value); });
  memory.mkdir.mockReset().mockResolvedValue(undefined);
  vi.stubEnv('SCRYFALL_NO_CACHE', '0');
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Unexpected network request')));
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe('diagnostic Scryfall cache face-name matching', () => {
  it('caches a front-face request on a cold run so a warm run makes no request', async () => {
    fetch.mockResolvedValueOnce(response([doubleFaced]));
    const cold = await fetchCards(['Front Face']);
    const warm = await fetchCards(['Front Face']);
    expect(requestNames(0)).toEqual(['Front Face']);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect([...cold.found]).toEqual([['front face // back face', doubleFaced]]);
    expect([...warm.found]).toEqual([...cold.found]);
    expect(warm.missing).toEqual([]);
    expect(cachedValues()).toEqual([{ key: 'front face // back face', card: doubleFaced }]);
  });

  it('caches a back-face request through explicit card_faces names', async () => {
    fetch.mockResolvedValueOnce(response([doubleFaced]));
    const cold = await fetchCards(['Back Face']);
    const warm = await fetchCards(['Back Face']);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect([...warm.found]).toEqual([...cold.found]);
    expect([...warm.found.keys()]).toEqual(['front face // back face']);
  });

  it('keeps one canonical entry for front, full, and back requests and preserves caller order', async () => {
    fetch.mockResolvedValueOnce(response([ordinary, doubleFaced, doubleFaced]));
    const names = ['Front Face', 'Ordinary Card', 'Front Face // Back Face', 'Back Face', 'Front Face'];
    const cold = await fetchCards(names);
    const warm = await fetchCards(names);
    expect(requestNames(0)).toEqual(names.slice(0, 4));
    expect(fetch).toHaveBeenCalledTimes(1);
    expect([...cold.found.keys()]).toEqual(['front face // back face', 'ordinary card']);
    expect([...warm.found]).toEqual([...cold.found]);
    expect(memory.files.size).toBe(4);
    expect(cachedValues().filter(entry => entry.card.id === doubleFaced.id)).toHaveLength(3);
  });

  it('preserves caller order across mixed warm canonical and cold face requests', async () => {
    fetch.mockResolvedValueOnce(response([ordinary]));
    await fetchCards(['Ordinary Card']);
    fetch.mockResolvedValueOnce(response([doubleFaced]));
    const mixed = await fetchCards(['Front Face', 'Ordinary Card']);
    const warm = await fetchCards(['Front Face', 'Ordinary Card']);
    expect(requestNames(1)).toEqual(['Front Face']);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect([...mixed.found.keys()]).toEqual(['front face // back face', 'ordinary card']);
    expect([...warm.found]).toEqual([...mixed.found]);
  });

  it('uses the same case, whitespace, and diacritic normalization for explicit face names', async () => {
    const accented = { ...doubleFaced, name: 'Frónt Face // Back Face', card_faces: [{ name: 'Frónt Face' }, { name: 'Back Face' }] };
    fetch.mockResolvedValueOnce(response([accented]));
    const cold = await fetchCards(['  FRONT FACE  ']);
    const warm = await fetchCards(['Frónt Face']);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect([...warm.found]).toEqual([...cold.found]);
    expect([...warm.found.keys()]).toEqual(['frónt face // back face']);
  });

  it('does not infer face aliases from punctuation when card_faces is absent', async () => {
    const slashNamed = { name: 'Front Face // Back Face', id: 'no-faces-fixture' };
    fetch.mockResolvedValue(response([slashNamed]));
    await fetchCards(['Front Face']);
    await fetchCards(['Front Face']);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(memory.writeFile).not.toHaveBeenCalled();
  });

  it('does not cache a substring or misspelling as an explicit face alias', async () => {
    fetch.mockResolvedValue(response([doubleFaced]));
    await fetchCards(['Front', 'Front Face Typo']);
    await fetchCards(['Front', 'Front Face Typo']);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(memory.writeFile).not.toHaveBeenCalled();
  });

  it('retains ordinary canonical-card caching and caller order', async () => {
    const second = { name: 'Second Card', id: 'second-fixture' };
    fetch.mockResolvedValueOnce(response([second, ordinary]));
    const cold = await fetchCards(['Ordinary Card', 'Second Card']);
    const warm = await fetchCards(['Ordinary Card', 'Second Card']);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect([...cold.found.keys()]).toEqual(['ordinary card', 'second card']);
    expect([...warm.found]).toEqual([...cold.found]);
  });
});
