// EDHREC cluster 523 — Grafted Exoskeleton: "Whenever this Equipment becomes
// unattached from a permanent, sacrifice that permanent." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-exoskeleton-523.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, triggerTargetSpec, toMutations } from '../abilities';
import { triggerEventsOf } from '../abilityTriggers';
import { triggerReachable } from '../events';
import { applyMutations } from '../mutations';
import { resolveScriptedItem, legalTargetsForSpec } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { aiSingleTargetFor } from '../sequencedTargets';
import { validateAiAction } from '../../services/aiValidation';
import { runCleanupStep } from '../cleanupStep';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ge_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const trigger = c => compileAbilities(c).find(a => a.kind === 'triggered');
const equip = c => compileAbilities(c).find(a => a.keyword === 'equip');
const onField = (s, id) => SEATS.flatMap(x => s[x + 'Battlefield'] || []).find(c => c.instanceId === id);
const fallback = s => s.logHistory.some(l => /\[Enactor\]|\[Validator\]|Could not resolve/.test(l));
// `who` controls Grizzly Bears wearing the Exoskeleton, and a Hill Giant.
const board = who => {
  const bears = card('Grizzly Bears', who), giant = card('Hill Giant', who);
  const exo = card('Grafted Exoskeleton', who, { attachedTo: bears.instanceId, attachedToName: bears.name });
  return { bears, giant, exo, s: { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
    [who + 'Battlefield']: [bears, giant, exo], [who + 'ManaPool']: pool({ C: 2 }) } };
};
const engineEquip = (s, who, exo, targetCardId) => {
  const action = swapAction({ type: 'ACTIVATE_ABILITY', cardId: exo.instanceId, abilityId: equip(exo).id, targetCardId }, who, 'ai');
  const checked = validateAiAction(viewFor(s, who), action);
  expect(checked.ok, checked.reason).toBe(true);
  return fromView(applyAiAction(viewFor(s, who), checked.action).state, who);
};
// The table's activation for the human (Tabletop's finalizeAbilityActivation).
const humanEquip = (s, exo, targetCardId) => ({ ...s, playerManaPool: pool(), stack: [{ instanceId: 'stack_equip', controller: 'player', isAbility: true, countered: false,
  targetCardId, equipTargetEnteredAt: onField(s, targetCardId).enteredAt,
  card: { name: 'Grafted Exoskeleton Ability', typeLine: 'Activated Ability', manaCost: '', cmc: 0, instanceId: `${exo.instanceId}_ability`, isAbility: true, originalCard: exo, ability: equip(exo) } }] });
const destroy = (s, who, id) => applyMutations(s, [{ type: 'MOVE_CARD', cardId: id, to: 'graveyard' }], who, {});

