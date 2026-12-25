// EDHREC cluster 535 — untap choices and combat restrictions printed on many
// cards. One describe per wording, each on the real cards that print it: the
// choice not to untap (CR 502.3) and what lasts "for as long as this artifact
// remains tapped" (CR 611.2b). Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-restrictions-535.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, compiledSpellTargetSpec, triggerTargetSpec, toMutations } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { attackOptionsFor, declareAttackers, cantAttackAlone } from '../attackers';
import { beginChosenBlocks } from '../blockChoices';
import { blockPlanProblem, mustBeBlockedCount, cantBlockAlone, requiredBlockPlan, lureCount } from '../blockRequirements';
import { mustBeBlockedOf, aloneRestrictionOf } from '../combatLimitShape';
import { controlNoneOf, controlNoneTrigger } from '../events';
import { defenderAttackRestriction, blockedByRestriction, blockPowerRestriction, opponentsBlockPowerLock } from '../evasion';
import { viewFor, fromView, swapAction } from '../mirror';
import { applyMutations } from '../mutations';
import { answerResolutionChoice } from '../resolutionChoices';
import { resolveScriptedItem } from '../resolution';
import { runStateBasedActions } from '../sba';
import { effectiveStats, computeStatics, staticClauseServed } from '../statics';
import { heldBy, mayStayTapped, untapChoiceFor } from '../tappedHolds';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';
import { progressPhase, clearCleanupEffects } from '../../services/gameEngine';
import { blockPairError, blockDeclarationError, combatRestrictionClauseServed } from '../../services/combat';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name === name); expect(base, name).toBeTruthy();
  return { ...base, instanceId: `${owner}_rs_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
const ctx = { forceStackTriggers: true };
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1), ctx); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const names = cards => (cards || []).map(c => c.name);
const lines = s => (s.logHistory || []).join('\n');
const fallback = s => s.logHistory.some(l => /\[Enactor\]|\[Validator\]|Could not resolve/.test(l));
const lands = (owner, name, n) => Array.from({ length: n }, () => card(name, owner));
const on = (s, id) => SEATS.find(seat => s[seat + 'Battlefield'].some(c => c.instanceId === id));
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield']).find(c => c.instanceId === id);
// The practice seat's turn plan and its actions through the executor, from `who`'s chair.
const plan = (s, who) => generateDummyActions(viewFor(s, who)).actions.map(a => swapAction(a, who, 'ai')).filter(a => a.type !== 'PASS_PHASE');
const validate = (s, who, action) => validateAiAction(viewFor(s, who), swapAction(action, who, 'ai'));
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai'), ctx).state, who);
const activated = c => compileAbilities(c).find(a => a.kind === 'activated');
const activation = (source, targetCardId) => ({ type: 'ACTIVATE_ABILITY', cardId: source.instanceId, abilityId: activated(source).id, ...(targetCardId ? { targetCardId } : {}) });
const main1 = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
// `who`'s untap step: the turn before it ends and the turn-based untap happens (CR 502.3).
const untapStep = (s, who) => progressPhase({ ...s, activePlayer: SEATS[(SEATS.indexOf(who) + SEATS.length - 1) % SEATS.length], currentPhase: 'cleanup', priorityPlayer: null, stack: [] });
const untap = (s, id) => runStateBasedActions(applyMutations(s, [{ type: 'TAP_UNTAP_CARD', cardId: id, tapped: false }], on(s, id), ctx));
const power = (s, id) => effectiveStats(s, live(s, id)).power;
const attackStep = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'declareAttackers', turnNumber: 8 }), ...over });
// The seats `c` may attack (what the planner, the validator and the human's attack modal are offered).
const attackable = (s, who, c) => attackOptionsFor(s, who, c).map(o => (o.walkerId ? `${o.defender}:walker` : o.defender));
// `foe` attacks `who` with `attackers`; the declare-blockers step, `who` yet to declare.
const attacking = (c, defender) => ({ ...c, attacking: true, attackingPlayer: defender, tapped: true, blockedBy: [] });
const blockStep = (foe, who, attackers, over = {}) => ({ ...fourSeatState({ activePlayer: foe, priorityPlayer: foe, currentPhase: 'declareBlockers' }), attackersDeclared: true, blocksDeclaredBy: {},
  ...over, [foe + 'Battlefield']: [...(over[foe + 'Battlefield'] || []), ...attackers.map(a => attacking(a, who))] });
// The seat's own declaration (the planner, then the requirements it must obey), as [blocker, attacker] names.
const blocksOf = (s, who) => { const n = beginChosenBlocks(s, who); return n[who + 'Battlefield'].filter(c => c.blocking).map(c => [c.name, live(n, c.blocking).name]); };
const pair = (blocker, attacker) => ({ blockerId: blocker.instanceId, attackerId: attacker.instanceId });
const attacksOf = (s, who) => plan(s, who).filter(a => a.type === 'DECLARE_ATTACK').map(a => [live(s, a.cardId).name, a.target]);

describe('You may choose not to untap this artifact during your untap step (EDHREC cluster 535)', () => {
  it('reads the choice as a static of the card itself, and each hold as an effect bound to its source staying tapped', () => {
    for (const name of ['Vedalken Shackles', 'Rubinia Soulsinger', 'Amber Prison', 'Zelyon Sword', 'Pearlspear Courier', 'Bottomless Vault', 'Immovable Rod', 'Seasinger']) {
      const c = card(name, 'ai'), line = c.rulesText.split('\n').find(l => /^You may choose not to untap/.test(l));
      expect([name, mayStayTapped(c), staticClauseServed(c, line), compileAbilities(c).some(a => a.kind === 'static' && a.confidence === 'exact')]).toEqual([name, true, true, true]);
    }
    // Another card's name is not this card's own line.
    expect(mayStayTapped({ ...card('Grizzly Bears', 'ai'), rulesText: 'You may choose not to untap Rubinia Soulsinger during your untap step.' })).toBe(false);
    const shackles = card('Vedalken Shackles', 'ai');
    expect(activated(shackles)).toMatchObject({ confidence: 'parsed', effects: [{ kind: 'gainControl', target: 'creature', powerAtMostLands: 'Island', whileSourceTapped: true }] });
    expect(triggerTargetSpec(activated(shackles), shackles).hint).toBe('creature with power no greater than the number of Islands you control');
    expect(activated(card('Rubinia Soulsinger', 'ai')).effects).toEqual([expect.objectContaining({ kind: 'gainControl', target: 'creature', boundToSource: true, whileSourceTapped: true, boundName: 'Rubinia Soulsinger' })]);
    expect(activated(card('Seasinger', 'ai')).effects).toEqual([expect.objectContaining({ kind: 'gainControl', controllerControls: 'Island', boundToSource: true, whileSourceTapped: true })]);
    expect(activated(card('Amber Prison', 'ai')).effects.map(e => e.kind)).toEqual(['tapTarget', 'holdUntapRider']);
    expect(activated(card('Zelyon Sword', 'ai')).effects).toEqual([expect.objectContaining({ kind: 'pump', target: 'creature', power: 2, toughness: 0, keywords: [], whileSourceTapped: true })]);
    expect(activated(card('Pearlspear Courier', 'ai')).effects).toEqual([expect.objectContaining({ kind: 'pump', target: 'Soldier creature', power: 2, toughness: 2, keywords: ['vigilance'], whileSourceTapped: true })]);
    expect(activated(card('Thran Weaponry', 'ai')).effects).toEqual([expect.objectContaining({ kind: 'holdPumpAll', power: 2, toughness: 2 })]);
    // A second condition on the duration (Old Man of the Sea), a tap aimed by
    // its X (Entrancing Lyre) and a hold of another shape (Immovable Rod) stay unread.
    for (const name of ['Old Man of the Sea', 'Entrancing Lyre', 'Immovable Rod'])
      expect([name, activated(card(name, 'ai')).effects.some(e => e.kind === 'unparsed')]).toEqual([name, true]);
  });

  it.each(ENGINE)('%s: Vedalken Shackles takes the Grizzly Bears its two Islands allow, never the Craw Wurm, keeps itself tapped through its untap step, and gives the Bears back once it untaps', who => {
    const [foe] = foesOf(who);
    const shackles = card('Vedalken Shackles', who), bears = card('Grizzly Bears', foe), wurm = card('Craw Wurm', foe);
    const s = main1(who, { [who + 'Battlefield']: [shackles, ...lands(who, 'Island', 2), ...lands(who, 'Forest', 2)], [foe + 'Battlefield']: [bears, wurm] });
    expect(validate(s, who, activation(shackles, wurm.instanceId))).toMatchObject({ ok: false, reason: expect.stringContaining('power no greater than the number of Islands you control') });
    const [action] = plan(s, who);
    expect(action).toEqual(activation(shackles, bears.instanceId));
    expect(validate(s, who, action).ok).toBe(true);
    const taken = drain(act(s, who, action));
    expect([on(taken, bears.instanceId), on(taken, wurm.instanceId), live(taken, shackles.instanceId).tapped, heldBy(taken, live(taken, shackles.instanceId))]).toEqual([who, foe, true, ['Grizzly Bears']]);
    expect(lines(taken)).toContain('gains control of "Grizzly Bears" for as long as "Vedalken Shackles" remains tapped.');
    expect(fallback(taken)).toBe(false);
    // Its untap step: everything else untaps, the Shackles stays tapped and keeps the Bears.
    const next = runStateBasedActions(untapStep(taken, who));
    expect([next.currentPhase, next.activePlayer, next.pendingResolutionChoice ?? null, live(next, shackles.instanceId).tapped, on(next, bears.instanceId),
      next[who + 'Battlefield'].filter(c => /Land/.test(c.typeLine)).every(c => !c.tapped)]).toEqual(['untap', who, null, true, who, true]);
    expect(lines(next)).toContain(`chooses not to untap "Vedalken Shackles".`);
    // Untapped by anything, the hold ends for good: tapping it again holds nothing.
    const freed = untap(next, shackles.instanceId);
    expect([on(freed, bears.instanceId), live(freed, bears.instanceId).controlEffects ?? null]).toEqual([foe, null]);
    const again = runStateBasedActions(applyMutations(freed, [{ type: 'TAP_UNTAP_CARD', cardId: shackles.instanceId, tapped: true }], who, ctx));
    expect([on(again, bears.instanceId), heldBy(again, live(again, shackles.instanceId))]).toEqual([foe, []]);
    // With nothing held it untaps like anything else.
    expect(live(untapStep(again, who), shackles.instanceId).tapped).toBe(false);
  });

  it('a Shackles untapped before its ability resolves takes nothing (CR 611.2b), and a target grown past the Islands is no longer legal', () => {
    const shackles = card('Vedalken Shackles', 'ai'), bears = card('Grizzly Bears', 'ai2');
    const s = main1('ai', { aiBattlefield: [shackles, ...lands('ai', 'Island', 4)], ai2Battlefield: [bears] });
    const pending = act(s, 'ai', activation(shackles, bears.instanceId));
    expect(pending.stack).toHaveLength(1);
    const early = drain(applyMutations(pending, [{ type: 'TAP_UNTAP_CARD', cardId: shackles.instanceId, tapped: false }], 'ai', ctx));
    expect([on(early, bears.instanceId), /"Vedalken Shackles" is no longer tapped — control of "Grizzly Bears" does not change\./.test(lines(early))]).toEqual(['ai2', true]);
    const grown = drain(applyMutations(pending, [{ type: 'ADD_COUNTER', cardId: bears.instanceId, counterType: '+1/+1', amount: 3 }], 'ai2', ctx));
    expect([on(grown, bears.instanceId), /\[Fizzle\] "Vedalken Shackles Ability"/.test(lines(grown))]).toEqual(['ai2', true]);
  });

  it('Rubinia Soulsinger holds a creature only while her controller controls her and she stays tapped; Seasinger asks for an Island on the other side', () => {
    const rubinia = card('Rubinia Soulsinger', 'ai'), wurm = card('Craw Wurm', 'ai2');
    const taken = drain(act(main1('ai', { aiBattlefield: [rubinia], ai2Battlefield: [wurm] }), 'ai', activation(rubinia, wurm.instanceId)));
    expect([on(taken, wurm.instanceId), live(taken, wurm.instanceId).controlEffects.at(-1)]).toEqual(['ai', expect.objectContaining({ controller: 'ai', sourceId: rubinia.instanceId, requiresSourceControl: true, requiresSourceTapped: true })]);
    // Another player takes Rubinia: the Wurm goes home though she is still tapped.
    const stolen = runStateBasedActions(applyMutations(taken, [{ type: 'GAIN_CONTROL', cardId: rubinia.instanceId, controller: 'ai3' }], 'ai3', ctx));
    expect([on(stolen, rubinia.instanceId), live(stolen, rubinia.instanceId).tapped, on(stolen, wurm.instanceId)]).toEqual(['ai3', true, 'ai2']);
    const singer = card('Seasinger', 'ai'), bears = card('Grizzly Bears', 'ai2'), giant = card('Hill Giant', 'ai3');
    const sea = main1('ai', { aiBattlefield: [singer, card('Island', 'ai')], ai2Battlefield: [bears], ai3Battlefield: [giant, card('Island', 'ai3')] });
    expect([validate(sea, 'ai', activation(singer, bears.instanceId)).ok, validate(sea, 'ai', activation(singer, giant.instanceId)).ok]).toEqual([false, true]);
    expect(plan(sea, 'ai')[0]).toEqual(activation(singer, giant.instanceId));
  });

  it.each(ENGINE)('%s: Amber Prison taps an opponent’s Craw Wurm, which then stays tapped through its controller’s untap steps for as long as the Prison does', who => {
    const [foe] = foesOf(who);
    const prison = card('Amber Prison', who), wurm = card('Craw Wurm', foe), bears = card('Grizzly Bears', foe, { tapped: true });
    const s = main1(who, { [who + 'Battlefield']: [prison, ...lands(who, 'Forest', 4)], [foe + 'Battlefield']: [wurm, bears] });
    const [action] = plan(s, who);
    expect(action).toEqual(activation(prison, wurm.instanceId));
    const held = drain(act(s, who, action));
    expect([live(held, wurm.instanceId).tapped, live(held, wurm.instanceId).tappedHolds, computeStatics(held).get(wurm.instanceId)?.doesntUntap]).toEqual([true,
      [{ sourceId: prison.instanceId, sourceEnteredAt: prison.enteredAt, sourceName: 'Amber Prison', freeze: true }], true]);
    expect(lines(held)).toContain(`"Craw Wurm" doesn't untap during its controller's untap step for as long as "Amber Prison" remains tapped.`);
    expect(fallback(held)).toBe(false);
    // The Wurm's controller untaps the Bears, not the Wurm; the Prison's controller keeps the Prison tapped.
    const theirs = untapStep(held, foe);
    expect([live(theirs, wurm.instanceId).tapped, live(theirs, bears.instanceId).tapped]).toEqual([true, false]);
    const mine = untapStep(theirs, who);
    expect([live(mine, prison.instanceId).tapped, mine[who + 'Battlefield'].filter(c => c.name === 'Forest').every(c => !c.tapped)]).toEqual([true, true]);
    // The Prison untapped: the hold is gone, and the Wurm untaps at its controller's next untap step.
    const freed = untap(mine, prison.instanceId);
    expect([live(freed, wurm.instanceId).tappedHolds ?? null, live(freed, wurm.instanceId).tapped, live(untapStep(freed, foe), wurm.instanceId).tapped]).toEqual([null, true, false]);
  });

  it.each(ENGINE)('%s: Zelyon Sword gives its own Hill Giant +2/+0 for as long as the Sword stays tapped, and not again once it has untapped', who => {
    const [foe] = foesOf(who);
    const sword = card('Zelyon Sword', who), giant = card('Hill Giant', who), wurm = card('Craw Wurm', foe);
    const s = main1(who, { [who + 'Battlefield']: [sword, giant, ...lands(who, 'Forest', 3)], [foe + 'Battlefield']: [wurm] });
    const [action] = plan(s, who);
    expect(action).toEqual(activation(sword, giant.instanceId));
    const held = drain(act(s, who, action));
    expect([power(held, giant.instanceId), heldBy(held, live(held, sword.instanceId)), fallback(held)]).toEqual([5, ['Hill Giant'], false]);
    const turn = untapStep(untapStep(held, foe), who);
    expect([live(turn, sword.instanceId).tapped, power(turn, giant.instanceId)]).toEqual([true, 5]);
    const freed = untap(turn, sword.instanceId);
    const again = runStateBasedActions(applyMutations(freed, [{ type: 'TAP_UNTAP_CARD', cardId: sword.instanceId, tapped: true }], who, ctx));
    expect([power(freed, giant.instanceId), power(again, giant.instanceId), live(again, giant.instanceId).tappedHolds ?? null]).toEqual([3, 3, null]);
  });

  it('Pearlspear Courier’s hold carries vigilance to a Soldier only; Thran Weaponry’s +2/+2 is for the creatures there as it resolves; a hold leaves with the permanent it is on', () => {
    const courier = card('Pearlspear Courier', 'ai'), other = card('Pearlspear Courier', 'ai'), bears = card('Grizzly Bears', 'ai');
    const s = main1('ai', { aiBattlefield: [courier, other, bears, ...lands('ai', 'Plains', 3)] });
    expect([validate(s, 'ai', activation(courier, bears.instanceId)).ok, validate(s, 'ai', activation(courier, other.instanceId)).ok]).toEqual([false, true]);
    const held = drain(act(s, 'ai', activation(courier, other.instanceId)));
    expect([effectiveStats(held, live(held, other.instanceId)), hasKeywordWithStatics(live(held, other.instanceId), 'vigilance', computeStatics(held)),
      hasKeywordWithStatics(live(held, bears.instanceId), 'vigilance', computeStatics(held))]).toEqual([{ power: 4, toughness: 3 }, true, false]);
    const weaponry = card('Thran Weaponry', 'ai2'), wurm = card('Craw Wurm', 'ai3');
    const all = drain(act(main1('ai2', { ai2Battlefield: [weaponry, ...lands('ai2', 'Forest', 2)], ai3Battlefield: [wurm], aiBattlefield: [bears] }), 'ai2', activation(weaponry)));
    const late = { ...all, playerBattlefield: [card('Hill Giant', 'player')] };
    expect([power(all, wurm.instanceId), power(all, bears.instanceId), power(late, late.playerBattlefield[0].instanceId)]).toEqual([8, 4, 3]);
    // Bounced and replayed, the Bears are a new object with no hold (CR 400.7).
    expect(live(all, bears.instanceId).tappedHolds).toHaveLength(1);
    const bounced = applyMutations(all, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'hand' }], 'ai', ctx);
    const replayed = applyMutations(bounced, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'battlefield', controller: 'ai' }], 'ai', ctx);
    expect([names(bounced.aiHand), names(replayed.aiBattlefield), replayed.aiBattlefield[0].tappedHolds ?? null, effectiveStats(replayed, replayed.aiBattlefield[0]).power]).toEqual([['Grizzly Bears'], ['Grizzly Bears'], null, 2]);
  });

  it('Ice Floe holds down only a creature without flying that is attacking its controller; Whip Vine only a flier it blocks', () => {
    const floe = card('Ice Floe', 'ai'), vine = card('Whip Vine', 'ai');
    const giant = attacking(card('Hill Giant', 'ai2'), 'ai'), dragon = attacking(card('Shivan Dragon', 'ai2'), 'ai'), elsewhere = attacking(card('Craw Wurm', 'ai2'), 'ai3'), idle = card('Grizzly Bears', 'ai2');
    const s = { ...main1('ai2', { aiBattlefield: [floe, { ...vine, blocking: dragon.instanceId }], ai2Battlefield: [giant, { ...dragon, blockedBy: [vine.instanceId] }, elsewhere, idle] }),
      currentPhase: 'declareBlockers', attackersDeclared: true, blocksDeclared: true, blocksDeclaredBy: { ai: true, ai3: true } };
    const map = computeStatics(s), legal = (source, c) => triggerTargetSpec(activated(source), source).legal(c, map, s);
    expect(activated(floe).effects.map(e => e.kind)).toEqual(['tapTarget', 'holdUntapRider']);
    expect([giant, dragon, elsewhere, idle].map(c => legal(floe, live(s, c.instanceId)))).toEqual([true, false, false, false]);
    expect([giant, dragon, elsewhere, idle].map(c => legal(vine, live(s, c.instanceId)))).toEqual([false, true, false, false]);
    const held = drain(act({ ...s, priorityPlayer: 'ai' }, 'ai', activation(floe, giant.instanceId)));
    expect([live(held, floe.instanceId).tapped, live(held, giant.instanceId).tappedHolds?.[0]?.freeze, computeStatics(held).get(giant.instanceId)?.doesntUntap, fallback(held)]).toEqual([true, true, true, false]);
    expect(validate({ ...s, priorityPlayer: 'ai' }, 'ai', activation(floe, elsewhere.instanceId))).toMatchObject({ ok: false });
  });

  it('the human is asked at their untap step, one permanent at a time, only where something depends on it', () => {
    const shackles = card('Vedalken Shackles', 'player', { tapped: true }), sword = card('Zelyon Sword', 'player', { tapped: true });
    const vault = card('Bottomless Vault', 'player', { tapped: true }), island = card('Island', 'player', { tapped: true }), bears = card('Grizzly Bears', 'ai2');
    let s = human(main1('ai3', { playerBattlefield: [shackles, sword, vault, island, ...lands('player', 'Island', 2)], ai2Battlefield: [bears] }), 'player');
    s = applyMutations(s, [{ type: 'GAIN_CONTROL', cardId: bears.instanceId, controller: 'player', sourceId: shackles.instanceId, sourceEnteredAt: shackles.enteredAt, sourceName: 'Vedalken Shackles', whileSourceTapped: true }], 'player', ctx);
    expect([on(s, bears.instanceId), untapChoiceFor(s, 'player', live(s, shackles.instanceId)), untapChoiceFor(s, 'player', live(s, sword.instanceId)), untapChoiceFor(s, 'player', live(s, vault.instanceId))])
      .toEqual(['player', 'ask', null, 'ask']);
    const asked = untapStep(s, 'player');
    // The Sword holds nothing and untaps with the Island; the two that matter wait for an answer.
    expect([asked.currentPhase, live(asked, sword.instanceId).tapped, live(asked, island.instanceId).tapped, live(asked, shackles.instanceId).tapped, live(asked, vault.instanceId).tapped])
      .toEqual(['untap', false, false, true, true]);
    expect(asked.pendingResolutionChoice).toMatchObject({ kind: 'options', controller: 'player', audience: 'player', sourceCardName: 'Vedalken Shackles', resumeKey: 'untapChoice',
      labels: ['Keep it tapped', 'Untap it'], choiceNote: expect.stringContaining('While it stays tapped it holds "Grizzly Bears".') });
    const kept = answerResolutionChoice(asked, 0, ctx);
    expect([live(kept, shackles.instanceId).tapped, on(runStateBasedActions(kept), bears.instanceId), kept.pendingResolutionChoice.sourceCardName]).toEqual([true, 'player', 'Bottomless Vault']);
    const done = answerResolutionChoice(kept, 1, ctx);
    expect([done.pendingResolutionChoice ?? null, live(done, vault.instanceId).tapped, /PLAYER chooses not to untap "Vedalken Shackles"\.[\s\S]*PLAYER untaps "Bottomless Vault"\./.test(lines(done))]).toEqual([null, false, true]);
    // Untapping the Shackles instead ends its hold: the Bears go home.
    const released = runStateBasedActions(answerResolutionChoice(asked, 1, ctx));
    expect([live(released, shackles.instanceId).tapped, on(released, bears.instanceId)]).toEqual([false, 'ai2']);
  });
});

describe("This creature can't attack unless defending player controls an Island (EDHREC cluster 535)", () => {
  it('reads the restriction per defending player, by what that player must control, and refuses a kind it does not know', () => {
    expect(defenderAttackRestriction("This creature can't attack unless defending player controls an Island.")).toEqual({ needs: { kind: 'landType', type: 'Island' } });
    expect(defenderAttackRestriction("Zhou Yu can't attack unless defending player controls an Island.", 'Zhou Yu, Chief Commander')).toEqual({ needs: { kind: 'landType', type: 'Island' } });
    expect(defenderAttackRestriction("This creature can't attack unless defending player controls a snow land.")).toEqual({ needs: { kind: 'snowLand' } });
    expect(defenderAttackRestriction("This creature can't attack unless defending player controls a blue permanent.")).toEqual({ needs: { kind: 'colorPermanent', color: 'blue' } });
    expect(defenderAttackRestriction("This creature can't attack unless defending player controls an enchantment or an enchanted permanent.")).toEqual({ needs: { kind: 'enchantmentOrEnchanted' } });
    expect(defenderAttackRestriction(card('Lurking Green Dragon', 'ai').rulesText.split('\n')[1])).toEqual({ needs: { kind: 'flyingCreature' } });
    expect(defenderAttackRestriction(card('Goblin Mutant', 'ai').rulesText.split('\n')[1])).toEqual({ forbids: { kind: 'untappedCreaturePower', min: 3 } });
    for (const name of ['Dandân', 'Pirate Ship', 'Lurking Green Dragon', 'Goblin Mutant']) {
      const c = card(name, 'ai'), line = c.rulesText.split('\n').find(l => /can't attack (?:unless|if) defending player/.test(l));
      expect([name, combatRestrictionClauseServed({ ...c, rulesText: line })]).toEqual([name, true]);
    }
    for (const text of ["This creature can't attack unless defending player controls a Desert.", "This creature can't attack unless defending player is poisoned.",
      "Creatures can't attack unless defending player controls an Island.", "This creature can't attack unless defending player controls an Island. Draw a card."])
      expect([text, defenderAttackRestriction(text), combatRestrictionClauseServed({ rulesText: text })]).toEqual([text, null, false]);
  });

  it.each(ENGINE)('%s: Dandân attacks the one opponent who controls an Island, never the others or their planeswalkers, and stays home when nobody has one', who => {
    const [open, wet, walled] = foesOf(who);
    const dandan = card('Dandân', who), jace = card('Jace Beleren', open, { counters: { loyalty: 3 } });
    const s = attackStep(who, { [who + 'Battlefield']: [dandan, card('Island', who)], [open + 'Battlefield']: [jace, card('Forest', open)],
      [wet + 'Battlefield']: [card('Island', wet), card('Grizzly Bears', wet)], [walled + 'Battlefield']: [card('Mountain', walled)] });
    expect(attackable(s, who, dandan)).toEqual([wet]);
    expect(attacksOf(s, who)).toEqual([['Dandân', wet === 'player' ? 'Player' : wet]]);
    for (const [seat, ok] of [[open, false], [wet, true], [walled, false]]) {
      const r = declareAttackers(s, who, [{ cardId: dandan.instanceId, defender: seat }]);
      expect([seat, names(r.declared), r.refused.map(x => x.reason)]).toEqual([seat, ok ? ['Dandân'] : [], ok ? [] : [`"Dandân" can't attack ${seat.toUpperCase()}.`]]);
    }
    expect(declareAttackers(s, who, [{ cardId: dandan.instanceId, walkerId: jace.instanceId }]).declared).toEqual([]);
    expect(validate(s, who, { type: 'DECLARE_ATTACK', cardId: dandan.instanceId, target: open === 'player' ? 'Player' : open })).toMatchObject({ ok: false });
    // The Island gone, it can attack nobody: the seat declares no attack with it.
    const dry = { ...s, [wet + 'Battlefield']: [card('Grizzly Bears', wet)] };
    expect([attackable(dry, who, dandan), attacksOf(dry, who)]).toEqual([[], []]);
    // A land that became an Island counts (its type as it is now).
    const flooded = { ...s, [walled + 'Battlefield']: [{ ...card('Mountain', walled), typeLine: 'Basic Land — Mountain Island' }] };
    expect(attackable(flooded, who, dandan).sort()).toEqual([wet, walled].sort());
  });

  it('the human is offered only the players Pirate Ship may attack; Lurking Green Dragon needs a flier there, Goblin Mutant no untapped power 3', () => {
    const ship = card('Pirate Ship', 'player'), dragon = card('Lurking Green Dragon', 'player'), mutant = card('Goblin Mutant', 'player');
    const s = human(attackStep('player', { playerBattlefield: [ship, dragon, mutant, card('Island', 'player')],
      aiBattlefield: [card('Island', 'ai'), card('Hill Giant', 'ai')], ai2Battlefield: [card('Shivan Dragon', 'ai2', { tapped: true })], ai3Battlefield: [card('Grizzly Bears', 'ai3')] }), 'player');
    expect([attackable(s, 'player', ship), attackable(s, 'player', dragon), attackable(s, 'player', mutant)]).toEqual([['ai'], ['ai2'], ['ai2', 'ai3']]);
    const r = declareAttackers(s, 'player', [{ cardId: ship.instanceId, defender: 'ai2' }, { cardId: dragon.instanceId, defender: 'ai2' }, { cardId: mutant.instanceId, defender: 'ai' }]);
    expect([names(r.declared), r.refused.map(x => x.reason)]).toEqual([['Lurking Green Dragon'], ['"Pirate Ship" can\'t attack AI2.', '"Goblin Mutant" can\'t attack AI.']]);
    // The Giant tapped, the Mutant may attack its controller.
    const tapped = { ...s, aiBattlefield: s.aiBattlefield.map(c => ({ ...c, tapped: true })) };
    expect(attackable(tapped, 'player', mutant)).toEqual(['ai', 'ai2', 'ai3']);
  });
});

