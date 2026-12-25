// 0.6.0 E9a — put a land from your hand onto the battlefield: Growth
// Spiral's back half (a SPELL shape, the pay-gate escape pattern) and
// Cultivator Colossus' repeating opener (pick, draw, repeat until a
// decline or a landless hand). WHICH land is the decision; the rung owns
// it — pendingCardPick for the player, the fresh-name policy for the AI.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { resolveScriptedItem } from '../resolution';
import { compiledTriggerMutations } from '../abilityTriggers';
import {
  compileAbilities, solePutLandShape, soleLandRepeat, decisionServedTrigger,
  compiledSpellEffects
} from '../abilities';

const SPIRAL_TEXT = 'Draw a card. You may put a land card from your hand onto the battlefield.';
const COLOSSUS_TEXT = "Trample\nCultivator Colossus's power and toughness are each equal to the number of lands you control.\nWhen this creature enters, you may put a land card from your hand onto the battlefield tapped. If you do, draw a card and repeat this process.";

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `e9a_${name.replace(/\W/g, '')}`, owner: over.owner || 'player',
  name, typeLine, rulesText, counters: 0, tapped: false, cmc: over.cmc ?? 2, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [],
  ...over
});

const spellItem = (spell, controller) => ({
  instanceId: `e9a_s_${controller}`,
  card: spell, controller, targetCardId: null, countered: false
});

const colossusItem = (controller) => {
  const original = card('Cultivator Colossus', 'Creature — Plant Beast', COLOSSUS_TEXT, { owner: controller, cmc: 7 });
  return {
    instanceId: `e9a_t_${controller}`,
    card: {
      name: 'Cultivator Colossus Trigger', typeLine: 'Triggered Ability',
      rulesText: COLOSSUS_TEXT, instanceId: `e9a_tc_${controller}`, isTrigger: true,
      originalCard: original
    },
    controller, targetCardId: null, countered: false, isTrigger: true,
    triggerContext: {
      eventType: 'etb', subjectName: original.name, payload: null,
      subject: { instanceId: original.instanceId, name: original.name, typeLine: original.typeLine, power: 0, toughness: 0, rulesText: COLOSSUS_TEXT, manaCost: '', cmc: 7, color: '' }
    }
  };
};

describe('E9a — the compiled shapes', () => {
  it('Growth Spiral compiles to draw + optional put-land and ESCAPES the spell guard', () => {
    const spiral = card('Growth Spiral', 'Instant', SPIRAL_TEXT);
    const spells = compiledSpellEffects(spiral);
    expect(spells).toHaveLength(1);
    expect(spells[0].effects.map(e => e.kind)).toEqual(['draw', 'putLandFromHand']);
    const shape = solePutLandShape(spells[0]);
    expect(shape.tapped).toBe(false);
    expect(shape.optional).toBe(true);
    expect(shape.pre.map(e => e.kind)).toEqual(['draw']);
  });

  it('Cultivator Colossus compiles to the repeat shape, decision-served, never inline', () => {
    const col = card('Cultivator Colossus', 'Creature — Plant Beast', COLOSSUS_TEXT);
    const trig = compileAbilities(col).find(a => a.kind === 'triggered');
    expect(trig.effects.map(e => e.kind)).toEqual(['putLandFromHand', 'ifYouDo']);
    expect(soleLandRepeat(trig)).toEqual({ tapped: true, draw: 1 });
    expect(decisionServedTrigger(trig)).toBe(true);
    expect(compiledTriggerMutations(col, 'etb', {
      controller: 'player', subjectController: 'player', subject: col, state: baseState()
    })).toEqual([]);
  });
});

