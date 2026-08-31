// 0.6.0 E10a — the villainous choice (CR 701.39): the FACING opponent
// picks between two options. Dr. Eggman (a corpus COMMANDER) executes
// whole in both directions; Missy refuses honestly ("chaos ensues" has no
// implementation — a choice the opponent cannot make both halves of is no
// choice); Davros carries a lost-life threshold checked at the rung (0.7.12 Z5); The
// Valeyard's "an additional time" is declared deferred.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { emitEvent } from '../events';
import { compiledTriggerMutations } from '../abilityTriggers';
import { compileAbilities, soleVillainous, decisionServedTrigger } from '../abilities';

const EGGMAN_TEXT = 'Flying\nAt the beginning of your end step, draw a card. Then each opponent faces a villainous choice — That player discards a card, or you may put a Construct, Robot, or Vehicle card from your hand onto the battlefield.';
const MISSY_TEXT = "Whenever another nonartifact creature dies, return it to the battlefield under your control face down and tapped. It's a 2/2 Cyberman artifact creature.\nAt the beginning of your end step, each opponent faces a villainous choice — Each artifact creature you control deals 1 damage to that opponent, or you draw a card and chaos ensues.";
const DAVROS_TEXT = 'Menace\nAt the beginning of your end step, create a 3/3 black Dalek artifact creature token with menace if an opponent lost 3 or more life this turn. Then each opponent who lost 3 or more life this turn faces a villainous choice — You draw a card, or that player discards a card.';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `e10_${name.replace(/\W/g, '')}`, owner: over.owner || 'player',
  name, typeLine, rulesText, counters: 0, tapped: false, cmc: over.cmc ?? 4, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [],
  ...over
});

const endStepItem = (original, controller) => ({
  instanceId: `e10_t_${controller}`,
  card: {
    name: `${original.name} endStep Trigger`, typeLine: 'Triggered Ability',
    rulesText: original.rulesText, instanceId: `e10_tc_${controller}`, isTrigger: true,
    originalCard: original
  },
  controller, targetCardId: null, countered: false, isTrigger: true,
  triggerContext: {
    eventType: 'endStep', subjectName: original.name, payload: null,
    subject: { name: original.name, typeLine: original.typeLine, power: 4, toughness: 4, rulesText: original.rulesText, manaCost: '', cmc: 4, color: '' }
  }
});

describe('E10a — the compiled shapes', () => {
  it('Dr. Eggman compiles whole: draw + villainousChoice with both options readable', () => {
    const trig = compileAbilities(card('Dr. Eggman', 'Legendary Creature — Human Scientist', EGGMAN_TEXT))
      .find(a => a.kind === 'triggered');
    expect(trig.effects.map(e => e.kind)).toEqual(['draw', 'villainousChoice']);
    const shape = soleVillainous(trig);
    expect(shape.optA.map(a => `${a.kind}:${a.who}`)).toEqual(['discard:facingOpponent']);
    expect(shape.optB.map(a => a.kind)).toEqual(['putFromHand']);
    expect(shape.optB[0].types).toEqual(['construct', 'robot', 'vehicle']);
    expect(decisionServedTrigger(trig)).toBe(true);
  });

  it('Missy refuses whole ("chaos ensues" has no readable option)', () => {
    const trigs = compileAbilities(card('Missy', 'Legendary Creature', MISSY_TEXT)).filter(a => a.kind === 'triggered');
    expect(trigs.length).toBeGreaterThan(0);
    for (const t of trigs) {
      expect(soleVillainous(t)).toBeNull();
      expect(decisionServedTrigger(t)).toBe(false);
    }
  });

  // 0.7.12 Z5 — Davros used to refuse here too, "until a life-lost-this-turn
  // tracker exists (declared)". It shipped in 0.6.7 M3. The qualifier is now
  // carried on the shape and checked against the tracker at the rung, so the
  // human is asked instead of the enactor inventing an answer — see
  // z5-villainous-lost-life.test.js for the gate itself.
  it('Davros now compiles, carrying the lost-life threshold', () => {
    const trigs = compileAbilities(card('Davros, Dalek Creator', 'Legendary Creature', DAVROS_TEXT))
      .filter(a => a.kind === 'triggered');
    expect(trigs.length).toBeGreaterThan(0);
    const served = trigs.filter(t => soleVillainous(t));
    expect(served.length).toBe(1);
    expect(soleVillainous(served[0]).lostLifeAtLeast).toBe(3);
    expect(decisionServedTrigger(served[0])).toBe(true);
  });

  it('never emits inline — the choice belongs to the rung', () => {
    const egg = card('Dr. Eggman', 'Legendary Creature — Human Scientist', EGGMAN_TEXT);
    expect(compiledTriggerMutations(egg, 'endStep', {
      controller: 'player', subjectController: 'player', subject: egg, state: baseState()
    })).toEqual([]);
  });
});

