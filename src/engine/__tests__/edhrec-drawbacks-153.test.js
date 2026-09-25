// EDHREC cluster 153 — the drawback creatures: Phyrexian Negator's "sacrifice
// that many permanents"; Mindslicer's "each player discards their hand"; Eater
// of Days' skipped turns; Leveler and Inverter of Truth's exiled library;
// Worldgorger Dragon's linked exile and return; Bane of Bala Ged's defending
// player exile; Breaker of Armies' block requirement; Hellcarver Demon's free
// casts; Boldwyr Heavyweights' gift search; Magus of the Wheel's activated
// wheel; Sting's untap. Every oracle string is real Scryfall text
// (fixtures/edhrec-drawbacks-153.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-drawbacks-153.json';
import { fourSeatState, human } from './deckd.fixture';
import { compileAbilities, toMutations } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { resumeRequest } from '../requests';
import { applyMutations } from '../mutations';
import { emitEvent } from '../events';
import { nextTurnOf } from '../phases';
import { upcomingTurn } from '../../services/gameEngine';
import { requiredBlockPlan, blockPlanProblem, lureCount } from '../blockRequirements';
import { staticClauseServed, computeStatics } from '../statics';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

const ctx = { forceStackTriggers: true, tokensData: [] };
let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const names = cards => (cards || []).map(c => c.name).sort();
const trig = c => compileAbilities(c).find(a => a.kind === 'triggered');
const resolveTop = (s, c = ctx) => { const r = resolveScriptedItem(s, s.stack.at(-1), c); expect(r.handled).toBe(true); return r.state; };
const answer = (s, ids) => resumeRequest(s, JSON.parse(JSON.stringify(s.pendingResolutionChoice)), ids, ctx).state;
const act = (state, side, action) => fromView(applyAiAction(viewFor(state, side), swapAction(action, side, 'ai'), ctx).state, side);
const forests = (side, n) => Array.from({ length: n }, () => card('Forest', side));

describe('Phyrexian Negator', () => {
  it('dealt 3 damage, its controller sacrifices three permanents — the weakest, for an engine seat', () => {
    const negator = card('Phyrexian Negator', 'ai');
    const s = fourSeatState({ aiBattlefield: [negator, card('Colossal Dreadmaw', 'ai'), ...forests('ai', 3)] });
    const fired = emitEvent(s, { type: 'damageReceived', controller: 'ai', subject: negator, payload: { damage: 3 } }, ctx).state;
    expect(fired.stack).toHaveLength(1);
    const done = resolveTop(fired);
    expect(names(done.aiBattlefield)).toEqual(['Colossal Dreadmaw', 'Phyrexian Negator']);
    expect(names(done.aiGraveyard)).toEqual(['Forest', 'Forest', 'Forest']);
  });
  it('more damage than permanents: every one of them', () => {
    const negator = card('Phyrexian Negator', 'ai');
    const s = fourSeatState({ aiBattlefield: [negator, card('Forest', 'ai')] });
    const done = resolveTop(emitEvent(s, { type: 'damageReceived', controller: 'ai', subject: negator, payload: { damage: 5 } }, ctx).state);
    expect(done.aiBattlefield).toEqual([]);
  });
});

describe('Mindslicer', () => {
  it('dies: every player discards their hand', () => {
    const slicer = card('Mindslicer', 'ai');
    const s = fourSeatState({ playerHand: [card('Forest', 'player'), card('Lightning Bolt', 'player')], aiHand: [card('Island', 'ai')], ai3Hand: [card('Swamp', 'ai3')] });
    const done = applyMutations(s, toMutations(trig(slicer), { state: s, controller: 'ai', sourceCard: slicer }), 'ai', ctx);
    expect(done.playerHand).toEqual([]);
    expect(done.aiHand).toEqual([]);
    expect(done.ai3Hand).toEqual([]);
    expect(names(done.playerGraveyard)).toEqual(['Forest', 'Lightning Bolt']);
  });
});

