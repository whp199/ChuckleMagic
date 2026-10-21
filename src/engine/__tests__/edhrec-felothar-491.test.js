// EDHREC cluster 491 — Felothar the Steadfast: "{3}, {T}, Sacrifice another
// creature: Draw cards equal to the sacrificed creature's toughness, then
// discard cards equal to its power." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-felothar-491.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_fs_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingDiscardRequest; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const ability = c => compileAbilities(c).find(a => a.kind === 'activated');
const table = (who, fodder) => {
  const felothar = card('Felothar the Steadfast', who), victim = card(fodder, who);
  return { felothar, victim, s: { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
    [who + 'Battlefield']: [felothar, victim], [who + 'Hand']: [], [who + 'ManaPool']: pool({ C: 3 }),
    [who + 'Library']: Array.from({ length: 8 }, () => card('Island', who)) } };
};
const activate = (s, who, felothar, victim) => act(s, who, { type: 'ACTIVATE_ABILITY', cardId: felothar.instanceId, abilityId: ability(felothar).id, sacrificeIds: [victim.instanceId] });

describe('Felothar the Steadfast (EDHREC cluster 491)', () => {
  it('reads the draw by toughness and the discard by power of the sacrificed creature', () => {
    expect(ability(card('Felothar the Steadfast', 'ai')).effects).toMatchObject([
      { kind: 'draw', amount: 'X', xFrom: { kind: 'costPaid.sacrificedToughness' } },
      { kind: 'discard', amount: 'X', xFrom: { kind: 'costPaid.sacrificedPower' } }]);
  });

  it.each(ENGINE)('%s: Grizzly Bears draws two and discards two; Wall of Omens draws four and discards none', who => {
    const bears = table(who, 'Grizzly Bears'), done = drain(activate(bears.s, who, bears.felothar, bears.victim));
    expect([done[who + 'Hand'].length, done[who + 'Library'].length, done[who + 'Graveyard'].map(c => c.name).sort()])
      .toEqual([0, 6, ['Grizzly Bears', 'Island', 'Island']]);
    const wall = table(who, 'Wall of Omens'), walled = drain(activate(wall.s, who, wall.felothar, wall.victim));
    expect([walled[who + 'Hand'].length, walled[who + 'Graveyard'].map(c => c.name)]).toEqual([4, ['Wall of Omens']]);
  });

  it('the human, holding a card, draws two, then is asked to discard two of the three', () => {
    const { s, felothar, victim } = table('player', 'Grizzly Bears');
    const done = drain(activate(human({ ...s, playerHand: [card('Island', 'player')] }, 'player'), 'player', felothar, victim));
    expect(done.playerHand).toHaveLength(3);
    expect(done.pendingDiscardRequest).toMatchObject({ side: 'player', count: 2 });
  });
});