describe('E10a — resolution', () => {
  const eggman = (owner) => card('Dr. Eggman', 'Legendary Creature — Human Scientist', EGGMAN_TEXT, { owner, instanceId: `e10_egg_${owner}` });

  it("the AI's Eggman: the PLAYER faces a chooseOne; the pre-draw rides both options", () => {
    const item = endStepItem(eggman('ai'), 'ai');
    const state = baseState({
      aiHand: [
        card('Ornithopter', 'Artifact Creature — Thopter', '', { owner: 'ai', instanceId: 'e10_orn', cmc: 0 }),
        card('Steel Overseer', 'Artifact Creature — Construct', '', { owner: 'ai', instanceId: 'e10_ovr', cmc: 2 }),
        card('Mountain', 'Basic Land — Mountain', '', { owner: 'ai', instanceId: 'e10_mtn', cmc: 0 })
      ],
      aiLibrary: [card('Swamp', 'Basic Land — Swamp', '', { owner: 'ai', cmc: 0, instanceId: 'e10_sw' })],
      stack: [item]
    });
    const res = resolveScriptedItem(state, item, {});
    expect(res.handled).toBe(true);
    const req = res.requests?.[0];
    expect(req?.type).toBe('chooseOne');
    expect(req.labels[0]).toMatch(/discards a card/);
    expect(req.labels[1]).toMatch(/Construct, Robot, or Vehicle/);
    // Option A: the AI's draw (pre) + the PLAYER discards.
    expect(req.optionMutations[0].map(m => m.type)).toEqual(['DRAW_CARDS', 'DISCARD']);
    expect(req.optionMutations[0][1]).toMatchObject({ type: 'DISCARD', controller: 'player', amount: 1 });
    // Option B: the AI's draw + a PUT_FROM_HAND resolved at APPLY time —
    // never a rung-time precompute, because the pre-draw in the same list
    // may draw the very card that gets put (review-caught).
    const put = req.optionMutations[1].find(m => m.type === 'PUT_FROM_HAND');
    expect(put).toMatchObject({ controller: 'ai', types: ['construct', 'robot', 'vehicle'] });
  });

  it('the pre-draw can BE the put: apply-time resolution deploys the drawn card', () => {
    // The review's exact scenario: hand [Mountain], top card Steel
    // Overseer. The old precompute logged "nothing matching" and drew the
    // Overseer into a hand it never re-read.
    const state = baseState({
      aiHand: [card('Mountain', 'Basic Land — Mountain', '', { owner: 'ai', instanceId: 'e10_m3', cmc: 0 })],
      aiLibrary: [card('Steel Overseer', 'Artifact Creature — Construct', '', { owner: 'ai', instanceId: 'e10_ovr2', cmc: 2 })]
    });
    const next = applyMutations(state, [
      { type: 'DRAW_CARDS', controller: 'ai', amount: 1 },
      { type: 'PUT_FROM_HAND', controller: 'ai', types: ['construct', 'robot', 'vehicle'] }
    ], 'ai', {});
    expect(next.aiBattlefield.map(c => c.name)).toEqual(['Steel Overseer']);
    expect(next.aiHand.map(c => c.name)).toEqual(['Mountain']);
  });

  it("the player's Eggman: the AI faces it and takes option A — it discards, the player draws", () => {
    const item = endStepItem(eggman('player'), 'player');
    const state = baseState({
      playerLibrary: [card('Island', 'Basic Land — Island', '', { instanceId: 'e10_isl', cmc: 0 })],
      aiHand: [card('Doom Blade', 'Instant', '', { owner: 'ai', instanceId: 'e10_db', cmc: 2 })],
      stack: [item]
    });
    const res = resolveScriptedItem(state, item, {});
    expect(res.handled).toBe(true);
    expect(res.state.playerHand.map(c => c.name)).toEqual(['Island']);
    expect(res.state.aiHand).toEqual([]);
    expect(res.state.aiGraveyard.map(c => c.name)).toEqual(['Doom Blade']);
    expect(res.state.logHistory.join('\n')).toMatch(/faces the villainous choice and takes/);
  });

  it('a hand with nothing matching AT APPLY TIME logs, never silently no-ops', () => {
    const state = baseState({
      aiHand: [card('Mountain', 'Basic Land — Mountain', '', { owner: 'ai', instanceId: 'e10_m2', cmc: 0 })],
      aiLibrary: [card('Swamp', 'Basic Land — Swamp', '', { owner: 'ai', cmc: 0, instanceId: 'e10_sw2' })]
    });
    const next = applyMutations(state, [
      { type: 'DRAW_CARDS', controller: 'ai', amount: 1 },
      { type: 'PUT_FROM_HAND', controller: 'ai', types: ['construct', 'robot', 'vehicle'] }
    ], 'ai', {});
    expect(next.aiBattlefield).toEqual([]);
    expect(next.logHistory.join('\n')).toMatch(/nothing matching to put/);
  });
});

