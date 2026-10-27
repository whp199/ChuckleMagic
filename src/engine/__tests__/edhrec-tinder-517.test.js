// EDHREC cluster 517 — Tinder Wall: "{R}, Sacrifice this creature: It deals 2
// damage to target creature it's blocking." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-tinder-517.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, triggerTargetSpec } from '../abilities';
import { payNonManaCosts } from '../abilityCosts';
import { applyMutations } from '../mutations';
import { resolveScriptedItem, legalTargetsForSpec } from '../resolution';
import { respondableOptions } from '../priority';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { aiSingleTargetFor } from '../sequencedTargets';
import { validateAiAction } from '../../services/aiValidation';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_tw_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const burn = c => compileAbilities(c).find(a => a.kind === 'activated' && a.effects?.[0]?.kind === 'damage');
const onField = (s, id) => SEATS.flatMap(x => s[x + 'Battlefield'] || []).find(c => c.instanceId === id);
// `who`'s Tinder Wall blocks the foe's first attacker; the rest attack unblocked.
const combat = (who, attackers, { blocking = true } = {}) => {
  const foe = SEATS.find(s => s !== who), wall = card('Tinder Wall', who);
  const att = attackers.map(n => card(n, foe, { attacking: true, attackingPlayer: who, tapped: true, blockedBy: [] }));
  if (blocking) { wall.blocking = att[0].instanceId; att[0].blockedBy = [wall.instanceId]; }
  return { foe, wall, att, s: { ...fourSeatState({ activePlayer: foe, priorityPlayer: who, currentPhase: 'declareBlockers', blocksDeclared: true }),
    [who + 'Battlefield']: [wall], [who + 'ManaPool']: pool({ R: 1 }), [foe + 'Battlefield']: att } };
};
const activate = (s, who, wall, targetCardId) => fromView(applyAiAction(viewFor(s, who),
  swapAction({ type: 'ACTIVATE_ABILITY', cardId: wall.instanceId, abilityId: burn(wall).id, targetCardId }, who, 'ai')).state, who);
// The table's activation for the human (Tabletop's finalizeAbilityActivation):
// the item carrying the Wall as it was activated, then the sacrifice applied.
const humanActivation = (s, wall, targetCardId) => {
  const paid = payNonManaCosts(s, burn(wall), wall, 'player', {});
  const item = { instanceId: 'stack_tinder', controller: 'player', isAbility: true, countered: false, targetCardId, costPaid: paid.paid,
    card: { name: 'Tinder Wall Ability', typeLine: 'Activated Ability', manaCost: '', cmc: 0, instanceId: `${wall.instanceId}_ability`, isAbility: true, originalCard: wall, ability: burn(wall) } };
  return applyMutations({ ...paid.state, playerManaPool: pool(), stack: [item] }, paid.mutations, 'player', {});
};

