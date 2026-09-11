// EDHREC top-1000 — the life and draw EVENT cluster: "Whenever you gain life,
// target opponent loses THAT MUCH life" (Sanguine Bond, Vito, Enduring
// Tenacity), "Whenever an opponent loses life, you gain that much life"
// (Exquisite Blood, Bloodthirsty Conqueror), "Whenever an opponent draws a
// card, THEY lose 2 life" (Sheoldred) and the bare gain trigger (Ajani's
// Pridemate).
//
// Three shared pieces, none of them a card: a `lifeGained` event emitted by
// the three life writers with what actually landed; "that much" bound to
// the firing event's amount (and refused whole without one); "they" read as
// the event's actor, the seat "that player" already named.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, toMutations, stackedEffectRequired } from '../abilities';
import { applyMutations } from '../mutations';
import { emitEvent, triggerReachable } from '../events';
import { resolveScriptedItem } from '../resolution';
import { resolveCombatDamage } from '../../services/combatResolve';
import { applyCombatDamageBatch } from '../combatDamage';
import { resumeRequest } from '../requests';
import { runStateBasedActions } from '../sba';
import { isEliminated, liveSeats } from '../seats';
// Registers the 'compiledAudience' resumer at load, as Tabletop's import does.
import '../abilityTriggers';
import {
  fourSeatState, twoSeatState, human, lifeOf, top, archfiend, nighthawk, bear,
  sanguineBond, vito, exquisiteBlood, conqueror, tenacity, sheoldred, pridemate
} from './deckd.fixture';

const gain = (state, target, amount, controller = target) =>
  applyMutations(state, [{ type: 'CHANGE_LIFE', target, amount }], controller, {});
const lose = (state, target, amount, controller = target) =>
  applyMutations(state, [{ type: 'CHANGE_LIFE', target, amount: -amount }], controller, {});
// Resolve the stack to empty, running state-based actions between resolutions
// as the step funnel does; stops once the game is over.
const resolveAll = (state, max = 20, stop = () => false) => {
  let s = state, guard = 0;
  while (s.stack?.length && !stop(s) && guard++ < max) {
    const r = resolveScriptedItem(s, top(s), {});
    if (!r.handled) throw new Error(`unhandled: ${top(s).card.name}`);
    s = runStateBasedActions(r.state, {});
  }
  if (s.stack?.length && !stop(s)) throw new Error(`stack still holds ${s.stack.length} after ${max} resolutions`);
  return s;
};
// At two seats the game's end is the service layer's call (state-based
// actions eliminate seats only at a wider table), so a two-seat loop stops
// where the game would: a life total at zero.
const twoSeatGameOver = (s) => s.aiLife <= 0 || s.playerLife <= 0;
// The same rule at a wider table: state-based actions eliminate seats while
// three or more are live; the last two are the service layer's game end.
const tableGameOver = (s) => liveSeats(s).length <= 2 && liveSeats(s).some(seat => s[`${seat}Life`] <= 0);
const names = (s) => (s.stack || []).map(i => i.card.name);
const triggerOf = (card, i = 0) => compileAbilities(card).filter(a => a.kind === 'triggered')[i];

describe('the compiler', () => {
  it('reads "that much" as the event\'s amount, with the sign and the audience beside it', () => {
    const bond = triggerOf(sanguineBond('player'));
    expect(bond.trigger).toBe('Whenever you gain life');
    expect(bond.effects).toMatchObject([{ kind: 'life', amount: 'thatMuch', sign: -1, who: 'opponent', scope: 'target' }]);
    expect(triggerOf(exquisiteBlood('player')).effects).toMatchObject([{ kind: 'life', amount: 'thatMuch', sign: 1, who: 'you' }]);
    expect(triggerOf(conqueror('player')).effects).toMatchObject([{ kind: 'life', amount: 'thatMuch', sign: 1, who: 'you' }]);
    expect(triggerOf(vito('player')).effects).toEqual(bond.effects);
    expect(triggerOf(tenacity('player')).effects).toEqual(bond.effects);
    // The rung resolves it with the payload in hand; inline there is nothing to read.
    [sanguineBond, exquisiteBlood, vito, tenacity, conqueror].forEach(mk => expect(stackedEffectRequired(triggerOf(mk('player')))).toBe(true));
  });

  it('reads "they lose 2 life" as the event\'s actor, the seat "that player" already named', () => {
    const drawn = triggerOf(sheoldred('player'), 1);
    expect(drawn.trigger).toBe('Whenever an opponent draws a card');
    expect(drawn.effects).toEqual([{ kind: 'subjectControllerLifeLoss', amount: 2, raw: 'they lose 2 life.' }]);
  });

  it('every trigger in the cluster reaches the bus', () => {
    [sanguineBond, vito, exquisiteBlood, conqueror, tenacity, pridemate].forEach(mk => {
      const card = mk('player');
      expect(triggerReachable(card, triggerOf(card))).toBe(true);
    });
    expect(triggerReachable(sheoldred('player'), triggerOf(sheoldred('player'), 1))).toBe(true);
  });

  it('"that much" emits nothing without an event amount, and the event\'s amount with one', () => {
    const card = sanguineBond('player');
    const ability = triggerOf(card);
    const state = twoSeatState({ playerBattlefield: [card] });
    expect(toMutations(ability, { controller: 'player', sourceCard: card, state })).toEqual([]);
    expect(toMutations(ability, { controller: 'player', sourceCard: card, state, lifeGained: 4 }))
      .toEqual([{ type: 'CHANGE_LIFE', target: 'ai', amount: -4 }]);
    const blood = exquisiteBlood('player');
    expect(toMutations(triggerOf(blood), { controller: 'player', sourceCard: blood, state, lifeLost: 3, affectedPlayer: 'ai' }))
      .toEqual([{ type: 'CHANGE_LIFE', target: 'player', amount: 3 }]);
  });
});