describe('Eater of Days', () => {
  it('its controller skips their next two turns', () => {
    const eater = card('Eater of Days', 'ai');
    const s = fourSeatState({ activePlayer: 'ai' });
    const done = applyMutations(s, toMutations(trig(eater), { state: s, controller: 'ai', sourceCard: eater }), 'ai', ctx);
    expect(done.turnSkips).toEqual({ ai: 2 });
    // From the human's turn: ai's turn is skipped, ai2 takes the next.
    const next = nextTurnOf({ ...done, activePlayer: 'player' });
    expect(next.activePlayer).toBe('ai2');
    expect(next.turnSkips).toEqual({ ai: 1 });
    expect(upcomingTurn({ ...done, activePlayer: 'player' }).logs).toContain('[Turn] AI skips their turn.');
    // Two players: the other seat takes turn after turn until the skips are spent.
    const two = { ...done, seats: { player: { kind: 'human' }, ai: { kind: 'ai' }, ai2: { kind: 'ai', eliminated: true }, ai3: { kind: 'ai', eliminated: true } }, activePlayer: 'player' };
    const first = nextTurnOf(two);
    expect(first.activePlayer).toBe('player');
    const second = nextTurnOf({ ...two, turnSkips: first.turnSkips });
    expect(second.activePlayer).toBe('player');
    expect(nextTurnOf({ ...two, turnSkips: second.turnSkips }).activePlayer).toBe('ai');
  });
  it('an extra turn is skipped too', () => {
    const s = fourSeatState({ activePlayer: 'player', turnSkips: { ai: 1 }, extraTurns: [{ id: 'x1', seat: 'ai', source: 'Time Walk' }] });
    const next = nextTurnOf(s);
    expect(next.turnsSkipped).toEqual([{ seat: 'ai', extra: true }]);
    expect(next.activePlayer).toBe('ai');
    expect(next.turnSkips).toEqual({});
  });
});

describe('Leveler and Inverter of Truth', () => {
  it('Leveler exiles the whole library', () => {
    const leveler = card('Leveler', 'ai');
    const s = fourSeatState({ aiLibrary: [card('Forest', 'ai'), card('Island', 'ai'), card('Swamp', 'ai')] });
    const done = applyMutations(s, toMutations(trig(leveler), { state: s, controller: 'ai', sourceCard: leveler }), 'ai', ctx);
    expect(done.aiLibrary).toEqual([]);
    expect(names(done.aiExile)).toEqual(['Forest', 'Island', 'Swamp']);
  });
  it('Inverter of Truth: the library exiled face down, then the graveyard shuffled in', () => {
    const inverter = card('Inverter of Truth', 'ai');
    const s = fourSeatState({ aiLibrary: [card('Forest', 'ai'), card('Island', 'ai')], aiGraveyard: [card('Colossal Dreadmaw', 'ai'), card('Lightning Bolt', 'ai')] });
    const done = applyMutations(s, toMutations(trig(inverter), { state: s, controller: 'ai', sourceCard: inverter }), 'ai', ctx);
    expect(names(done.aiLibrary)).toEqual(['Colossal Dreadmaw', 'Lightning Bolt']);
    expect(done.aiGraveyard).toEqual([]);
    expect(done.aiExile.every(c => c.faceDown)).toBe(true);
    expect(names(done.aiExile)).toEqual(['Forest', 'Island']);
  });
});

describe('Worldgorger Dragon', () => {
  it('exiles every other permanent its controller controls, and its departure returns them to their owners', () => {
    const dragon = card('Worldgorger Dragon', 'ai');
    const stolen = card('Grizzly Bears', 'player');
    const s = fourSeatState({ aiBattlefield: [dragon, card('Sol Ring', 'ai'), card('Forest', 'ai'), stolen], playerBattlefield: [card('Island', 'player')] });
    const [enters, leaves] = compileAbilities(dragon).filter(a => a.kind === 'triggered');
    const gone = applyMutations(s, toMutations(enters, { state: s, controller: 'ai', sourceCard: dragon }), 'ai', ctx);
    expect(names(gone.aiBattlefield)).toEqual(['Worldgorger Dragon']);
    expect(names(gone.aiExile)).toEqual(['Forest', 'Sol Ring']);
    expect(names(gone.playerExile)).toEqual(['Grizzly Bears']);
    expect(names(gone.playerBattlefield)).toEqual(['Island']);
    // The Dragon leaves: everything it exiled returns, under its owner's control.
    const left = { ...gone, aiBattlefield: [], aiGraveyard: [dragon] };
    const back = applyMutations(left, toMutations(leaves, { state: left, controller: 'ai', sourceCard: dragon }), 'ai', ctx);
    expect(names(back.aiBattlefield)).toEqual(['Forest', 'Sol Ring']);
    expect(names(back.playerBattlefield)).toEqual(['Grizzly Bears', 'Island']);
    expect(back.aiExile).toEqual([]);
    // Another object's exile is not this one's.
    const other = { ...dragon, enteredAt: 999 };
    expect(toMutations(leaves, { state: gone, controller: 'ai', sourceCard: other })).toEqual([]);
  });
});

