// EDHREC top-1000 — the change-the-target rung: "Change the target of target
// spell or ability with a single target" (Bolt Bend, Redirect Lightning;
// Imp's Mischief for spells only, with its life loss) and "You may choose
// new targets for target spell or ability" (Deflecting Swat). The spell aims
// at the STACK exactly as a counterspell does; at resolution one target of
// the original is pointed at another target legal for the original as its
// controller cast it (CR 115.7), the human choosing from a list and the AI
// by polarity: harm away from its own permanents (the original controller's
// first), a gift home.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compiledSpellEffects, compiledSpellTargetSpec, soleChangeTarget } from '../abilities';
import { changeTargetOptions } from '../changeTarget';
import { resolveScriptedItem } from '../resolution';
import { resumeRequest } from '../requests';
import { selfCostReductionFor } from '../statics';
import '../abilityTriggers';
import {
  fourSeatState, twoSeatState, human, perm, bear, critter, spellItem, triggerItem,
  deflectingSwat, boltBend, redirectLightning, impsMischief, murder, giantGrowth, wrath, accursedMarauder
} from './deckd.fixture';

const names = (cards) => (cards || []).map(c => c.name).sort();
const atomOf = (card) => soleChangeTarget(compiledSpellEffects(card));
const targetOf = (s, id) => s.stack.find(i => i.instanceId === id)?.targetCardId;

describe('the compiler', () => {
  it('reads the two printings with their scope and their optionality', () => {
    expect(atomOf(boltBend('player')).atom).toMatchObject({ kind: 'changeTarget', mode: 'single', allowAbilities: true, filterText: 'spell or ability with a single target' });
    // Redirect Lightning's change-target sentence reads the same; its
    // additional cost ("pay 5 life or pay {2}") is a cost CHOICE the cast
    // flow pays (edhrec-mana-or-life.test.js), so the spell rung sees one effect.
    expect(compiledSpellEffects(redirectLightning('player')).length).toBe(1);
    expect(atomOf(redirectLightning('player')).atom).toMatchObject({ kind: 'changeTarget', mode: 'single', allowAbilities: true });
    expect(atomOf(deflectingSwat('player')).atom).toMatchObject({ kind: 'changeTarget', mode: 'new', optional: true, allowAbilities: true, filterText: 'spell or ability' });
    const imps = atomOf(impsMischief('player'));
    expect(imps.atom).toMatchObject({ kind: 'changeTarget', mode: 'single', allowAbilities: false });
    expect(imps.riders).toMatchObject([{ kind: 'life', amountRef: 'targetMv', sign: -1, who: 'you' }]);
  });

  it('aims at the stack: a single-target object only for "with a single target", spells only without "or ability", never a countered one', () => {
    const s = twoSeatState();
    const one = spellItem(murder('ai'), 'ai', { targetCardId: 'player_b1' });
    const two = spellItem(murder('ai'), 'ai', { instanceId: 'two', targetCardIds: ['player_b1', 'player_b2'] });
    const none = spellItem(wrath('ai'), 'ai', { instanceId: 'none' });
    const trig = triggerItem(accursedMarauder('ai'), { effectText: 'x', raw: 'x' }, 'ai', 'etb', { targetCardId: 'player_b1' });
    const countered = { ...one, instanceId: 'ctd', countered: true };
    const single = compiledSpellTargetSpec(boltBend('player'));
    expect(single).toMatchObject({ zone: 'stack', counterFilter: { any: true, allowAbilities: true } });
    expect([one, two, none, trig, countered].map(i => single.legal(i, null, s))).toEqual([true, false, false, true, false]);
    const spells = compiledSpellTargetSpec(impsMischief('player'));
    expect([one, trig].map(i => spells.legal(i, null, s))).toEqual([true, false]);
    const any = compiledSpellTargetSpec(deflectingSwat('player'));
    expect([one, two, none, trig].map(i => any.legal(i, null, s))).toEqual([true, true, true, true]);
  });

  it("Bolt Bend's discount reads live power", () => {
    const card = boltBend('player');
    expect(selfCostReductionFor(card, twoSeatState({ playerBattlefield: [critter('player', 'x', 'Big', ['G'], 4, 4)] }), 'player')).toBe(-3);
    expect(selfCostReductionFor(card, twoSeatState({ playerBattlefield: [critter('player', 'x', 'Mid', ['G'], 3, 3)] }), 'player')).toBe(0);
    const anthem = perm('player', 'anthem', 'Glorious Anthem', 'Enchantment', { rulesText: 'Creatures you control get +1/+1.' });
    expect(selfCostReductionFor(card, twoSeatState({ playerBattlefield: [anthem, critter('player', 'x', 'Mid', ['G'], 3, 3)] }), 'player')).toBe(-3);
    expect(selfCostReductionFor(card, twoSeatState({ aiBattlefield: [critter('ai', 'x', 'Big', ['G'], 4, 4)] }), 'player')).toBe(0);
  });
});

