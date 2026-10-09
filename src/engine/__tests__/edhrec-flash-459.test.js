// EDHREC cluster 459 — Tidal Barracuda: "Any player may cast spells as though
// they had flash." Teferi, Mage of Zhalfir: "Creature cards you own that
// aren't on the battlefield have flash." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-flash-459.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { hasInstantTimingPermission, anyPlayerFlashClause, flashPermissionClause } from '../castingTiming';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_fl_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';

describe('Flash for every spell, and for creature cards (EDHREC cluster 459)', () => {
  it('reads both permissions', () => {
    expect(anyPlayerFlashClause({ rulesText: 'Any player may cast spells as though they had flash.' })).toBe('spells');
    expect(flashPermissionClause({ rulesText: "Creature cards you own that aren't on the battlefield have flash." })).toBe('creature');
  });

  it.each(ENGINE)('%s: Tidal Barracuda gives every player\'s spells flash, its controller\'s and an opponent\'s', who => {
    const foe = foeOf(who), growth = card('Rampant Growth', foe), bears = card('Grizzly Bears', who);
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: foe, currentPhase: 'main1' }), [who + 'Battlefield']: [card('Tidal Barracuda', who)] };
    expect([hasInstantTimingPermission(growth, s, foe), hasInstantTimingPermission(bears, s, who)]).toEqual([true, true]);
    expect(hasInstantTimingPermission(growth, { ...s, [who + 'Battlefield']: [] }, foe)).toBe(false);
  });

  it.each(ENGINE)('%s: Teferi gives its controller\'s creature spells flash, not its sorceries nor an opponent\'s creatures', who => {
    const foe = foeOf(who);
    const s = { ...fourSeatState({ activePlayer: foe, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [card('Teferi, Mage of Zhalfir', who)] };
    expect([hasInstantTimingPermission(card('Grizzly Bears', who), s, who), hasInstantTimingPermission(card('Rampant Growth', who), s, who),
      hasInstantTimingPermission(card('Grizzly Bears', foe), s, foe)]).toEqual([true, false, false]);
  });
});
