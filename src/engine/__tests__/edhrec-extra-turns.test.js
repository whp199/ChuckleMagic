// EDHREC cluster 122 — extra turns (CR 500.7).
//
// "Take an extra turn after this one" (Nexus of Fate, Temporal Mastery, Time
// Sieve, Teferi, Master of Time's −10 "two"), "Target player takes an extra
// turn after this one" (Time Warp, Time Stretch, Beacon of Tomorrows), the
// riders on "that turn" (Final Fortune's loss at its end step, Savor the
// Moment's skipped untap step), the extra-turn gift (Perch Protection) and
// Trouble in Pairs' "If an opponent would begin an extra turn, that player
// skips that turn instead". The queue is `state.extraTurns`, the turn in
// progress `state.currentExtraTurn`; the clock gives an extra turn its slot's
// ordinal plus a fraction (engine/phases.js). Every oracle string in the
// fixture is real Scryfall text.

import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-extra-turns.json';
import { fourSeatState, twoSeatState, perm, basic, eliminated } from './deckd.fixture';
import { compileAbilities, compiledSpellTargetSpec, toMutations } from '../abilities';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { turnOrdinal, phaseTriggerKey, windowExpiry, nextTurnOf, extraTurnTag, EXTRA_TURN_STEP, endStepKeyOf } from '../phases';
import { turnKeyOf } from '../abilityTriggers';
import { beginPhaseTriggers } from '../mutations';
import { progressPhase, upcomingTurn } from '../../services/gameEngine';
import { toScenario, loadScenario } from '../../services/scenario';
import { generateDummyActions, aiGiftPromise } from '../../services/dummyAi';
import { validateAiAction } from '../../services/aiValidation';
import { compileGameStatePrompt } from '../../services/gemini';
import { swapSeats } from '../mirror';
import { staticClauseServed } from '../statics';
import { giftMutations } from '../gift';
import { goadersOf, goadStamp } from '../goad';
import { stepArmedOn, stepStillArmed, passIsStale } from '../../services/tableSeats';
import { triggerMatches } from '../abilityTriggers';
import { declareAttackers } from '../attackers';
import { drawCards } from '../../services/gameEngine';
import { emitEvent } from '../events';

let seq = 0;
const card = (name, owner = 'ai2', over = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], owner, instanceId: `${owner}_${name.replace(/[^A-Za-z]/g, '')}_${++seq}`, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...over };
};
const islands = (owner, n) => Array.from({ length: n }, (_, i) => basic(owner, `i${i}_${++seq}`, 'Island', 'U'));
const effectsOf = (name) => compileAbilities(card(name)).flatMap(a => a.effects || []);
const grant = (state, seat, over = {}) => applyMutations(state, [{ type: 'ADD_EXTRA_TURN', seat, count: 1, sourceName: 'Time Walk', controller: state.activePlayer, ...over }], state.activePlayer);
// Step to the next turn's untap step from wherever the turn is.
const nextTurn = (state) => { let s = { ...state, currentPhase: 'end', stack: [] }; s = progressPhase(s); expect(s.currentPhase).toBe('untap'); return s; };
const resolveTop = (s) => { const r = resolveScriptedItem(s, s.stack.at(-1)); expect(r.handled).toBe(true); return r.state; };
const castItem = (spell, controller, over = {}) => ({ instanceId: `stack_${++seq}`, controller, card: spell, ...over });

