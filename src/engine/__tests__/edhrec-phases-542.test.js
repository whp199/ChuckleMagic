// EDHREC cluster 542 — extra phases and steps, ended turns and untap rules.
// "There is an additional beginning phase after this phase" (Sphinx of the
// Second Sun, Shadow of the Second Sun: untap, upkeep and draw again, CR
// 501.1) and "that player gets an additional upkeep step after this step"
// (Paradox Haze) are grants the turn takes as the phase or step they follow
// ends, the most recently created first (CR 500.8, 500.9); the steps they add
// are counted, which re-keys the step trigger latch. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-phases-542.json';
import { fourSeatState, SEATS, human, spellItem } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { computeStatics, staticClauseServed } from '../statics';
import { applyAiAction } from '../aiExecutor';
import { answerResolutionChoice } from '../resolutionChoices';
import { viewFor, fromView, swapAction } from '../mirror';
import { generateDummyActions } from '../../services/dummyAi';
import { validateAiAction } from '../../services/aiValidation';
import { applyMutations, beginPhaseTriggers, fireUpkeepEndTriggers } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { phaseTriggerKey, phaseTriggerEventFor, stepsAhead, additionalPhaseOf, isFirstUpkeep } from '../phases';
import { advancePhaseWithDraws } from '../drawResolution';
import { runCleanupStep } from '../cleanupStep';
import { toScenario, loadScenario } from '../../services/scenario';
import { swapSeats } from '../mirror';
import { canActivateLoyalty } from '../planeswalkers';
import { untapLimitOf, untapLimitsInForce } from '../untapLimits';
import { progressPhase } from '../../services/gameEngine';
import { declareAttackers, canAttackSeat } from '../attackers';
import { printedCastTimingProblem } from '../castingTiming';
import { emitEvent } from '../events';
import { canDeclareAttacker } from '../../services/rules';
import { runStateBasedActions } from '../sba';
import { DEFAULT_STOPS, stepStopPending } from '../stops';
import { stepArmedOn, stepStillArmed } from '../../services/tableSeats';