describe("This creature can't be blocked by Walls (EDHREC cluster 535)", () => {
  it('reads what the blocker may not be — creature types as printed, artifact creatures, tokens, a keyword — and no other kind', () => {
    const read = name => blockedByRestriction(card(name, 'ai').rulesText.split('\n').find(l => /can't be blocked by/.test(l)), name);
    expect(read('Juggernaut')).toEqual({ types: [['Wall']], label: 'Walls' });
    expect(read('Stromkirk Noble')).toEqual({ types: [['Human']], label: 'Humans' });
    expect(read('Rampart Smasher')).toEqual({ types: [['Knight'], ['Wall']], label: 'Knights or Walls' });
    expect(read('Clockwork Steed')).toEqual({ artifactCreatures: true, label: 'artifact creatures' });
    expect(read('Rubblebelt Runner')).toEqual({ tokens: true, label: 'creature tokens' });
    expect(read('Skyscythe Engulfer')).toEqual({ keyword: 'flying', label: 'creatures with flying' });
    expect(blockedByRestriction("This creature can't be blocked by Eldrazi Scions.")).toEqual({ types: [['Eldrazi', 'Scion']], label: 'Eldrazi Scions' });
    expect(blockedByRestriction("This creature can't be blocked by Oxen.")).toEqual({ types: [['Ox']], label: 'Oxen' });
    for (const name of ['Juggernaut', 'Stromkirk Noble', 'Rampart Smasher', 'Clockwork Steed', 'Rubblebelt Runner', 'Skyscythe Engulfer']) {
      const c = card(name, 'ai');
      expect([name, combatRestrictionClauseServed({ ...c, rulesText: c.rulesText.split('\n').find(l => /can't be blocked by/.test(l)) })]).toEqual([name, true]);
    }
    // The monarch's creatures (Azure Fleet Admiral), a power bound, a count and a made-up type are other rules.
    expect(read('Azure Fleet Admiral')).toBeNull();
    for (const text of ["This creature can't be blocked by creatures with power 2 or less.", "This creature can't be blocked by more than one creature.",
      "This creature can't be blocked by enchanted creatures or enchantment creatures.", "This creature can't be blocked by Gribbles."])
      expect([text, blockedByRestriction(text)]).toEqual([text, null]);
  });

  it.each(ENGINE)('%s at 10 life chump-blocks Juggernaut with its Grizzly Bears, not the Wall of Omens in front of them; a flier may not stop Skyscythe Engulfer', who => {
    const [foe] = foesOf(who);
    const juggernaut = card('Juggernaut', foe), wall = card('Wall of Omens', who), bears = card('Grizzly Bears', who);
    const s = blockStep(foe, who, [juggernaut], { [who + 'Battlefield']: [wall, bears], [who + 'Life']: 10 });
    expect(blocksOf(s, who)).toEqual([['Grizzly Bears', 'Juggernaut']]);
    // Without the Bears nothing may block it; the Wall blocks a Hill Giant as it always could.
    expect(blocksOf({ ...s, [who + 'Battlefield']: [wall] }, who)).toEqual([]);
    expect(blocksOf(blockStep(foe, who, [card('Hill Giant', foe)], { [who + 'Battlefield']: [wall], [who + 'Life']: 10 }), who)).toEqual([['Wall of Omens', 'Hill Giant']]);
    const engulfer = card('Skyscythe Engulfer', foe), dragon = card('Shivan Dragon', who), wurm = card('Craw Wurm', who);
    expect(blocksOf(blockStep(foe, who, [engulfer], { [who + 'Battlefield']: [dragon] }), who)).toEqual([]);
    expect(blocksOf(blockStep(foe, who, [engulfer], { [who + 'Battlefield']: [dragon, wurm] }), who)).toEqual([['Craw Wurm', 'Skyscythe Engulfer']]);
  });

  it('the human’s block is refused as it is declared, with the reason; each kind is read off the blocker as it is now', () => {
    const juggernaut = card('Juggernaut', 'ai'), wall = card('Wall of Omens', 'player'), bears = card('Grizzly Bears', 'player');
    const s = human(blockStep('ai', 'player', [juggernaut], { playerBattlefield: [wall, bears] }), 'player');
    const attacker = live(s, juggernaut.instanceId), map = computeStatics(s);
    expect(blockDeclarationError(attacker, wall, { sideCreatures: s.playerBattlefield, staticsMap: map, defendingField: s.playerBattlefield })).toBe('"Juggernaut" can\'t be blocked by Walls — "Wall of Omens" is one.');
    expect(blockPlanProblem(s, 'player', [pair(wall, attacker)])).toMatch(/legally block/);
    expect([blockDeclarationError(attacker, bears, { sideCreatures: s.playerBattlefield, staticsMap: map, defendingField: s.playerBattlefield }), blockPlanProblem(s, 'player', [pair(bears, attacker)])]).toEqual([null, null]);
    const refused = (attackerName, blocker) => !!blockPairError(card(attackerName, 'ai'), blocker, null);
    expect([refused('Stromkirk Noble', card('Elite Vanguard', 'player')), refused('Stromkirk Noble', bears)]).toEqual([true, false]);
    expect([refused('Rampart Smasher', card('Steel Wall', 'player')), refused('Rampart Smasher', bears)]).toEqual([true, false]);
    expect([refused('Clockwork Steed', card('Steel Wall', 'player')), refused('Clockwork Steed', card('Ornithopter', 'player')), refused('Clockwork Steed', wall)]).toEqual([true, true, false]);
    expect([refused('Rubblebelt Runner', { ...bears, isToken: true }), refused('Rubblebelt Runner', bears)]).toEqual([true, false]);
    // A blocker must be every type of a two-word kind (Kor Castigator's Eldrazi Scions).
    const castigator = { ...card('Grizzly Bears', 'ai'), name: 'Kor Castigator', rulesText: "This creature can't be blocked by Eldrazi Scions." };
    expect([blockPairError(castigator, { ...bears, typeLine: 'Creature — Eldrazi Scion' }, null), blockPairError(castigator, { ...bears, typeLine: 'Creature — Eldrazi Drone' }, null)])
      .toEqual(['"Kor Castigator" can\'t be blocked by Eldrazi Scions — "Grizzly Bears" is one.', null]);
    // Checked as blocks are declared, never again at damage (CR 509.1b).
    expect(blockPairError(attacker, wall, map, { atDamage: true })).toBeNull();
  });
});

describe('This creature must be blocked if able (EDHREC cluster 535)', () => {
  it('reads the requirement on the card itself, by its name too, and under the two conditions it prints; a second requirement in the sentence is not read', () => {
    const line = name => card(name, 'ai').rulesText.split('\n').find(l => /must be blocked/.test(l));
    expect(mustBeBlockedOf(line('The Foretold Soldier'), card('The Foretold Soldier', 'ai'))).toEqual({});
    expect(mustBeBlockedOf(line('Maarika, Brutal Gladiator'), card('Maarika, Brutal Gladiator', 'ai'))).toEqual({});
    expect(mustBeBlockedOf('Raphael must be blocked if able.', { name: 'Raphael, Ninja Destroyer' })).toEqual({});
    expect(mustBeBlockedOf(line('Frodo Baggins'), card('Frodo Baggins', 'ai'))).toEqual({ when: 'ringBearer' });
    expect(mustBeBlockedOf('As long as Enkira is equipped, it must be blocked if able.', { name: 'Enkira, Hostile Scavenger' })).toEqual({ when: 'equipped' });
    expect([mustBeBlockedOf(line('Gorm the Great'), card('Gorm the Great', 'ai')), mustBeBlockedOf('Maarika must be blocked if able.', card('Grizzly Bears', 'ai')),
      mustBeBlockedOf('Target creature must be blocked this turn if able.', card('Grizzly Bears', 'ai'))]).toEqual([null, null, null]);
    for (const name of ['The Foretold Soldier', 'Maarika, Brutal Gladiator', 'Frodo Baggins'])
      expect([name, staticClauseServed(card(name, 'ai'), line(name))]).toEqual([name, true]);
    expect(staticClauseServed(card('Gorm the Great', 'ai'), line('Gorm the Great'))).toBe(false);
  });

  it.each(ENGINE)('%s would let The Foretold Soldier through, and must block it with one creature — any one, and only while one can', who => {
    const [foe] = foesOf(who);
    const soldier = card('The Foretold Soldier', foe), bears = card('Grizzly Bears', who), giant = card('Hill Giant', who);
    const s = blockStep(foe, who, [soldier], { [who + 'Battlefield']: [bears, giant] });
    const attacker = live(s, soldier.instanceId);
    expect(mustBeBlockedCount(s, attacker)).toBe(1);
    expect(blockPlanProblem(s, who, [])).toBe('"The Foretold Soldier" must be blocked if able. Assign blocks that satisfy as many blocking requirements as possible.');
    expect([blockPlanProblem(s, who, [pair(bears, attacker)]), blockPlanProblem(s, who, [pair(giant, attacker)])]).toEqual([null, null]);
    const blocks = blocksOf(s, who);
    expect([blocks.length, blocks[0][1]]).toEqual([1, 'The Foretold Soldier']);
    // A Hill Giant attacking beside it carries no requirement: the Soldier is the one blocked.
    const two = blockStep(foe, who, [card('Hill Giant', foe), soldier], { [who + 'Battlefield']: [bears] });
    expect(blocksOf(two, who)).toEqual([['Grizzly Bears', 'The Foretold Soldier']]);
    // Nothing able to block: no requirement is broken (CR 509.1c).
    const tapped = { ...s, [who + 'Battlefield']: [{ ...bears, tapped: true }] };
    expect([blockPlanProblem(tapped, who, []), blocksOf(tapped, who)]).toEqual([null, []]);
  });

  it('Maarika is held to it for the human, with the reason; Frodo only while he is his controller’s Ring-bearer', () => {
    const maarika = card('Maarika, Brutal Gladiator', 'ai2'), frodo = card('Frodo Baggins', 'ai2'), bears = card('Grizzly Bears', 'player'), elves = card('Elite Vanguard', 'player');
    const s = human(blockStep('ai2', 'player', [maarika, frodo], { playerBattlefield: [bears, elves] }), 'player');
    const [m, f] = [live(s, maarika.instanceId), live(s, frodo.instanceId)];
    expect([mustBeBlockedCount(s, m), mustBeBlockedCount(s, f)]).toEqual([1, 0]);
    expect(blockPlanProblem(s, 'player', [pair(bears, f)])).toMatch(/^"Maarika, Brutal Gladiator" must be blocked if able\./);
    expect(blockPlanProblem(s, 'player', [pair(bears, m)])).toBeNull();
    const bearer = { ...s, ai2Battlefield: s.ai2Battlefield.map(c => (c.instanceId === frodo.instanceId ? { ...c, ringBearer: { controller: 'ai2' } } : c)) };
    expect(mustBeBlockedCount(bearer, live(bearer, frodo.instanceId))).toBe(1);
    expect(blockPlanProblem(bearer, 'player', [pair(bears, m)])).toMatch(/^"Frodo Baggins" must be blocked if able\./);
    expect(blockPlanProblem(bearer, 'player', [pair(bears, m), pair(elves, f)])).toBeNull();
    // Another player's Ring-bearer stamp is not "your Ring-bearer".
    const borrowed = { ...s, ai2Battlefield: s.ai2Battlefield.map(c => (c.instanceId === frodo.instanceId ? { ...c, ringBearer: { controller: 'ai3' } } : c)) };
    expect(mustBeBlockedCount(borrowed, live(borrowed, frodo.instanceId))).toBe(0);
  });
});

describe('When you control no Islands, sacrifice this creature (EDHREC cluster 535)', () => {
  const stateTriggers = s => s.stack.filter(i => /State Trigger$/.test(i.card?.name || '')).map(i => i.card.name);
  const destroy = (s, id) => runStateBasedActions(applyMutations(s, [{ type: 'MOVE_CARD', cardId: id, to: 'graveyard' }], on(s, id), ctx), ctx);

  it('reads a state trigger (CR 603.8) on what its controller must control, and its sacrifice', () => {
    for (const name of ['Dandân', 'Pirate Ship', 'Seasinger']) {
      const c = card(name, 'ai'), ab = compileAbilities(c).find(a => a.kind === 'triggered' && /^When you control no/.test(a.trigger));
      expect([name, ab.trigger, ab.effects.map(e => e.kind), controlNoneOf(c)]).toEqual([name, 'When you control no Islands', ['sacrificeSelf'], { words: ['land', 'island'], label: 'Islands' }]);
    }
    expect(controlNoneOf(card('Covetous Dragon', 'ai'))).toEqual({ words: ['artifact'], label: 'artifacts' });
    expect([controlNoneTrigger('When you control no snow lands'), controlNoneTrigger('When you control no lands'), controlNoneTrigger('When you control no enchantments'), controlNoneTrigger('When you control no Plains')])
      .toEqual([{ words: ['snow', 'land'], label: 'snow lands' }, { words: ['land'], label: 'lands' }, { words: ['enchantment'], label: 'enchantments' }, { words: ['land', 'plains'], label: 'Plains' }]);
    expect([controlNoneTrigger('When you control no creatures'), controlNoneTrigger('When you control no other Islands'), controlNoneOf(card('Grizzly Bears', 'ai'))]).toEqual([null, null, null]);
  });

  it.each(ENGINE)('%s: Dandân’s trigger goes on the stack once when its last Island leaves, is not raised again while it waits there, and sacrifices it even if an Island comes back', who => {
    const dandan = card('Dandân', who), island = card('Island', who), forest = card('Forest', who);
    const s = main1(who, { [who + 'Battlefield']: [dandan, island, forest] });
    expect(stateTriggers(runStateBasedActions(s, ctx))).toEqual([]);
    const dry = destroy(s, island.instanceId);
    expect([stateTriggers(dry), dry.stack.at(-1).controller, on(dry, dandan.instanceId)]).toEqual([['Dandân State Trigger'], who, who]);
    expect(lines(dry)).toContain(`[Trigger] ${who.toUpperCase()} controls no Islands — "Dandân" trigger(s) go on the Stack.`);
    // Checked again and again while it is on the stack: still one.
    expect(stateTriggers(runStateBasedActions(runStateBasedActions(dry, ctx), ctx))).toEqual(['Dandân State Trigger']);
    // A new Island in response does not save it: the trigger has no "if".
    const wet = runStateBasedActions({ ...dry, [who + 'Battlefield']: [...dry[who + 'Battlefield'], card('Island', who)] }, ctx);
    const done = drain(wet);
    expect([done.stack, names(done[who + 'Graveyard']).sort(), names(done[who + 'Battlefield']), fallback(done)]).toEqual([[], ['Dandân', 'Island'], ['Forest', 'Island'], false]);
    // Left alone it is sacrificed, and nothing triggers again for a creature that is gone.
    const gone = runStateBasedActions(drain(dry), ctx);
    expect([names(gone[who + 'Battlefield']), stateTriggers(gone)]).toEqual([['Forest'], []]);
  });

  it('counts the lands of whoever controls it now, any land that is an Island, and artifacts for Covetous Dragon; a human’s trigger asks nothing', () => {
    const dandan = card('Dandân', 'ai'), dragon = card('Covetous Dragon', 'player'), ring = card('Sol Ring', 'player');
    const base = human(main1('ai', { aiBattlefield: [dandan, card('Island', 'ai')], ai2Battlefield: [card('Forest', 'ai2')], playerBattlefield: [dragon, ring] }), 'player');
    // Taken by a player with no Island: it triggers for them.
    const stolen = runStateBasedActions(applyMutations(base, [{ type: 'GAIN_CONTROL', cardId: dandan.instanceId, controller: 'ai2' }], 'ai2', ctx), ctx);
    expect([stateTriggers(stolen), stolen.stack.at(-1)?.controller]).toEqual([['Dandân State Trigger'], 'ai2']);
    // A Forest that is also an Island is an Island.
    const flooded = { ...base, ai2Battlefield: [{ ...base.ai2Battlefield[0], typeLine: 'Basic Land — Forest Island' }] };
    expect(stateTriggers(runStateBasedActions(applyMutations(flooded, [{ type: 'GAIN_CONTROL', cardId: dandan.instanceId, controller: 'ai2' }], 'ai2', ctx), ctx))).toEqual([]);
    const bare = destroy(base, ring.instanceId);
    expect([stateTriggers(bare), bare.pendingResolutionChoice ?? null]).toEqual([['Covetous Dragon State Trigger'], null]);
    const done = drain(bare);
    expect([names(done.playerGraveyard).sort(), done.pendingResolutionChoice ?? null, fallback(done)]).toEqual([['Covetous Dragon', 'Sol Ring'], null, false]);
  });
});

describe('Target creature blocks this creature this turn if able / can’t block this creature this turn (EDHREC cluster 535)', () => {
  const bind = (c, must) => compileAbilities(c).find(a => a.kind === 'activated' && a.effects.some(e => e.kind === 'blockBind' && e.must === must));
  const use = (source, must, targetCardId) => ({ type: 'ACTIVATE_ABILITY', cardId: source.instanceId, abilityId: bind(source, must).id, targetCardId });
  const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });

  it('reads an edge between the target and the ability’s own source for the turn; two targets and an activation condition stay unread', () => {
    const torchling = card('Torchling', 'ai'), pathfinder = card("Kozilek's Pathfinder", 'ai');
    expect(bind(torchling, true)).toMatchObject({ confidence: 'parsed', timing: 'instant', effects: [{ kind: 'blockBind', target: 'creature', must: true }] });
    expect(bind(card('Tangle Angler', 'ai'), true)).toMatchObject({ confidence: 'parsed', effects: [{ kind: 'blockBind', must: true }] });
    expect(bind(pathfinder, false)).toMatchObject({ confidence: 'parsed', effects: [{ kind: 'blockBind', target: 'creature', must: false }] });
    expect(triggerTargetSpec(bind(pathfinder, false), pathfinder)).toMatchObject({ hint: 'creature' });
    // Lurking Arynx's formidable condition is unread: the ability keeps refusing.
    expect(compileAbilities(card('Lurking Arynx', 'ai')).find(a => a.kind === 'activated')).toMatchObject({ confidence: 'partial' });
    const read = text => compileAbilities({ ...card('Grizzly Bears', 'ai'), rulesText: text }).find(a => a.kind === 'activated');
    expect(read('{2}{G}: Target creature blocks target creature this turn if able.').effects.some(e => e.kind === 'blockBind')).toBe(false);
    expect(read('{G}: Target creature blocks Elvish Mystic this turn if able.').effects.every(e => e.kind === 'unparsed')).toBe(true);
  });

  it.each(ENGINE)('%s: the Grizzly Bears that Torchling bound must block Torchling when it attacks — not another attacker, and not when they can’t', who => {
    const [foe] = foesOf(who);
    const torchling = card('Torchling', foe), giant = card('Hill Giant', foe), bears = card('Grizzly Bears', who), wurm = card('Craw Wurm', who);
    const s = main1(foe, { [foe + 'Battlefield']: [torchling, giant], [foe + 'ManaPool']: pool({ R: 1 }), [who + 'Battlefield']: [bears, wurm] });
    expect(validate(s, foe, use(torchling, true, bears.instanceId)).ok).toBe(true);
    const bound = drain(act(s, foe, use(torchling, true, bears.instanceId)));
    expect([live(bound, bears.instanceId).mustBlockIdsThisTurn, lines(bound).includes('"Grizzly Bears" blocks "Torchling" this turn if able.'), fallback(bound)]).toEqual([[torchling.instanceId], true, false]);
    const combat = blockStep(foe, who, [], { ...bound, [foe + 'Battlefield']: bound[foe + 'Battlefield'].map(c => attacking(c, who)), currentPhase: 'declareBlockers', attackersDeclared: true, blocksDeclaredBy: {} });
    const [t, g, b] = [live(combat, torchling.instanceId), live(combat, giant.instanceId), live(combat, bears.instanceId)];
    expect(blockPlanProblem(combat, who, [])).toMatch(/required to block/);
    expect(blockPlanProblem(combat, who, [pair(b, g)])).toMatch(/required to block/);
    expect(blockPlanProblem(combat, who, [pair(b, t)])).toBeNull();
    expect(blocksOf(combat, who)).toContainEqual(['Grizzly Bears', 'Torchling']);
    // Tapped, the Bears can't block: nothing is required of them (CR 509.1c).
    const tapped = { ...combat, [who + 'Battlefield']: combat[who + 'Battlefield'].map(c => (c.instanceId === bears.instanceId ? { ...c, tapped: true } : c)) };
    expect(blockPlanProblem(tapped, who, [])).toBeNull();
    // Torchling staying home, there is nothing to block.
    const home = { ...combat, [foe + 'Battlefield']: combat[foe + 'Battlefield'].map(c => (c.instanceId === torchling.instanceId ? { ...c, attacking: false, attackingPlayer: undefined, tapped: false } : c)) };
    expect(blockPlanProblem(home, who, [])).toBeNull();
    // The turn over, the bind is gone.
    expect(live(clearCleanupEffects(bound), bears.instanceId).mustBlockIdsThisTurn ?? null).toBeNull();
  });

  it.each(ENGINE)('%s: the Hill Giant that Kozilek’s Pathfinder barred may block anything but the Pathfinder', who => {
    const [foe] = foesOf(who);
    const pathfinder = card("Kozilek's Pathfinder", foe), bears = card('Grizzly Bears', foe), giant = card('Hill Giant', who);
    const s = main1(foe, { [foe + 'Battlefield']: [pathfinder, bears], [foe + 'ManaPool']: pool({ C: 1 }), [who + 'Battlefield']: [giant], [who + 'Life']: 5 });
    const barred = drain(act(s, foe, use(pathfinder, false, giant.instanceId)));
    expect([live(barred, giant.instanceId).cantBlockIdsThisTurn, lines(barred).includes(`"Hill Giant" can't block "Kozilek's Pathfinder" this turn.`), fallback(barred)]).toEqual([[pathfinder.instanceId], true, false]);
    const combat = { ...barred, [foe + 'Battlefield']: barred[foe + 'Battlefield'].map(c => attacking(c, who)), currentPhase: 'declareBlockers', attackersDeclared: true, blocksDeclaredBy: {} };
    const [p, b, g] = [live(combat, pathfinder.instanceId), live(combat, bears.instanceId), live(combat, giant.instanceId)];
    expect([blockPairError(p, g, computeStatics(combat)), blockPairError(b, g, computeStatics(combat))]).toEqual([`"Hill Giant" can't block "Kozilek's Pathfinder" this turn.`, null]);
    expect(blockPlanProblem(combat, who, [pair(g, p)])).toMatch(/legally block/);
    // At 5 life it would chump the 5/5; it may only stop the Bears.
    expect(blocksOf(combat, who)).toEqual([['Hill Giant', 'Grizzly Bears']]);
    expect(live(clearCleanupEffects(barred), giant.instanceId).cantBlockIdsThisTurn ?? null).toBeNull();
  });

  it('Fearsome Temper gives the creature it enchants the ability, and "this creature" is that creature', () => {
    const giant = card('Hill Giant', 'ai'), bears = card('Grizzly Bears', 'ai2');
    const temper = card('Fearsome Temper', 'ai', { attachedTo: giant.instanceId });
    const s = main1('ai', { aiBattlefield: [giant, temper], aiManaPool: pool({ R: 1, C: 2 }), ai2Battlefield: [bears] });
    const granted = compileAbilities(live(s, giant.instanceId), computeStatics(s)).find(a => a.kind === 'activated');
    expect([power(s, giant.instanceId), granted?.effects]).toEqual([5, [expect.objectContaining({ kind: 'blockBind', target: 'creature', must: false })]]);
    const barred = drain(act(s, 'ai', { type: 'ACTIVATE_ABILITY', cardId: giant.instanceId, abilityId: granted.id, targetCardId: bears.instanceId }));
    expect([live(barred, bears.instanceId).cantBlockIdsThisTurn, lines(barred).includes(`"Grizzly Bears" can't block "Hill Giant" this turn.`), fallback(barred)]).toEqual([[giant.instanceId], true, false]);
  });

  it('the human binds an engine seat’s creature the same way; a source that left before the ability resolves binds nothing', () => {
    const torchling = card('Torchling', 'player'), bears = card('Grizzly Bears', 'ai2');
    const s = human(main1('player', { playerBattlefield: [torchling], ai2Battlefield: [bears] }), 'player');
    const muts = toMutations(bind(torchling, true), { controller: 'player', sourceCard: torchling, targetId: bears.instanceId, state: s });
    expect(muts).toEqual([{ type: 'BIND_BLOCK', cardId: bears.instanceId, attackerId: torchling.instanceId, attackerEnteredAt: torchling.enteredAt, attackerName: 'Torchling', must: true }]);
    const bound = applyMutations(s, muts, 'player', ctx);
    const combat = { ...bound, playerBattlefield: bound.playerBattlefield.map(c => attacking(c, 'ai2')), currentPhase: 'declareBlockers', attackersDeclared: true, blocksDeclaredBy: {} };
    expect(blocksOf(combat, 'ai2')).toEqual([['Grizzly Bears', 'Torchling']]);
    const gone = applyMutations({ ...s, playerBattlefield: [], playerGraveyard: [torchling] }, muts, 'player', ctx);
    expect([gone.ai2Battlefield[0].mustBlockIdsThisTurn ?? null, lines(gone).includes('"Torchling" has left the battlefield — "Grizzly Bears" is not bound.')]).toEqual([null, true]);
  });
});

describe("This creature can't attack or block alone (EDHREC cluster 535)", () => {
  it('reads which of the two it restricts, on a creature and on the token Toby makes; a condition on it is not read', () => {
    const line = name => card(name, 'ai').rulesText.split('\n').find(l => /alone/.test(l));
    expect([aloneRestrictionOf(line('Loyal Pegasus')), aloneRestrictionOf(line('Mogg Flunkies')), aloneRestrictionOf(line('Bonded Construct')), aloneRestrictionOf(line('Craven Hulk'))])
      .toEqual([{ attack: true, block: true }, { attack: true, block: true }, { attack: true, block: false }, { attack: false, block: true }]);
    for (const name of ['Loyal Pegasus', 'Mogg Flunkies', 'Bonded Construct', 'Craven Hulk'])
      expect([name, staticClauseServed(card(name, 'ai'), line(name)), compileAbilities(card(name, 'ai')).some(a => a.kind === 'static' && a.confidence === 'exact')]).toEqual([name, true, true]);
    expect([cantAttackAlone(card('Craven Hulk', 'ai')), cantBlockAlone(card('Craven Hulk', 'ai')), cantAttackAlone(card('Bonded Construct', 'ai')), cantBlockAlone(card('Bonded Construct', 'ai'))]).toEqual([false, true, true, false]);
    const beast = compileAbilities(card('Toby, Beastie Befriender', 'ai')).find(a => a.kind === 'triggered').effects[0];
    expect(beast).toMatchObject({ kind: 'token', subtype: 'Beast', power: 4, toughness: 4, rulesText: "This token can't attack or block alone." });
    expect(aloneRestrictionOf(beast.rulesText)).toEqual({ attack: true, block: true });
    expect([aloneRestrictionOf("Pipsqueak can't attack alone unless he has a +1/+1 counter on him."), aloneRestrictionOf('This creature can only attack alone.'),
      aloneRestrictionOf("Enchanted creature gets +3/+2 and can't attack alone.")]).toEqual([null, null, null]);
  });

  it.each(ENGINE)('%s: Mogg Flunkies stays home when nothing can attack with it, attacks beside a Grizzly Bears, and two of them attack together', who => {
    const [foe] = foesOf(who);
    const flunkies = card('Mogg Flunkies', who), bears = card('Grizzly Bears', who), sick = card('Hill Giant', who, { summoningSickness: true });
    const alone = attackStep(who, { [who + 'Battlefield']: [flunkies, sick] });
    expect(attacksOf(alone, who)).toEqual([]);
    const refused = declareAttackers(alone, who, [{ cardId: flunkies.instanceId, defender: foe }]);
    expect([names(refused.declared), refused.refused.map(r => r.reason)]).toEqual([[], ['"Mogg Flunkies" can\'t attack alone.']]);
    // A creature that can't be declared is no company (the Giant is summoning sick).
    const withSick = declareAttackers(alone, who, [{ cardId: flunkies.instanceId, defender: foe }, { cardId: sick.instanceId, defender: foe }]);
    expect([names(withSick.declared), withSick.refused.map(r => r.card.name).sort()]).toEqual([[], ['Hill Giant', 'Mogg Flunkies']]);
    const paired = attackStep(who, { [who + 'Battlefield']: [flunkies, bears] });
    expect(attacksOf(paired, who).map(a => a[0]).sort()).toEqual(['Grizzly Bears', 'Mogg Flunkies']);
    // Named first, it is still declared after its company.
    const both = declareAttackers(paired, who, [{ cardId: flunkies.instanceId, defender: foe }, { cardId: bears.instanceId, defender: foe }]);
    expect([names(both.declared), both.refused]).toEqual([['Grizzly Bears', 'Mogg Flunkies'], []]);
    const twins = attackStep(who, { [who + 'Battlefield']: [flunkies, card('Loyal Pegasus', who)] });
    expect(attacksOf(twins, who).map(a => a[0]).sort()).toEqual(['Loyal Pegasus', 'Mogg Flunkies']);
    const together = declareAttackers(twins, who, twins[who + 'Battlefield'].map(c => ({ cardId: c.instanceId, defender: foe })));
    expect([names(together.declared).sort(), together.refused]).toEqual([['Loyal Pegasus', 'Mogg Flunkies'], []]);
  });

  it.each(ENGINE)('%s at 5 life will not chump with Mogg Flunkies alone; with the Bears beside it both block, one attacker or two', who => {
    const [foe] = foesOf(who);
    const flunkies = card('Mogg Flunkies', who), bears = card('Grizzly Bears', who), wurm = card('Craw Wurm', foe), giant = card('Hill Giant', foe);
    const lone = blockStep(foe, who, [wurm], { [who + 'Battlefield']: [flunkies], [who + 'Life']: 5 });
    expect(blockPlanProblem(lone, who, [pair(flunkies, live(lone, wurm.instanceId))])).toBe('"Mogg Flunkies" can\'t block alone.');
    expect(blocksOf(lone, who)).toEqual([]);
    const beside = blockStep(foe, who, [wurm], { [who + 'Battlefield']: [flunkies, bears], [who + 'Life']: 5 });
    const w = live(beside, wurm.instanceId);
    expect([blockPlanProblem(beside, who, [pair(flunkies, w), pair(bears, w)]), blockPlanProblem(beside, who, [pair(bears, w)])]).toEqual([null, null]);
    // 0.101 — together they kill the Wurm, where the Bears alone only died to it.
    expect(blocksOf(beside, who).sort()).toEqual([['Grizzly Bears', 'Craw Wurm'], ['Mogg Flunkies', 'Craw Wurm']]);
    const two = blockStep(foe, who, [wurm, giant], { [who + 'Battlefield']: [flunkies, bears], [who + 'Life']: 5 });
    expect(blocksOf(two, who).map(b => b[0]).sort()).toEqual(['Grizzly Bears', 'Mogg Flunkies']);
    // Another defending player's blocker, already declared, is company (CR 506.5).
    const other = foesOf(who)[1];
    const elsewhere = { ...lone, [other + 'Battlefield']: [{ ...card('Grizzly Bears', other), blocking: 'someone' }] };
    expect(blockPlanProblem(elsewhere, who, [pair(flunkies, live(elsewhere, wurm.instanceId))])).toBeNull();
  });

  it('a requirement never forces the lone block: The Foretold Soldier goes unblocked by a lone Craven Hulk, and takes a second creature with it when there is one', () => {
    const soldier = card('The Foretold Soldier', 'ai'), giant = card('Hill Giant', 'ai'), hulk = card('Craven Hulk', 'player'), bears = card('Grizzly Bears', 'player');
    const lone = human(blockStep('ai', 'player', [soldier], { playerBattlefield: [hulk] }), 'player');
    expect([requiredBlockPlan(lone, 'player').assignments, blockPlanProblem(lone, 'player', [])]).toEqual([[], null]);
    expect(blockPlanProblem(lone, 'player', [pair(hulk, live(lone, soldier.instanceId))])).toBe('"Craven Hulk" can\'t block alone.');
    // The Soldier can't be blocked by more than one creature: the Bears block the Giant beside it.
    const two = human(blockStep('ai', 'player', [soldier, giant], { playerBattlefield: [hulk, bears] }), 'player');
    const [s1, g1] = [live(two, soldier.instanceId), live(two, giant.instanceId)];
    expect(blockPlanProblem(two, 'player', [])).toMatch(/^"The Foretold Soldier" must be blocked if able\./);
    expect([blockPlanProblem(two, 'player', [pair(bears, s1)]), blockPlanProblem(two, 'player', [pair(hulk, s1), pair(bears, g1)])]).toEqual([null, null]);
  });
});

describe('All creatures able to block target creature this turn do so (EDHREC cluster 535)', () => {
  const cast = (s, who, spell, targetCardId) => drain(act(s, who, { type: 'CAST_SPELL', cardId: spell.instanceId, targetCardId }));
  const combatOf = (s, foe, who) => ({ ...s, [foe + 'Battlefield']: s[foe + 'Battlefield'].map(c => (/Creature/.test(c.typeLine) && !/Land/.test(c.typeLine) ? attacking(c, who) : c)),
    activePlayer: foe, currentPhase: 'declareBlockers', attackersDeclared: true, blocksDeclaredBy: {} });

  it('reads a lure for the turn on the spell’s target, on "it" after a sentence that aimed, and on the ability’s own creature', () => {
    for (const name of ['Roar of Challenge', 'Alluring Scent']) {
      const spell = card(name, 'ai');
      expect([name, compiledSpellEffects(spell)[0].effects, compiledSpellTargetSpec(spell)?.hint]).toEqual([name, [expect.objectContaining({ kind: 'lure', target: 'creature' })], 'creature']);
    }
    expect(compiledSpellEffects(card('Roar of Challenge', 'ai'))[1].effects).toEqual([expect.objectContaining({ kind: 'conditional', condition: { kind: 'creaturePower', min: 4 },
      then: [expect.objectContaining({ kind: 'targetGrant', keywords: ['indestructible'] })] })]);
    expect(compiledSpellEffects(card('Declare Dominance', 'ai'))[0].effects.map(e => e.kind)).toEqual(['pump', 'lureIt']);
    expect(compileAbilities(card('Mortipede', 'ai')).find(a => a.kind === 'activated').effects).toEqual([expect.objectContaining({ kind: 'selfUnblockable', on: 'this creature', flag: 'lureThisTurn' })]);
    const quarry = card('Noble Quarry', 'ai');
    expect(staticClauseServed(quarry, quarry.rulesText.split('\n').find(l => /able to block/.test(l)))).toBe(true);
    // The lure folded into one sentence with a pump (Revenge of the Hunted) stays unread.
    expect(compiledSpellEffects(card('Revenge of the Hunted', 'ai'))).toEqual([]);
  });

  it.each(ENGINE)('%s: Alluring Scent on an opponent’s Hill Giant makes every creature of %s that can block it do so, this turn only', who => {
    const [foe] = foesOf(who);
    const scent = card('Alluring Scent', foe), giant = card('Hill Giant', foe), wurm = card('Craw Wurm', foe);
    const bears = card('Grizzly Bears', who), elite = card('Elite Vanguard', who), napping = card('Craw Wurm', who, { tapped: true });
    const s = main1(foe, { [foe + 'Hand']: [scent], [foe + 'Battlefield']: [giant, wurm, ...lands(foe, 'Forest', 3)], [who + 'Battlefield']: [bears, elite, napping] });
    const done = cast(s, foe, scent, giant.instanceId);
    expect([live(done, giant.instanceId).lureThisTurn, lureCount(done, live(done, giant.instanceId), computeStatics(done)), names(done[foe + 'Graveyard']), fallback(done)]).toEqual([true, 1, ['Alluring Scent'], false]);
    const combat = combatOf(done, foe, who);
    const [g, w] = [live(combat, giant.instanceId), live(combat, wurm.instanceId)];
    expect(blockPlanProblem(combat, who, [])).toMatch(/required to block/);
    expect(blockPlanProblem(combat, who, [pair(bears, g), pair(elite, w)])).toMatch(/required to block/);
    expect(blockPlanProblem(combat, who, [pair(bears, g), pair(elite, g)])).toBeNull();
    // The seat's own declaration: both able creatures on the Giant, the tapped Wurm on nothing.
    expect(blocksOf(combat, who).sort()).toEqual([['Elite Vanguard', 'Hill Giant'], ['Grizzly Bears', 'Hill Giant']]);
    expect(live(clearCleanupEffects(done), giant.instanceId).lureThisTurn ?? null).toBeNull();
  });

  it.each(ENGINE)('%s casts Roar of Challenge on its own creature: with a 6/4 beside it the target is indestructible too, without one it is only a lure', who => {
    const roar = card('Roar of Challenge', who), bears = card('Grizzly Bears', who), wurm = card('Craw Wurm', who);
    const fierce = cast(main1(who, { [who + 'Hand']: [roar], [who + 'Battlefield']: [bears, wurm, ...lands(who, 'Forest', 3)] }), who, roar, bears.instanceId);
    expect([live(fierce, bears.instanceId).lureThisTurn, hasKeywordWithStatics(live(fierce, bears.instanceId), 'indestructible', computeStatics(fierce)), fallback(fierce)]).toEqual([true, true, false]);
    const meek = cast(main1(who, { [who + 'Hand']: [roar], [who + 'Battlefield']: [bears, ...lands(who, 'Forest', 3)] }), who, roar, bears.instanceId);
    expect([live(meek, bears.instanceId).lureThisTurn, hasKeywordWithStatics(live(meek, bears.instanceId), 'indestructible', computeStatics(meek)), fallback(meek)]).toEqual([true, false, false]);
  });

  it('the human is held to a lure with the reason; Declare Dominance lures its own target, Mortipede itself, Noble Quarry itself or the creature it is bestowed on', () => {
    const dominance = card('Declare Dominance', 'ai2'), giant = card('Hill Giant', 'ai2'), bears = card('Grizzly Bears', 'player'), elite = card('Elite Vanguard', 'player');
    const s = human(main1('ai2', { ai2Hand: [dominance], ai2Battlefield: [giant, ...lands('ai2', 'Forest', 5)], playerBattlefield: [bears, elite] }), 'player');
    const done = cast(s, 'ai2', dominance, giant.instanceId);
    expect([power(done, giant.instanceId), live(done, giant.instanceId).lureThisTurn]).toEqual([6, true]);
    const combat = combatOf(done, 'ai2', 'player'), g = live(combat, giant.instanceId);
    expect(blockPlanProblem(combat, 'player', [pair(bears, g)])).toBe('More creatures are required to block if able. Assign blocks that satisfy as many blocking requirements as possible.');
    expect(blockPlanProblem(combat, 'player', [pair(bears, g), pair(elite, g)])).toBeNull();
    const mortipede = card('Mortipede', 'ai3');
    const lured = drain(act(main1('ai3', { ai3Battlefield: [mortipede, ...lands('ai3', 'Forest', 3)] }), 'ai3', activation(mortipede)));
    expect([live(lured, mortipede.instanceId).lureThisTurn, lureCount(lured, live(lured, mortipede.instanceId), computeStatics(lured))]).toEqual([true, 1]);
    const quarry = card('Noble Quarry', 'ai'), host = card('Grizzly Bears', 'ai');
    const own = main1('ai', { aiBattlefield: [quarry, host] });
    const worn = main1('ai', { aiBattlefield: [{ ...quarry, typeLine: 'Enchantment — Aura', attachedTo: host.instanceId }, host] });
    expect([lureCount(own, quarry, computeStatics(own)), lureCount(own, host, computeStatics(own)), lureCount(worn, host, computeStatics(worn))]).toEqual([1, 0, 1]);
  });
});

describe("This creature can't block creatures with power 2 or greater (EDHREC cluster 535)", () => {
  it('reads the bound on what the creature may block — at least, at most, or over its own power — and Sidar Kondo’s on his opponents’ creatures', () => {
    const line = name => card(name, 'ai').rulesText.split('\n').find(l => /can't block creatures with power/.test(l));
    expect(blockPowerRestriction(line('Zurgo Bellstriker'), 'Zurgo Bellstriker')).toEqual({ min: 2 });
    expect(blockPowerRestriction(line('Goblin Mutant'), 'Goblin Mutant')).toEqual({ min: 3 });
    expect(blockPowerRestriction(line('Sunweb'), 'Sunweb')).toEqual({ max: 2 });
    expect(blockPowerRestriction(line('Spitfire Handler'), 'Spitfire Handler')).toEqual({ overOwn: true });
    expect(opponentsBlockPowerLock(line('Sidar Kondo of Jamuraa'))).toEqual({ max: 2 });
    for (const name of ['Zurgo Bellstriker', 'Goblin Mutant', 'Sunweb', 'Spitfire Handler', 'Sidar Kondo of Jamuraa']) {
      const c = card(name, 'ai');
      expect([name, combatRestrictionClauseServed({ ...c, rulesText: line(name) }), staticClauseServed(c, line(name))]).toEqual([name, true, true]);
    }
    // A way to pay past it (Hipparion) and another card's name are not this rule.
    expect([blockPowerRestriction(line('Hipparion'), 'Hipparion'), blockPowerRestriction("Zurgo can't block creatures with power 2 or greater.", 'Grizzly Bears'),
      opponentsBlockPowerLock("Creatures your opponents control can't block creatures with power 2 or less.")]).toEqual([null, null, null]);
  });

  it.each(ENGINE)('%s: Zurgo may block an Elite Vanguard pumped no further than 1 power, never a 2-power creature; Sunweb stops the Hill Giant and lets the Vanguard through', who => {
    const [foe] = foesOf(who);
    const zurgo = card('Zurgo Bellstriker', who), sunweb = card('Sunweb', who), bears = card('Grizzly Bears', foe), giant = card('Hill Giant', foe), ace = card('Fencing Ace', foe);
    const s = blockStep(foe, who, [bears, giant, ace], { [who + 'Battlefield']: [zurgo, sunweb], [who + 'Life']: 5 });
    const map = computeStatics(s), [b, g, a] = [bears, giant, ace].map(c => live(s, c.instanceId));
    expect([blockPairError(b, zurgo, map), blockPairError(g, zurgo, map), blockPairError(a, zurgo, map)])
      .toEqual(['"Zurgo Bellstriker" can\'t block creatures with power 2 or greater — "Grizzly Bears" has 2.', '"Zurgo Bellstriker" can\'t block creatures with power 2 or greater — "Hill Giant" has 3.', null]);
    expect([blockPairError(b, sunweb, map), blockPairError(g, sunweb, map), blockPairError(a, sunweb, map)])
      .toEqual(['"Sunweb" can\'t block creatures with power 2 or less — "Grizzly Bears" has 2.', null, '"Sunweb" can\'t block creatures with power 2 or less — "Fencing Ace" has 1.']);
    expect(blockPlanProblem(s, who, [pair(zurgo, b)])).toMatch(/legally block/);
    // The seat's own blocks keep to them: Zurgo on the Ace, Sunweb on the Giant.
    expect(blocksOf(s, who).sort()).toEqual([['Sunweb', 'Hill Giant'], ['Zurgo Bellstriker', 'Fencing Ace']]);
    // Power as it is now: a +1/+1 counter on the Ace puts it out of Zurgo's reach and still under Sunweb's bound.
    const grown = { ...s, [foe + 'Battlefield']: s[foe + 'Battlefield'].map(c => (c.instanceId === ace.instanceId ? { ...c, counters: { '+1/+1': 1 } } : c)) };
    expect([!!blockPairError(live(grown, ace.instanceId), zurgo, computeStatics(grown)), !!blockPairError(live(grown, ace.instanceId), sunweb, computeStatics(grown))]).toEqual([true, true]);
  });

  it('Sidar Kondo keeps his opponents’ ground creatures off 2-power attackers — anyone’s — while fliers, reach and his own creatures block as usual; the human is told why', () => {
    const sidar = card('Sidar Kondo of Jamuraa', 'ai'), bears = card('Grizzly Bears', 'ai'), giant = card('Hill Giant', 'ai');
    const wurm = card('Craw Wurm', 'player'), dragon = card('Shivan Dragon', 'player'), engulfer = card('Skyscythe Engulfer', 'player');
    const s = human(blockStep('ai', 'player', [bears, giant], { aiBattlefield: [sidar], playerBattlefield: [wurm, dragon, engulfer], ai2Battlefield: [card('Elite Vanguard', 'ai2')] }), 'player');
    const map = computeStatics(s), [b, g] = [live(s, bears.instanceId), live(s, giant.instanceId)];
    expect([map.get(wurm.instanceId)?.cantBlockPowerAtMost, map.get(dragon.instanceId)?.cantBlockPowerAtMost ?? null, map.get(engulfer.instanceId)?.cantBlockPowerAtMost ?? null, map.get(sidar.instanceId)?.cantBlockPowerAtMost ?? null])
      .toEqual([2, null, null, null]);
    expect(blockDeclarationError(b, wurm, { sideCreatures: s.playerBattlefield, staticsMap: map, defendingField: s.playerBattlefield }))
      .toBe('"Craw Wurm" can\'t block creatures with power 2 or less ("Sidar Kondo of Jamuraa") — "Grizzly Bears" has 2.');
    expect([blockPairError(g, wurm, map), blockPairError(b, dragon, map), blockPairError(b, engulfer, map)]).toEqual([null, null, null]);
    // Another opponent's 2-power attacker is covered too; Sidar's own side is not locked.
    expect([!!blockPairError(s.ai2Battlefield[0], wurm, map), blockPairError(s.ai2Battlefield[0], sidar, map)]).toEqual([true, null]);
    // Spitfire Handler blocks only what its own power covers.
    const handler = card('Spitfire Handler', 'player');
    expect([!!blockPairError(b, handler, null), blockPairError(card('Fencing Ace', 'ai'), handler, null), blockPairError(b, { ...handler, tempPower: 1 }, null)]).toEqual([true, null, null]);
    // Checked as blocks are declared, never again at damage.
    expect(blockPairError(b, wurm, map, { atDamage: true })).toBeNull();
  });
});
