// 0.7.7 O3/H3, the AI side — code written for the may-gate rung that the
// player-facing live verification could never reach.
//
// Practice mode has no enactor, so driving the app proves the PLAYER path and
// nothing about the AI's. Two branches were added to that rung and neither had
// executed anywhere when this file was written:
//
//   O3  a may whose payoff is a graveyard recursion. `toMutations` has no case
//       for `regrowth`, so the AI branch cannot emit it — it has to read the
//       pool and move the card itself, with the same "best card" policy the
//       scripted recursion entry uses, so the two rungs cannot disagree.
//   H3  the pool must be read AFTER `preMutations` land. The Overlord's own
//       mill four is what puts four new legal choices in the graveyard, and a
//       pool built from the pre-mill state offers the wrong cards.
//
// The H3 test below is the one that matters: it is green either way unless the
// only legal choice is a card the mill itself provided.

import { describe, it, expect } from 'vitest';
import { resolveScriptedItem } from '../resolution';

const card = (name, typeLine, over = {}) => ({
  instanceId: over.instanceId || `o4_${name.replace(/\W/g, '')}`, owner: over.owner || 'ai',
  name, typeLine, rulesText: over.rulesText || '', counters: {}, tapped: false, ...over
});

const OVERLORD_TEXT = 'Whenever this permanent enters or attacks, mill four cards, then you may return a non-Avatar creature card or a planeswalker card from your graveyard to your hand.';

const overlord = () => card('Overlord of the Balemurk', 'Enchantment Creature — Avatar Horror', {
  instanceId: 'o4_ov', owner: 'ai', rulesText: OVERLORD_TEXT, power: 5, toughness: 5
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], currentPhase: 'main1', activePlayer: 'ai', turn: 5,
  ...over
});

const aiTrigger = (original, eventType) => ({
  instanceId: 'o4_item',
  card: {
    name: `${original.name} Trigger`, typeLine: 'Triggered Ability', manaCost: '',
    rulesText: original.rulesText, instanceId: `${original.instanceId}_t`,
    isTrigger: true, originalCard: original
  },
  controller: 'ai', targetCardId: null, countered: false, isTrigger: true,
  triggerContext: { eventType, subjectName: original.name, subject: original }
});

describe('O3 (AI) — the picker payoff is moved, not emitted', () => {
  it('mills four AND returns the best legal card to the AI\'s hand', () => {
    const ov = overlord();
    const item = aiTrigger(ov, 'attack');
    const state = baseState({
      aiBattlefield: [ov], stack: [item],
      aiGraveyard: [
        card('Grizzly Bears', 'Creature — Bear', { instanceId: 'o4_bears', cmc: 2 }),
        card('Avacyn, Angel of Hope', 'Legendary Creature — Angel', { instanceId: 'o4_avacyn', cmc: 8 })
      ],
      aiLibrary: Array.from({ length: 6 }, (_, i) => card(`Top${i}`, 'Sorcery', { instanceId: `o4_t${i}` }))
    });

    const rr = resolveScriptedItem(state, item, {});
    expect(rr.handled).toBe(true);
    // The mill happened for real.
    expect(rr.state.aiLibrary).toHaveLength(2);
    // And the return moved a card, rather than emitting [] and logging a lie.
    expect(rr.state.aiHand.map(c => c.name)).toEqual(['Avacyn, Angel of Hope']);
    expect(rr.state.logHistory.join('\n')).toMatch(/AI takes it/);
  });

  it('respects the printed filter — no Avatar, no artifact', () => {
    const ov = overlord();
    const item = aiTrigger(ov, 'attack');
    const state = baseState({
      aiBattlefield: [ov], stack: [item],
      aiGraveyard: [
        // Highest mana value, and ILLEGAL: the card is an Avatar.
        card('Avatar of Woe', 'Creature — Avatar', { instanceId: 'o4_woe', cmc: 9 }),
        card('Sol Ring', 'Artifact', { instanceId: 'o4_sol', cmc: 1 }),
        card('Llanowar Elves', 'Creature — Elf Druid', { instanceId: 'o4_elf', cmc: 1 })
      ],
      aiLibrary: Array.from({ length: 6 }, (_, i) => card(`Top${i}`, 'Sorcery', { instanceId: `o4_t${i}` }))
    });

    const rr = resolveScriptedItem(state, item, {});
    expect(rr.state.aiHand.map(c => c.name)).toEqual(['Llanowar Elves']);
  });

  it('declines out loud when nothing in the graveyard matches', () => {
    const ov = overlord();
    const item = aiTrigger(ov, 'attack');
    const state = baseState({
      aiBattlefield: [ov], stack: [item],
      aiGraveyard: [card('Sol Ring', 'Artifact', { instanceId: 'o4_sol', cmc: 1 })],
      aiLibrary: [card('L0', 'Artifact', { instanceId: 'o4_l0' }), card('L1', 'Artifact', { instanceId: 'o4_l1' })]
    });

    const rr = resolveScriptedItem(state, item, {});
    // The mill is mandatory and still lands even though the payoff cannot.
    expect(rr.state.aiLibrary).toHaveLength(0);
    expect(rr.state.aiHand).toHaveLength(0);
    expect(rr.state.logHistory.join('\n')).toMatch(/AI declines — nothing in its graveyard matches/);
  });
});

describe('H3 (AI) — the pool is read after the mill, not before', () => {
  it('returns a card the mill itself put there', () => {
    // The graveyard starts with NO legal choice. The only creature card the
    // clause could ever return is the one sitting on top of the library, which
    // this very trigger mills. A pool built before `preMutations` sees an
    // empty graveyard and declines; the correct order returns the Bears.
    const ov = overlord();
    const item = aiTrigger(ov, 'attack');
    const state = baseState({
      aiBattlefield: [ov], stack: [item],
      aiGraveyard: [card('Sol Ring', 'Artifact', { instanceId: 'o4_sol', cmc: 1 })],
      aiLibrary: [
        card('Grizzly Bears', 'Creature — Bear', { instanceId: 'o4_bears', cmc: 2 }),
        card('Mountain', 'Basic Land — Mountain', { instanceId: 'o4_mtn' }),
        card('Island', 'Basic Land — Island', { instanceId: 'o4_isl' }),
        card('Plains', 'Basic Land — Plains', { instanceId: 'o4_pln' })
      ]
    });

    const rr = resolveScriptedItem(state, item, {});
    expect(rr.state.aiLibrary).toHaveLength(0);
    expect(rr.state.aiHand.map(c => c.name)).toEqual(['Grizzly Bears']);
  });
});