describe('Tinder Wall (EDHREC cluster 517)', () => {
  it("reads 2 damage aimed at the creature it's blocking, which only the Wall itself can name", () => {
    const { wall, att: [bears, giant] } = combat('player', ['Grizzly Bears', 'Hill Giant']);
    const ab = burn(wall);
    expect([ab.confidence, ab.costs.map(c => c.kind), ab.effects]).toEqual(['parsed', ['mana', 'sacrifice'],
      [expect.objectContaining({ kind: 'damage', amount: 2, target: "target creature it's blocking" })]]);
    expect(triggerTargetSpec(ab)).toMatchObject({ zone: 'battlefield', hint: "creature it's blocking", blockedBySource: true });
    expect(triggerTargetSpec(ab).legal(bears)).toBe(false);
    const spec = triggerTargetSpec(ab, wall);
    expect([spec.legal(bears), spec.legal(giant)]).toEqual([true, false]);
  });

  it.each(ENGINE)('%s: an engine seat aims it at the Grizzly Bears its Wall blocks, never the unblocked Hill Giant; the Bears die', who => {
    const { s, foe, wall, att: [bears, giant] } = combat(who, ['Grizzly Bears', 'Hill Giant']);
    expect(swapAction(aiSingleTargetFor(viewFor(s, who), 'ai', burn(wall), viewFor(s, who).aiBattlefield[0]), who, 'ai').targetCardId).toBe(bears.instanceId);
    const ask = id => validateAiAction(viewFor(s, who), swapAction({ type: 'ACTIVATE_ABILITY', cardId: wall.instanceId, abilityId: burn(wall).id, targetCardId: id }, who, 'ai'));
    expect([ask(bears.instanceId).ok, ask(giant.instanceId).ok]).toEqual([true, false]);
    const done = drain(activate(s, who, wall, bears.instanceId));
    expect([done[who + 'Graveyard'].map(c => c.name), done[foe + 'Graveyard'].map(c => c.name), done[who + 'ManaPool'].R]).toEqual([['Tinder Wall'], ['Grizzly Bears'], 0]);
    expect(onField(done, giant.instanceId).damageMarked || 0).toBe(0);
    expect(done.logHistory.some(l => /"Tinder Wall" deals 2 damage to "Grizzly Bears"/.test(l))).toBe(true);
  });

  it.each(ENGINE)('%s: outside combat there is nothing to aim at, so the seat holds it', who => {
    const { s, wall } = combat(who, ['Grizzly Bears'], { blocking: false });
    const main = { ...s, currentPhase: 'main1', activePlayer: who };
    expect(aiSingleTargetFor(viewFor(main, who), 'ai', burn(wall), viewFor(main, who).aiBattlefield[0])).toBe(null);
  });

  it("the human is offered it while the Wall blocks, and only the creature it's blocking; the Bears die after the Wall is gone", () => {
    const { s, wall, att: [bears, giant] } = combat('player', ['Grizzly Bears', 'Hill Giant']);
    const h = human(s, 'player');
    expect(respondableOptions(h, 'player').abilities.map(o => o.card.name)).toEqual(['Tinder Wall']);
    expect(respondableOptions(combat('player', ['Grizzly Bears'], { blocking: false }).s, 'player').abilities).toEqual([]);
    expect(legalTargetsForSpec(h, triggerTargetSpec(burn(wall), wall), wall, 'player').map(c => c.name)).toEqual(['Grizzly Bears']);
    const paid = humanActivation(h, wall, bears.instanceId);
    expect([paid.playerBattlefield, paid.playerGraveyard.map(c => c.name)]).toEqual([[], ['Tinder Wall']]);
    // Gone, it deals the damage as it last existed, to the creature it was blocking (CR 113.7a, 608.2h).
    const done = drain(paid);
    expect([onField(done, bears.instanceId), done.aiGraveyard.map(c => c.name), onField(done, giant.instanceId).damageMarked || 0]).toEqual([undefined, ['Grizzly Bears'], 0]);
    expect(done.logHistory.some(l => /"Tinder Wall" deals 2 damage to "Grizzly Bears"/.test(l))).toBe(true);
  });

  it("a Gladecover Scout it blocks has hexproof: no legal target, so it can't be activated", () => {
    const { s, wall } = combat('player', ['Gladecover Scout']);
    expect(legalTargetsForSpec(s, triggerTargetSpec(burn(wall), wall), wall, 'player')).toEqual([]);
    expect(respondableOptions(s, 'player').abilities).toEqual([]);
  });

  it('an attacker removed from combat is no longer one it blocks; one bounced before it resolves leaves it nothing to hit', () => {
    const { s, wall, att: [bears] } = combat('player', ['Grizzly Bears']);
    const removed = { ...s, aiBattlefield: s.aiBattlefield.map(c => ({ ...c, attacking: false, blockedBy: [] })) };
    expect(legalTargetsForSpec(removed, triggerTargetSpec(burn(wall), wall), wall, 'player')).toEqual([]);
    const paid = humanActivation(human(s, 'player'), wall, bears.instanceId);
    const done = drain({ ...paid, aiBattlefield: [], aiHand: [bears] });
    expect([done.stack.length, done.aiHand.map(c => c.name), done.playerGraveyard.map(c => c.name)]).toEqual([0, ['Grizzly Bears'], ['Tinder Wall']]);
    expect(done.logHistory.some(l => /\[Fizzle\] "Tinder Wall Ability"/.test(l))).toBe(true);
  });
});
