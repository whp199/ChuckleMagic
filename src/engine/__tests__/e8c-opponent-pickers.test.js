// 0.6.0 E8c — the remaining opponent-picker decisions. Oildeep Gearhulk's
// peek-and-pick (look at the opponent's hand, may choose a card, its owner
// discards it and draws) rides the new pendingCardPick request; Combustible
// Gearhulk's punisher (the target opponent lets you draw, or you mill and it
// takes the milled total mana value as damage) rides the Z5 chooseOne
// channel with the mill outcome precomputed at rung time.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { resolveScriptedItem } from '../resolution';
import { compiledTriggerMutations } from '../abilityTriggers';
import {
  compileAbilities, soleHandPeekPick, solePunisher, decisionServedTrigger,
  compiledSpellEffects
} from '../abilities';

const OILDEEP_TEXT = 'Lifelink, ward {1}\nWhen this creature enters, look at target player\'s hand. You may choose a card from it. If you do, that player discards that card, then draws a card.';
const COMBUSTIBLE_TEXT = "First strike\nWhen this creature enters, target opponent may have you draw three cards. If the player doesn't, you mill three cards, then this creature deals damage to that player equal to the total mana value of those cards.";

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: `e8c_${name.replace(/\W/g, '')}`, owner: 'player',
  name, typeLine, rulesText, counters: 0, tapped: false, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [],
  ...over
});

const etbItem = (id, name, typeLine, rulesText, controller) => {
  const original = card(name, typeLine, rulesText, { owner: controller });
  return {
    instanceId: id,
    card: {
      name: `${name} Trigger`, typeLine: 'Triggered Ability',
      rulesText, instanceId: `${id}c`, isTrigger: true,
      originalCard: original
    },
    controller, targetCardId: null, countered: false, isTrigger: true,
    triggerContext: {
      eventType: 'etb', subjectName: name, payload: null,
      subject: {
        name, typeLine, power: original.power ?? 4, toughness: original.toughness ?? 4,
        rulesText, manaCost: '', cmc: 4, color: ''
      }
    }
  };
};

const spell = (name, over = {}) => ({
  instanceId: `e8c_${name.replace(/\W/g, '')}`, name, cmc: over.cmc ?? 2,
  typeLine: over.typeLine || 'Sorcery', rulesText: over.rulesText || '', owner: over.owner || 'ai', ...over
});

describe('E8c — the compiled shapes', () => {
  it('Oildeep compiles to the peek-and-pick trio and is decision-served', () => {
    const trig = compileAbilities(card('Oildeep Gearhulk', 'Artifact Creature — Construct', OILDEEP_TEXT))
      .find(a => a.kind === 'triggered');
    expect(trig.effects.map(e => e.kind)).toEqual(['lookTargetHand', 'pickFromHand', 'ifYouDo']);
    expect(soleHandPeekPick(trig)).toEqual({ draw: 1 });
    expect(decisionServedTrigger(trig)).toBe(true);
  });

  it('Combustible compiles to the punisher pair and is decision-served', () => {
    const trig = compileAbilities(card('Combustible Gearhulk', 'Artifact Creature — Construct', COMBUSTIBLE_TEXT))
      .find(a => a.kind === 'triggered');
    expect(trig.effects.map(e => e.kind)).toEqual(['punisherDraw', 'ifTheyDont']);
    // 0.7.15 ZJ opened this shape to readable PRE-ATOMS (Palantír of Orthanc).
    // Gearhulk has none and its mill is printed, so both new fields are the
    // empty answer — asserted explicitly, because "no pre-atoms" and "the mill
    // is not counter-derived" are exactly what keeps Gearhulk's behaviour
    // byte-identical through that change.
    expect(solePunisher(trig)).toEqual({ pre: [], draw: 3, mill: 3, millFromCounters: null });
    expect(decisionServedTrigger(trig)).toBe(true);
  });

  it('neither ever emits inline — the decision belongs to the rung', () => {
    const oildeep = card('Oildeep Gearhulk', 'Artifact Creature — Construct', OILDEEP_TEXT);
    const comb = card('Combustible Gearhulk', 'Artifact Creature — Construct', COMBUSTIBLE_TEXT);
    for (const c of [oildeep, comb]) {
      expect(compiledTriggerMutations(c, 'etb', {
        controller: 'player', subjectController: 'player', subject: c, state: baseState()
      })).toEqual([]);
    }
  });

  it('a SPELL carrying a rung-only decision atom refuses whole (rule 9)', () => {
    // Hypothetical text: no printed spell phrases a punisher this way, but
    // the half-resolution trap is the same if one ever does.
    const s = spell('Punisher Bolt', {
      typeLine: 'Sorcery',
      rulesText: "Target opponent may have you draw three cards. If the player doesn't, you mill three cards, then this creature deals damage to that player equal to the total mana value of those cards."
    });
    expect(compiledSpellEffects(s)).toEqual([]);
  });
});

