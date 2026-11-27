// 0.97.0 — a list that names its own commander. The importer used to guess
// the commander (the first card the rules let lead), so a Rule 0 deck led by
// Tasha, Unholy Archmage — a planeswalker with no commander line — was seated
// behind the first legend in its ninety-nine, or behind nobody at all. These
// pin `findCommanders(deck, declared)`, `resolveDecklist`'s `declared` (read
// from the text, or carried for a name list), and the small helpers the home
// screen and the seat picker use.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';

const fetched = vi.hoisted(() => ({ cards: {}, missing: new Set(), suggestions: {} }));
vi.mock('../scryfall', async (importOriginal) => ({
  ...(await importOriginal()),
  bulkFetchCards: async (names) => ({
    cards: Object.fromEntries(names.filter(name => !fetched.missing.has(name)).map(name => [name, fetched.cards[name] || { name, typeLine: 'Artifact' }])),
    notFound: names.filter(name => fetched.missing.has(name))
  }),
  autocompleteCardName: async (name) => fetched.suggestions[name] || []
}));

import { extractCardProperties } from '../scryfall';
import {
  buildCompleteCard, findCommanders, resolveDecklist, applyFixes,
  seatedCommanderName, fixDeclared, commanderLabel
} from '../deckImport';

const RAW = JSON.parse(readFileSync(new URL('./fixtures/hangout-rule0.json', import.meta.url), 'utf8')).cards;
const props = (name) => extractCardProperties(RAW.find(raw => raw.name === name));
const TASHA = 'Tasha, Unholy Archmage';
const tasha = () => buildCompleteCard(TASHA, props(TASHA));
const griselbrand = () => buildCompleteCard('Griselbrand', props('Griselbrand'));
const crow = () => buildCompleteCard('Storm Crow', props('Storm Crow'));
const meren = () => buildCompleteCard('Meren of Clan Nel Toth', {
  name: 'Meren of Clan Nel Toth', typeLine: 'Legendary Creature — Human Shaman', power: '3', toughness: '4'
});
const delver = () => buildCompleteCard('Delver of Secrets', {
  name: 'Delver of Secrets // Insectile Aberration', typeLine: 'Creature — Human Wizard // Creature — Human Insect'
});

beforeEach(() => {
  fetched.cards = Object.fromEntries([TASHA, 'Griselbrand', 'Storm Crow'].map(name => [name, props(name)]));
  fetched.cards['Meren of Clan Nel Toth'] = { name: 'Meren of Clan Nel Toth', typeLine: 'Legendary Creature — Human Shaman', power: '3', toughness: '4' };
  fetched.missing = new Set();
  fetched.suggestions = {};
});