describe('Bane of Bala Ged', () => {
  const stackBane = (s, bane, defender) => ({ ...s, stack: [{ instanceId: 'bane_trig', controller: bane.owner,
    card: { name: 'Bane of Bala Ged Attack Trigger', isTrigger: true, instanceId: `${bane.instanceId}_attack_trigger`, originalCard: bane, ability: trig(bane) },
    triggerContext: { eventType: 'attack', subjectController: bane.owner, subject: bane, payload: { defender } } }] });
  it('an engine defender exiles its two least valuable permanents', () => {
    const bane = card('Bane of Bala Ged', 'ai');
    const s = stackBane(fourSeatState({ aiBattlefield: [bane], ai2Battlefield: [card('Colossal Dreadmaw', 'ai2'), card('Forest', 'ai2'), card('Sol Ring', 'ai2')] }), bane, 'ai2');
    const done = resolveTop(s);
    expect(names(done.ai2Battlefield)).toEqual(['Colossal Dreadmaw']);
    expect(names(done.ai2Exile)).toEqual(['Forest', 'Sol Ring']);
  });
  it('a human defender is asked which two', () => {
    const bane = card('Bane of Bala Ged', 'ai');
    let s = human(stackBane(fourSeatState({ aiBattlefield: [bane], playerBattlefield: [card('Colossal Dreadmaw', 'player'), card('Forest', 'player'), card('Sol Ring', 'player')] }), bane, 'player'), 'player');
    s = resolveTop(s);
    expect(s.pendingResolutionChoice).toMatchObject({ kind: 'cards', who: 'player', min: 2, max: 2 });
    const pick = s.playerBattlefield.filter(c => c.name !== 'Forest').map(c => c.instanceId);
    s = answer(s, pick);
    expect(names(s.playerBattlefield)).toEqual(['Forest']);
    expect(names(s.playerExile)).toEqual(['Colossal Dreadmaw', 'Sol Ring']);
    expect(s.stack).toEqual([]);
  });
});

describe('Breaker of Armies', () => {
  it('every creature able to block it must, and a block elsewhere is short of the requirement', () => {
    const breaker = card('Breaker of Armies', 'ai', { attacking: true, attackingPlayer: 'player' });
    const bears = card('Grizzly Bears', 'player'), maw = card('Colossal Dreadmaw', 'player'), tapped = card('Grizzly Bears', 'player', { tapped: true });
    const other = card('Grizzly Bears', 'ai', { attacking: true, attackingPlayer: 'player' });
    const s = fourSeatState({ activePlayer: 'ai', currentPhase: 'declareBlockers', aiBattlefield: [breaker, other], playerBattlefield: [bears, maw, tapped] });
    expect(lureCount(s, breaker, computeStatics(s))).toBe(1);
    const plan = requiredBlockPlan(s, 'player');
    expect(plan.assignments.map(p => p.attackerId)).toEqual([breaker.instanceId, breaker.instanceId]);
    expect(blockPlanProblem(s, 'player', [])).toMatch(/required to block/);
    expect(blockPlanProblem(s, 'player', [{ blockerId: bears.instanceId, attackerId: other.instanceId }, { blockerId: maw.instanceId, attackerId: breaker.instanceId }])).toMatch(/required to block/);
    expect(blockPlanProblem(s, 'player', plan.assignments)).toBeNull();
  });
  it('the static sentence is claimed', () => {
    expect(staticClauseServed(card('Breaker of Armies', 'ai'), 'All creatures able to block this creature do so.')).toBe(true);
    expect(staticClauseServed(card('Master of Cruelties', 'ai'), 'This creature can only attack alone.')).toBe(true);
  });
});