describe('E9a — Growth Spiral resolution', () => {
  const spiral = () => card('Growth Spiral', 'Instant', SPIRAL_TEXT, { instanceId: 'e9a_gs' });

  it('the player gets the land pick with the draw riding as preMutations', () => {
    const item = spellItem(spiral(), 'player');
    const state = baseState({
      playerHand: [
        card('Forest', 'Basic Land — Forest', '', { instanceId: 'e9a_f1', cmc: 0 }),
        card('Grizzly Bears', 'Creature — Bear', '', { instanceId: 'e9a_gb', cmc: 2 })
      ],
      playerLibrary: [card('Island', 'Basic Land — Island', '', { instanceId: 'e9a_i1', cmc: 0 })],
      stack: [item]
    });
    const res = resolveScriptedItem(state, item, {});
    expect(res.handled).toBe(true);
    const req = res.requests?.[0];
    expect(req).toMatchObject({
      type: 'cardPick', zone: 'playerHand', count: 1, min: 0,
      action: 'putToBattlefield', tapped: false, sourceCardName: 'Growth Spiral'
    });
    // A live FILTER, not frozen ids: the pre-atom draw can add a land the
    // frozen list would miss (Growth Spiral's whole point).
    expect(req.filterTypes).toEqual(['land']);
    expect(req.preMutations.map(m => m.type)).toContain('DRAW_CARDS');
  });

  it('a landless pre-draw hand still opens the pick — the drawn card may BE the land', () => {
    const item = spellItem(spiral(), 'player');
    const state = baseState({
      playerHand: [card('Grizzly Bears', 'Creature — Bear', '', { instanceId: 'e9a_gb2' })],
      playerLibrary: [card('Island', 'Basic Land — Island', '', { instanceId: 'e9a_i2', cmc: 0 })],
      stack: [item]
    });
    const res = resolveScriptedItem(state, item, {});
    expect(res.handled).toBe(true);
    // The request opens (the dispatch applies the draw first; the live
    // filterTypes pool then contains the drawn Island).
    const req = res.requests?.[0];
    expect(req?.action).toBe('putToBattlefield');
    expect(req.preMutations.map(m => m.type)).toContain('DRAW_CARDS');
  });

  it('the AI draws and puts a land it does not already control', () => {
    const item = spellItem(card('Growth Spiral', 'Instant', SPIRAL_TEXT, { owner: 'ai', instanceId: 'e9a_gs2' }), 'ai');
    const state = baseState({
      aiBattlefield: [card('Forest', 'Basic Land — Forest', '', { owner: 'ai', instanceId: 'e9a_af0', cmc: 0 })],
      aiHand: [
        card('Forest', 'Basic Land — Forest', '', { owner: 'ai', instanceId: 'e9a_af1', cmc: 0 }),
        card('Island', 'Basic Land — Island', '', { owner: 'ai', instanceId: 'e9a_ai1', cmc: 0 })
      ],
      aiLibrary: [card('Swamp', 'Basic Land — Swamp', '', { owner: 'ai', instanceId: 'e9a_as1', cmc: 0 })],
      stack: [item]
    });
    const res = resolveScriptedItem(state, item, {});
    expect(res.handled).toBe(true);
    // Fresh-name policy: the Island (not the second Forest) hits the field.
    expect(res.state.aiBattlefield.map(c => c.name).sort()).toEqual(['Forest', 'Island']);
    expect(res.state.aiHand.map(c => c.name).sort()).toEqual(['Forest', 'Swamp']);
    expect(res.state.aiGraveyard.map(c => c.name)).toContain('Growth Spiral');
  });
});

