// EDHREC cluster 499 — Kogla and Yidaro: "{2}{R}{G}, Discard this card:
// Destroy up to one target artifact or enchantment. Shuffle this card into
// your library from your graveyard, then draw a card." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-kogla-499.json';
import { fourSeatState, SEATS, abilityItem } from './deckd.fixture';
import { handActivatableAbilities } from '../abilities';
import { payNonManaCosts } from '../abilityCosts';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ky_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const hand = c => handActivatableAbilities(c).find(a => a.effects?.some(e => e.kind === 'destroy'));

describe('Kogla and Yidaro (EDHREC cluster 499)', () => {
  it('reads the shuffle from the graveyard, then the draw', () => {
    expect(hand(card('Kogla and Yidaro', 'ai')).effects.map(e => [e.kind, e.fromGraveyard ?? null])).toEqual([['destroy', null], ['shuffleSelfIntoLibrary', true], ['draw', null]]);
  });

  it.each(SEATS)('%s: discarded, it destroys an opponent\'s Sol Ring, is shuffled back, and its controller draws', who => {
    const foe = SEATS.find(s => s !== who), kogla = card('Kogla and Yidaro', who), ring = card('Sol Ring', foe);
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Hand']: [kogla], [foe + 'Battlefield']: [ring],
      [who + 'Library']: Array.from({ length: 4 }, () => card('Island', who)) };
    const paid = payNonManaCosts(s, hand(kogla), kogla, who, {});
    const discarded = applyMutations(paid.state, paid.mutations, who, {});
    expect(discarded[who + 'Graveyard'].map(c => c.name)).toEqual(['Kogla and Yidaro']);
    const onStack = { ...discarded, stack: [abilityItem(kogla, hand(kogla), who, { targetCardId: ring.instanceId })] };
    const done = resolveScriptedItem(onStack, onStack.stack[0], {}).state;
    expect([done[foe + 'Battlefield'].length, done[who + 'Graveyard'].length, done[who + 'Hand'].length, done[who + 'Library'].length]).toEqual([0, 0, 1, 4]);
    expect([...done[who + 'Hand'], ...done[who + 'Library']].some(c => c.name === 'Kogla and Yidaro')).toBe(true);
  });

  it.each(SEATS)('%s: exiled from the graveyard first, it is not shuffled back; the draw still comes', who => {
    const kogla = card('Kogla and Yidaro', who);
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Exile']: [kogla],
      [who + 'Library']: Array.from({ length: 4 }, () => card('Island', who)) };
    const onStack = { ...s, stack: [abilityItem(kogla, hand(kogla), who, {})] };
    const done = resolveScriptedItem(onStack, onStack.stack[0], {}).state;
    expect([done[who + 'Exile'].map(c => c.name), done[who + 'Hand'].length, done[who + 'Library'].length]).toEqual([['Kogla and Yidaro'], 1, 3]);
  });
});