describe('Hellcarver Demon', () => {
  it('everything else sacrificed, the hand discarded, the top six exiled and offered to cast free', () => {
    const demon = card('Hellcarver Demon', 'player');
    const lib = [card('Lightning Bolt', 'player'), card('Grizzly Bears', 'player'), card('Forest', 'player'), card('Island', 'player'),
      card('Colossal Dreadmaw', 'player'), card('Swamp', 'player'), card('Sol Ring', 'player')];
    let s = human(fourSeatState({ activePlayer: 'player', playerBattlefield: [demon, card('Forest', 'player'), card('Sol Ring', 'player')],
      playerHand: [card('Island', 'player')], playerLibrary: lib }), 'player');
    s = { ...s, stack: [{ instanceId: 'hell_trig', controller: 'player',
      card: { name: 'Hellcarver Demon Trigger', isTrigger: true, instanceId: `${demon.instanceId}_cd`, originalCard: demon, ability: trig(demon) },
      triggerContext: { eventType: 'combatDamageToPlayer', subjectController: 'player', subject: demon, payload: { damage: 6 } } }] };
    const done = resolveTop(s);
    expect(names(done.playerBattlefield)).toEqual(['Hellcarver Demon']);
    expect(done.playerHand).toEqual([]);
    expect(done.playerExile).toHaveLength(6);
    expect(done.playerLibrary.map(c => c.name)).toEqual(['Sol Ring']);
    expect(done.pendingResolutionCast).toMatchObject({ controller: 'player', multiple: true });
    // Lands are never cast: the four spells are offered.
    expect(done.pendingResolutionCast.cardIds).toHaveLength(3);
  });
});

describe('Boldwyr Heavyweights', () => {
  it('each opponent may put a creature card from their library onto the battlefield; its controller does not', () => {
    const giant = card('Boldwyr Heavyweights', 'ai');
    const s = { ...fourSeatState({ activePlayer: 'ai', aiBattlefield: [giant], aiLibrary: [card('Colossal Dreadmaw', 'ai')],
      ai2Library: [card('Grizzly Bears', 'ai2'), card('Colossal Dreadmaw', 'ai2'), card('Forest', 'ai2')], ai3Library: [card('Forest', 'ai3')],
      playerLibrary: [card('Grizzly Bears', 'player')] }), seats: { player: { kind: 'ai' }, ai: { kind: 'ai' }, ai2: { kind: 'ai' }, ai3: { kind: 'ai' } } };
    const stacked = { ...s, stack: [{ instanceId: 'bold_trig', controller: 'ai',
      card: { name: 'Boldwyr Heavyweights Trigger', isTrigger: true, instanceId: `${giant.instanceId}_etb`, originalCard: giant, ability: trig(giant) },
      triggerContext: { eventType: 'etb', subjectController: 'ai', subject: giant } }] };
    const done = resolveTop(stacked);
    expect(names(done.ai2Battlefield)).toEqual(['Colossal Dreadmaw']);
    expect(names(done.playerBattlefield)).toEqual(['Grizzly Bears']);
    expect(done.ai3Battlefield).toEqual([]);
    expect(names(done.aiBattlefield)).toEqual(['Boldwyr Heavyweights']);
  });
});

describe('Magus of the Wheel and Sting', () => {
  it('Magus of the Wheel\'s activation wheels every hand', () => {
    const magus = card('Magus of the Wheel', 'ai');
    const ability = compileAbilities(magus).find(a => a.kind === 'activated');
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', aiBattlefield: [magus, card('Forest', 'ai'), card('Forest', 'ai')], aiManaPool: { R: 2 },
      aiHand: [card('Island', 'ai')], aiLibrary: Array.from({ length: 8 }, () => card('Swamp', 'ai')), ai2Library: Array.from({ length: 8 }, () => card('Swamp', 'ai2')),
      ai3Library: Array.from({ length: 8 }, () => card('Swamp', 'ai3')), playerLibrary: Array.from({ length: 8 }, () => card('Swamp', 'player')) });
    const stacked = act(s, 'ai', { type: 'ACTIVATE_ABILITY', cardId: magus.instanceId, abilityId: ability.id });
    expect(stacked.stack).toHaveLength(1);
    const done = resolveTop(stacked);
    expect(done.aiHand).toHaveLength(7);
    expect(done.ai2Hand).toHaveLength(7);
  });
  it('Sting untaps the creature it is attached to at the beginning of each combat', () => {
    const bears = card('Grizzly Bears', 'ai', { tapped: true });
    const sting = card('Sting, the Glinting Dagger', 'ai', { attachedTo: bears.instanceId });
    const s = fourSeatState({ aiBattlefield: [bears, sting] });
    const done = applyMutations(s, toMutations(trig(sting), { state: s, controller: 'ai', sourceCard: sting }), 'ai', ctx);
    expect(done.aiBattlefield.find(c => c.name === 'Grizzly Bears').tapped).toBe(false);
  });
});
