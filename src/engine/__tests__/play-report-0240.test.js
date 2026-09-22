// The 0.24.0 play report (2026-09-22): a four-seat game against three model
// seats. Every case below was measured in the reported game's debug capture
// and executed against the unfixed tree first.
//
//  - Rhystic Study: the human's "Pay {1}" did nothing. The tax cost is the
//    partial literal `{ generic: 1 }`, and the solver spread `cost.hybrid`
//    (undefined) — the click handler threw.
//  - Zombify / Unburial Rites "resolve with no legal targets": a model seat
//    names its target, the fizzle gate looked for it on a BATTLEFIELD, and
//    every graveyard target read as gone — even a correct id. The model's
//    prompt listed graveyards by name only, so it named "Archon of Cruelty".
//  - Priest of Fell Rites: refused twice ("Choose a legal target in the
//    required zone.") for the same missing ids, so the seat attacked instead.
//  - Threefold Thunderhulk's Gnomes: "create a number of … tokens equal to its
//    power" did not compile; the enactor answered with a bare array and was
//    refused for the missing wrapper.
//  - Deflecting Swat: a seat retargeting an Archon of Cruelty trigger aimed at
//    ITSELF left it there — the trigger's one `opponentSequence` atom read as
//    neither harm nor gift.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/play-report-0240.json';
import { podState } from './precon-helpers';
import { solveManaPayment, completeManaCost } from '../../services/rules';
import { pushSpellToStack, emitEvent } from '../events';
import { compileIntervention } from '../../services/triggers';
import { validateAiAction } from '../../services/aiValidation';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { compileAbilities } from '../abilities';
import { targetedReanimateSpell } from '../effects';
import { aiChangeTarget, changeTargetOptions, protectiveChangeTarget } from '../changeTarget';

