// 0.97.0 — the home screen seats the commander a list names. A Rule 0 deck
// handed over from Brew Night (or loaded from the deck box, or pasted) says
// who leads it with `*CMDR*`; the screen used to seat the first legend in the
// ninety-nine instead, and the picker read "No legendary creature found".
// The importer's half is pinned in services/__tests__/deck-import-declared;
// this pins the screen's wiring (source text, as the other HomeScreen pins
// do), the seat picker (rendered to static markup) and the deck box count.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DeckSlot } from '../SeatCard';
import { parseDecklist } from '../../services/decklist';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const HOME = read('../HomeScreen.jsx');
const SEAT = read('../SeatCard.jsx');
const BOX = read('../DeckBoxModal.jsx');
const count = (text, needle) => text.split(needle).length - 1;

const TASHA = { name: 'Tasha, Unholy Archmage', typeLine: 'Legendary Planeswalker — Tasha', rulesText: '+1: …', colorIdentity: ['U', 'B'] };
const MEREN = { name: 'Meren of Clan Nel Toth', typeLine: 'Legendary Creature — Human Shaman', power: '3', toughness: '4', colorIdentity: ['B', 'G'] };
const slot = (s) => renderToStaticMarkup(createElement(DeckSlot, {
  side: 'player', accent: '#38bdf8', onOpenDeckBox() {}, onRetry() {}, onCommanderChange() {}, onBackgroundChange() {},
  s: { name: 'Deck', text: '', status: 'ready', progress: 100, currentCard: '', deck: [], commanders: [], commanderName: '', backgroundName: '', error: '', ...s }
}));

describe('the home screen seats a declared commander', () => {
  it('takes the commander from the importer, which puts a declared one first', () => {
    expect(HOME).toContain('const commanderName = seatedCommanderName(result);');
    expect(HOME).not.toContain("result.commanders[0]?.name || result.deck[0]?.name");
    // The Background is still stood only beside a legal pairing (takeHandedBackground is pinned elsewhere).
    // EDHREC cluster 550 — or the second commander the list names (deckImport.js declaredSecondCommander), at any seat.
    expect(HOME).toContain("backgroundName: (side === 'player' ? takeHandedBackground(result.deck, commanderName) : '') || seatedSecondName(result),");
  });

  it('carries the declaration through the fix-names modal, with the same corrections', () => {
    expect(HOME).toContain('{ interactive = true, declared = [] } = {}');
    expect(HOME).toContain('}, { declared });');
    expect(HOME).toContain("setFix({ side, names: result.names, declared: result.declared || [], unresolved: result.unresolved });");
    expect(HOME).toContain('const { side, names, declared, unresolved } = fix;');
    expect(HOME).toContain('resolve(side, applyFixes(names, unresolved), undefined, { declared: fixDeclared(declared, unresolved) });');
  });

  it('adds no legality check: the home screen seats what the list says', () => {
    expect(HOME).not.toMatch(/canLeadDeck|legalCommander|deckLegality|rule0/i);
  });
});

describe('the seat picker', () => {
  it('lists a declared Rule 0 commander, and says so in its label', () => {
    const html = slot({ deck: [TASHA, MEREN], commanders: [TASHA, MEREN], commanderName: TASHA.name });
    expect(html).toContain('<option value="Tasha, Unholy Archmage" selected="">Tasha, Unholy Archmage — Rule 0</option>');
    expect(html).toContain('<option value="Meren of Clan Nel Toth">Meren of Clan Nel Toth</option>');
    expect(html).not.toContain('No legendary creature found');
    expect(html).not.toMatch(/<select[^>]*disabled/);
  });

  it('keeps the empty state for a deck nobody can lead, and plain labels for an ordinary deck', () => {
    expect(slot({ deck: [{ name: 'Sol Ring', typeLine: 'Artifact' }], commanderName: 'Sol Ring' })).toContain('<option>No legendary creature found</option>');
    const html = slot({ deck: [MEREN], commanders: [MEREN], commanderName: MEREN.name });
    expect(html).not.toContain('Rule 0');
    expect(count(SEAT, 'commanderLabel(c)')).toBe(1);
  });
});

describe('the deck box and the commander tag', () => {
  it('counts a tagged line as one card and never as part of a name', () => {
    expect(BOX).toContain('const countCards = (text) => parseDecklist(text).length;');
    expect(parseDecklist('1 Tasha, Unholy Archmage *CMDR*\n13 Island')).toEqual(['Tasha, Unholy Archmage', ...Array(13).fill('Island')]);
  });
});
