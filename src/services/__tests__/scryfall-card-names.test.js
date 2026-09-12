import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cardNameChoicesForCard } from '../../engine/cardNames';

const raw = { id: 'face-fixture', name: 'Front Name // Back Name', layout: 'modal_dfc',
  card_faces: [{ name: 'Front Name', type_line: 'Creature — Wizard', oracle_text: '', mana_cost: '{2}' },
    { name: 'Back Name', type_line: 'Land', oracle_text: '{T}: Add {U}.' }] };
const reply = data => ({ ok: true, status: 200, json: async () => data });
const key = name => 'scryfall_card_v3_' + name.toLowerCase().replace(/[^a-z0-9]/g, '');
let api, cache;
beforeEach(async () => {
  vi.useFakeTimers(); vi.resetModules(); cache = new Map();
  vi.stubGlobal('localStorage', { getItem: name => cache.get(name) ?? null,
    setItem: (name, value) => cache.set(name, value), removeItem: name => cache.delete(name) });
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Unexpected network call')));
  vi.spyOn(console, 'error').mockImplementation(() => {});
  api = await import('../scryfall');
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });
const finish = async pending => { await vi.runAllTimersAsync(); return pending; };

describe('printed card name lookup', () => {
  it('retains separate printed names and types without joining both rules texts', () => {
    const card = api.extractCardProperties(raw);
    expect(card).toMatchObject({ layout: 'modal_dfc', name: raw.name, typeLine: 'Creature — Wizard', rulesText: '',
      cardFaces: [{ name: 'Front Name', typeLine: 'Creature — Wizard' }, { name: 'Back Name', typeLine: 'Land',rulesText:'{T}: Add {U}.' }] });
    expect(cardNameChoicesForCard(card, { nonland: true })).toEqual(['Front Name']);
    expect(cardNameChoicesForCard(card)).toEqual(['Front Name', 'Back Name']);
  });
  it('allows the nonland back name of a land-front card and one split half at a time', () => {
    const reversed = api.extractCardProperties({ ...raw, card_faces: [...raw.card_faces].reverse() });
    expect(cardNameChoicesForCard(reversed, { nonland: true })).toEqual(['Front Name']);
    const split = api.extractCardProperties({ ...raw, layout: 'split', card_faces: raw.card_faces.map(f => ({ ...f, type_line: 'Instant' })) });
    expect(cardNameChoicesForCard(split, { nonland: true })).toEqual(['Front Name', 'Back Name']);
  });
  it('uses a known ordinary card without making an API request', async () => {
    const card = { name: 'Ordinary Fixture', typeLine: 'Artifact', imageUrl: '' };
    cache.set(key(card.name), JSON.stringify(card));
    expect(await api.fetchCardNameDetails(card.name)).toEqual(card);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('refreshes a legacy combined-name cache once and shares concurrent lookups', async () => {
    cache.set(key(raw.name), JSON.stringify({ name: raw.name, typeLine: 'Creature — Wizard', imageUrl: '' }));
    fetch.mockResolvedValue(reply(raw));
    const [first, second] = await finish(Promise.all([api.fetchCardNameDetails(raw.name), api.fetchCardNameDetails(raw.name)]));
    expect(first.cardFaces).toHaveLength(2); expect(second).toEqual(first);
    expect(await api.fetchCardNameDetails(raw.name)).toEqual(first);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it('reuses complete face metadata cached by an ordinary lookup', async () => {
    fetch.mockResolvedValue(reply(raw));
    const first = await finish(api.fetchCardDetails('Front Name'));
    expect(await api.fetchCardNameDetails('Front Name')).toEqual(first);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it('upgrades ordinary and bulk imports with incomplete modal metadata', async () => {
    const old={name:raw.name,layout:'modal_dfc',typeLine:'Creature — Wizard',cardFaces:[{name:'Front Name',typeLine:'Creature — Wizard'},{name:'Back Name',typeLine:'Land'}]};
    cache.set(key(raw.name),JSON.stringify(old));fetch.mockResolvedValue(reply(raw));
    expect((await finish(api.fetchCardDetails(raw.name))).cardFaces[1].rulesText).toBe('{T}: Add {U}.');
    cache.set(key(raw.name),JSON.stringify(old));fetch.mockResolvedValue(reply({data:[raw],not_found:[]}));
    const result=await finish(api.bulkFetchCards([raw.name]));expect(result.cards[raw.name].cardFaces[1].rulesText).toBe('{T}: Add {U}.');
  });
  it('reports failed metadata refresh without replacing the existing cached card', async () => {
    const old = { name: raw.name, typeLine: 'Creature — Wizard', imageUrl: '' };
    cache.set(key(raw.name), JSON.stringify(old));
    expect((await finish(api.fetchCardNameDetails(raw.name))).error).toBe(true);
    expect(await api.fetchCardDetails(raw.name)).toEqual(old);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