let seq = 0;
const card = (name, owner = 'ai', extra = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`missing fixture card ${name}`);
  return { ...printed, instanceId: `${owner}_${name.replace(/\W+/g, '_')}_${++seq}`, owner, enteredAt: seq,
    counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const table = (over = {}) => ({ ...podState(), activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', ...over });
const names = cards => (cards || []).map(c => c.name);
const log = s => s.logHistory.join('\n');

describe('the intervention tax a human pays', () => {
  it('the solver completes a partial cost instead of throwing', () => {
    const forest = card('Forest', 'player');
    expect(completeManaCost({ generic: 1 })).toEqual({ generic: 1, pips: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 }, hybrid: [], phyrexian: [], x: 0 });
    const paid = solveManaPayment({ generic: 1 }, {}, [forest]);
    expect(paid.ok).toBe(true);
    expect(paid.tapPlan.map(t => t.instanceId)).toEqual([forest.instanceId]);
    // Mystic Remora's {4} against one land: an honest refusal, not an exception.
    const short = solveManaPayment({ generic: 4 }, {}, [forest]);
    expect(short.ok).toBe(false);
  });

  it('a human caster is asked, and the request names the listener so a compiled tax can be found again', () => {
    const study = card('Rhystic Study', 'ai');
    const sentinel = card('Esper Sentinel', 'ai2');
    const s = table({ activePlayer: 'player', priorityPlayer: 'player', aiBattlefield: [study], ai2Battlefield: [sentinel],
      seats: { ...podState().seats, player: { kind: 'human' } } });
    const bolt = card('Lightning Bolt', 'player');
    const res = pushSpellToStack({ ...s, playerHand: [] }, { instanceId: 'stack_bolt', card: bolt, controller: 'player', countered: false }, {});
    const byName = Object.fromEntries((res.state.pendingTaxRequests || []).map(r => [r.cardName, r]));
    expect(Object.keys(byName).sort()).toEqual(['Esper Sentinel', 'Rhystic Study']);
    expect(byName['Rhystic Study']).toMatchObject({ listenerId: study.instanceId, listenerController: 'ai', cost: { generic: 1 } });
    expect(byName['Esper Sentinel'].listenerId).toBe(sentinel.instanceId);
    // The compiled tax the answer handler rebuilds from the listener.
    const compiled = compileIntervention(sentinel);
    expect(compiled.intervention.cost).toEqual({ generic: 1 });
    expect(solveManaPayment(compiled.intervention.cost, {}, [card('Forest', 'player')]).ok).toBe(true);
  });
});

describe('a targeted reanimation spell cast by an engine seat', () => {
  const setup = (grave = null) => {
    const zombify = card('Zombify', 'ai');
    const archon = card('Archon of Cruelty', 'ai'), bears = card('Grizzly Bears', 'ai'), swamp = card('Swamp', 'ai');
    const s = table({ aiHand: [zombify], aiGraveyard: grave || [archon, bears, swamp], aiManaPool: { B: 4 } });
    return { s, zombify, archon, bears, swamp };
  };
  const item = (zombify, targetCardId) => ({ instanceId: 'stack_zombify', card: zombify, controller: 'ai', targetCardId, countered: false });

  it('is recognised; Exhume-style untargeted text is not', () => {
    expect(targetedReanimateSpell(card('Zombify'))).toBe(true);
    expect(targetedReanimateSpell(card('Unburial Rites'))).toBe(true);
    expect(targetedReanimateSpell(card('Reanimate'))).toBe(true);
    expect(targetedReanimateSpell(card('Archon of Cruelty'))).toBe(false);
  });

  it('a card NAME is refused with the legal ids; the id is accepted; no creature card means no cast', () => {
    const { s, zombify, archon, bears } = setup();
    const byName = validateAiAction(s, { type: 'CAST_SPELL', cardId: zombify.instanceId, targetCardId: 'Archon of Cruelty' });
    expect(byName.ok).toBe(false);
    expect(byName.reason).toContain(`${archon.instanceId} ("Archon of Cruelty")`);
    expect(byName.reason).toContain(`${bears.instanceId} ("Grizzly Bears")`);
    expect(validateAiAction(s, { type: 'CAST_SPELL', cardId: zombify.instanceId, targetCardId: archon.instanceId }).ok).toBe(true);
    expect(validateAiAction(s, { type: 'CAST_SPELL', cardId: zombify.instanceId }).ok).toBe(true);
    const empty = setup([card('Swamp', 'ai')]);
    expect(validateAiAction(empty.s, { type: 'CAST_SPELL', cardId: empty.zombify.instanceId }).ok).toBe(false);
  });

  it('the named card is the one returned — the measured game fizzled here with the Archon still in the pile', () => {
    const { s, zombify, archon, bears } = setup();
    const named = item(zombify, bears.instanceId);
    const done = resolveScriptedItem({ ...s, stack: [named] }, named, { tokensData: [] }).state;
    expect(names(done.aiBattlefield)).toEqual(['Grizzly Bears']);
    expect(done.aiGraveyard.map(c => c.instanceId)).toContain(archon.instanceId);
    expect(log(done)).not.toMatch(/Fizzle/);
    // Unnamed: the rung's own pick, the most expensive, as before.
    const unnamed = item(zombify, null);
    expect(names(resolveScriptedItem({ ...s, stack: [unnamed] }, unnamed, { tokensData: [] }).state.aiBattlefield)).toEqual(['Archon of Cruelty']);
  });

  it('a named card that left the graveyard fizzles the spell (CR 608.2b)', () => {
    const { s, zombify, archon } = setup();
    const named = item(zombify, archon.instanceId);
    const gone = applyMutations({ ...s, stack: [named] }, [{ type: 'MOVE_CARD', cardId: archon.instanceId, to: 'exile' }], 'ai');
    const done = resolveScriptedItem(gone, named, { tokensData: [] }).state;
    expect(log(done)).toMatch(/\[Fizzle\] "Zombify" resolves with no legal targets/);
    expect(done.aiBattlefield).toEqual([]);
  });

  it('the executor carries the id to the stack and the cast resolves with it', () => {
    const { s, zombify, bears } = setup();
    const swamps = [1, 2, 3, 4].map(() => card('Swamp', 'ai'));
    let state = { ...s, aiManaPool: {}, aiBattlefield: swamps };
    const action = { type: 'CAST_SPELL', cardId: zombify.instanceId, targetCardId: bears.instanceId };
    expect(validateAiAction(state, action).ok).toBe(true);
    state = applyAiAction(state, action, { tokensData: [] }).state;
    expect(state.stack.at(-1)).toMatchObject({ targetCardId: bears.instanceId });
    const done = resolveScriptedItem(state, state.stack.at(-1), { tokensData: [] }).state;
    expect(names(done.aiBattlefield).filter(n => n !== 'Swamp')).toEqual(['Grizzly Bears']);
  });

  it('Unburial Rites and Reanimate follow their own piles: yours, and any graveyard', () => {
    const rites = card('Unburial Rites', 'ai'), reanimate = card('Reanimate', 'ai');
    const mine = card('Grizzly Bears', 'ai'), theirs = card('Sheoldred, Whispering One', 'ai2');
    const s = table({ aiHand: [rites, reanimate], aiGraveyard: [mine], ai2Graveyard: [theirs], aiManaPool: { B: 5, W: 1 } });
    expect(validateAiAction(s, { type: 'CAST_SPELL', cardId: rites.instanceId, targetCardId: theirs.instanceId }).ok).toBe(false);
    expect(validateAiAction(s, { type: 'CAST_SPELL', cardId: reanimate.instanceId, targetCardId: theirs.instanceId }).ok).toBe(true);
    const taken = { instanceId: 'stack_reanimate', card: reanimate, controller: 'ai', targetCardId: theirs.instanceId, countered: false };
    const done = resolveScriptedItem({ ...s, stack: [taken] }, taken, { tokensData: [] }).state;
    expect(names(done.aiBattlefield)).toEqual(['Sheoldred, Whispering One']);
    expect(done.aiBattlefield[0].owner).toBe('ai2');
    expect(done.aiLife).toBe(40 - 7);
  });
});

describe('Priest of Fell Rites names its graveyard target', () => {
  it('a refusal lists the ids it would accept; an id pays and returns', () => {
    const priest = card('Priest of Fell Rites', 'ai2');
    const archon = card('Archon of Cruelty', 'ai2');
    const s = table({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [priest], ai2Graveyard: [archon, card('Swamp', 'ai2')] });
    const ability = compileAbilities(priest).find(a => a.kind === 'activated' && !a.keyword);
    const act = targetCardId => swapAction({ type: 'ACTIVATE_ABILITY', cardId: priest.instanceId, abilityId: ability.id, targetCardId }, 'ai2', 'ai');
    const refused = validateAiAction(viewFor(s, 'ai2'), act('Archon of Cruelty'));
    expect(refused.ok).toBe(false);
    // In the seat's own view its ids are relabelled (ai2_… reads ai_…).
    const viewedId = viewFor(s, 'ai2').aiGraveyard.find(c => c.name === 'Archon of Cruelty').instanceId;
    expect(refused.reason).toContain(`${viewedId} ("Archon of Cruelty")`);
    expect(refused.reason).not.toContain('Swamp');
    expect(validateAiAction(viewFor(s, 'ai2'), act(archon.instanceId)).ok).toBe(true);
    let state = fromView(applyAiAction(viewFor(s, 'ai2'), act(archon.instanceId), {}).state, 'ai2');
    expect(state.ai2Life).toBe(37);
    state = resolveScriptedItem(state, state.stack.at(-1), { tokensData: [] }).state;
    expect(names(state.ai2Battlefield)).toEqual(['Archon of Cruelty']);
  });
});

describe('Threefold Thunderhulk makes Gnomes equal to its power', () => {
  it('compiles the count through the X vocabulary', () => {
    const trig = compileAbilities(card('Threefold Thunderhulk')).find(a => a.kind === 'triggered');
    expect(trig.effects).toEqual([expect.objectContaining({ kind: 'token', amount: 'X', xFrom: { kind: 'selfPower' },
      subtype: 'Gnome', power: 1, toughness: 1, typeLine: 'Token Artifact Creature — Gnome' })]);
  });
  it.each([['attack', 3], ['etb', 3], ['attack', 5]])('on %s with power %i', (event, counters) => {
    const hulk = card('Threefold Thunderhulk', 'ai2', { counters: { '+1/+1': counters } });
    const s = emitEvent(table({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [hulk] }), { type: event, controller: 'ai2', subject: hulk }).state;
    const gnomes = s.ai2Battlefield.filter(c => c.name === 'Gnome Token');
    expect(gnomes).toHaveLength(counters);
    expect(gnomes[0]).toMatchObject({ power: 1, toughness: 1 });
    expect(gnomes[0].typeLine).toMatch(/Artifact Creature — Gnome/);
  });
});

describe('Deflecting Swat moves an Archon of Cruelty trigger off its caster', () => {
  const setup = (aimedAt) => {
    const archon = card('Archon of Cruelty', 'player');
    let s = table({ activePlayer: 'player', priorityPlayer: 'ai3', currentPhase: 'main2', playerBattlefield: [archon],
      aiBattlefield: [card('Grizzly Bears', 'ai')], ai2Battlefield: [card('Grizzly Bears', 'ai2')], ai3Battlefield: [card('Grizzly Bears', 'ai3')] });
    s = emitEvent(s, { type: 'etb', controller: 'player', subject: archon }).state;
    s = { ...s, pendingZoneTarget: null, stack: s.stack.map(i => ({ ...i, targetCardId: aimedAt, zoneTargetAnnounced: true })) };
    return { s, trigger: s.stack.at(-1) };
  };
  it('the trigger aimed at the Swat\'s caster is harm, and it goes to another opponent', () => {
    const { s, trigger } = setup('ai3');
    expect(protectiveChangeTarget(s, trigger, 'ai3')).toBe(true);
    const pick = aiChangeTarget(s, trigger, 'ai3', changeTargetOptions(s, trigger));
    expect(pick).toMatchObject({ currentId: 'ai3' });
    expect(['ai', 'ai2']).toContain(pick.targetId);
    const swat = card('Deflecting Swat', 'ai3');
    const item = { instanceId: 'stack_swat', card: swat, controller: 'ai3', targetCardId: trigger.instanceId, countered: false };
    const done = resolveScriptedItem({ ...s, stack: [...s.stack, item] }, item, { tokensData: [] }).state;
    expect(log(done)).toMatch(/\[Redirect\] "Deflecting Swat" changes target 1 of "Archon of Cruelty[^"]*" from "AI3" to "AI2?"/);
    expect(['ai', 'ai2']).toContain(done.stack.find(i => i.instanceId === trigger.instanceId).targetCardId);
  });
});