describe('the compiler', () => {
  it('reads the extra turn, its count and its target', () => {
    expect(effectsOf('Nexus of Fate')).toContainEqual(expect.objectContaining({ kind: 'extraTurn', who: 'you', count: 1 }));
    expect(effectsOf('Time Warp')).toContainEqual(expect.objectContaining({ kind: 'extraTurn', who: 'target', count: 1 }));
    expect(effectsOf('Time Stretch')).toContainEqual(expect.objectContaining({ kind: 'extraTurn', who: 'target', count: 2 }));
    const teferi = compileAbilities(card('Teferi, Master of Time')).find(a => a.costs?.some(c => c.kind === 'loyalty' && c.amount === -10));
    expect(teferi.effects).toMatchObject([{ kind: 'extraTurn', who: 'you', count: 2 }]);
    const sieve = compileAbilities(card('Time Sieve')).find(a => a.kind === 'activated');
    expect(sieve.effects).toMatchObject([{ kind: 'extraTurn', who: 'you' }]);
    expect(sieve.costs).toContainEqual(expect.objectContaining({ kind: 'sacrifice', count: 5 }));
  });
  it('folds the riders onto the turn they name', () => {
    expect(effectsOf('Final Fortune')).toMatchObject([{ kind: 'extraTurn', who: 'you', loseAtEndStep: true }]);
    expect(effectsOf('Last Chance')).toMatchObject([{ kind: 'extraTurn', loseAtEndStep: true }]);
    expect(effectsOf('Savor the Moment')).toMatchObject([{ kind: 'extraTurn', skipUntap: true }]);
    expect(effectsOf('Temporal Mastery').filter(e => e.kind !== 'unparsed')).toMatchObject([{ kind: 'extraTurn' }, { kind: 'exileSelfSpell' }]);
    expect(effectsOf('Beacon of Tomorrows')).toMatchObject([{ kind: 'extraTurn', who: 'target' }, { kind: 'shuffleSelfIntoLibrary' }]);
  });
  it('aims "target player" at a player, the caster included', () => {
    const spec = compiledSpellTargetSpec(card('Time Warp'));
    expect(spec).toMatchObject({ zone: 'players', extraTurn: true });
    expect(compiledSpellTargetSpec(card('Nexus of Fate'))).toBeNull();
  });
  it('reads the gift and its promised half, and claims Trouble in Pairs’ skip', () => {
    const perch = compileAbilities(card('Perch Protection')).flatMap(a => a.effects || []);
    expect(perch).toContainEqual(expect.objectContaining({ kind: 'gift', gift: 'extra turn' }));
    const gate = perch.find(e => e.kind === 'giftGate');
    expect(gate.then).toMatchObject([{ kind: 'phaseOut', all: 'you' }, { kind: 'playerProtection', lifeLock: true }]);
    expect(staticClauseServed(card('Trouble in Pairs'), 'If an opponent would begin an extra turn, that player skips that turn instead.')).toBe(true);
  });
  it('emits the extra turn for the named seat, or the caster', () => {
    const state = fourSeatState();
    const warp = compileAbilities(card('Time Warp')).find(a => a.kind === 'spell');
    expect(toMutations(warp, { controller: 'ai2', sourceCard: card('Time Warp'), state, targetId: 'ai3' }))
      .toMatchObject([{ type: 'ADD_EXTRA_TURN', seat: 'ai3', count: 1, controller: 'ai2', sourceName: 'Time Warp' }]);
    const fortune = compileAbilities(card('Final Fortune')).find(a => a.kind === 'spell');
    expect(toMutations(fortune, { controller: 'ai2', sourceCard: card('Final Fortune'), state }))
      .toMatchObject([{ type: 'ADD_EXTRA_TURN', seat: 'ai2', loseAtEndStep: true }]);
  });
});

