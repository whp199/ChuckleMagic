// 0.6.0 E8a — controller pay-gates: "you may pay {2} / discard two. If you
// do, <effect>." A real decision with a cost, served by the pay rung — a
// prompt for the player, a pay-when-able policy for the AI — never guessed.
// Declining applies the pre-atoms only and says so.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { resolveScriptedItem } from '../resolution';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: `e8_${name.replace(/\W/g, '')}`, owner: 'player',
  name, typeLine, rulesText, counters: 0, tapped: false, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  playerLife: 40, aiLife: 40, stack: [], logHistory: [],
  ...over
});

const TD_TEXT = 'You gain 2 life. Then you may discard two cards. If you do, draw three cards.';

describe('E8a — Thrilling Discovery (a spell pay-gate)', () => {
  it('the player gets a payGate request carrying the pre-mutations and payoff', () => {
    const td = card('Thrilling Discovery', 'Sorcery', TD_TEXT);
    const item = { instanceId: 'e8_s1', card: td, controller: 'player', targetCardId: null, countered: false };
    const res = resolveScriptedItem(baseState({ stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    const req = res.requests?.[0];
    expect(req).toMatchObject({ type: 'payGate', discard: 2 });
    expect(req.preMutations.some(m => m.type === 'CHANGE_LIFE' && m.amount === 2)).toBe(true);
    expect(req.thenEffects.map(e => e.kind)).toEqual(['draw']);
  });

  it('the AI pays: gains 2, discards two, draws three', () => {
    const td = card('Thrilling Discovery', 'Sorcery', TD_TEXT, { owner: 'ai' });
    const item = { instanceId: 'e8_s2', card: td, controller: 'ai', targetCardId: null, countered: false };
    const hand = ['a', 'b', 'c'].map((n, i) =>
      card(`Hand ${n}`, 'Instant', '', { owner: 'ai', instanceId: `e8_h${i}` }));
    const lib = ['x', 'y', 'z'].map((n, i) =>
      card(`Lib ${n}`, 'Instant', '', { owner: 'ai', instanceId: `e8_l${i}` }));
    const res = resolveScriptedItem(baseState({ aiHand: hand, aiLibrary: lib, stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    expect(res.state.aiLife).toBe(42);
    // Discarded two, drew three: 3 - 2 + 3 = 4 in hand
    expect(res.state.aiHand).toHaveLength(4);
    expect(res.state.aiLibrary).toHaveLength(0);
    expect(res.state.logHistory.join('\n')).toMatch(/AI pays \(discard 2/);
  });

  it('the AI with an empty hand declines — pre-atoms only, and it says so', () => {
    const td = card('Thrilling Discovery', 'Sorcery', TD_TEXT, { owner: 'ai' });
    const item = { instanceId: 'e8_s3', card: td, controller: 'ai', targetCardId: null, countered: false };
    const res = resolveScriptedItem(baseState({ stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    expect(res.state.aiLife).toBe(42);   // the gain still lands
    expect(res.state.logHistory.join('\n')).toMatch(/AI declines/);
  });
});

describe('E8a — Mirrorworks (a trigger pay-gate with the copy-lite token)', () => {
  const MW_TEXT = "Whenever another nontoken artifact you control enters, you may pay {2}. If you do, create a token that's a copy of that artifact.";

  const mirrorItem = (controller, subject) => ({
    instanceId: 'e8_t1',
    card: {
      name: 'Mirrorworks Trigger', typeLine: 'Triggered Ability',
      rulesText: MW_TEXT, instanceId: 'e8_t1c', isTrigger: true,
      originalCard: card('Mirrorworks', 'Artifact', MW_TEXT, { owner: controller })
    },
    controller, targetCardId: null, countered: false, isTrigger: true,
    triggerContext: { eventType: 'etb', subjectName: subject.name, payload: null, subject }
  });

  const solRingSnapshot = {
    name: 'Sol Ring', typeLine: 'Artifact', power: null, toughness: null,
    rulesText: '{T}: Add {C}{C}.', manaCost: '{1}', cmc: 1, color: ''
  };

  it('the AI pays {2} off its lands and mints the copy token', () => {
    const item = mirrorItem('ai', solRingSnapshot);
    const lands = [0, 1].map(i => card(`Island ${i}`, 'Basic Land — Island', '({T}: Add {U}.)', { owner: 'ai', instanceId: `e8_i${i}` }));
    const res = resolveScriptedItem(baseState({ aiBattlefield: lands, stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    const token = res.state.aiBattlefield.find(c => c.isToken);
    expect(token).toBeTruthy();
    expect(token.name).toBe('Sol Ring');
    expect(token.rulesText).toMatch(/Add \{C\}\{C\}/);
    // Both lands tapped to pay
    expect(res.state.aiBattlefield.filter(c => c.tapped && !c.isToken)).toHaveLength(2);
  });

  it('the AI without mana declines and no token appears', () => {
    const item = mirrorItem('ai', solRingSnapshot);
    const res = resolveScriptedItem(baseState({ stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    expect(res.state.aiBattlefield.some(c => c.isToken)).toBe(false);
    expect(res.state.logHistory.join('\n')).toMatch(/declines/);
  });

  it('the player gets the request with the subject snapshot riding it', () => {
    const item = mirrorItem('player', solRingSnapshot);
    const res = resolveScriptedItem(baseState({ stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    expect(res.requests?.[0]).toMatchObject({ type: 'payGate', manaCost: '{2}' });
    expect(res.requests[0].subject).toMatchObject({ name: 'Sol Ring' });
    expect(res.requests[0].thenEffects.map(e => e.kind)).toEqual(['tokenCopyOfSubject']);
  });
});