describe('E9a — Cultivator Colossus resolution', () => {
  it('the player gets the repeat pick over the hand lands only', () => {
    const item = colossusItem('player');
    const state = baseState({
      playerHand: [
        card('Forest', 'Basic Land — Forest', '', { instanceId: 'e9a_pf1', cmc: 0 }),
        card('Llanowar Elves', 'Creature — Elf Druid', '', { instanceId: 'e9a_pe1', cmc: 1 })
      ],
      stack: [item]
    });
    const req = resolveScriptedItem(state, item, {}).requests?.[0];
    expect(req).toMatchObject({ type: 'cardPick', action: 'putLandRepeat', tapped: true, min: 0 });
    expect(req.filterTypes).toEqual(['land']);
  });

  it('the AI loops: put tapped, draw, repeat until the hand has no land', () => {
    const item = colossusItem('ai');
    const state = baseState({
      aiHand: [
        card('Forest', 'Basic Land — Forest', '', { owner: 'ai', instanceId: 'e9a_cf1', cmc: 0 }),
        card('Swamp', 'Basic Land — Swamp', '', { owner: 'ai', instanceId: 'e9a_cs1', cmc: 0 })
      ],
      aiLibrary: [
        card('Island', 'Basic Land — Island', '', { owner: 'ai', instanceId: 'e9a_ci1', cmc: 0 }),
        card('Doom Blade', 'Instant', '', { owner: 'ai', instanceId: 'e9a_cd1', cmc: 2 }),
        card('Mountain', 'Basic Land — Mountain', '', { owner: 'ai', instanceId: 'e9a_cm1', cmc: 0 })
      ],
      stack: [item]
    });
    const res = resolveScriptedItem(state, item, {});
    expect(res.handled).toBe(true);
    // Forest, Swamp, then the drawn Island all land (each draw replaces).
    // The drawn Mountain is a land too — but by then the library is empty,
    // and putting it would force a deck-out draw: the loop declines there.
    expect(res.state.aiBattlefield.map(c => c.name).sort()).toEqual(['Forest', 'Island', 'Swamp']);
    expect(res.state.aiBattlefield.every(c => c.tapped)).toBe(true);
    expect(res.state.aiHand.map(c => c.name).sort()).toEqual(['Doom Blade', 'Mountain']);
    expect(res.state.aiLibrary).toEqual([]);
    expect(res.state.aiDeckedOut).toBeFalsy();
  });

  it('a FORCED-tapped put still fires the land\'s entry ability (surveil land)', () => {
    // Forced tapped entry does not suppress the triggered ability. The
    // Colossus draw finishes before that later trigger can surveil.
    const item = colossusItem('ai');
    const state = baseState({
      aiHand: [card('Raucous Theater', 'Land — Swamp Mountain',
        '({T}: Add {B} or {R}.)\nThis land enters tapped.\nWhen this land enters, surveil 1.',
        { owner: 'ai', instanceId: 'e9a_rt1', cmc: 0 })],
      aiLibrary: [
        card('Doom Blade', 'Instant', '', { owner: 'ai', instanceId: 'e9a_srv1', cmc: 2 }),
        card('Mountain', 'Basic Land — Mountain', '', { owner: 'ai', instanceId: 'e9a_srv2', cmc: 0 })
      ],
      stack: [item]
    });
    const res = resolveScriptedItem(state, item, {});
    expect(res.handled).toBe(true);
    expect(res.state.aiBattlefield.map(c => c.name)).toEqual(['Raucous Theater']);
    expect(res.state.aiHand.map(c=>c.name)).toEqual(['Doom Blade']);
    expect(res.state.aiGraveyard).toEqual([]);
    expect(res.state.stack).toHaveLength(1);
    const done=resolveScriptedItem(res.state,res.state.stack[0]).state;
    expect(done.aiGraveyard.map(c=>c.name)).toEqual(['Mountain']);
    expect(done.stack).toEqual([]);
  });

  it('a targeted pre-atom is played with its target, beside the put-land', () => {
    // Hypothetical phrasing; Broken Bond is the printed card (effects-report-refused.test.js).
    const s = card('Uproot', 'Sorcery',
      'Destroy target artifact. You may put a land card from your hand onto the battlefield.');
    expect(compiledSpellEffects(s).flatMap(a => a.effects).map(e => [e.kind, e.target])).toEqual([['destroy', 'artifact'], ['putLandFromHand', undefined]]);
  });

  it('an empty library stops the AI loop before a deck-out draw', () => {
    const item = colossusItem('ai');
    const state = baseState({
      aiHand: [card('Forest', 'Basic Land — Forest', '', { owner: 'ai', instanceId: 'e9a_ef1', cmc: 0 })],
      aiLibrary: [],
      stack: [item]
    });
    const res = resolveScriptedItem(state, item, {});
    expect(res.handled).toBe(true);
    expect(res.state.aiBattlefield).toEqual([]);
    expect(res.state.logHistory.join('\n')).toMatch(/library is empty/);
    expect(res.state.aiDeckedOut).toBeFalsy();
  });
});