describe('findCommanders with a declared commander', () => {
  it('is exactly the old answer when nothing is declared', () => {
    const deck = [crow(), tasha(), meren(), griselbrand(), meren()];
    expect(findCommanders(deck).map(c => c.name)).toEqual(['Meren of Clan Nel Toth', 'Griselbrand']);
    expect(findCommanders(deck, []).map(c => c.name)).toEqual(['Meren of Clan Nel Toth', 'Griselbrand']);
  });

  it('puts a declared card first, whatever the rules say of it, then the legends', () => {
    // Without the declaration Meren would lead and Tasha be shuffled in.
    const deck = [meren(), crow(), tasha()];
    expect(findCommanders(deck, [TASHA]).map(c => c.name)).toEqual([TASHA, 'Meren of Clan Nel Toth']);
  });

  it('does not seat a declared card that could not be the leader, however the list is worded', () => {
    const wilson = buildCompleteCard('Wilson, Refined Grizzly', {
      name: 'Wilson, Refined Grizzly', typeLine: 'Legendary Creature — Bear Warrior', power: '2', toughness: '2',
      rulesText: 'Vigilance, reach, trample, ward {2}\nChoose a Background'
    });
    const agent = buildCompleteCard('Agent of the Iron Throne', { name: 'Agent of the Iron Throne', typeLine: 'Legendary Enchantment — Background' });
    const urborg = buildCompleteCard('Urborg, Tomb of Yawgmoth', props('Urborg, Tomb of Yawgmoth'));
    // A pair written Background-first is led by the card that chooses one.
    expect(findCommanders([agent, wilson, crow()], ['Agent of the Iron Throne', 'Wilson, Refined Grizzly']).map(c => c.name))
      .toEqual(['Wilson, Refined Grizzly']);
    // A Background named alone leads nothing: it has its own seat, and the old guess stands.
    expect(findCommanders([agent, meren()], ['Agent of the Iron Throne']).map(c => c.name)).toEqual(['Meren of Clan Nel Toth']);
    // A land cannot be cast from the command zone, so no declaration seats one.
    expect(findCommanders([urborg, meren(), tasha()], ['Urborg, Tomb of Yawgmoth']).map(c => c.name)).toEqual(['Meren of Clan Nel Toth']);
    // Among the declared, a card the rules let lead is asked before one they do not.
    expect(findCommanders([crow(), meren()], ['Storm Crow', 'Meren of Clan Nel Toth']).map(c => c.name))
      .toEqual(['Meren of Clan Nel Toth', 'Storm Crow']);
  });

  it('is not misled by a category that only starts with "Commander"', async () => {
    fetched.cards['Sol Ring'] = { name: 'Sol Ring', typeLine: 'Artifact' };
    const list = ['1x Meren of Clan Nel Toth (c15) 49 [Creatures]', '1x Sol Ring (c21) 263 [Commander Staples]', '1x Storm Crow [Creatures]'].join('\n');
    const result = await resolveDecklist(list);
    expect(result.declared).toEqual([]);
    expect(seatedCommanderName(result)).toBe('Meren of Clan Nel Toth');
  });

  it('keeps the declared order, folds case and accents, and lists each card once', () => {
    const deck = [meren(), tasha(), griselbrand()];
    expect(findCommanders(deck, ['GRISELBRAND', 'tasha, unholy archmage', 'Griselbrand']).map(c => c.name))
      .toEqual(['Griselbrand', TASHA, 'Meren of Clan Nel Toth']);
    expect(findCommanders(deck, ['Tásha, Unholy Archmage'])[0].name).toBe(TASHA);
  });

  it('a declared legend is not listed twice', () => {
    const deck = [griselbrand(), meren()];
    expect(findCommanders(deck, ['Meren of Clan Nel Toth']).map(c => c.name)).toEqual(['Meren of Clan Nel Toth', 'Griselbrand']);
  });

  it('ignores a declared name that is not in the deck', () => {
    const deck = [meren(), crow()];
    expect(findCommanders(deck, [TASHA]).map(c => c.name)).toEqual(['Meren of Clan Nel Toth']);
  });

  it('matches a double-faced card by its front face', () => {
    const deck = [meren(), delver()];
    expect(findCommanders(deck, ['Delver of Secrets']).map(c => c.name))
      .toEqual(['Delver of Secrets // Insectile Aberration', 'Meren of Clan Nel Toth']);
  });
});

