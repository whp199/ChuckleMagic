// 0.6.0 E8c commit 3 — Burning-Rune Demon's split search: the controller
// may search for exactly two differently named cards; the OPPONENT chooses
// which reaches the hand, the other goes to the graveyard. Completes E4's
// search story: exactly-N, a name exclusion and a distinct-names rule, all
// shapes parseSearchSpec structurally refuses.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { compiledTriggerMutations } from '../abilityTriggers';
import {
  compileAbilities, soleSearchSplit, decisionServedTrigger, compiledSpellEffects
} from '../abilities';

const DEMON_TEXT = 'Flying\nWhen this creature enters, you may search your library for exactly two cards not named Burning-Rune Demon that have different names. If you do, reveal those cards. An opponent chooses one of them. Put the chosen card into your hand and the other into your graveyard, then shuffle.';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `e8c3_${name.replace(/\W/g, '')}`, owner: over.owner || 'player',
  name, typeLine, rulesText, counters: 0, tapped: false, cmc: over.cmc ?? 3, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [],
  ...over
});

const demonItem = (controller) => {
  const original = card('Burning-Rune Demon', 'Creature — Demon Berserker', DEMON_TEXT, { owner: controller, cmc: 6 });
  return {
    instanceId: `e8c3_t_${controller}`,
    card: {
      name: 'Burning-Rune Demon Trigger', typeLine: 'Triggered Ability',
      rulesText: DEMON_TEXT, instanceId: `e8c3_tc_${controller}`, isTrigger: true,
      originalCard: original
    },
    controller, targetCardId: null, countered: false, isTrigger: true,
    triggerContext: {
      eventType: 'etb', subjectName: original.name, payload: null,
      subject: { name: original.name, typeLine: original.typeLine, power: 6, toughness: 6, rulesText: DEMON_TEXT, manaCost: '', cmc: 6, color: '' }
    }
  };
};

describe('E8c-3 — the compiled shape', () => {
  it('compiles to the four-atom split shape, optional, name excluded', () => {
    const trig = compileAbilities(card('Burning-Rune Demon', 'Creature — Demon Berserker', DEMON_TEXT))
      .find(a => a.kind === 'triggered');
    expect(trig.effects.map(e => e.kind)).toEqual(['searchTwoSplit', 'ifYouDo', 'opponentChoosesOne', 'splitChosenHandGrave']);
    expect(soleSearchSplit(trig)).toEqual({ notNamed: 'Burning-Rune Demon', optional: true });
    expect(decisionServedTrigger(trig)).toBe(true);
  });

  it('never emits inline, and a spell carrying the atoms refuses whole', () => {
    const demon = card('Burning-Rune Demon', 'Creature — Demon Berserker', DEMON_TEXT);
    expect(compiledTriggerMutations(demon, 'etb', {
      controller: 'player', subjectController: 'player', subject: demon, state: baseState()
    })).toEqual([]);
    const s = card('Split Tutor', 'Sorcery',
      'Search your library for exactly two cards not named Split Tutor that have different names. If you do, reveal those cards. An opponent chooses one of them. Put the chosen card into your hand and the other into your graveyard, then shuffle.');
    expect(compiledSpellEffects(s)).toEqual([]);
  });
});

describe('E8c-3 — resolution', () => {
  const aiLib = () => [
    card('Swamp', 'Basic Land — Swamp', '', { owner: 'ai', instanceId: 'e8c3_sw1', cmc: 0 }),
    card('Archon of Cruelty', 'Creature — Archon', '', { owner: 'ai', instanceId: 'e8c3_arc', cmc: 8 }),
    card('Burning-Rune Demon', 'Creature — Demon Berserker', DEMON_TEXT, { owner: 'ai', instanceId: 'e8c3_brd2', cmc: 6 }),
    card('Doom Blade', 'Instant', '', { owner: 'ai', instanceId: 'e8c3_db', cmc: 2 }),
    card('Bloodgift Demon', 'Creature — Demon', '', { owner: 'ai', instanceId: 'e8c3_bgd', cmc: 5 })
  ];

  it('the player controller gets the reveal-slot search request', () => {
    const item = demonItem('player');
    const res = resolveScriptedItem(baseState({ playerLibrary: aiLib().map(c => ({ ...c, owner: 'player' })), stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    const req = res.requests?.[0];
    expect(req).toMatchObject({ type: 'search', who: 'player', sourceCardName: 'Burning-Rune Demon' });
    expect(req.cardFilter).toEqual({ any: true, notName: 'Burning-Rune Demon', distinctNames: true });
    expect(req.slotConfig).toEqual([{ id: 'reveal', label: 'Reveal — the AI chooses which goes to your hand', count: 2, exact: true }]);
  });

  it("the AI searches its two biggest distinct names (the printed name excluded) and the PLAYER splits", () => {
    const item = demonItem('ai');
    const res = resolveScriptedItem(baseState({ aiLibrary: aiLib(), stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    const req = res.requests?.[0];
    expect(req?.type).toBe('chooseOne');
    // Biggest two distinct names that are not Burning-Rune Demon:
    // Archon (8) and Bloodgift (5) — the second BRD copy is skipped.
    expect(req.labels[0]).toBe('"Archon of Cruelty" to the AI\'s hand — "Bloodgift Demon" to its graveyard');
    expect(req.labels[1]).toBe('"Bloodgift Demon" to the AI\'s hand — "Archon of Cruelty" to its graveyard');
    expect(req.optionMutations[0].map(m => m.type)).toEqual(['LIBRARY_SEARCHED', 'MOVE_CARD', 'MOVE_CARD', 'SHUFFLE_LIBRARY']);
  });

  it('applying a split option moves the cards and shuffles', () => {
    const item = demonItem('ai');
    const state = baseState({ aiLibrary: aiLib(), stack: [item] });
    const res = resolveScriptedItem(state, item, {});
    // The dispatch pops the stack; simulate it, then apply option 1
    // (Bloodgift to hand) the way handleCompleteChoicePrompt does.
    const popped = { ...state, stack: [] };
    const next = applyMutations(popped, res.requests[0].optionMutations[1], 'player', {});
    expect(next.aiHand.map(c => c.name)).toEqual(['Bloodgift Demon']);
    expect(next.aiGraveyard.map(c => c.name)).toEqual(['Archon of Cruelty']);
    expect(next.aiLibrary).toHaveLength(3);
  });

  it('fewer than two distinct legal names: the AI declines with a log line', () => {
    const item = demonItem('ai');
    const lib = [
      card('Swamp', 'Basic Land — Swamp', '', { owner: 'ai', instanceId: 'e8c3_s1', cmc: 0 }),
      card('Swamp', 'Basic Land — Swamp', '', { owner: 'ai', instanceId: 'e8c3_s2', cmc: 0 })
    ];
    const res = resolveScriptedItem(baseState({ aiLibrary: lib, stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    expect(res.requests).toBeUndefined();
    expect(res.state.logHistory.join('\n')).toMatch(/cannot find two differently named cards/);
    expect(res.state.aiLibrary).toHaveLength(2);
  });
});