let seq = 0;
const card = (name, owner, extra = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], instanceId: `${owner}_ph_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
const cards = (list, who, extra = {}) => list.map(n => card(n, who, extra));
const ENGINE = SEATS.filter(s => s !== 'player');
const names = list => (list || []).map(c => c.name);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
// Leave the step in progress as the table's funnel does: its triggers fire as
// it begins and resolve, the draw step's as it ends, and the end step is
// followed by cleanup.
const leave = s => {
  let n = drain(beginPhaseTriggers(s));
  const event = phaseTriggerEventFor(n.currentPhase);
  if (event && n.phaseTriggersFiredFor !== phaseTriggerKey(n)) n = drain({ ...fireUpkeepEndTriggers(n, event, n.activePlayer).state, phaseTriggersFiredFor: phaseTriggerKey(n) });
  return event === 'endStep' && !(n.extraEndSteps || 0) ? runCleanupStep(n) : advancePhaseWithDraws(n);
};
const walk = (s, count) => { const steps = []; let n = s; for (let i = 0; i < count; i++) { n = leave(n); steps.push(n.currentPhase); } return { steps, state: n }; };
const COMBAT = ['beginCombat', 'declareAttackers', 'declareBlockers', 'combatDamage', 'endCombat'];
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  [who + 'Library']: cards(['Forest', 'Island', 'Mountain', 'Opt', 'Divination', 'Counterspell'], who), ...over });
const lines = (s, re) => s.logHistory.filter(l => re.test(l));
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const legal = (s, who, action) => validateAiAction(viewFor(s, who), swapAction(action, who, 'ai')).ok;
const foeOf = who => SEATS.find(s => s !== who);
const loyalty = c => c.counters?.loyalty ?? null;

describe('Sphinx of the Second Sun (EDHREC cluster 542)', () => {
  const sphinx = (who, over = {}) => {
    const lands = cards(['Forest', 'Island'], who, { tapped: true });
    const s = table(who, { [who + 'Battlefield']: [card('Sphinx of the Second Sun', who), ...lands, card('Phyrexian Arena', who), card('Grizzly Bears', who, { tapped: true, summoningSickness: true })], ...over });
    return { s, lands };
  };

  it('reads the trigger of each of your postcombat main phases and the additional beginning phase', () => {
    const trigger = compileAbilities(card('Sphinx of the Second Sun', 'ai')).find(a => a.kind === 'triggered');
    expect(trigger).toMatchObject({ confidence: 'parsed', trigger: 'At the beginning of each of your postcombat main phases', effects: [{ kind: 'extraPhase', phase: 'beginning' }] });
  });

  it.each(ENGINE)('%s: after the postcombat main phase come untap, upkeep and draw again, then the end step — permanents untap, the upkeep trigger fires again and a second card is drawn, but the turn is not a new one', who => {
    const { s } = sphinx(who, { currentPhase: 'endCombat', [who + 'Hand']: [] });
    const main2 = leave(s);
    expect([main2.currentPhase, main2.extraPhases ?? null]).toEqual(['main2', null]);
    const granted = drain(beginPhaseTriggers(main2));
    expect(granted.extraPhases).toEqual([{ phase: 'beginning', after: 'main2', source: 'Sphinx of the Second Sun', controller: who }]);
    expect(stepsAhead(granted)).toEqual(['untap', 'upkeep', 'draw', 'end']);
    const untap = leave(granted);
    expect([untap.currentPhase, untap.beginningOrdinal, additionalPhaseOf(untap), untap.phaseQueue, untap.extraPhases ?? null]).toEqual(['untap', 2, 'beginning', ['upkeep', 'draw', 'end'], null]);
    expect(untap[who + 'Battlefield'].map(c => [c.name, !!c.tapped, !!c.summoningSickness])).toEqual([['Sphinx of the Second Sun', false, false], ['Forest', false, false], ['Island', false, false], ['Phyrexian Arena', false, false], ['Grizzly Bears', false, true]]);
    expect(untap.activePlayer).toBe(who);
    const upkeep = leave(untap);
    expect([upkeep.currentPhase, upkeep.upkeepOrdinal, isFirstUpkeep(upkeep), additionalPhaseOf(upkeep)]).toEqual(['upkeep', 2, false, 'beginning']);
    const draw = leave(upkeep);
    // Phyrexian Arena drew one in the additional upkeep, the draw step one more.
    expect([draw.currentPhase, names(draw[who + 'Hand']), draw[who + 'Life']]).toEqual(['draw', ['Forest', 'Island'], 39]);
    const end = leave(draw);
    expect([end.currentPhase, end.phaseQueue, additionalPhaseOf(end)]).toEqual(['end', [], null]);
    const next = leave(end);
    expect([next.currentPhase, next.activePlayer !== who, next.beginningOrdinal ?? null, next.upkeepOrdinal ?? null, next.extraPhases ?? null]).toEqual(['untap', true, null, null, null]);
    expect(lines(next, /Additional beginning phase|\(additional\)/)).toEqual(['--- Additional beginning phase ---', expect.stringMatching(/entering UNTAP Phase \(additional\)\.$/)]);
  });

  it('the most recently created phase comes first (CR 500.8): a combat granted after the trigger precedes the beginning phase, one granted before it follows, and each later postcombat main phase triggers again', () => {
    const { s } = sphinx('ai2', { currentPhase: 'main2' });
    const granted = drain(beginPhaseTriggers(s));
    const later = applyMutations(granted, [{ type: 'ADD_COMBAT_PHASE', after: 'mainPhase', main: true, sourceName: 'Aggravated Assault', controller: 'ai2' }], 'ai2');
    expect(stepsAhead(later)).toEqual([...COMBAT, 'main2', 'untap', 'upkeep', 'draw', 'end']);
    // The additional main phase is a postcombat main phase too: the Sphinx triggers in it, and its phase comes before the first one's.
    const second = drain(beginPhaseTriggers(walk(later, 6).state));
    expect([second.currentPhase, second.combatOrdinal, second.extraPhases.length, stepsAhead(second)]).toEqual(['main2', 1, 1, ['untap', 'upkeep', 'draw', 'untap', 'upkeep', 'draw', 'end']]);
    const { steps, state } = walk(second, 8);
    expect([steps, state.activePlayer, state.beginningOrdinal ?? null]).toEqual([['untap', 'upkeep', 'draw', 'untap', 'upkeep', 'draw', 'end', 'untap'], 'ai3', null]);
    // World at War's combat was granted first, in the first main phase: it comes after the Sphinx's beginning phase.
    const war = applyMutations({ ...s, currentPhase: 'main1' }, [{ type: 'ADD_COMBAT_PHASE', after: 'secondMain', main: true, sourceName: 'World at War', controller: 'ai2' }], 'ai2');
    const both = drain(beginPhaseTriggers({ ...war, currentPhase: 'main2' }));
    expect(both.extraPhases).toMatchObject([{ phase: 'beginning', after: 'main2', olderCombats: 1 }]);
    expect(stepsAhead(both)).toEqual(['untap', 'upkeep', 'draw', ...COMBAT, 'main2', 'end']);
    expect(walk(both, 9).steps).toEqual(['untap', 'upkeep', 'draw', ...COMBAT, 'main2']);
  });

  it('a save taken inside the additional beginning phase restores it, and the seats read it the same from every chair', async () => {
    const { s } = sphinx('ai2', { currentPhase: 'main2' });
    const granted = drain(beginPhaseTriggers(s));
    const upkeep = walk(granted, 2).state;
    const saved = JSON.parse(JSON.stringify(upkeep));
    expect([saved.currentPhase, saved.beginningOrdinal, saved.upkeepOrdinal, saved.phaseQueue]).toEqual(['upkeep', 2, 2, ['draw', 'end']]);
    expect([phaseTriggerKey(saved), phaseTriggerKey(saved) === phaseTriggerKey(upkeep), walk(saved, 3).steps]).toEqual(['5:ai2:upkeep:b2:u2', true, ['draw', 'end', 'untap']]);
    const reload = async st => (await loadScenario(JSON.parse(JSON.stringify(toScenario(st, { mode: 'capture' }))))).state;
    const loaded = await reload(upkeep);
    expect([loaded.currentPhase, loaded.beginningOrdinal, loaded.upkeepOrdinal, loaded.phaseQueue, additionalPhaseOf(loaded)]).toEqual(['upkeep', 2, 2, ['draw', 'end'], 'beginning']);
    const waiting = await reload(granted);
    expect([waiting.extraPhases, stepsAhead(waiting)]).toEqual([granted.extraPhases, ['untap', 'upkeep', 'draw', 'end']]);
    expect(swapSeats(granted, 'ai2', 'player').extraPhases).toEqual([{ phase: 'beginning', after: 'main2', source: 'Sphinx of the Second Sun', controller: 'player' }]);
  });

  it('the human in the additional upkeep: the step is a new one for the trigger latch and for a stop, and the ribbon is told which chips are still ahead', () => {
    const { s } = sphinx('player', { currentPhase: 'main2' });
    const base = human(s, 'player');
    const first = phaseTriggerKey({ ...base, currentPhase: 'upkeep' });
    const upkeep = walk(drain(beginPhaseTriggers(base)), 2).state;
    expect([upkeep.currentPhase, upkeep.priorityPlayer, phaseTriggerKey(upkeep) === first, additionalPhaseOf(upkeep)]).toEqual(['upkeep', 'player', false, 'beginning']);
    const holding = { ...upkeep, playerHand: [card('Opt', 'player')], playerManaPool: { W: 0, U: 1, B: 0, R: 0, G: 0, C: 0 } };
    const upkeepStop = { ...DEFAULT_STOPS, steps: { ...DEFAULT_STOPS.steps, upkeep: true } };
    expect([stepStopPending(holding, 'player', upkeepStop), stepStopPending(holding, 'player', DEFAULT_STOPS)]).toEqual([true, false]);
    expect([stepsAhead(upkeep), stepsAhead({ ...base, currentPhase: 'main1' })]).toEqual([['draw', 'end'], [...COMBAT, 'main2', 'end']]);
    // The timers that end a step are armed on the step they were set in, the additional one included.
    expect([stepStillArmed(upkeep, stepArmedOn({ ...base, currentPhase: 'upkeep' })), stepStillArmed(upkeep, stepArmedOn(upkeep))]).toEqual([false, true]);
  });

  it('refusals and limits: outside a main or combat phase there is no phase to follow, a skipped draw step gives way to the end step, and a turn holds at most eight', () => {
    const { s } = sphinx('ai2', { currentPhase: 'upkeep' });
    const add = (st, n = 1) => applyMutations(st, Array.from({ length: n }, () => ({ type: 'ADD_PHASE', phase: 'beginning', sourceName: 'Test', controller: 'ai2' })), 'ai2');
    const refused = add(s);
    expect([refused.extraPhases ?? null, refused.logHistory.at(-1)]).toEqual([null, '[Turn] "Test": no additional beginning phase — this is not a main or combat phase.']);
    const capped = add({ ...s, currentPhase: 'main2' }, 9);
    expect([capped.extraPhases.length, capped.logHistory.at(-1)]).toEqual([8, '[Turn] "Test": no further additional beginning phase this turn (the table\'s limit).']);
    // Combat is a phase too: granted in it, the beginning phase follows the end of combat step.
    expect(stepsAhead(add({ ...s, currentPhase: 'declareBlockers' }))).toEqual(['combatDamage', 'endCombat', 'untap', 'upkeep', 'draw', 'main2', 'end']);
  });
});

describe('Ichormoon Gauntlet (EDHREC cluster 542)', () => {
  const gauntlet = (who, loyaltyCount = 5, over = {}) => {
    const walker = card('Jace Beleren', who, { counters: { loyalty: loyaltyCount } });
    const bears = card('Grizzly Bears', who, { counters: { '+1/+1': 1 } });
    const source = card('Ichormoon Gauntlet', who);
    const s = table(who, { [who + 'Battlefield']: [source, walker, bears], ...over });
    return { s, walker, bears, source };
  };
  const grantedOf = (s, c) => compileAbilities(c, computeStatics(s)).filter(a => a.activationGrant);
  const use = (s, walker, amount) => ({ type: 'ACTIVATE_ABILITY', cardId: walker.instanceId, abilityId: grantedOf(s, walker).find(a => a.costs[0].amount === amount).id });
  const perm = (s, who, c) => s[who + 'Battlefield'].find(x => x.instanceId === c.instanceId);

  it('gives each planeswalker its controller controls the two loyalty abilities, read whole, and no other permanent any', () => {
    const { s, walker, bears, source } = gauntlet('ai');
    const theirs = card('Chandra, Torch of Defiance', 'ai2', { counters: { loyalty: 4 } });
    const board = { ...s, ai2Battlefield: [theirs] };
    expect(staticClauseServed(source, source.rulesText.split('\n')[0])).toBe(true);
    expect(grantedOf(board, walker)).toMatchObject([
      { kind: 'loyalty', timing: 'sorcery', confidence: 'parsed', costs: [{ kind: 'loyalty', amount: 0 }], effects: [{ kind: 'proliferate' }], activationGrant: { kind: 'classLoyalty', sourceName: 'Ichormoon Gauntlet' } },
      { kind: 'loyalty', timing: 'sorcery', confidence: 'parsed', costs: [{ kind: 'loyalty', amount: -12 }], effects: [{ kind: 'extraTurn', who: 'you', count: 1 }] }]);
    expect([grantedOf(board, bears), grantedOf(board, theirs), grantedOf(board, source)]).toEqual([[], [], []]);
    // The walker keeps its own three beside them; without the Gauntlet the two are gone.
    expect(compileAbilities(walker, computeStatics(board)).filter(a => a.kind === 'loyalty')).toHaveLength(5);
    expect(grantedOf({ ...board, aiBattlefield: [walker, bears] }, walker)).toEqual([]);
    // A quote that is not a loyalty ability is not read as one.
    expect(staticClauseServed(source, 'Planeswalkers you control have "{T}: Draw a card."')).toBe(false);
  });

  it.each(ENGINE)('%s: [0] proliferates — its walker and its countered creature each gain a counter — and it is the walker\'s one loyalty activation of the turn', who => {
    const { s, walker, bears } = gauntlet(who);
    const done = drain(act(s, who, use(s, walker, 0)));
    expect([loyalty(perm(done, who, walker)), perm(done, who, bears).counters, perm(done, who, walker).loyaltyActivatedThisTurn, done.stack.length]).toEqual([6, { '+1/+1': 2 }, true, 0]);
    expect([canActivateLoyalty(perm(done, who, walker)).ok, legal(done, who, use(done, walker, 0)), legal(s, who, use(s, walker, 0))]).toEqual([false, false, true]);
    // Not at instant speed, and never on another player's turn.
    expect([legal({ ...s, currentPhase: 'upkeep' }, who, use(s, walker, 0)), legal({ ...s, activePlayer: foeOf(who), priorityPlayer: who }, who, use(s, walker, 0))]).toEqual([false, false]);
  });

  it.each(ENGINE)('%s: [−12] needs twelve loyalty; paid, the walker takes an extra turn after this one', who => {
    const short = gauntlet(who, 11);
    expect(legal(short.s, who, use(short.s, short.walker, -12))).toBe(false);
    const { s, walker } = gauntlet(who, 13);
    const done = drain(act(s, who, use(s, walker, -12)));
    expect([loyalty(perm(done, who, walker)), done.extraTurns]).toMatchObject([1, [{ seat: who, source: 'Jace Beleren' }]]);
    const exact = gauntlet(who, 12);
    const spent = drain(act(exact.s, who, use(exact.s, exact.walker, -12)));
    expect([names(spent[who + 'Battlefield']), names(spent[who + 'Graveyard']), spent.extraTurns.length]).toEqual([['Ichormoon Gauntlet', 'Grizzly Bears'], ['Jace Beleren'], 1]);
  });

  it('the human chooses what to proliferate, and may choose nothing', () => {
    const { s, walker, bears } = gauntlet('player');
    const asked = drain(act(human(s, 'player'), 'player', use(s, walker, 0)));
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'proliferate', who: 'player', min: 0, max: 2, sourceCardName: 'Jace Beleren' });
    expect([names(asked.pendingResolutionChoice.cards), loyalty(perm(asked, 'player', walker)), perm(asked, 'player', bears).counters]).toEqual([['Jace Beleren', 'Grizzly Bears'], 5, { '+1/+1': 1 }]);
    const one = answerResolutionChoice(asked, [bears.instanceId], {});
    expect([loyalty(perm(one, 'player', walker)), perm(one, 'player', bears).counters, one.pendingResolutionChoice ?? null, one.stack.length]).toEqual([5, { '+1/+1': 2 }, null, 0]);
    const none = answerResolutionChoice(asked, [], {});
    expect([loyalty(perm(none, 'player', walker)), perm(none, 'player', bears).counters, perm(none, 'player', walker).loyaltyActivatedThisTurn]).toEqual([5, { '+1/+1': 1 }, true]);
  });

  it('the practice seat takes the extra turn once the walker survives it, and the free proliferate only when its own abilities offer nothing', () => {
    const picks = s => (generateDummyActions(s).actions || []).filter(a => a.type === 'ACTIVATE_ABILITY');
    const rich = gauntlet('ai', 13);
    expect(picks(rich.s)).toMatchObject([use(rich.s, rich.walker, -12)]);
    const poor = gauntlet('ai', 5);
    const own = picks(poor.s);
    expect(own).toHaveLength(1);
    expect(grantedOf(poor.s, poor.walker).map(a => a.id)).not.toContain(own[0].abilityId);
  });
});

describe('Sundial of the Infinite (EDHREC cluster 542)', () => {
  const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
  const activated = c => compileAbilities(c).find(a => a.kind === 'activated');
  const sundial = (who, over = {}) => {
    const foe = foeOf(who), dial = card('Sundial of the Infinite', who);
    const pumped = card('Grizzly Bears', who, { tempPower: 3, tempToughness: 3, damageMarked: 2 });
    const sneaked = card('Craw Wurm', who, { atNextEndStep: 'sacrifice', attacking: true, attackingPlayer: foe, tapped: true });
    const blocker = card('Hill Giant', foe, { blocking: sneaked.instanceId });
    const bolt = card('Lightning Bolt', foe);
    const s = table(who, { [who + 'Battlefield']: [dial, pumped, sneaked], [foe + 'Battlefield']: [blocker], [who + 'ManaPool']: pool({ C: 1 }),
      [who + 'Hand']: cards(['Forest', 'Forest', 'Island', 'Island', 'Mountain', 'Mountain', 'Opt', 'Divination', 'Counterspell'], who),
      stack: [spellItem(bolt, foe, { targetCardId: who })], ...over });
    return { s, dial, pumped, sneaked, blocker, bolt, foe, end: { type: 'ACTIVATE_ABILITY', cardId: dial.instanceId, abilityId: activated(dial).id } };
  };
  const next = who => SEATS[(SEATS.indexOf(who) + 1) % SEATS.length];

  it('reads the activated ability: {1}, {T}, only during your turn, ending the turn', () => {
    expect(activated(card('Sundial of the Infinite', 'ai'))).toMatchObject({ confidence: 'parsed', activationTurn: 'own', effects: [{ kind: 'endTurn' }], costs: [{ kind: 'mana' }, { kind: 'tap' }] });
  });

  it.each(ENGINE)('%s: the stack is exiled, combat is cleared, the turn skips to cleanup — it discards to seven, damage and the pump wear off, the creature owed to the end step stays — and the next turn begins', who => {
    const { s, pumped, sneaked, blocker, foe, end } = sundial(who, { currentPhase: 'declareBlockers', attackersDeclared: true, blocksDeclared: true, phaseQueue: ['combatDamage', 'endCombat', 'untap', 'upkeep', 'draw', 'main2', 'end'],
      extraCombats: [{ after: 'main2', main: false, untapAtCombat: null, source: 'Test', controller: who }], extraEndSteps: 1 });
    const done = drain(act(s, who, end));
    expect([done.currentPhase, done.activePlayer, done.stack, done.phaseQueue, done.extraCombats, done.extraEndSteps]).toEqual(['untap', next(who), [], [], [], 0]);
    expect([names(done[foe + 'Exile']), names(done[foe + 'Graveyard']), done[who + 'Life'], done[who + 'Hand'].length, done[who + 'Graveyard'].length]).toEqual([['Lightning Bolt'], [], 40, 7, 2]);
    const field = Object.fromEntries(done[who + 'Battlefield'].map(c => [c.instanceId, c]));
    expect([field[pumped.instanceId].tempPower ?? null, field[pumped.instanceId].damageMarked ?? null]).toEqual([null, null]);
    expect([field[sneaked.instanceId].atNextEndStep, !!field[sneaked.instanceId].attacking, field[sneaked.instanceId].attackingPlayer ?? null]).toEqual(['sacrifice', false, null]);
    expect(done[foe + 'Battlefield'].find(c => c.instanceId === blocker.instanceId).blocking ?? null).toBeNull();
    expect(lines(done, /ends the turn|begins cleanup|END Phase/)).toEqual(['[Turn] "Sundial of the Infinite" ends the turn — "Lightning Bolt" is exiled from the stack.', expect.stringMatching(/begins cleanup and must discard 2 card\(s\)\.$/)]);
  });

  it.each(ENGINE)('%s: only during its own turn; and the extra turn that would lose the game at its end step ends without it', who => {
    const { s, end, foe } = sundial(who);
    expect([legal(s, who, end), legal({ ...s, activePlayer: foe, priorityPlayer: who }, who, end)]).toEqual([true, false]);
    // Unpaid, nothing is activated.
    const unpaid = act({ ...s, [who + 'ManaPool']: pool() }, who, end);
    expect([unpaid.stack.length, unpaid.currentPhase]).toEqual([1, 'main1']);
    const fortune = { ...s, stack: [], currentPhase: 'main2', currentExtraTurn: { id: 'xt_1', seat: who, by: who, source: 'Final Fortune', slot: 21, slotSeat: who, index: 1, loseAtEndStep: true, loser: who } };
    const done = drain(act(fortune, who, end));
    expect([done.currentPhase, done.activePlayer, done.currentExtraTurn ?? null, done.gameOver ?? null, done.eliminated ?? null, done[who + 'Life']]).toEqual(['untap', next(who), null, null, null, 40]);
  });

  it('the human who ends their turn is asked for the cleanup discard, with no priority in between; answered, the next turn begins', () => {
    const { s, end, pumped } = sundial('player');
    const asked = drain(act(human(s, 'player'), 'player', end));
    expect([asked.currentPhase, asked.priorityPlayer, asked.stack.length, names(asked.aiExile)]).toEqual(['cleanup', null, 0, ['Lightning Bolt']]);
    expect(asked.pendingResolutionChoice).toMatchObject({ kind: 'cards', who: 'player', min: 2, max: 2, resumeKey: 'cleanupDiscard', sourceCardName: 'Cleanup' });
    // "Until end of turn" has not ended yet: the discard comes first (CR 514.1, 514.2).
    expect(asked.playerBattlefield.find(c => c.instanceId === pumped.instanceId).tempPower).toBe(3);
    const done = answerResolutionChoice(asked, asked.playerHand.slice(0, 2).map(c => c.instanceId), {});
    expect([done.currentPhase, done.activePlayer, done.playerHand.length, names(done.playerGraveyard), done.playerBattlefield.find(c => c.instanceId === pumped.instanceId).tempPower ?? null])
      .toEqual(['untap', 'ai', 7, ['Forest', 'Forest'], null]);
  });
});

// The untap step of `who`'s turn: the seat before it ends its own.
const prevOf = who => SEATS[(SEATS.indexOf(who) + SEATS.length - 1) % SEATS.length];
const untapStepOf = (s, who) => progressPhase({ ...s, activePlayer: prevOf(who), priorityPlayer: prevOf(who), currentPhase: 'end', stack: [] });
const tappedNames = (s, who) => s[who + 'Battlefield'].filter(c => c.tapped).map(c => c.name);

describe('Winter Orb (EDHREC cluster 542)', () => {
  const orb = (who, over = {}, orbOver = {}) => {
    const lands = cards(['Forest', 'Command Tower', 'Island'], who, { tapped: true });
    const source = card('Winter Orb', foeOf(who), orbOver);
    const s = table(who, { [who + 'Battlefield']: [...lands, card('Grizzly Bears', who, { tapped: true }), card('Sol Ring', who, { tapped: true })], [foeOf(who) + 'Battlefield']: [source], ...over });
    return { s, lands, source };
  };

  it('reads the limit and its condition, and the same sentence over other classes', () => {
    const source = card('Winter Orb', 'ai');
    expect(untapLimitOf(source.rulesText, source)).toEqual({ max: 1, cls: 'land', whileUntapped: true });
    expect(staticClauseServed(source, source.rulesText)).toBe(true);
    expect(untapLimitOf("Players can't untap more than one creature during their untap steps.")).toEqual({ max: 1, cls: 'creature', whileUntapped: false });
    expect(untapLimitOf("As long as this artifact is untapped, players can't untap more than two permanents during their untap steps.")).toEqual({ max: 2, cls: 'permanent', whileUntapped: true });
    expect([untapLimitOf("Players can't untap more than one land during their upkeep."), untapLimitOf("Players can't untap lands during their untap steps."), untapLimitOf("As long as Winter Moon is untapped, players can't untap more than one land during their untap steps.", source)]).toEqual([null, null, null]);
    expect(untapLimitsInForce({ ...fourSeatState(), aiBattlefield: [source], ai2Battlefield: [card('Winter Orb', 'ai2', { tapped: true })] })).toEqual([{ max: 1, cls: 'land', sourceName: 'Winter Orb' }]);
  });

  it.each(ENGINE)('%s: an opponent\'s untapped Orb lets one land untap in its untap step — the one worth most — and everything else untaps', who => {
    const { s } = orb(who);
    const untap = untapStepOf(s, who);
    expect([untap.currentPhase, untap.activePlayer, tappedNames(untap, who), untap.pendingResolutionChoice ?? null]).toEqual(['untap', who, ['Forest', 'Island'], null]);
    expect(lines(untap, /^\[Untap\]/)).toEqual([`[Untap] ${who.toUpperCase()} untaps "Command Tower" — "Forest", "Island" stay tapped (Winter Orb).`]);
    // The Orb tapped as the step begins limits nothing — its controller's own untap step untaps it with their lands.
    expect(tappedNames(untapStepOf(orb(who, {}, { tapped: true }).s, who), who)).toEqual([]);
    const own = orb(who);
    const mine = { ...own.s, [foeOf(who) + 'Battlefield']: [], [who + 'Battlefield']: [...own.s[who + 'Battlefield'], card('Winter Orb', who, { tapped: true })] };
    expect(tappedNames(untapStepOf(mine, who), who)).toEqual([]);
  });

  it.each(ENGINE)('%s: the limit binds only the player whose untap step it is — Seedborn Muse still untaps all of its controller\'s lands', who => {
    const { s } = orb(who);
    const other = foeOf(who);
    const withMuse = { ...s, [other + 'Battlefield']: [...s[other + 'Battlefield'], card('Seedborn Muse', other), ...cards(['Forest', 'Island'], other, { tapped: true })] };
    const untap = untapStepOf(withMuse, who);
    expect([tappedNames(untap, who), tappedNames(untap, other)]).toEqual([['Forest', 'Island'], []]);
  });

  it('the human with more than one tapped land is asked which to untap, once the rest has untapped; with one, nothing is asked', () => {
    const { s, lands } = orb('player');
    const asked = untapStepOf(human(s, 'player'), 'player');
    expect(asked.pendingResolutionChoice).toMatchObject({ kind: 'cards', who: 'player', min: 1, max: 1, resumeKey: 'untapLimit', sourceCardName: 'Winter Orb', prompt: 'Choose the land to untap.' });
    expect([names(asked.pendingResolutionChoice.cards), tappedNames(asked, 'player'), asked.currentPhase]).toEqual([['Forest', 'Command Tower', 'Island'], ['Forest', 'Command Tower', 'Island'], 'untap']);
    // Two is more than the Orb allows, none is fewer: neither answer is taken.
    expect([answerResolutionChoice(asked, [lands[0].instanceId, lands[2].instanceId], {}), answerResolutionChoice(asked, [], {})]).toEqual([asked, asked]);
    // The question survives a save.
    const done = answerResolutionChoice(JSON.parse(JSON.stringify(asked)), [lands[2].instanceId], {});
    expect([tappedNames(done, 'player'), done.pendingResolutionChoice ?? null, done.logHistory.at(-1)]).toEqual([['Forest', 'Command Tower'], null, '[Untap] PLAYER untaps "Island" — "Forest", "Command Tower" stay tapped (Winter Orb).']);
    const one = untapStepOf({ ...human(s, 'player'), playerBattlefield: [lands[0], { ...lands[1], tapped: false }, { ...lands[2], tapped: false }] }, 'player');
    expect([one.pendingResolutionChoice ?? null, tappedNames(one, 'player')]).toEqual([null, []]);
  });
});

describe('Winter Moon (EDHREC cluster 542)', () => {
  const moon = (who, over = {}) => {
    const lands = cards(['Forest', 'Command Tower', 'Reliquary Tower', 'Island'], who, { tapped: true });
    const s = table(who, { [who + 'Battlefield']: [...lands, card('Winter Moon', who)], ...over });
    return { s, lands };
  };

  it('reads the limit on nonbasic lands, always in force', () => {
    const source = card('Winter Moon', 'ai');
    expect([untapLimitOf(source.rulesText, source), staticClauseServed(source, source.rulesText)]).toEqual([{ max: 1, cls: 'nonbasic land', whileUntapped: false }, true]);
    expect(untapLimitsInForce({ ...fourSeatState(), aiBattlefield: [{ ...source, tapped: true }] })).toEqual([{ max: 1, cls: 'nonbasic land', sourceName: 'Winter Moon' }]);
  });

  it.each(ENGINE)('%s: every basic land untaps and one nonbasic land — its own Moon binds it too; with Winter Orb beside it, one land in all', who => {
    const { s } = moon(who);
    const untap = untapStepOf(s, who);
    expect([tappedNames(untap, who), lines(untap, /^\[Untap\]/)]).toEqual([['Reliquary Tower'], [`[Untap] ${who.toUpperCase()} untaps "Command Tower" — "Reliquary Tower" stays tapped (Winter Moon).`]]);
    const both = untapStepOf({ ...s, [foeOf(who) + 'Battlefield']: [card('Winter Orb', foeOf(who))] }, who);
    expect(tappedNames(both, who)).toEqual(['Forest', 'Reliquary Tower', 'Island']);
  });

  it('the human is asked only for the nonbasic lands; beside Winter Orb a second question follows over what is still to untap', () => {
    const { s, lands } = moon('player');
    const asked = untapStepOf(human(s, 'player'), 'player');
    expect([names(asked.pendingResolutionChoice.cards), asked.pendingResolutionChoice.prompt, tappedNames(asked, 'player')]).toEqual([['Command Tower', 'Reliquary Tower'], 'Choose the nonbasic land to untap.', ['Command Tower', 'Reliquary Tower']]);
    const done = answerResolutionChoice(asked, [lands[2].instanceId], {});
    expect([tappedNames(done, 'player'), done.pendingResolutionChoice ?? null]).toEqual([['Command Tower'], null]);
    const two = untapStepOf({ ...human(s, 'player'), aiBattlefield: [card('Winter Orb', 'ai')] }, 'player');
    expect([two.pendingResolutionChoice.sourceCardName, names(two.pendingResolutionChoice.cards), tappedNames(two, 'player').length]).toEqual(['Winter Moon', ['Command Tower', 'Reliquary Tower'], 4]);
    const second = answerResolutionChoice(two, [lands[1].instanceId], {});
    expect([second.pendingResolutionChoice.sourceCardName, names(second.pendingResolutionChoice.cards), second.pendingResolutionChoice.prompt]).toEqual(['Winter Orb', ['Forest', 'Command Tower', 'Island'], 'Choose the land to untap.']);
    expect(tappedNames(answerResolutionChoice(second, [lands[0].instanceId], {}), 'player')).toEqual(['Command Tower', 'Reliquary Tower', 'Island']);
  });
});

describe('Paradox Haze (EDHREC cluster 542)', () => {
  const haze = (who, enchanted = who, over = {}) => {
    const aura = card('Paradox Haze', who, { attachedToPlayer: enchanted });
    const s = table(enchanted, { [who + 'Battlefield']: [aura], currentPhase: 'untap', [enchanted + 'Hand']: [], ...over });
    return { s: { ...s, [enchanted + 'Battlefield']: [...s[enchanted + 'Battlefield'], card('Phyrexian Arena', enchanted)] }, aura };
  };

  it('reads the trigger of the enchanted player\'s first upkeep each turn and the additional upkeep step', () => {
    const trigger = compileAbilities(card('Paradox Haze', 'ai')).find(a => a.kind === 'triggered');
    expect(trigger).toMatchObject({ confidence: 'parsed', interveningIf: { kind: 'firstUpkeepOfTurn' }, effects: [{ kind: 'extraPhase', phase: 'upkeep' }] });
  });

  it.each(ENGINE)('%s: the enchanted player gets one additional upkeep step after the first — its upkeep triggers fire in both, the Haze only in the first — then the draw step', who => {
    const { s } = haze(who);
    const first = leave(s);
    expect([first.currentPhase, isFirstUpkeep(first), additionalPhaseOf(first)]).toEqual(['upkeep', true, null]);
    const granted = drain(beginPhaseTriggers(first));
    expect([granted.extraPhases, stepsAhead(granted).slice(0, 3), granted[who + 'Life'], names(granted[who + 'Hand'])])
      .toEqual([[{ phase: 'upkeep', after: 'upkeep', source: 'Paradox Haze', controller: who }], ['upkeep', 'draw', 'main1'], 39, ['Forest']]);
    const second = leave(granted);
    expect([second.currentPhase, second.upkeepOrdinal, isFirstUpkeep(second), additionalPhaseOf(second), second.extraPhases ?? null, phaseTriggerKey(second) === phaseTriggerKey(first)])
      .toEqual(['upkeep', 2, false, 'upkeep', null, false]);
    const again = drain(beginPhaseTriggers(second));
    expect([again.extraPhases ?? null, again[who + 'Life'], names(again[who + 'Hand'])]).toEqual([null, 38, ['Forest', 'Island']]);
    const { steps, state } = walk(again, 2);
    expect([steps, names(state[who + 'Hand']), state.phaseQueue.slice(0, 2)]).toEqual([['draw', 'main1'], ['Forest', 'Island', 'Mountain'], ['beginCombat', 'declareAttackers']]);
    expect(lines(state, /Additional upkeep|\(additional\)/)).toEqual(['--- Additional upkeep step ---', expect.stringMatching(/entering UPKEEP Phase \(additional\)\.$/)]);
    // The turn after, the ordinal starts over.
    const later = walk(state, 8).state;
    expect([later.currentPhase, later.activePlayer !== who, later.upkeepOrdinal ?? null]).toEqual(['untap', true, null]);
  });

  it.each(ENGINE)('%s: cast on an opponent, it is that player who gets the additional upkeep; on its own controller\'s turn nothing triggers', who => {
    const foe = foeOf(who);
    const { s } = haze(who, foe);
    const granted = drain(beginPhaseTriggers(leave(s)));
    expect([granted.activePlayer, granted.extraPhases, walk(granted, 2).steps]).toMatchObject([foe, [{ phase: 'upkeep', after: 'upkeep' }], ['upkeep', 'draw']]);
    const mine = drain(beginPhaseTriggers({ ...s, activePlayer: who, priorityPlayer: who, currentPhase: 'upkeep' }));
    expect([mine.extraPhases ?? null, mine.stack.length]).toEqual([null, 0]);
  });

  it('the human in the additional upkeep holds priority in a step of its own, and a save taken there restores it', () => {
    const { s } = haze('player');
    const second = leave(drain(beginPhaseTriggers(leave(human(s, 'player')))));
    expect([second.currentPhase, second.priorityPlayer, second.upkeepOrdinal, stepsAhead(second).slice(0, 2)]).toEqual(['upkeep', 'player', 2, ['draw', 'main1']]);
    const upkeepStop = { ...DEFAULT_STOPS, steps: { ...DEFAULT_STOPS.steps, upkeep: true } };
    const holding = { ...second, playerHand: [card('Opt', 'player')], playerManaPool: { W: 0, U: 1, B: 0, R: 0, G: 0, C: 0 } };
    expect(stepStopPending(holding, 'player', upkeepStop)).toBe(true);
    const saved = JSON.parse(JSON.stringify(second));
    expect([phaseTriggerKey(saved), additionalPhaseOf(saved), toScenario(second).upkeepOrdinal, walk(saved, 2).steps]).toEqual(['5:player:upkeep:u2', 'upkeep', 2, ['draw', 'main1']]);
  });

  it('in an additional beginning phase the upkeep is not the first of the turn, and outside an upkeep step the grant is refused', () => {
    const { s } = haze('ai2');
    const board = { ...s, currentPhase: 'main2', ai2Battlefield: [...s.ai2Battlefield, card('Sphinx of the Second Sun', 'ai2')] };
    const upkeep = drain(beginPhaseTriggers(walk(drain(beginPhaseTriggers(board)), 2).state));
    expect([upkeep.currentPhase, upkeep.beginningOrdinal, upkeep.upkeepOrdinal, upkeep.extraPhases ?? null]).toEqual(['upkeep', 2, 2, null]);
    const refused = applyMutations({ ...s, currentPhase: 'main1' }, [{ type: 'ADD_PHASE', phase: 'upkeep', sourceName: 'Paradox Haze', controller: 'ai2' }], 'ai2');
    expect([refused.extraPhases ?? null, refused.logHistory.at(-1)]).toEqual([null, '[Turn] "Paradox Haze": no additional upkeep step — this is not an upkeep step.']);
  });
});

describe('Shadow of the Second Sun (EDHREC cluster 542)', () => {
  const shadow = (who, enchanted = who, over = {}) => {
    const aura = card('Shadow of the Second Sun', who, { attachedToPlayer: enchanted });
    const s = table(enchanted, { [who + 'Battlefield']: [aura], currentPhase: 'main2', [enchanted + 'Hand']: [], ...over });
    return { s: { ...s, [enchanted + 'Battlefield']: [...s[enchanted + 'Battlefield'], ...cards(['Forest', 'Island'], enchanted, { tapped: true }), card('Phyrexian Arena', enchanted)] }, aura };
  };

  it('reads the trigger of each of the enchanted player\'s postcombat main phases', () => {
    const trigger = compileAbilities(card('Shadow of the Second Sun', 'ai')).find(a => a.kind === 'triggered');
    expect(trigger).toMatchObject({ confidence: 'parsed', trigger: "At the beginning of each of enchanted player's postcombat main phases", effects: [{ kind: 'extraPhase', phase: 'beginning' }] });
  });

  it.each(ENGINE)('%s: enchanting itself, its postcombat main phase is followed by an additional beginning phase — its lands untap, the upkeep trigger fires, it draws — then the end step', who => {
    const { s } = shadow(who);
    const granted = drain(beginPhaseTriggers(s));
    expect(granted.extraPhases).toEqual([{ phase: 'beginning', after: 'main2', source: 'Shadow of the Second Sun', controller: who }]);
    const { steps, state } = walk(granted, 4);
    expect([steps, tappedNames(state, who), names(state[who + 'Hand']), state[who + 'Life'], state.activePlayer]).toEqual([['untap', 'upkeep', 'draw', 'end'], [], ['Forest', 'Island'], 39, who]);
    expect(walk(state, 1).state.activePlayer).not.toBe(who);
  });

  it.each(ENGINE)('%s: enchanting an opponent, the trigger is its controller\'s and the additional beginning phase is the enchanted player\'s; on its own turn nothing triggers', who => {
    const foe = foeOf(who);
    const { s } = shadow(who, foe);
    const stacked = beginPhaseTriggers(s);
    expect(stacked.stack.map(i => [i.controller, i.card.originalCard.name, i.triggerContext.subjectController])).toEqual([[who, 'Shadow of the Second Sun', foe]]);
    const granted = drain(stacked);
    expect([granted.activePlayer, granted.extraPhases]).toEqual([foe, [{ phase: 'beginning', after: 'main2', source: 'Shadow of the Second Sun', controller: who }]]);
    const { steps, state } = walk(granted, 4);
    expect([steps, state.activePlayer, tappedNames(state, foe), names(state[foe + 'Hand'])]).toEqual([['untap', 'upkeep', 'draw', 'end'], foe, [], ['Forest', 'Island']]);
    const mine = drain(beginPhaseTriggers({ ...s, activePlayer: who, priorityPlayer: who }));
    expect([mine.extraPhases ?? null, mine.stack.length]).toEqual([null, 0]);
  });

  it('the human enchanted by an opponent\'s Shadow plays the additional beginning phase as their own, and the ribbon is told so', () => {
    const { s } = shadow('ai', 'player');
    const upkeep = walk(drain(beginPhaseTriggers(human(s, 'player'))), 2).state;
    expect([upkeep.currentPhase, upkeep.activePlayer, upkeep.priorityPlayer, additionalPhaseOf(upkeep), stepsAhead(upkeep)]).toEqual(['upkeep', 'player', 'player', 'beginning', ['draw', 'end']]);
  });
});

describe('Bumi, Unleashed (EDHREC cluster 542)', () => {
  const bumi = (who, over = {}) => {
    const king = card('Bumi, Unleashed', who, { tapped: true, attacking: true, attackingPlayer: foeOf(who) });
    const arbor = card('Dryad Arbor', who, { tapped: true });
    const bears = card('Grizzly Bears', who);
    const lands = cards(['Forest', 'Mountain'], who, { tapped: true });
    const s = table(who, { [who + 'Battlefield']: [king, arbor, bears, ...lands], currentPhase: 'combatDamage', attackersDeclared: true, blocksDeclared: true, combatOrdinal: 1, ...over });
    return { s, king, arbor, bears };
  };
  const connect = (s, who, king) => drain(emitEvent(s, { type: 'combatDamageToPlayer', controller: who, subject: king, payload: { damage: 5, defender: foeOf(who) } }, { forceStackTriggers: true }).state);
  const able = (s, c) => canDeclareAttacker(s[c.owner + 'Battlefield'].find(x => x.instanceId === c.instanceId), computeStatics(s)).ok;

  it('reads the damage trigger whole: the lands untap, and the additional combat carries its rule', () => {
    const trigger = compileAbilities(card('Bumi, Unleashed', 'ai')).find(a => /combat damage/.test(a.trigger || ''));
    expect(trigger).toMatchObject({ confidence: 'parsed', effects: [{ kind: 'untapLands', amount: 'all' }, { kind: 'extraCombat', after: 'phase', main: false, attackOnly: 'landCreatures' }] });
    // Alone, the rule has no combat to name.
    expect(compileAbilities({ ...card('Opt', 'ai'), typeLine: 'Sorcery', rulesText: 'Only land creatures can attack during that combat phase.' }).flatMap(a => a.effects).map(e => e.kind)).toEqual(['unparsed']);
  });

  it.each(ENGINE)('%s: its lands untap, a combat follows this one, and in it only its land creature can attack — Bumi and the Bears cannot; the rule ends with that combat', who => {
    const { s, king, arbor, bears } = bumi(who);
    const hit = connect(s, who, king);
    expect([tappedNames(hit, who), hit.extraCombats]).toEqual([['Bumi, Unleashed'], [{ after: 'combat', main: false, untapAtCombat: null, rules: { attackOnly: 'landCreatures' }, source: 'Bumi, Unleashed', controller: who }]]);
    expect(stepsAhead(hit)).toEqual(['endCombat', ...COMBAT, 'main2', 'end']);
    const begin = walk({ ...hit, [who + 'Battlefield']: hit[who + 'Battlefield'].map(c => ({ ...c, attacking: false, tapped: false })) }, 2).state;
    expect([begin.currentPhase, begin.combatOrdinal, begin.combatRules, begin.pendingCombatRules ?? null]).toEqual(['beginCombat', 2, { attackOnly: 'landCreatures', source: 'Bumi, Unleashed' }, null]);
    expect([able(begin, king), able(begin, bears), able(begin, arbor)]).toEqual([false, false, true]);
    const declare = leave(begin);
    const refused = declareAttackers(declare, who, [{ cardId: king.instanceId, defender: foeOf(who) }, { cardId: arbor.instanceId, defender: foeOf(who) }]);
    expect([refused.declared.map(c => c.name), refused.refused.map(r => r.card.name)]).toEqual([['Dryad Arbor'], ['Bumi, Unleashed']]);
    // The practice seat's own declaration in that combat names the land creature alone.
    const plan = (generateDummyActions(viewFor(declare, who)).actions || []).filter(a => a.type === 'DECLARE_ATTACK');
    expect(plan.map(a => a.cardId)).toEqual([swapAction({ type: 'X', cardId: arbor.instanceId }, who, 'ai').cardId]);
    const after = walk(refused.state, 4).state;
    expect([after.currentPhase, after.combatRules ?? null, able(after, bears)]).toEqual(['main2', null, true]);
  });

  it('the human may not declare a creature that is not a land in that combat, and a save taken in it keeps the rule', () => {
    const { s, king, arbor } = bumi('player');
    const begin = walk({ ...connect(human(s, 'player'), 'player', king), currentPhase: 'endCombat' }, 2).state;
    const declare = { ...begin, playerBattlefield: begin.playerBattlefield.map(c => ({ ...c, attacking: false, tapped: false })) };
    const saved = JSON.parse(JSON.stringify(declare));
    expect([saved.currentPhase, saved.combatRules, toScenario(declare).combatRules]).toEqual(['declareAttackers', { attackOnly: 'landCreatures', source: 'Bumi, Unleashed' }, { attackOnly: 'landCreatures', source: 'Bumi, Unleashed' }]);
    const tried = declareAttackers(saved, 'player', [{ cardId: king.instanceId, defender: 'ai' }]);
    expect([tried.declared, tried.refused.map(r => r.card.name)]).toEqual([[], ['Bumi, Unleashed']]);
    expect(declareAttackers(saved, 'player', [{ cardId: arbor.instanceId, defender: 'ai' }]).declared.map(c => c.name)).toEqual(['Dryad Arbor']);
  });
});

describe('The Millennium Calendar (EDHREC cluster 542)', () => {
  const calendar = (who, counters = {}, over = {}) => {
    const source = card('The Millennium Calendar', who, { counters });
    const field = [source, ...cards(['Forest', 'Island', 'Sol Ring', 'Grizzly Bears'], who, { tapped: true }), card('Mountain', who)];
    return { s: table(who, { [who + 'Battlefield']: field, ...over }), source };
  };
  const time = (s, who) => s[who + 'Battlefield'].find(c => c.name === 'The Millennium Calendar')?.counters?.time ?? null;

  it('reads the untap-step trigger with its number, and the thousand-counter state trigger through its separator', () => {
    const [untaps, , thousand] = compileAbilities(card('The Millennium Calendar', 'ai'));
    expect(untaps).toMatchObject({ kind: 'triggered', confidence: 'parsed', trigger: 'Whenever you untap one or more permanents during your untap step',
      effects: [{ kind: 'counter', amount: 'X', xFrom: { kind: 'eventAmount' }, counterType: 'time', target: 'this permanent' }] });
    expect(thousand).toMatchObject({ kind: 'triggered', confidence: 'parsed', trigger: 'When there are 1,000 or more time counters on The Millennium Calendar',
      effects: [{ kind: 'sacrificeSelf' }, { kind: 'life', amount: -1000, who: 'opponent', scope: 'each' }] });
    // Another card's name is not this permanent.
    expect(compileAbilities({ ...card('The Millennium Calendar', 'ai'), name: 'Probe' })[0].effects).toMatchObject([{ kind: 'unparsed' }]);
  });

  it.each(ENGINE)('%s: the untap step counts what it untapped — four permanents, not the one already untapped — and the upkeep puts that many time counters on it', who => {
    const { s } = calendar(who);
    const untap = untapStepOf(s, who);
    expect([untap.untapStepUntaps, tappedNames(untap, who)]).toEqual([{ seat: who, count: 4 }, []]);
    const upkeep = beginPhaseTriggers(leave(untap));
    expect([upkeep.currentPhase, upkeep.untapStepUntaps ?? null, upkeep.stack.map(i => [i.card.originalCard.name, i.triggerContext.payload])]).toEqual(['upkeep', null, [['The Millennium Calendar', { count: 4 }]]]);
    const done = drain(upkeep);
    expect([time(done, who), done.stack.length]).toEqual([4, 0]);
    // Nothing untapped, nothing triggers; and another player's untap step is not its own.
    const idle = untapStepOf({ ...s, [who + 'Battlefield']: s[who + 'Battlefield'].map(c => ({ ...c, tapped: false })) }, who);
    expect([idle.untapStepUntaps ?? null, beginPhaseTriggers(leave(idle)).stack.length]).toEqual([null, 0]);
    expect(untapStepOf(s, foeOf(who)).untapStepUntaps ?? null).toBeNull();
  });

  it.each(ENGINE)('%s: at a thousand time counters it is sacrificed and each opponent loses 1,000 life; at 999 nothing happens', who => {
    const { s } = calendar(who, { time: 999 });
    expect(runStateBasedActions(s).stack.length).toBe(0);
    const full = calendar(who, { time: 1000 });
    const raised = runStateBasedActions(full.s);
    expect(raised.stack.map(i => i.card.originalCard.name)).toEqual(['The Millennium Calendar']);
    const done = drain(raised);
    expect([names(done[who + 'Graveyard']), SEATS.map(seat => done[seat + 'Life'] ?? null), done[who + 'Life']]).toEqual([['The Millennium Calendar'], SEATS.map(seat => (seat === who ? 40 : -960)), 40]);
  });

  it('under Winter Orb the human\'s chosen land joins the count: the tally grows with the answer', () => {
    const { s } = calendar('player');
    const asked = untapStepOf({ ...human(s, 'player'), aiBattlefield: [card('Winter Orb', 'ai')] }, 'player');
    expect([asked.untapStepUntaps, asked.pendingResolutionChoice.resumeKey, names(asked.pendingResolutionChoice.cards)]).toEqual([{ seat: 'player', count: 2 }, 'untapLimit', ['Forest', 'Island']]);
    const answered = answerResolutionChoice(asked, [asked.pendingResolutionChoice.cards[1].instanceId], {});
    expect([answered.untapStepUntaps, tappedNames(answered, 'player')]).toEqual([{ seat: 'player', count: 3 }, ['Forest']]);
    expect(time(drain(beginPhaseTriggers(leave(answered))), 'player')).toBe(3);
  });
});

describe("Illusionist's Gambit (EDHREC cluster 542)", () => {
  // `who` is attacked by `foe` (the active player) with two creatures; one of `who`'s creatures blocks.
  const gambit = (who, over = {}) => {
    const foe = foeOf(who), third = SEATS.find(seat => seat !== who && seat !== foe);
    const spell = card("Illusionist's Gambit", who);
    const wurm = card('Craw Wurm', foe, { tapped: true, attacking: true, attackingPlayer: who });
    const giant = card('Hill Giant', foe, { tapped: true, attacking: true, attackingPlayer: who });
    const idle = card('Grizzly Bears', foe);
    const blocker = card('Serra Angel', who, { blocking: wurm.instanceId });
    const s = { ...fourSeatState({ activePlayer: foe, priorityPlayer: who, currentPhase: 'declareBlockers', attackersDeclared: true, blocksDeclared: true, combatOrdinal: 1 }),
      [who + 'Hand']: [spell], [who + 'ManaPool']: { W: 0, U: 2, B: 0, R: 0, G: 0, C: 2 }, [who + 'Battlefield']: [blocker, card('Jace Beleren', who, { counters: { loyalty: 3 } })],
      [foe + 'Battlefield']: [{ ...wurm, blockedBy: [blocker.instanceId] }, giant, idle], ...over };
    return { s, spell, wurm, giant, idle, blocker, foe, third, cast: { type: 'CAST_SPELL', cardId: spell.instanceId } };
  };
  const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);

  it('reads the timing line and the spell whole; the two rules need the removal that names "those creatures"', () => {
    const [timing, spell] = compileAbilities(card("Illusionist's Gambit", 'ai'));
    expect([timing.property, spell.confidence, spell.effects]).toMatchObject(['castTiming', 'parsed', [{ kind: 'removeAttackers', untap: true }, { kind: 'extraCombat', after: 'phase', main: false, those: ['mustAttack', 'cantAttackYou'] }]]);
    const alone = compileAbilities({ ...card('Opt', 'ai'), typeLine: 'Instant', rulesText: 'After this phase, there is an additional combat phase. Each of those creatures attacks that combat if able.' });
    expect(alone.flatMap(a => a.effects).map(e => e.kind)).toEqual(['extraCombat', 'unparsed']);
  });

  it.each(ENGINE)('%s: castable only in the declare blockers step of an opponent\'s turn', who => {
    const { s, spell, foe } = gambit(who);
    const problem = st => printedCastTimingProblem(spell, st, who);
    expect([problem(s), problem({ ...s, currentPhase: 'declareAttackers' }), problem({ ...s, currentPhase: 'combatDamage' }), problem({ ...s, activePlayer: who })])
      .toEqual([null, ...Array(3).fill("Cast this spell only during the declare blockers step on an opponent's turn.")]);
    expect(problem({ ...s, activePlayer: SEATS.find(seat => seat !== who && seat !== foe) })).toBeNull();
  });

  it.each(ENGINE)('%s: every attacker leaves combat untapped, a second combat follows, and in it those creatures must attack — but not the caster or the caster\'s planeswalker', who => {
    const { s, wurm, giant, idle, blocker, foe, third, cast } = gambit(who);
    const done = drain(act(s, who, cast));
    expect([wurm, giant].map(c => [!!on(done, foe, c).attacking, !!on(done, foe, c).tapped, on(done, foe, c).attackingPlayer ?? null])).toEqual([[false, false, null], [false, false, null]]);
    expect([on(done, who, blocker).blocking ?? null, names(done[who + 'Graveyard']), done[who + 'Life']]).toEqual([null, ["Illusionist's Gambit"], 40]);
    expect(done.extraCombats).toEqual([{ after: 'combat', main: false, untapAtCombat: null,
      rules: { mustAttackIds: [wurm.instanceId, giant.instanceId], cantAttack: { ids: [wurm.instanceId, giant.instanceId], seat: who } }, source: "Illusionist's Gambit", controller: who }]);
    expect(stepsAhead(done)).toEqual(['combatDamage', 'endCombat', ...COMBAT, 'main2', 'end']);
    const begin = walk(done, 3).state;
    expect([begin.currentPhase, begin.activePlayer, begin.combatOrdinal, begin.combatRules.cantAttack.seat, begin[who + 'Life']]).toEqual(['beginCombat', foe, 2, who, 40]);
    const statics = computeStatics(begin);
    expect([wurm, giant, idle].map(c => [!!statics.get(c.instanceId)?.mustAttack, canAttackSeat(on(begin, foe, c), who, statics), canAttackSeat(on(begin, foe, c), who, statics, { walker: true }), canAttackSeat(on(begin, foe, c), third, statics)]))
      .toEqual([[true, false, false, true], [true, false, false, true], [false, true, true, true]]);
    // Declaring nothing, the two are compelled — at a seat other than the caster's.
    const declared = declareAttackers(leave(begin), foe, []);
    expect([declared.declared.map(c => c.name).sort(), declared.state[foe + 'Battlefield'].filter(c => c.attacking).map(c => c.attackingPlayer === who)]).toEqual([['Craw Wurm', 'Hill Giant'], [false, false]]);
    const refused = declareAttackers(leave(begin), foe, [{ cardId: wurm.instanceId, defender: who }]);
    expect(refused.refused.map(r => r.card.name)).toContain('Craw Wurm');
    const after = walk(declared.state, 4).state;
    expect([after.currentPhase, after.combatRules ?? null]).toEqual(['main2', null]);
  });

  it('the human casts it in the window after their blocks; with no other player to attack, those creatures stay home in the second combat', () => {
    const { s, wurm, giant, cast, foe } = gambit('player');
    const at = human(s, 'player'), left = seat => ({ ...at.seats[seat], eliminated: { reason: 'life' } });
    const two = { ...at, ai2Life: 0, ai3Life: 0, seats: { ...at.seats, ai2: left('ai2'), ai3: left('ai3') } };
    expect(legal(two, 'player', cast)).toBe(true);
    const done = drain(act(two, 'player', cast));
    const begin = walk(done, 3).state;
    expect([begin.currentPhase, begin.activePlayer, begin.combatRules.mustAttackIds]).toEqual(['beginCombat', foe, [wurm.instanceId, giant.instanceId]]);
    const declared = declareAttackers(leave(begin), foe, []);
    expect([declared.declared.map(c => c.name), declared.state.playerLife]).toEqual([[], 40]);
  });
});