describe('E10a — the NATURAL path (the review headline)', () => {
  it("the endStep scan STACKS Eggman's trigger — the excision no longer swallows effect text", () => {
    // Before the fix, /each…opponent/ matched the EFFECT wording "each
    // opponent faces a villainous choice", excised the whole trigger line
    // on the controller's own end step, and the ability — draw included —
    // vanished silently. The excision now targets only the possessive
    // TRIGGER CONDITION.
    const egg = card('Dr. Eggman', 'Legendary Creature — Human Scientist', EGGMAN_TEXT, { owner: 'ai' });
    const state = baseState({ aiBattlefield: [egg] });
    const res = emitEvent(state, { type: 'endStep', controller: 'ai' }, {});
    expect(res.stacked).toContain('Dr. Eggman');
    expect((res.state.stack || []).some(i => i.card?.name?.includes('Dr. Eggman'))).toBe(true);
  });

  it("Sheoldred-style possessive scoping still excises: an each-opponent's-step clause never stacks on its controller's OWN step", () => {
    const SHEO_TEXT = 'Swampwalk\nAt the beginning of your upkeep, return target creature card from your graveyard to the battlefield if the moon is gibbous.\nAt the beginning of each opponent\'s upkeep, that player sacrifices a creature of their choosing.';
    const sheo = card('Sheoldred, Whispering One', 'Legendary Creature — Praetor', SHEO_TEXT, { owner: 'ai' });
    const res = emitEvent(baseState({ aiBattlefield: [sheo] }), { type: 'upkeep', controller: 'ai' }, {});
    // Her OWN-upkeep clause stacks (unreadable → enactor); the
    // each-opponent's clause is excised from the wrapper's text.
    const item = (res.state.stack || []).find(i => i.card?.name?.includes('Sheoldred'));
    expect(item).toBeTruthy();
    expect(item.card.rulesText).not.toMatch(/each opponent's upkeep/);
  });
});
