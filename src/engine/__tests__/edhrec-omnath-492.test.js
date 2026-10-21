// EDHREC cluster 492 — Omnath, Locus of Mana: "Green mana doesn't empty from
// your mana pool as steps and phases end. Omnath gets +1/+1 for each unspent
// green mana you have." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-omnath-492.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { effectiveStats } from '../statics';
import { progressPhase } from '../../services/gameEngine';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_om_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const stats = (s, who) => { const c = s[who + 'Battlefield'].find(x => /^Omnath/.test(x.name)); const e = effectiveStats(s, c); return [e.power, e.toughness]; };

describe('Omnath, Locus of Mana (EDHREC cluster 492)', () => {
  it.each(SEATS)('%s: +1/+1 for each unspent green mana, and none for red', who => {
    const s = over => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [card('Omnath, Locus of Mana', who)], [who + 'ManaPool']: pool(over) });
    expect([stats(s({}), who), stats(s({ G: 3 }), who), stats(s({ R: 3, G: 1 }), who)]).toEqual([[1, 1], [4, 4], [2, 2]]);
  });

  it("another seat's green mana does not count", () => {
    const s = { ...fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' }), aiBattlefield: [card('Omnath, Locus of Mana', 'ai')], ai2ManaPool: pool({ G: 5 }) };
    expect(stats(s, 'ai')).toEqual([1, 1]);
  });

  it('the green mana stays as the step ends, and Omnath with it', () => {
    const s = { ...fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' }), aiBattlefield: [card('Omnath, Locus of Mana', 'ai')], aiManaPool: pool({ G: 2, R: 2 }) };
    const next = progressPhase(s);
    expect([next.currentPhase !== 'main1', next.aiManaPool.G, next.aiManaPool.R, stats(next, 'ai')]).toEqual([true, 2, 0, [3, 3]]);
  });
});
