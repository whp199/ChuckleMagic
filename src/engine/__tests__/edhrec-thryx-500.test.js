// EDHREC cluster 500 — Thryx, the Sudden Storm: "Spells you cast with mana
// value 5 or greater cost {1} less to cast and can't be countered." and
// Privileged Position's hybrid reminder, "({G/W} can be paid with either {G}
// or {W}.)". Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-thryx-500.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { effectiveCost } from '../statics';
import { spellCantBeCountered } from '../uncounterable';
import { parseManaCost } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_th_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const generic = (state, spell, side) => effectiveCost(spell, parseManaCost(spell.manaCost), state, side).generic;

describe('Thryx, the Sudden Storm (EDHREC cluster 500)', () => {
  it.each(SEATS)("%s: its controller's Craw Wurm (mana value 6) costs {1} less and can't be countered; Grizzly Bears neither", who => {
    const foe = SEATS.find(s => s !== who);
    const s = fourSeatState({ [who + 'Battlefield']: [card('Thryx, the Sudden Storm', who)] });
    const wurm = card('Craw Wurm', who), bears = card('Grizzly Bears', who);
    expect([generic(s, wurm, who), generic(s, bears, who)]).toEqual([3, 1]);
    expect(spellCantBeCountered(s, { card: wurm, controller: who })).toMatchObject({ source: 'Thryx, the Sudden Storm' });
    expect(spellCantBeCountered(s, { card: bears, controller: who })).toBeNull();
    // An opponent's Wurm is neither cheaper nor shielded.
    expect([generic(s, card('Craw Wurm', foe), foe), spellCantBeCountered(s, { card: card('Craw Wurm', foe), controller: foe })]).toEqual([4, null]);
  });
});

describe("Privileged Position's hybrid reminder (EDHREC cluster 500)", () => {
  it('reads as a property, not an effect', () => {
    const lines = compileAbilities(card('Privileged Position', 'ai'));
    expect(lines.some(a => (a.effects || []).some(e => e.kind === 'unparsed'))).toBe(false);
    expect(lines.find(a => /can be paid with either/.test(a.raw || ''))).toMatchObject({ kind: 'property' });
  });
});
