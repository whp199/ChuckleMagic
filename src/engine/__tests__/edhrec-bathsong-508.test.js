// EDHREC cluster 508 — The Bath Song's chapter III: "Shuffle any number of
// target cards from your graveyard into your library. Add {U}{U}." Real
// Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-bathsong-508.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { resumeRequest } from '../requests';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_bt_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const table = who => {
  const saga = card('The Bath Song', who, { counters: { lore: 2 } });
  return { saga, s: { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [saga],
    [who + 'Graveyard']: [card('Lightning Bolt', who), card('Grizzly Bears', who), card('Island', who)], [who + 'Library']: [card('Island', who)] } };
};
const lore = (s, who, saga) => applyMutations(s, [{ type: 'ADD_COUNTER', cardId: saga.instanceId, counterType: 'lore', amount: 1 }], who, { forceStackTriggers: true });

describe("The Bath Song's chapter III (EDHREC cluster 508)", () => {
  it('reads the shuffle, then the mana', () => {
    const three = compileAbilities(card('The Bath Song', 'ai')).filter(a => a.kind === 'triggered')[2];
    expect(three.effects).toMatchObject([{ kind: 'graveyardShuffle', max: null }, { kind: 'mana', produces: '{U}{U}' }]);
  });

  it.each(ENGINE)('%s: its nonland cards go back into its library, and it adds {U}{U}', who => {
    const { s, saga } = table(who);
    const done = drain(lore(s, who, saga));
    expect([done[who + 'Graveyard'].map(c => c.name).filter(n => n !== 'The Bath Song'), done[who + 'Library'].length, done[who + 'ManaPool'].U]).toEqual([['Island'], 3, 2]);
  });

  it('the human picks the cards, Lightning Bolt alone, and gets {U}{U}', () => {
    const { s, saga } = table('player');
    const asked = drain(lore(human(s, 'player'), 'player', saga));
    expect(asked.pendingResolutionChoice?.resumeKey).toBe('graveyardShuffle');
    const bolt = asked.playerGraveyard.find(c => c.name === 'Lightning Bolt').instanceId;
    const done = drain(resumeRequest(asked, asked.pendingResolutionChoice, [bolt]).state);
    expect([done.playerGraveyard.some(c => c.name === 'Lightning Bolt'), done.playerLibrary.length, done.playerManaPool.U]).toEqual([false, 2, 2]);
  });
});
