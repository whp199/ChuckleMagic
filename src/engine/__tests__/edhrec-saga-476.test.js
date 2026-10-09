// EDHREC cluster 476 — There and Back Again: "I — Up to one target creature
// can't block for as long as you control this Saga." and "III — Create
// Smaug, a legendary 6/6 red Dragon creature token with flying, haste, and
// "When Smaug dies, create fourteen Treasure tokens."" Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-saga-476.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { computeStatics } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_sg_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 60 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const mutate = (s, who, muts) => drain(applyMutations(s, muts, who, { forceStackTriggers: true }));

describe('There and Back Again (EDHREC cluster 476)', () => {
  it.each(ENGINE)("%s: chapter I stops an opponent's creature blocking while it keeps the Saga, and no longer once it leaves", who => {
    const foe = who === 'ai' ? 'ai2' : 'ai', saga = card('There and Back Again', who), angel = card('Serra Angel', foe);
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Hand']: [saga], [foe + 'Battlefield']: [angel] };
    const entered = mutate(s, who, [{ type: 'MOVE_CARD', cardId: saga.instanceId, to: 'battlefield', controller: who }]);
    expect(computeStatics(entered).get(angel.instanceId)?.cantBlock).toBe(true);
    const gone = mutate(entered, who, [{ type: 'MOVE_CARD', cardId: saga.instanceId, to: 'graveyard', destroy: true }]);
    expect(computeStatics(gone).get(angel.instanceId)?.cantBlock || false).toBe(false);
  });

  it.each(ENGINE)('%s: chapter III makes Smaug, a legendary 6/6 flying, hasty Dragon whose death makes fourteen Treasures', who => {
    const saga = card('There and Back Again', who, { counters: { lore: 2 } });
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [saga] };
    const third = mutate(s, who, [{ type: 'ADD_COUNTER', cardId: saga.instanceId, counterType: 'lore', amount: 1 }]);
    const smaug = third[who + 'Battlefield'].find(c => c.name === 'Smaug');
    expect([Number(smaug?.power), Number(smaug?.toughness), /Legendary/.test(smaug?.typeLine || '')]).toEqual([6, 6, true]);
    const statics = computeStatics(third);
    expect(['flying', 'haste'].map(k => hasKeywordWithStatics(smaug, k, statics))).toEqual([true, true]);
    const dead = mutate(third, who, [{ type: 'MOVE_CARD', cardId: smaug.instanceId, to: 'graveyard', destroy: true }]);
    expect(dead[who + 'Battlefield'].filter(c => /Treasure/.test(c.typeLine || c.name || '')).length).toBe(14);
  });
});
