// EDHREC cluster 495 — Marauding Raptor: "Whenever another creature you
// control enters, this creature deals 2 damage to it. If a Dinosaur is dealt
// damage this way, this creature gets +2/+0 until end of turn." Real Scryfall
// text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-raptor-495.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { effectiveStats } from '../statics';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_mr_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const enter = (s, who, c) => drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield', controller: who }], who, { tokensData: [], forceStackTriggers: true }));
const table = (who, c) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [card('Marauding Raptor', who)], [who + 'Hand']: [c] });
const raptor = (s, who) => { const r = s[who + 'Battlefield'].find(c => c.name === 'Marauding Raptor'); return effectiveStats(s, r).power; };

describe('Marauding Raptor (EDHREC cluster 495)', () => {
  it('reads the Dinosaur rider, live after the damage', () => {
    const trigger = compileAbilities(card('Marauding Raptor', 'ai')).find(a => a.kind === 'triggered');
    expect(trigger.effects[1]).toMatchObject({ kind: 'conditional', live: true, condition: { kind: 'dealtDamageThisWayType', type: 'Dinosaur' }, then: [{ kind: 'selfPump', power: 2 }] });
  });

  it.each(SEATS)('%s: Colossal Dreadmaw takes 2 and the Raptor gets +2/+0; Grizzly Bears dies of it, and the Raptor gets nothing', who => {
    const maw = card('Colossal Dreadmaw', who), done = enter(table(who, maw), who, maw);
    expect([done[who + 'Battlefield'].find(c => c.name === 'Colossal Dreadmaw').damageMarked, raptor(done, who)]).toEqual([2, 4]);
    const bears = card('Grizzly Bears', who), dead = enter(table(who, bears), who, bears);
    expect([dead[who + 'Graveyard'].map(c => c.name), raptor(dead, who)]).toEqual([['Grizzly Bears'], 2]);
  });
});