describe('resolution at two seats', () => {
  const board = (over = {}) => twoSeatState({
    playerBattlefield: [bear('player', 'b1'), critter('player', 'big', 'Big Beast', ['G'], 5, 5)],
    aiBattlefield: [bear('ai', 'a1'), critter('ai', 'tiny', 'Tiny', ['R'], 1, 1)],
    ...over
  });

  it("the AI's Bolt Bend sends the player's Murder from the AI's creature to the player's most valuable creature", () => {
    const m = spellItem(murder('player'), 'player', { targetCardId: 'ai_a1' });
    const bend = spellItem(boltBend('ai'), 'ai', { targetCardId: m.instanceId });
    const s = board({ stack: [m, bend] });
    const res = resolveScriptedItem(s, bend, {});
    expect(res.handled).toBe(true);
    expect(targetOf(res.state, m.instanceId)).toBe('player_big');
    expect(names(res.state.aiGraveyard)).toEqual(['Bolt Bend']);
    expect(res.state.stack.map(i => i.card.name)).toEqual(['Murder']);
    expect(res.state.logHistory.join('\n')).toMatch(/\[Redirect\] "Bolt Bend" changes target 1 of "Murder" from "Bear a1" to "Big Beast"\./);
  });

  it("the human's Bolt Bend asks which new target, and the answer changes it", () => {
    const m = spellItem(murder('ai'), 'ai', { targetCardId: 'player_b1' });
    const bend = spellItem(boltBend('player'), 'player', { targetCardId: m.instanceId });
    const s = human(board({ stack: [m, bend] }), 'player');
    const res = resolveScriptedItem(s, bend, {});
    expect(res.handled).toBe(true);
    const req = res.state.pendingResolutionChoice;
    expect(req).toMatchObject({ type: 'resolutionChoice', kind: 'options', resumeKey: 'changeTarget', sourceCardName: 'Bolt Bend' });
    expect(req.labels).toHaveLength(3);
    const toTiny = req.labels.findIndex(l => /→ "?Tiny/.test(l) || /→ Tiny/.test(l));
    expect(toTiny).toBeGreaterThanOrEqual(0);
    const answered = resumeRequest(res.state, req, toTiny, {});
    expect(answered.request).toBeNull();
    expect(targetOf(answered.state, m.instanceId)).toBe('ai_tiny');
    expect(names(answered.state.playerGraveyard)).toEqual(['Bolt Bend']);
    expect(answered.state.pendingResolutionChoice ?? null).toBeNull();
  });

  it("Imp's Mischief also costs its caster the spell's mana value in life", () => {
    const m = spellItem(murder('player'), 'player', { targetCardId: 'ai_a1' });
    const imps = spellItem(impsMischief('ai'), 'ai', { targetCardId: m.instanceId });
    const res = resolveScriptedItem(board({ stack: [m, imps] }), imps, {});
    expect(targetOf(res.state, m.instanceId)).toBe('player_big');
    expect(res.state.aiLife).toBe(37);
    expect(names(res.state.aiGraveyard)).toEqual(["Imp's Mischief"]);
  });

  it('Deflecting Swat brings a gift home and leaves a targetless spell alone', () => {
    const growth = spellItem(giantGrowth('player'), 'player', { targetCardId: 'player_b1' });
    const swat = spellItem(deflectingSwat('ai'), 'ai', { targetCardId: growth.instanceId });
    const gifted = resolveScriptedItem(board({ stack: [growth, swat] }), swat, {});
    expect(['ai_a1', 'ai_tiny']).toContain(targetOf(gifted.state, growth.instanceId));
    const w = spellItem(wrath('player'), 'player');
    const swat2 = spellItem(deflectingSwat('ai'), 'ai', { targetCardId: w.instanceId });
    const untouched = resolveScriptedItem(board({ stack: [w, swat2] }), swat2, {});
    expect(untouched.handled).toBe(true);
    expect(untouched.state.stack.map(i => i.card.name)).toEqual(['Wrath of God']);
    expect(untouched.state.logHistory.join('\n')).toMatch(/cannot change a target of "Wrath of God"/);
    expect(names(untouched.state.aiGraveyard)).toEqual(['Deflecting Swat']);
  });

  it('a redirect whose target has left the stack fizzles to the graveyard', () => {
    const bend = spellItem(boltBend('ai'), 'ai', { targetCardId: 'gone' });
    const res = resolveScriptedItem(board({ stack: [bend] }), bend, {});
    expect(res.handled).toBe(true);
    expect(res.state.stack).toEqual([]);
    expect(names(res.state.aiGraveyard)).toEqual(['Bolt Bend']);
    expect(res.state.logHistory.join('\n')).toMatch(/\[Fizzle\] "Bolt Bend"/);
  });
});

describe('four seats', () => {
  it("harm goes to the original controller's permanent before another opponent's, never back to the redirecting seat", () => {
    const m = spellItem(murder('player'), 'player', { targetCardId: 'ai2_mine' });
    const bend = spellItem(boltBend('ai2'), 'ai2', { targetCardId: m.instanceId });
    const s = fourSeatState({
      playerBattlefield: [critter('player', 'p', 'Player Beast', ['G'], 2, 2)],
      ai2Battlefield: [critter('ai2', 'mine', 'Mine', ['B'], 2, 2), critter('ai2', 'best', 'Best', ['B'], 6, 6)],
      ai3Battlefield: [critter('ai3', 'huge', 'Huge', ['U'], 8, 8)],
      stack: [m, bend]
    });
    const res = resolveScriptedItem(s, bend, {});
    expect(targetOf(res.state, m.instanceId)).toBe('player_p');
    const options = changeTargetOptions(s, m);
    expect(options.map(o => o.targetId).sort()).toEqual(['ai2_best', 'ai3_huge', 'player_p']);
  });
});

describe('the AI seats', () => {
  it('the validator binds the stack target and the practice opponent redirects harm aimed at its creature', async () => {
    const { validateAiAction } = await import('../../services/aiValidation');
    const { generateDummyResponse } = await import('../../services/dummyAi');
    const m = spellItem(murder('player'), 'player', { targetCardId: 'ai_a1' });
    const bend = boltBend('ai');
    const s = twoSeatState({
      aiHand: [bend], aiBattlefield: [bear('ai', 'a1'), critter('ai', 'big', 'Big', ['R'], 4, 4)],
      playerBattlefield: [bear('player', 'b1')], aiManaPool: { W: 0, U: 0, B: 0, R: 1, G: 0, C: 0 },
      stack: [m], priorityPlayer: 'ai', activePlayer: 'player', currentPhase: 'main1'
    });
    expect(validateAiAction(s, { type: 'CAST_SPELL', cardId: 'ai_boltbend', targetCardId: m.instanceId }).ok).toBe(true);
    // A two-target object is not "with a single target".
    const two = { ...m, instanceId: 'two', targetCardId: null, targetCardIds: ['ai_a1', 'ai_big'] };
    expect(validateAiAction({ ...s, stack: [two] }, { type: 'CAST_SPELL', cardId: 'ai_boltbend', targetCardId: 'two' }).ok).toBe(false);
    const response = generateDummyResponse(s);
    expect(response.actions.find(a => a.type === 'CAST_SPELL')).toMatchObject({ cardId: 'ai_boltbend', targetCardId: m.instanceId });
  });
});
