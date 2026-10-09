// EDHREC cluster 471 — Elturel Survivors: "As long as this creature is
// attacking, it gets +X/+0, where X is the number of lands defending player
// controls." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-survivors-471.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { declareAttackers } from '../attackers';
import { effectiveStats } from '../statics';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_es_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const ENGINE = SEATS.filter(s => s !== 'player');
const forests = (seat, n) => Array.from({ length: n }, () => card('Forest', seat));
const stats = (s, c) => effectiveStats(s, SEATS.flatMap(x => s[x + 'Battlefield']).find(x => x.instanceId === c.instanceId));

describe('Elturel Survivors (EDHREC cluster 471)', () => {
  it.each(ENGINE)("%s: attacking, it gets +1/+0 for each land the defending player controls; not attacking, nothing", who => {
    const foe = who === 'ai' ? 'ai2' : 'ai', other = SEATS.find(x => x !== who && x !== foe), survivors = card('Elturel Survivors', who);
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'declareAttackers' }), [who + 'Battlefield']: [survivors, ...forests(who, 5)],
      [foe + 'Battlefield']: forests(foe, 3), [other + 'Battlefield']: forests(other, 1) };
    const base = stats(s, survivors);
    const res = declareAttackers(s, who, [{ cardId: survivors.instanceId, defender: foe }]);
    expect(res.refused).toEqual([]);
    // Its myriad trigger alone: the reminder text is no attack trigger of its own.
    expect(res.state.stack.map(i => i.card.name)).toEqual(['Elturel Survivors Myriad']);
    const attacking = stats(res.state, survivors);
    expect([attacking.power - base.power, attacking.toughness - base.toughness]).toEqual([3, 0]);
    const atOther = stats(declareAttackers(s, who, [{ cardId: survivors.instanceId, defender: other }]).state, survivors);
    expect(atOther.power - base.power).toBe(1);
  });
});