describe('resolveDecklist reads the declaration', () => {
  it('a *CMDR* tag leads the deck and is echoed back', async () => {
    const result = await resolveDecklist(`1 ${TASHA} *CMDR*\n1 Meren of Clan Nel Toth\n1 Storm Crow`);
    expect(result.status).toBe('ok');
    expect(result.declared).toEqual([TASHA]);
    expect(result.names).toEqual([TASHA, 'Meren of Clan Nel Toth', 'Storm Crow']);
    expect(result.commanders.map(c => c.name)).toEqual([TASHA, 'Meren of Clan Nel Toth']);
    expect(seatedCommanderName(result)).toBe(TASHA);
  });

  it('a "Commander" header leads the deck too', async () => {
    const result = await resolveDecklist(`Commander\n1 ${TASHA}\n\nDeck\n1 Meren of Clan Nel Toth\n1 Storm Crow`);
    expect(result.declared).toEqual([TASHA]);
    expect(seatedCommanderName(result)).toBe(TASHA);
  });

  it('a list that says nothing seats the first legend, as before', async () => {
    const result = await resolveDecklist(`1 ${TASHA}\n1 Storm Crow\n1 Meren of Clan Nel Toth`);
    expect(result.declared).toEqual([]);
    expect(result.commanders.map(c => c.name)).toEqual(['Meren of Clan Nel Toth']);
    expect(seatedCommanderName(result)).toBe('Meren of Clan Nel Toth');
  });

  it('a declared name that is not in the deck changes nothing', async () => {
    // A bracketed "Commander" category declares too; a banned legend is still a legend.
    const result = await resolveDecklist('1 Meren of Clan Nel Toth\n1 Griselbrand [Commander{top}]');
    expect(result.declared).toEqual(['Griselbrand']);
    expect(result.commanders.map(c => c.name)).toEqual(['Griselbrand', 'Meren of Clan Nel Toth']);
    // Carried over for a list that no longer holds the card: nothing changes.
    const off = await resolveDecklist(['Storm Crow', 'Meren of Clan Nel Toth'], undefined, { declared: [TASHA] });
    expect(off.declared).toEqual([TASHA]);
    expect(off.commanders.map(c => c.name)).toEqual(['Meren of Clan Nel Toth']);
  });

  it('a name list takes its declaration from the options', async () => {
    const result = await resolveDecklist(['Meren of Clan Nel Toth', TASHA], undefined, { declared: [TASHA] });
    expect(result.declared).toEqual([TASHA]);
    expect(seatedCommanderName(result)).toBe(TASHA);
    const bare = await resolveDecklist(['Meren of Clan Nel Toth', TASHA]);
    expect(bare.declared).toEqual([]);
    expect(seatedCommanderName(bare)).toBe('Meren of Clan Nel Toth');
  });

  it('matches a declared name through the name the list asked for', async () => {
    // A fuzzy lookup answers with the printed name, which the list did not spell.
    fetched.cards['Tasha Unholy Archmage'] = props(TASHA);
    const result = await resolveDecklist('1 Meren of Clan Nel Toth\n1 Tasha Unholy Archmage *CMDR*');
    expect(seatedCommanderName(result)).toBe(TASHA);
  });

  it('echoes the declaration on the fix path, and the fix carries it to the corrected name', async () => {
    fetched.missing = new Set(['Tasha, Unholy Archmge']);
    fetched.suggestions = { 'Tasha, Unholy Archmge': [TASHA] };
    const fix = await resolveDecklist('1 Tasha, Unholy Archmge *CMDR*\n1 Meren of Clan Nel Toth');
    expect(fix.status).toBe('fix');
    expect(fix.declared).toEqual(['Tasha, Unholy Archmge']);
    expect(fix.unresolved[0]).toMatchObject({ original: 'Tasha, Unholy Archmge', replacement: TASHA });
    const declared = fixDeclared(fix.declared, fix.unresolved);
    expect(declared).toEqual([TASHA]);
    const fixed = await resolveDecklist(applyFixes(fix.names, fix.unresolved), undefined, { declared });
    expect(seatedCommanderName(fixed)).toBe(TASHA);
  });

  it('a removed declared card declares nothing', () => {
    expect(fixDeclared(['Tasha, Unholy Archmge'], [{ original: 'Tasha, Unholy Archmge', replacement: TASHA, removed: true }])).toEqual([]);
    expect(fixDeclared(undefined, undefined)).toEqual([]);
  });

  it('an empty deck seats nobody', () => {
    expect(seatedCommanderName({ deck: [], commanders: [] })).toBe('');
    expect(seatedCommanderName({ deck: [crow()], commanders: [] })).toBe('Storm Crow');
  });
});

describe('the picker label', () => {
  it('says Rule 0 of a card the rules would not let lead, and nothing of one they would', () => {
    expect(commanderLabel(tasha())).toBe(`${TASHA} — Rule 0`);
    expect(commanderLabel(meren())).toBe('Meren of Clan Nel Toth');
    // Banned, but the rules let it lead: the picker has never spoken of legality.
    expect(commanderLabel(griselbrand())).toBe('Griselbrand');
  });
});