describe('two seats', () => {
  it('Sanguine Bond: a gain fires the trigger onto the stack, and resolving it drains the opponent that much', () => {
    const s = gain(twoSeatState({ playerBattlefield: [sanguineBond('player')] }), 'player', 3);
    expect(s.playerLife).toBe(43);
    expect(names(s)).toEqual(['Sanguine Bond Life Gain Trigger']);
    expect(s.logHistory.join('\n')).toMatch(/\[Trigger\] PLAYER gains 3 life — Sanguine Bond trigger\(s\) go on the Stack\./);
    const after = resolveAll(s);
    expect(lifeOf(after)).toEqual({ player: 43, ai: 37 });
  });

  it('Exquisite Blood and Bloodthirsty Conqueror: an opponent\'s loss gains its controller that much; its own loss gains nothing', () => {
    for (const mk of [exquisiteBlood, conqueror]) {
      const s = resolveAll(lose(twoSeatState({ playerBattlefield: [mk('player')] }), 'ai', 4));
      expect(lifeOf(s)).toEqual({ player: 44, ai: 36 });
      const own = lose(twoSeatState({ playerBattlefield: [mk('player')] }), 'player', 4);
      expect(own.stack).toEqual([]);
      expect(own.playerLife).toBe(36);
    }
  });

  it('Vito and Enduring Tenacity take the same path as Sanguine Bond', () => {
    for (const mk of [vito, tenacity]) {
      const s = resolveAll(gain(twoSeatState({ playerBattlefield: [mk('player')] }), 'player', 2));
      expect(lifeOf(s)).toEqual({ player: 42, ai: 38 });
    }
  });

  it('Sheoldred: an opponent\'s draw costs them 2, its controller\'s draw gains 2', () => {
    const base = twoSeatState({ playerBattlefield: [sheoldred('player')] });
    const theirs = resolveAll(emitEvent(base, { type: 'draw', controller: 'ai' }, {}).state);
    expect(lifeOf(theirs)).toEqual({ player: 40, ai: 38 });
    const mine = resolveAll(emitEvent(base, { type: 'draw', controller: 'player' }, {}).state);
    expect(lifeOf(mine)).toEqual({ player: 42, ai: 40 });
  });

  it("Ajani's Pridemate grows on a gain, and a forbidden gain is no gain at all", () => {
    const grown = resolveAll(gain(twoSeatState({ playerBattlefield: [pridemate('player')] }), 'player', 1));
    expect(grown.playerBattlefield.find(c => c.name === "Ajani's Pridemate").counters).toEqual({ '+1/+1': 1 });
    const forbidden = gain(twoSeatState({ playerBattlefield: [pridemate('player')], aiBattlefield: [archfiend('ai')] }), 'player', 3);
    expect(forbidden.playerLife).toBe(40);
    expect(forbidden.stack).toEqual([]);
  });

  it('non-combat lifelink is a gain the bond sees', () => {
    const hawk = nighthawk('player');
    const s = twoSeatState({ playerBattlefield: [hawk, sanguineBond('player')], aiBattlefield: [bear('ai', 'victim')] });
    const hit = applyMutations(s, [{ type: 'DAMAGE_CREATURE', cardId: 'ai_victim', amount: 2, sourceCard: hawk, sourceSide: 'player' }], 'player', {});
    expect(hit.playerLife).toBe(42);
    expect(names(hit)).toEqual(['Sanguine Bond Life Gain Trigger']);
    expect(lifeOf(resolveAll(hit))).toEqual({ player: 42, ai: 38 });
  });

  it('combat lifelink is a gain the bond sees, beside the loss the damage already reported', () => {
    const hawk = { ...nighthawk('player'), attacking: true, tapped: true, attackingPlayer: 'ai' };
    const s = twoSeatState({
      playerBattlefield: [hawk, sanguineBond('player')],
      currentPhase: 'declareBlockers', activePlayer: 'player', priorityPlayer: 'ai', attackersDeclared: true, blocksDeclared: true
    });
    const batch = resolveCombatDamage(s).steps[0];
    expect(batch.lifeGainBySeat).toEqual({ ai: 0, player: 2 });
    expect(lifeOf(batch.state)).toEqual({ player: 42, ai: 38 });
    const stacked = applyCombatDamageBatch(batch, {});
    expect(names(stacked)).toEqual(['Sanguine Bond Life Gain Trigger']);
    expect(lifeOf(resolveAll(stacked))).toEqual({ player: 42, ai: 36 });
  });

  it('Sanguine Bond + Exquisite Blood is the loop it is printed to be, and it ends when the opponent is out of life', () => {
    const s = lose(twoSeatState({ playerBattlefield: [sanguineBond('player'), exquisiteBlood('player')] }), 'ai', 1);
    const end = resolveAll(s, 200, twoSeatGameOver);
    expect(end.aiLife).toBe(0);
    // 39 gains landed before the game ended on the fortieth loss; the trigger
    // that loss raised is still on the stack when the game stops.
    expect(end.playerLife).toBe(79);
    expect(names(end)).toEqual(['Exquisite Blood Life Loss Trigger']);
  });
});