describe('E8c — Oildeep Gearhulk (peek-and-pick)', () => {
  it('the player controller gets a cardPick request aimed at the AI hand', () => {
    const item = { ...etbItem('e8c_o1', 'Oildeep Gearhulk', 'Artifact Creature — Construct', OILDEEP_TEXT, 'player'), chosenSeat: 'ai' };
    const state = baseState({
      aiHand: [spell('Swamp', { typeLine: 'Basic Land — Swamp', cmc: 0 }), spell('Doom Blade', { cmc: 2 })],
      stack: [item]
    });
    const res = resolveScriptedItem(state, item, {});
    expect(res.handled).toBe(true);
    expect(res.requests?.[0]).toMatchObject({
      type: 'cardPick', zone: 'aiHand', count: 1, min: 0,
      action: 'discardThenDraw', draw: 1, sourceCardName: 'Oildeep Gearhulk'
    });
  });

  it('an empty opponent hand short-circuits with a log line, never silence', () => {
    const item = { ...etbItem('e8c_o2', 'Oildeep Gearhulk', 'Artifact Creature — Construct', OILDEEP_TEXT, 'player'), chosenSeat: 'ai' };
    const res = resolveScriptedItem(baseState({ aiHand: [], stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    expect(res.requests).toBeUndefined();
    expect(res.state.stack).toEqual([]);
    expect(res.state.logHistory.join('\n')).toMatch(/hand is empty/);
  });

  it('the AI controller takes the highest-mana-value card; its owner draws', () => {
    const item = etbItem('e8c_o3', 'Oildeep Gearhulk', 'Artifact Creature — Construct', OILDEEP_TEXT, 'ai');
    const cheap = spell('Llanowar Elves', { owner: 'player', cmc: 1, typeLine: 'Creature — Elf Druid' });
    const big = spell('Craterhoof Behemoth', { owner: 'player', cmc: 8, typeLine: 'Creature — Beast' });
    const state = baseState({
      playerHand: [cheap, big],
      playerLibrary: [spell('Forest', { owner: 'player', typeLine: 'Basic Land — Forest', cmc: 0 })],
      stack: [item]
    });
    const res = resolveScriptedItem(state, item, {});
    expect(res.handled).toBe(true);
    expect(res.state.playerGraveyard.map(c => c.name)).toEqual(['Craterhoof Behemoth']);
    // The Elves stay, and the draw replaced the loss.
    expect(res.state.playerHand.map(c => c.name).sort()).toEqual(['Forest', 'Llanowar Elves']);
    expect(res.state.logHistory.join('\n')).toMatch(/chooses "Craterhoof Behemoth"/);
  });
});

describe('E8c — Combustible Gearhulk (the punisher)', () => {
  const aiLib = () => [
    spell('Lightning Bolt', { owner: 'ai', cmc: 1 }),
    spell('Serra Angel', { owner: 'ai', cmc: 5, typeLine: 'Creature — Angel' }),
    spell('Mountain', { owner: 'ai', typeLine: 'Basic Land — Mountain', cmc: 0 })
  ];

  it("the AI's Gearhulk asks the PLAYER, with the mill outcome precomputed", () => {
    const item = etbItem('e8c_c1', 'Combustible Gearhulk', 'Artifact Creature — Construct', COMBUSTIBLE_TEXT, 'ai');
    const res = resolveScriptedItem(baseState({ aiLibrary: aiLib(), stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    const req = res.requests?.[0];
    expect(req?.type).toBe('chooseOne');
    expect(req.labels).toHaveLength(2);
    expect(req.labels[0]).toMatch(/draw 3/);
    // The label hides the number — the opponent chooses blind, as printed —
    // but the precomputed mutations carry the exact total (1+5+0 = 6).
    expect(req.labels[1]).not.toMatch(/\b6\b/);
    expect(req.optionMutations[0]).toEqual([{ type: 'DRAW_CARDS', controller: 'ai', amount: 3 }]);
    expect(req.optionMutations[1][0]).toMatchObject({ type: 'MILL', controller: 'ai', amount: 3 });
    // Wave-1 1E (§0.4 M6): the life target is the lowercase seat id now.
    expect(req.optionMutations[1][1]).toMatchObject({ type: 'CHANGE_LIFE', target: 'player', amount: -6 });
  });

  it("the player's Gearhulk at healthy AI life: the AI declines — mill and damage", () => {
    const item = etbItem('e8c_c2', 'Combustible Gearhulk', 'Artifact Creature — Construct', COMBUSTIBLE_TEXT, 'player');
    const lib = [
      spell('Cultivate', { owner: 'player', cmc: 3 }),
      spell('Forest', { owner: 'player', typeLine: 'Basic Land — Forest', cmc: 0 }),
      spell('Ghalta, Primal Hunger', { owner: 'player', cmc: 12, typeLine: 'Legendary Creature — Elder Dinosaur' }),
      spell('Island', { owner: 'player', typeLine: 'Basic Land — Island', cmc: 0 })
    ];
    const res = resolveScriptedItem(baseState({ playerLibrary: lib, stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    expect(res.state.playerGraveyard.map(c => c.name)).toEqual(['Cultivate', 'Forest', 'Ghalta, Primal Hunger']);
    expect(res.state.playerLibrary.map(c => c.name)).toEqual(['Island']);
    expect(res.state.aiLife).toBe(40 - 15);
    expect(res.state.logHistory.join('\n')).toMatch(/AI declines the draw/);
  });

  it("the player's Gearhulk at low AI life: the AI allows the draw", () => {
    const item = etbItem('e8c_c3', 'Combustible Gearhulk', 'Artifact Creature — Construct', COMBUSTIBLE_TEXT, 'player');
    const lib = ['A', 'B', 'C', 'D'].map(n => spell(`Card ${n}`, { owner: 'player', cmc: 2 }));
    const res = resolveScriptedItem(baseState({ playerLibrary: lib, aiLife: 8, stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    expect(res.state.playerHand).toHaveLength(3);
    expect(res.state.aiLife).toBe(8);
    expect(res.state.logHistory.join('\n')).toMatch(/AI allows the draw/);
  });

  it('an empty controller library still resolves: mill nothing, no damage', () => {
    const item = etbItem('e8c_c4', 'Combustible Gearhulk', 'Artifact Creature — Construct', COMBUSTIBLE_TEXT, 'player');
    const res = resolveScriptedItem(baseState({ playerLibrary: [], stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    expect(res.state.aiLife).toBe(40);
    expect(res.state.stack).toEqual([]);
  });
});
