// 0.6.0 E7b — any-target damage with a subject-power amount (Terror of the
// Peaks, Flayer of the Hatebound) and the engine's first player targets
// (Bloodgift Demon). The choice rides the Z5 chooseOne channel; the AI
// answers by policy (damage to the opponent's face; draw-and-lose to
// itself). DAMAGE_CREATURE marks damage (CR 120.3), kills at lethal, and
// the mark wears off at end of turn.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { compiledTriggerMutations } from '../abilityTriggers';

const TERROR_TEXT = "Flying\nSpells your opponents cast that target this creature cost an additional 3 life to cast.\nWhenever another creature you control enters, this creature deals damage equal to that creature's power to any target.";
const BLOODGIFT_TEXT = 'Flying\nAt the beginning of your upkeep, target player draws a card and loses 1 life.';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: `e7b_${name.replace(/\W/g, '')}`, owner: 'player',
  name, typeLine, rulesText, counters: 0, tapped: false, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [],
  ...over
});

const terrorItem = (controller) => ({
  instanceId: 'e7b_t1',
  card: {
    name: 'Terror of the Peaks Trigger', typeLine: 'Triggered Ability',
    rulesText: TERROR_TEXT, instanceId: 'e7b_t1c', isTrigger: true,
    originalCard: card('Terror of the Peaks', 'Creature — Dragon', TERROR_TEXT, { owner: controller })
  },
  controller, targetCardId: null, countered: false, isTrigger: true,
  triggerContext: {
    eventType: 'etb', subjectName: 'Big Beast', payload: null,
    subject: { name: 'Big Beast', typeLine: 'Creature — Beast', power: 4, toughness: 4, rulesText: '', manaCost: '', cmc: 4, color: '' }
  }
});

describe('E7b — Terror of the Peaks', () => {
  it('never emits inline (the choice belongs to the rung)', () => {
    const terror = card('Terror of the Peaks', 'Creature — Dragon', TERROR_TEXT);
    const beast = card('Big Beast', 'Creature — Beast', '', { power: 4, toughness: 4, instanceId: 'e7b_beast' });
    expect(compiledTriggerMutations(terror, 'etb', {
      controller: 'player', subjectController: 'player', subject: beast, state: baseState()
    })).toEqual([]);
  });

  it('the player gets a chooseOne with face and creature options, amount = subject power', () => {
    const item = terrorItem('player');
    const wall = card('Wall of Blossoms', 'Creature — Plant Wall', '', { owner: 'ai', instanceId: 'e7b_wall', power: 0, toughness: 4 });
    const res = resolveScriptedItem(baseState({ aiBattlefield: [wall], stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    const req = res.requests?.[0];
    expect(req?.type).toBe('chooseOne');
    expect(req.labels[0]).toMatch(/Deal 4 to the AI/);
    expect(req.labels).toContain('Deal 4 to "Wall of Blossoms"');
    // The creature option is a DAMAGE_CREATURE mutation
    const wallOption = req.optionMutations[req.labels.indexOf('Deal 4 to "Wall of Blossoms"')];
    expect(wallOption[0]).toMatchObject({ type: 'DAMAGE_CREATURE', cardId: 'e7b_wall', amount: 4 });
  });

  it("the AI aims at the player's face", () => {
    const item = terrorItem('ai');
    const res = resolveScriptedItem(baseState({ stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    expect(res.state.playerLife).toBe(36);
  });
});

describe('E7b — DAMAGE_CREATURE marks and kills', () => {
  it('lethal damage kills through the graveyard and fires dies', () => {
    const bear = card('Grizzly Bears', 'Creature — Bear', '', { owner: 'ai', instanceId: 'e7b_b1', power: 2, toughness: 2 });
    const next = applyMutations(baseState({ aiBattlefield: [bear] }),
      [{ type: 'DAMAGE_CREATURE', cardId: 'e7b_b1', amount: 4, sourceName: 'Terror of the Peaks' }], 'player', {});
    expect(next.aiBattlefield).toHaveLength(0);
    expect(next.aiGraveyard.map(c => c.name)).toEqual(['Grizzly Bears']);
  });

  it('sub-lethal damage MARKS, and a second hit finishes the job', () => {
    const wall = card('Wall', 'Creature — Wall', '', { owner: 'ai', instanceId: 'e7b_w1', power: 0, toughness: 4 });
    let s = applyMutations(baseState({ aiBattlefield: [wall] }),
      [{ type: 'DAMAGE_CREATURE', cardId: 'e7b_w1', amount: 2 }], 'player', {});
    expect(s.aiBattlefield[0].damageMarked).toBe(2);
    s = applyMutations(s, [{ type: 'DAMAGE_CREATURE', cardId: 'e7b_w1', amount: 2 }], 'player', {});
    expect(s.aiBattlefield).toHaveLength(0);
  });

  it('an indestructible creature survives lethal damage', () => {
    const gods = card('Probe God', 'Creature — God', 'Indestructible', { owner: 'ai', instanceId: 'e7b_g1', power: 4, toughness: 4 });
    const next = applyMutations(baseState({ aiBattlefield: [gods] }),
      [{ type: 'DAMAGE_CREATURE', cardId: 'e7b_g1', amount: 9 }], 'player', {});
    expect(next.aiBattlefield).toHaveLength(1);
  });
});

describe('E7b — Bloodgift Demon', () => {
  const bloodgiftItem = (controller) => ({
    instanceId: 'e7b_bg1',
    card: {
      name: 'Bloodgift Demon Trigger', typeLine: 'Triggered Ability',
      rulesText: BLOODGIFT_TEXT, instanceId: 'e7b_bg1c', isTrigger: true,
      originalCard: card('Bloodgift Demon', 'Creature — Demon', BLOODGIFT_TEXT, { owner: controller })
    },
    controller, targetCardId: null, countered: false, isTrigger: true,
    triggerContext: { eventType: 'upkeep', subjectName: 'Bloodgift Demon', payload: null, subject: null }
  });

  it('the player chooses which player draws and loses', () => {
    const item = bloodgiftItem('player');
    const res = resolveScriptedItem(baseState({ stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    const req = res.requests?.[0];
    expect(req?.type).toBe('chooseOne');
    expect(req.labels).toHaveLength(2);
    // Wave-1 1E (§0.4 M6): resolution.js writes the LOWERCASE seat id as the
    // life target — the applier accepts both, so the applied state is the same.
    expect(req.optionMutations[0]).toEqual([
      { type: 'DRAW_CARDS', controller: 'player', amount: 1 },
      { type: 'CHANGE_LIFE', target: 'player', amount: -1 }
    ]);
  });

  it('the AI targets itself', () => {
    const item = bloodgiftItem('ai');
    const lib = [card('Top', 'Instant', '', { owner: 'ai', instanceId: 'e7b_l1' })];
    const res = resolveScriptedItem(baseState({ aiLibrary: lib, stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    expect(res.state.aiHand).toHaveLength(1);
    expect(res.state.aiLife).toBe(39);
  });
});