describe('four seats', () => {
  it('an AI controller\'s "target opponent" is chosen by the seat model: exactly one opponent loses that much', () => {
    const s = resolveAll(gain(fourSeatState({ ai2Battlefield: [sanguineBond('ai2')] }), 'ai2', 5));
    const life = lifeOf(s);
    expect(life.ai2).toBe(45);
    const losses = ['player', 'ai', 'ai3'].map(seat => 40 - life[seat]);
    expect(losses.filter(n => n === 5)).toHaveLength(1);
    expect(losses.filter(n => n === 0)).toHaveLength(2);
  });

  it('a human controller with three live opponents is asked, and the answer drains the chosen seat', () => {
    const s = gain(human(fourSeatState({ playerBattlefield: [sanguineBond('player')] }), 'player'), 'player', 5);
    const r = resolveScriptedItem(s, top(s), {});
    expect(r.handled).toBe(true);
    const request = r.state.pendingPlayerChoice;
    expect(request).toBeTruthy();
    expect(request.among).toEqual(['ai', 'ai2', 'ai3']);
    expect(request.sourceCardName).toBe('Sanguine Bond');
    const answered = resumeRequest(r.state, request, 'ai3', {});
    expect(answered.request).toBeNull();
    expect(lifeOf(answered.state)).toEqual({ player: 45, ai: 40, ai2: 40, ai3: 35 });
  });

  it('Exquisite Blood hears every opponent and never its controller', () => {
    const board = fourSeatState({ playerBattlefield: [exquisiteBlood('player')] });
    expect(lifeOf(resolveAll(lose(board, 'ai2', 4)))).toEqual({ player: 44, ai: 40, ai2: 36, ai3: 40 });
    expect(lifeOf(resolveAll(lose(board, 'ai', 2)))).toEqual({ player: 42, ai: 38, ai2: 40, ai3: 40 });
    const own = lose(board, 'player', 2);
    expect(own.stack).toEqual([]);
  });

  it('the bond-and-blood loop walks the whole table: each opponent is drained out in turn, and it stops when none is left', () => {
    const s = lose(fourSeatState({ ai2Battlefield: [sanguineBond('ai2'), exquisiteBlood('ai2')] }), 'player', 1);
    const end = resolveAll(s, 600, tableGameOver);
    // Two opponents were eliminated by state-based actions as the loop moved
    // on to the next; the third is at zero with the game's end pending.
    const gone = ['player', 'ai', 'ai3'].filter(seat => isEliminated(end, seat));
    expect(gone).toHaveLength(2);
    const last = ['player', 'ai', 'ai3'].find(seat => !gone.includes(seat));
    expect(end[`${last}Life`]).toBe(0);
    // 120 losses, the last one's gain still on the stack when the game stops.
    expect(end.ai2Life).toBe(159);
    expect(end.logHistory.filter(l => /leaves the game \(life\)/.test(l))).toHaveLength(2);
  });

  it('Sheoldred charges the seat that drew, and only that seat', () => {
    const board = fourSeatState({ aiBattlefield: [sheoldred('ai')] });
    expect(lifeOf(resolveAll(emitEvent(board, { type: 'draw', controller: 'ai3' }, {}).state))).toEqual({ player: 40, ai: 40, ai2: 40, ai3: 38 });
    expect(lifeOf(resolveAll(emitEvent(board, { type: 'draw', controller: 'ai' }, {}).state))).toEqual({ player: 40, ai: 42, ai2: 40, ai3: 40 });
  });
});