describe('the queue and the turn wrap', () => {
  it('an extra turn follows the turn in progress, then the order resumes after it', () => {
    let s = grant(fourSeatState({ activePlayer: 'ai2', turnNumber: 5 }), 'ai2');
    expect(s.extraTurns).toHaveLength(1);
    expect(s.logHistory.some(l => /AI2 will take an extra turn after this one \("Time Walk"\)/.test(l))).toBe(true);
    const normal = turnOrdinal(s);
    s = nextTurn(s);
    expect(s.activePlayer).toBe('ai2');
    expect(s.turnNumber).toBe(5);
    expect(s.currentExtraTurn).toMatchObject({ seat: 'ai2', slot: normal, slotSeat: 'ai2', index: 1 });
    expect(s.extraTurns).toEqual([]);
    expect(turnOrdinal(s)).toBe(normal + EXTRA_TURN_STEP);
    expect(s.logHistory.some(l => l === '--- Turn 5 (extra turn): AI2\'s Turn ("Time Walk") ---')).toBe(true);
    s = nextTurn(s);
    expect(s.activePlayer).toBe('ai3');
    expect(s.currentExtraTurn).toBeUndefined();
    expect(turnOrdinal(s)).toBe(normal + 1);
    // …and the round ticks as the order wraps past the first seat.
    s = nextTurn(s);
    expect(s).toMatchObject({ activePlayer: 'player', turnNumber: 6 });
  });
  it('an opponent’s extra turn sits between the caster’s turn and the next seat', () => {
    let s = grant(fourSeatState({ activePlayer: 'ai2', turnNumber: 5 }), 'player');
    s = nextTurn(s);
    expect(s).toMatchObject({ activePlayer: 'player', turnNumber: 5, currentExtraTurn: { seat: 'player', slotSeat: 'ai2' } });
    s = nextTurn(s);
    expect(s).toMatchObject({ activePlayer: 'ai3', turnNumber: 5 });
  });
  it('the turn created most recently is taken first; a turn granted inside the chain joins it', () => {
    let s = grant(fourSeatState({ activePlayer: 'ai2' }), 'ai', { sourceName: 'First' });
    s = grant(s, 'ai3', { sourceName: 'Second' });
    expect(s.extraTurns.map(r => r.source)).toEqual(['Second', 'First']);
    s = nextTurn(s);
    expect(s).toMatchObject({ activePlayer: 'ai3', currentExtraTurn: { index: 1, source: 'Second' } });
    s = grant(s, 'ai3', { sourceName: 'Third' });
    s = nextTurn(s);
    expect(s).toMatchObject({ activePlayer: 'ai3', currentExtraTurn: { index: 2, source: 'Third', slotSeat: 'ai2' } });
    s = nextTurn(s);
    expect(s).toMatchObject({ activePlayer: 'ai', currentExtraTurn: { index: 3, source: 'First' } });
    const chainEnd = turnOrdinal(s);
    s = nextTurn(s);
    expect(s.activePlayer).toBe('ai3');
    expect(turnOrdinal(s)).toBeGreaterThan(chainEnd);
  });
  it('a departed seat’s waiting turn is not taken', () => {
    let s = grant(fourSeatState({ activePlayer: 'ai2' }), 'ai');
    s = eliminated(s, 'ai');
    s = nextTurn(s);
    expect(s.activePlayer).toBe('ai3');
    expect(s.logHistory.some(l => /AI's extra turn from "Time Walk" is not taken/.test(l))).toBe(true);
  });
  it('Trouble in Pairs skips an opponent’s extra turn, never its controller’s', () => {
    const trouble = card('Trouble in Pairs', 'ai3');
    let s = grant(fourSeatState({ activePlayer: 'ai2', ai3Battlefield: [trouble] }), 'ai2');
    const up = upcomingTurn(s);
    expect(up.skipped).toHaveLength(1);
    s = nextTurn(s);
    expect(s.activePlayer).toBe('ai3');
    expect(s.currentExtraTurn).toBeUndefined();
    expect(s.logHistory.some(l => /AI2 skips the extra turn from "Time Walk" \("Trouble in Pairs"\)/.test(l))).toBe(true);
    const own = nextTurn(grant(fourSeatState({ activePlayer: 'ai2', ai3Battlefield: [trouble] }), 'ai3'));
    expect(own).toMatchObject({ activePlayer: 'ai3', currentExtraTurn: { seat: 'ai3' } });
  });
});

describe('the clock inside an extra turn', () => {
  it('keys step triggers, once-per-turn latches and end steps apart from the turn before', () => {
    const base = twoSeatState({ activePlayer: 'player', turnNumber: 3, currentPhase: 'upkeep' });
    const extra = { ...base, currentExtraTurn: { id: 'x', seat: 'player', slot: turnOrdinal(base), slotSeat: 'player', index: 1 } };
    expect(phaseTriggerKey(extra)).not.toBe(phaseTriggerKey(base));
    expect(turnKeyOf(extra)).not.toBe(turnKeyOf(base));
    expect(extraTurnTag(base)).toBe('');
    const ends = [{ ...base, currentPhase: 'end' }, { ...extra, currentPhase: 'end' }];
    expect(endStepKeyOf(ends[1], 'player')).not.toBe(endStepKeyOf(ends[0], 'player'));
  });
  it('upkeep triggers fire again in the extra turn', () => {
    const mine = perm('player', 'mine', 'Howling Mine', 'Artifact', { rulesText: 'At the beginning of each player’s draw step, if this artifact is untapped, that player draws an additional card.' });
    const upkeeper = perm('player', 'upk', 'Upkeeper', 'Enchantment', { rulesText: 'At the beginning of your upkeep, you gain 1 life.' });
    let s = twoSeatState({ activePlayer: 'player', priorityPlayer: 'player', turnNumber: 3, currentPhase: 'upkeep', playerBattlefield: [mine, upkeeper] });
    const gained = (st) => (st.stack.length ? resolveTop(st) : st).playerLife;
    s = beginPhaseTriggers(s);
    const life = gained(s);
    expect(life).toBe(41);
    s = grant({ ...s, stack: [], playerLife: life }, 'player');
    s = nextTurn(s);
    s = progressPhase(s);
    expect(s.currentPhase).toBe('upkeep');
    s = beginPhaseTriggers(s);
    expect(gained(s)).toBe(42);
  });
  it('"until the end of your next turn" counts from the chain’s slot', () => {
    const s = fourSeatState({ activePlayer: 'ai2', turnNumber: 5 });
    const slot = turnOrdinal(s);
    const extra = { ...s, currentExtraTurn: { id: 'x', seat: 'ai2', slot, slotSeat: 'ai2', index: 1 } };
    expect(windowExpiry(extra, 'ai2', 'endOfTurn')).toBe(slot + EXTRA_TURN_STEP);
    expect(windowExpiry(extra, 'ai2', 'endOfNextTurn')).toBe(slot + 4);
    expect(windowExpiry(extra, 'ai3', 'endOfNextTurn')).toBe(slot + 1);
    const forOther = { ...s, activePlayer: 'player', currentExtraTurn: { id: 'y', seat: 'player', slot, slotSeat: 'ai2', index: 1 } };
    expect(windowExpiry(forOther, 'player', 'endOfNextTurn')).toBe(slot + 2);
  });
  it('an impulse window granted before an opponent’s extra turn still reaches its own next turn', () => {
    let s = fourSeatState({ activePlayer: 'ai2', turnNumber: 5 });
    const until = windowExpiry(s, 'ai3', 'endOfNextTurn');
    s = grant(s, 'player');
    s = nextTurn(s);
    expect(turnOrdinal(s)).toBeLessThan(until);
    s = nextTurn(s);
    expect(s.activePlayer).toBe('ai3');
    expect(turnOrdinal(s)).toBe(until);
  });
  it('a grant and a goad "until your next turn" end when that seat’s extra turn begins', () => {
    const bear = perm('ai3', 'bear', 'Bear', 'Creature — Bear', { power: '2', toughness: '2' });
    let s = fourSeatState({ activePlayer: 'ai2', turnNumber: 5 });
    const goad = goadStamp(s, 'ai2');
    s = { ...s, ai3Battlefield: [{ ...bear, goads: [goad], nextTurnGrants: [{ keyword: 'flying', seat: 'ai2', expiresAtTurn: windowExpiry(s, 'ai2', 'endOfNextTurn') }] }] };
    expect(goadersOf(s, s.ai3Battlefield[0])).toEqual(['ai2']);
    s = nextTurn(grant(s, 'ai2'));
    const after = s.ai3Battlefield[0];
    expect(after.nextTurnGrants).toBeUndefined();
    expect(goadersOf(s, after)).toEqual([]);
  });
  it('a step timer armed in one turn is not applied to the same step of an extra turn after it', () => {
    const s = fourSeatState({ activePlayer: 'ai2', currentPhase: 'upkeep' });
    const extra = { ...s, currentExtraTurn: { id: 'x', seat: 'ai2', slot: turnOrdinal(s), slotSeat: 'ai2', index: 1 } };
    expect(stepStillArmed(extra, stepArmedOn(s))).toBe(false);
    expect(stepStillArmed(extra, stepArmedOn(extra))).toBe(true);
    expect(passIsStale({ ...s, priorityPlayer: 'ai2' }, { ...extra, priorityPlayer: 'ai2' }, 'ai2')).toBe(true);
  });
  it('predicts the next turn’s seat from the queue', () => {
    const s = grant(fourSeatState({ activePlayer: 'ai2' }), 'player');
    expect(nextTurnOf(s).activePlayer).toBe('player');
    expect(nextTurnOf(fourSeatState({ activePlayer: 'ai2' })).activePlayer).toBe('ai3');
  });
});

describe('the riders', () => {
  it('Final Fortune: the extra turn’s end step puts the loss on the stack, once', () => {
    let s = grant(fourSeatState({ activePlayer: 'ai2' }), 'ai2', { loseAtEndStep: true, sourceName: 'Final Fortune' });
    expect(s.logHistory.at(-1)).toMatch(/AI2 loses the game at the beginning of that turn's end step/);
    s = nextTurn(s);
    s = { ...s, currentPhase: 'end', priorityPlayer: 'ai2' };
    s = beginPhaseTriggers(s);
    const trigger = s.stack.find(i => i.card.extraTurnLoss);
    expect(trigger).toMatchObject({ controller: 'ai2', card: { extraTurnLoss: { loser: 'ai2', sourceName: 'Final Fortune' } } });
    expect(s.currentExtraTurn.loseAtEndStep).toBe(false);
    const done = resolveTop({ ...s, stack: [trigger] });
    expect(done.seats.ai2.eliminated).toBeTruthy();
  });
  it('the normal turn’s end step does not lose the game', () => {
    let s = grant(fourSeatState({ activePlayer: 'ai2', currentPhase: 'end' }), 'ai2', { loseAtEndStep: true });
    s = beginPhaseTriggers(s);
    expect(s.stack.some(i => i.card.extraTurnLoss)).toBe(false);
  });
  it('Savor the Moment: that turn’s untap step is skipped', () => {
    const land = { ...basic('ai2', 'tapped', 'Island', 'U'), tapped: true };
    const sick = perm('ai2', 'new', 'New', 'Creature — Bear', { summoningSickness: true });
    let s = grant(fourSeatState({ activePlayer: 'ai2', ai2Battlefield: [land, sick] }), 'ai2', { skipUntap: true, sourceName: 'Savor the Moment' });
    s = nextTurn(s);
    expect(s.ai2Battlefield.find(c => c.name === 'Island').tapped).toBe(true);
    expect(s.ai2Battlefield.find(c => c.name === 'New').summoningSickness).toBe(false);
    expect(s.logHistory.some(l => /skips the untap step of this extra turn \("Savor the Moment"\)/.test(l))).toBe(true);
  });
});

describe('the spells resolve', () => {
  it('Time Warp at an opponent, and Temporal Mastery exiling itself', () => {
    const warp = card('Time Warp', 'ai2');
    let s = fourSeatState({ activePlayer: 'ai2' });
    s = resolveTop({ ...s, stack: [castItem(warp, 'ai2', { targetCardId: 'ai' })] });
    expect(s.extraTurns).toMatchObject([{ seat: 'ai', by: 'ai2', source: 'Time Warp' }]);
    expect(s.ai2Graveyard.some(c => c.name === 'Time Warp')).toBe(true);
    const mastery = card('Temporal Mastery', 'ai2');
    let m = resolveTop({ ...fourSeatState({ activePlayer: 'ai2' }), stack: [castItem(mastery, 'ai2')] });
    expect(m.extraTurns).toMatchObject([{ seat: 'ai2' }]);
    expect(m.ai2Exile.some(c => c.name === 'Temporal Mastery')).toBe(true);
  });
  it('Perch Protection promised: the opponent’s extra turn, the Birds, the phase-out and the protection', () => {
    const perch = { ...card('Perch Protection', 'ai2'), giftPromised: 'ai3' };
    const gift = giftMutations(fourSeatState(), perch, 'ai2');
    expect(gift.mutations).toMatchObject([{ type: 'ADD_EXTRA_TURN', seat: 'ai3', controller: 'ai2' }]);
    const s = resolveTop({ ...fourSeatState({ activePlayer: 'ai2' }), stack: [castItem(perch, 'ai2')] });
    expect(s.extraTurns).toMatchObject([{ seat: 'ai3', source: 'Perch Protection' }]);
    expect(s.playerProtection?.ai2).toBeTruthy();
    expect(s.ai2Exile.some(c => c.name === 'Perch Protection')).toBe(true);
  });
});

describe('every seat', () => {
  it('the practice seat casts Time Warp at itself and holds Final Fortune', () => {
    const warp = card('Time Warp', 'ai');
    const lands = islands('ai', 5);
    const view = twoSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', aiHand: [warp], aiBattlefield: lands });
    const res = generateDummyActions(view);
    const cast = res.actions.find(a => a.type === 'CAST_SPELL');
    expect(cast).toMatchObject({ cardId: warp.instanceId, targetCardId: 'ai' });
    const fortune = card('Final Fortune', 'ai');
    const held = generateDummyActions({ ...view, aiHand: [fortune] });
    expect(held.actions.some(a => a.type === 'CAST_SPELL')).toBe(false);
    expect(held.thoughtProcess).toMatch(/Holding Final Fortune/);
  });
  it('the practice seat never promises an extra turn', () => {
    expect(aiGiftPromise(twoSeatState(), card('Perch Protection', 'ai'))).toBe(false);
  });
  it('a model seat may aim Time Warp at a seat; the validator checks it', () => {
    const warp = card('Time Warp', 'ai');
    const view = twoSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', aiHand: [warp], aiBattlefield: islands('ai', 5) });
    expect(validateAiAction(view, { type: 'CAST_SPELL', cardId: warp.instanceId, targetCardId: 'ai' }).ok).toBe(true);
    expect(validateAiAction(view, { type: 'CAST_SPELL', cardId: warp.instanceId, targetCardId: 'nobody' }).ok).toBe(false);
  });
  it('the prompt says when the turn is an extra one and which are waiting', () => {
    const base = twoSeatState({ activePlayer: 'ai', priorityPlayer: 'ai' });
    const s = { ...base, currentExtraTurn: { id: 'x', seat: 'ai', slot: turnOrdinal(base), slotSeat: 'ai', index: 1, source: 'Final Fortune', loseAtEndStep: true, loser: 'ai' },
      extraTurns: [{ id: 'y', seat: 'player', source: 'Time Warp' }] };
    const prompt = compileGameStatePrompt(s);
    expect(prompt).toMatch(/This is an EXTRA turn for AI \(from "Final Fortune"\) — AI loses the game at the beginning of this turn's end step/);
    expect(prompt).toMatch(/Extra turns waiting after this one, in order: PLAYER \("Time Warp"\)/);
  });
  it('the mirror carries the chain’s slot seat; a scenario keeps the queue', async () => {
    const s = { ...twoSeatState({ activePlayer: 'player' }), currentExtraTurn: { id: 'x', seat: 'player', slot: 6, slotSeat: 'player', index: 1 }, extraTurns: [{ id: 'y', seat: 'ai', by: 'player' }] };
    const swapped = swapSeats(s, 'player', 'ai');
    expect(swapped.currentExtraTurn).toMatchObject({ seat: 'ai', slotSeat: 'ai' });
    expect(swapped.extraTurns).toMatchObject([{ seat: 'player', by: 'ai' }]);
    const round = (await loadScenario(JSON.parse(JSON.stringify(toScenario(s, { mode: 'capture' }))))).state;
    expect(round.currentExtraTurn).toMatchObject({ seat: 'player', slot: 6, index: 1 });
    expect(round.extraTurns).toMatchObject([{ seat: 'ai' }]);
  });
});

describe('Trouble in Pairs\u2019 draw trigger', () => {
  const trouble = () => card('Trouble in Pairs', 'ai3');
  const ability = () => compileAbilities(trouble()).find(a => a.kind === 'triggered');
  it('compiles the three-event compound whole', () => {
    expect(ability()).toMatchObject({ opponentSecondEvent: true, confidence: 'parsed', effects: [{ kind: 'draw', who: 'you', amount: 1 }] });
  });
  it('matches an opponent\u2019s second draw and second spell, never the controller\u2019s, never the first', () => {
    const t = ability(), c = trouble();
    const at = (eventType, extra) => triggerMatches(t, c, eventType, { controller: 'ai3', ...extra });
    expect(at('draw', { subjectController: 'ai', drawIndex: 2 })).toBe(true);
    expect(at('draw', { subjectController: 'ai', drawIndex: 1 })).toBe(false);
    expect(at('draw', { subjectController: 'ai3', drawIndex: 2 })).toBe(false);
    expect(at('cast', { subjectController: 'ai', castOrdinal: 2 })).toBe(true);
    expect(at('cast', { subjectController: 'ai', castOrdinal: 3 })).toBe(false);
    expect(at('playerAttack', { subjectController: 'ai', defender: 'ai3', attackerCount: 2 })).toBe(true);
    expect(at('playerAttack', { subjectController: 'ai', defender: 'ai3', attackerCount: 1 })).toBe(false);
    expect(at('playerAttack', { subjectController: 'ai', defender: 'ai2', attackerCount: 3 })).toBe(false);
  });
  it('an opponent attacking with two creatures puts it on the stack, with one does not', () => {
    const bears = (n) => Array.from({ length: n }, (_, i) => perm('ai', `b${i}_${++seq}`, 'Bear', 'Creature — Bear', { power: '2', toughness: '2' }));
    const two = bears(2);
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'declareAttackers', aiBattlefield: two, ai3Battlefield: [trouble()] });
    const res = declareAttackers(s, 'ai', two.map(b => ({ cardId: b.instanceId, defender: 'ai3' })));
    expect(res.state.stack.some(i => i.controller === 'ai3' && /Trouble in Pairs/.test(i.card.name))).toBe(true);
    const one = bears(1);
    const lone = declareAttackers({ ...s, aiBattlefield: one }, 'ai', [{ cardId: one[0].instanceId, defender: 'ai3' }]);
    expect(lone.state.stack.some(i => /Trouble in Pairs/.test(i.card.name))).toBe(false);
  });
  it('an opponent\u2019s second draw of the turn draws its controller a card', () => {
    const lib = (owner) => Array.from({ length: 5 }, (_, i) => perm(owner, `l${i}_${++seq}`, `Card ${i}`, 'Sorcery'));
    let s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', aiLibrary: lib('ai'), ai3Library: lib('ai3'), ai3Battlefield: [trouble()] });
    const fired = [];
    const flush = (st) => (st.pendingDrawEvents || []).reduce((acc, ev) => { const r = emitEvent({ ...acc, pendingDrawEvents: [] }, ev); fired.push(...r.fired); return r.state; }, { ...st, pendingDrawEvents: [] });
    s = flush(drawCards(s, 'ai', 1));
    expect(fired).toEqual([]);
    s = flush(drawCards(s, 'ai', 1));
    expect(fired).toEqual(['Trouble in Pairs']);
    while (s.stack.length) s = resolveTop(s);
    expect(s.ai3Hand).toHaveLength(1);
  });
});

describe('Teferi, Master of Time', () => {
  it('his loyalty abilities take instant timing, and the line is claimed', () => {
    const abilities = compileAbilities(card('Teferi, Master of Time')).filter(a => a.kind === 'loyalty');
    expect(abilities).toHaveLength(3);
    expect(abilities.every(a => a.timing === 'instant')).toBe(true);
    expect(staticClauseServed(card('Teferi, Master of Time'), "You may activate loyalty abilities of Teferi on any player's turn any time you could cast an instant.")).toBe(true);
    expect(compileAbilities(card('Elspeth, Storm Slayer')).filter(a => a.kind === 'loyalty').every(a => a.timing === 'sorcery')).toBe(true);
  });
  it('he may activate once in each player\u2019s turn: every untap step gives the mark back', () => {
    const teferi = card('Teferi, Master of Time', 'ai3', { loyaltyActivatedThisTurn: true, counters: { loyalty: 3 } });
    const elspeth = card('Elspeth, Storm Slayer', 'ai3', { loyaltyActivatedThisTurn: true, counters: { loyalty: 5 } });
    const s = nextTurn(fourSeatState({ activePlayer: 'ai2', ai3Battlefield: [teferi, elspeth] }));
    expect(s.activePlayer).toBe('ai3');
    const again = nextTurn({ ...s, ai3Battlefield: s.ai3Battlefield.map(c => ({ ...c, loyaltyActivatedThisTurn: true })) });
    expect(again.activePlayer).toBe('player');
    expect(again.ai3Battlefield.find(c => c.name === 'Teferi, Master of Time').loyaltyActivatedThisTurn).toBe(false);
    expect(again.ai3Battlefield.find(c => c.name === 'Elspeth, Storm Slayer').loyaltyActivatedThisTurn).toBe(true);
  });
});