describe('Grafted Exoskeleton (EDHREC cluster 523)', () => {
  it('reads "sacrifice that permanent" on its own unattach event, which the bus can reach', () => {
    const exo = card('Grafted Exoskeleton', 'player'), ab = trigger(exo);
    expect([ab.effects, triggerEventsOf(ab.trigger), triggerReachable(exo, ab)])
      .toEqual([[expect.objectContaining({ kind: 'sacrificeUnattachedPermanent' })], ['unattached'], true]);
  });

  it.each(ENGINE)('%s: re-equipped onto its Hill Giant, the Grizzly Bears it left are sacrificed; its own target policy never moves it', who => {
    const { s, bears, giant, exo } = board(who);
    expect(aiSingleTargetFor(viewFor(s, who), 'ai', equip(exo), viewFor(s, who).aiBattlefield[2])).toBe(null);
    const paid = engineEquip(s, who, exo, giant.instanceId);
    const equipped = resolveScriptedItem(paid, paid.stack.at(-1)).state;
    expect([onField(equipped, exo.instanceId).attachedTo, equipped.stack.map(i => i.card.name)]).toEqual([giant.instanceId, ['Grafted Exoskeleton Unattach Trigger']]);
    const done = drain(equipped);
    expect([done[who + 'Graveyard'].map(c => c.name), onField(done, giant.instanceId)?.name, onField(done, exo.instanceId).attachedTo, done.stack.length])
      .toEqual([['Grizzly Bears'], 'Hill Giant', giant.instanceId, 0]);
    expect(onField(done, bears.instanceId)).toBe(undefined);
    expect(onField(done, exo.instanceId).unattachedFrom).toBe(undefined);
    expect(fallback(done)).toBe(false);
  });

  it.each(SEATS)('%s: destroyed, it becomes unattached as it leaves, and its trigger still sacrifices the Bears (CR 603.10a)', who => {
    const { s, bears, giant, exo } = board(who);
    const hit = destroy(s, who, exo.instanceId);
    expect(hit.stack.map(i => [i.card.name, i.controller])).toEqual([['Grafted Exoskeleton Unattach Trigger', who]]);
    const done = drain(hit);
    expect([done[who + 'Graveyard'].map(c => c.name).sort(), onField(done, bears.instanceId), onField(done, giant.instanceId)?.name])
      .toEqual([['Grafted Exoskeleton', 'Grizzly Bears'], undefined, 'Hill Giant']);
    expect(done[who + 'Graveyard'].find(c => c.name === 'Grafted Exoskeleton').unattachedFrom).toBe(undefined);
    expect(fallback(done)).toBe(false);
  });

  it('the human is offered their creatures for Equip; moving it to the Hill Giant sacrifices the Grizzly Bears', () => {
    const { s, bears, giant, exo } = board('player');
    const h = human(s, 'player');
    expect(legalTargetsForSpec(h, triggerTargetSpec(equip(exo), exo), exo, 'player').map(c => c.name).sort()).toEqual(['Grizzly Bears', 'Hill Giant']);
    const pending = humanEquip(h, exo, giant.instanceId);
    const equipped = resolveScriptedItem(pending, pending.stack[0]).state;
    expect(equipped.stack.map(i => i.card.name)).toEqual(['Grafted Exoskeleton Unattach Trigger']);
    const done = drain(equipped);
    expect([done.playerGraveyard.map(c => c.name), onField(done, bears.instanceId), onField(done, exo.instanceId).attachedTo]).toEqual([['Grizzly Bears'], undefined, giant.instanceId]);
    expect(done.logHistory.some(l => /"Grafted Exoskeleton" becomes unattached from "Grizzly Bears"/.test(l))).toBe(true);
    expect(fallback(done)).toBe(false);
  });

  it('the creature it equipped dies: the Equipment stays, unattached, and its trigger finds nothing to sacrifice', () => {
    const { s, bears, giant, exo } = board('ai');
    const hit = destroy(s, 'ai', bears.instanceId);
    expect([onField(hit, exo.instanceId).attachedTo, hit.stack.map(i => i.card.name)]).toEqual([undefined, ['Grafted Exoskeleton Unattach Trigger']]);
    const done = drain(hit);
    expect([done.aiGraveyard.map(c => c.name), done.aiBattlefield.map(c => c.name)]).toEqual([['Grizzly Bears'], ['Hill Giant', 'Grafted Exoskeleton']]);
    expect(done.logHistory.some(l => /"Grizzly Bears" is not there for AI to sacrifice — nothing happens/.test(l))).toBe(true);
    expect([fallback(done), onField(done, giant.instanceId)?.name]).toEqual([false, 'Hill Giant']);
  });

  it('an animated Mutavault it equips stops being a creature at cleanup: the state-based check unattaches it and the land is sacrificed', () => {
    const vault = card('Mutavault', 'ai'), exo = card('Grafted Exoskeleton', 'ai');
    let s = { ...fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' }), aiBattlefield: [vault, exo] };
    const animate = compileAbilities(vault).find(a => a.kind === 'activated' && a.effects?.[0]?.kind === 'animateSelf');
    s = applyMutations(s, toMutations(animate, { controller: 'ai', sourceCard: vault, state: s }), 'ai', {});
    s = applyMutations(s, [{ type: 'ATTACH_EQUIPMENT', sourceCard: exo, targetId: vault.instanceId }], 'ai', {});
    expect([onField(s, exo.instanceId).attachedTo, s.stack.length]).toEqual([vault.instanceId, 0]);
    const cleanup = runCleanupStep({ ...s, currentPhase: 'end' });
    // CR 514.3a — the trigger opens priority in the cleanup step.
    expect([onField(cleanup, exo.instanceId).attachedTo, cleanup.stack.map(i => i.card.name), cleanup.priorityPlayer])
      .toEqual([undefined, ['Grafted Exoskeleton Unattach Trigger'], 'ai']);
    expect(cleanup.logHistory.some(l => /"Grafted Exoskeleton" detaches/.test(l))).toBe(true);
    const done = drain(cleanup);
    expect([done.aiGraveyard.map(c => c.name), done.aiBattlefield.map(c => c.name)]).toEqual([['Mutavault'], ['Grafted Exoskeleton']]);
    expect(fallback(done)).toBe(false);
  });

  it('a creature that is a new object, or that another player now controls, is not sacrificed (CR 400.7, 701.21a)', () => {
    for (const twist of ['flickered', 'stolen']) {
      const { s, bears, giant, exo } = board('ai');
      const paid = engineEquip(s, 'ai', exo, giant.instanceId);
      const equipped = resolveScriptedItem(paid, paid.stack.at(-1)).state;
      const moved = twist === 'flickered'
        ? { ...equipped, aiBattlefield: equipped.aiBattlefield.map(c => c.instanceId === bears.instanceId ? { ...c, enteredAt: 99 } : c) }
        : { ...equipped, aiBattlefield: equipped.aiBattlefield.filter(c => c.instanceId !== bears.instanceId), ai2Battlefield: [onField(equipped, bears.instanceId)] };
      const done = drain(moved);
      expect([twist, onField(done, bears.instanceId)?.name, done.aiGraveyard.length, done.ai2Graveyard.length]).toEqual([twist, 'Grizzly Bears', 0, 0]);
      expect(fallback(done)).toBe(false);
    }
  });

  it('equipped again to the creature it is already on, it never becomes unattached; an Equipment without the trigger notes nothing', () => {
    const { s, bears, exo } = board('ai');
    const paid = engineEquip(s, 'ai', exo, bears.instanceId);
    const done = drain(resolveScriptedItem(paid, paid.stack.at(-1)).state);
    expect([onField(done, exo.instanceId).attachedTo, done.aiGraveyard.length, done.stack.length]).toEqual([bears.instanceId, 0, 0]);
    const plain = { ...exo, name: 'Plain Plate', rulesText: 'Equipped creature gets +2/+2.\nEquip {2}' };
    const moved = applyMutations({ ...s, aiBattlefield: [bears, s.aiBattlefield[1], plain] },
      [{ type: 'ATTACH_EQUIPMENT', sourceCard: plain, targetId: s.aiBattlefield[1].instanceId }], 'ai', {});
    expect([onField(moved, plain.instanceId).attachedTo, onField(moved, plain.instanceId).unattachedFrom, moved.stack.length]).toEqual([s.aiBattlefield[1].instanceId, undefined, 0]);
  });
});
