// EDHREC cluster 146 — "If this is the second time this ability has resolved
// this turn, …": the ability counts its own resolutions this turn (the source
// object's) and the branch for the count joins its effects or replaces them.
// Rumor Gatherer, Tannuk, Scythecat Cub, Nissa, Ashling and Sephiroth.
// Every oracle string is real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-nth-146.json';
import { fourSeatState, human } from './deckd.fixture';
import { creature, podState } from './precon-helpers';
import { resolveCombatDamageStep } from '../combatDamage';
import { compileAbilities, parseEffectAtoms, nthResolutionVariants, stackedEffectRequired, toMutations } from '../abilities';
import { applyMutations } from '../mutations';
import { pushSpellToStack } from '../events';
import { resolveScriptedItem, resolveWithFallback, applyEnactorResolution } from '../resolution';
import { nthResolutionClause } from '../nthResolution';
import { aiSingleTargetFor } from '../sequencedTargets';
import { manaRetentionOf } from '../manaRetention';
import { progressPhase } from '../../services/gameEngine';
import { toScenario } from '../../services/scenario';
import { turnOrdinal } from '../phases';
import { emptyManaAtBoundary } from '../manaPool';

let seq = 0;
const card = (name, side = 'ai2', extra = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`, owner: side,
    enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const ctx = () => ({ tokensData: [] });
const names = cards => (cards || []).map(c => c.name);
const deck = (...list) => list.map(n => card(n));
const trigger = name => compileAbilities({ ...card(name), instanceId: 'x' }).find(a => a.kind === 'triggered' && a.nthResolution);
// Put `lands` onto ai2's battlefield one at a time, resolving every trigger
// that stacks before the next arrives.
const landfall = (s0, lands) => lands.reduce((s, land) => {
  let next = applyMutations({ ...s, ai2Hand: [...s.ai2Hand, land] }, [{ type: 'MOVE_CARD', cardId: land.instanceId, to: 'battlefield', controller: 'ai2' }], 'ai2', { ...ctx(), forceStackTriggers: true });
  for (let guard = 0; next.stack.length && guard < 10; guard++) next = resolveScriptedItem(next, next.stack.at(-1), ctx()).state;
  return next;
}, s0);

describe('146: the branches are read', () => {
  it('splits the clause into its base and its numbered branches, "instead" marked', () => {
    expect(nthResolutionClause('Landfall — Whenever a land you control enters, Tannuk deals 1 damage to each opponent. If this is the second time this ability has resolved this turn, draw a card.'))
      .toEqual({ baseClause: 'Landfall — Whenever a land you control enters, Tannuk deals 1 damage to each opponent.', branches: [{ n: 2, text: 'draw a card.', instead: false }] });
    const ashling = nthResolutionClause(fixture.cards.find(c => c.name === 'Ashling, Flame Dancer').rulesText.split('\n')[1]);
    expect(ashling.branches.map(b => [b.n, b.text])).toEqual([[2, 'Ashling deals 2 damage to each opponent and each creature they control.'], [3, 'add {R}{R}{R}{R}.']]);
    expect(nthResolutionClause('Alliance — Whenever another creature you control enters, scry 1. If this is the second time this ability has resolved this turn, draw a card instead.').branches)
      .toEqual([{ n: 2, text: 'draw a card.', instead: true }]);
  });
  it('compiles all six with their branches, every branch read, and each always uses the stack', () => {
    const shapes = {
      'Rumor Gatherer': [['scry'], [2, true, ['draw']]],
      'Tannuk, Memorial Ensign': [['damage'], [2, false, ['draw']]],
      'Scythecat Cub': [['counter'], [2, true, ['doubleCounters']]],
      'Nissa, Resurgent Animist': [['mana'], [2, false, ['libraryDig']]],
      'Ashling, Flame Dancer': [['discard', 'draw'], [2, false, ['damage']], [3, false, ['mana']]],
      'Sephiroth, Fabled SOLDIER // Sephiroth, One-Winged Angel': [['life', 'life'], [4, false, ['transformSelf']]]
    };
    for (const [name, [base, ...branches]] of Object.entries(shapes)) {
      const t = trigger(name);
      expect(t, name).toBeTruthy();
      expect(t.effects.map(e => e.kind), name).toEqual(base);
      expect(t.nthResolution.map(b => [b.n, b.instead, b.effects.map(e => e.kind)]), name).toEqual(branches);
      expect(stackedEffectRequired(t), name).toBe(true);
    }
    // Scythecat Cub's "that creature" is its own target.
    expect(trigger('Scythecat Cub').nthResolution[0].effects[0]).toMatchObject({ scope: 'thatTarget', target: 'target creature you control' });
    // The variants: Rumor Gatherer's second resolution draws instead of scrying.
    expect(nthResolutionVariants(trigger('Rumor Gatherer')).map(v => v.effects.map(e => e.kind))).toEqual([['scry'], ['draw']]);
  });
  it('reads a rummage with the draw after the discard, and refuses an unaimed "that creature"', () => {
    expect(parseEffectAtoms('discard a card, then draw a card')).toEqual([
      expect.objectContaining({ kind: 'discard', amount: 1, rummage: true }), expect.objectContaining({ kind: 'draw', amount: 1 })]);
    // Read outside a branch, "that creature" names no target: nothing is doubled.
    const bear = card('Grizzly Bears', 'ai2', { counters: { '+1/+1': 2 } });
    const unaimed = parseEffectAtoms('double the number of +1/+1 counters on that creature');
    expect(unaimed).toEqual([expect.objectContaining({ kind: 'doubleCounters', scope: 'thatTarget' })]);
    expect(toMutations({ effects: unaimed }, { controller: 'ai2', targetId: bear.instanceId, state: fourSeatState({ ai2Battlefield: [bear] }) })).toEqual([]);
  });
});

describe('146: counting', () => {
  it('Tannuk: 1 damage to each opponent each time, and a card the second time', () => {
    const tannuk = card('Tannuk, Memorial Ensign');
    const s0 = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [tannuk], ai2Hand: [], ai2Library: deck('Opt', 'Opt', 'Opt') });
    const one = landfall(s0, [card('Forest')]);
    expect(one.ai2Hand).toHaveLength(0);
    expect([one.playerLife, one.aiLife, one.ai3Life]).toEqual([s0.playerLife - 1, s0.aiLife - 1, s0.ai3Life - 1]);
    const two = landfall(one, [card('Mountain')]);
    expect(two.ai2Hand).toHaveLength(1);
    expect(two.logHistory.some(l => /Tannuk.*the second time this ability has resolved this turn/.test(l))).toBe(true);
    const three = landfall(two, [card('Forest')]);
    expect(three.ai2Hand).toHaveLength(1);
    expect(three.playerLife).toBe(s0.playerLife - 3);
  });
  it('Rumor Gatherer: scry the first time, draw instead of scrying the second', () => {
    const gatherer = card('Rumor Gatherer');
    const s0 = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [gatherer], ai2Hand: [], ai2Library: deck('Opt', 'Island', 'Opt') });
    const one = landfall(s0, [card('Grizzly Bears')]);
    expect(one.ai2Hand).toHaveLength(0);
    const two = landfall(one, [card('Grizzly Bears')]);
    expect(two.ai2Hand).toHaveLength(1);
  });
  it('Scythecat Cub: a counter on its target, then that creature\'s counters doubled instead', () => {
    const cub = card('Scythecat Cub', 'ai2', { counters: { '+1/+1': 1 } });
    const s0 = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [cub], ai2Hand: [], ai2Library: deck('Opt') });
    const counters = s => s.ai2Battlefield.find(c => c.instanceId === cub.instanceId).counters['+1/+1'];
    const one = landfall(s0, [card('Forest')]);
    expect(counters(one)).toBe(2);
    const two = landfall(one, [card('Forest')]);
    expect(counters(two)).toBe(4);
    const three = landfall(two, [card('Forest')]);
    expect(counters(three)).toBe(5);
  });
  it('Nissa: mana each time, and the second time an Elf or Elemental from the library into the hand, the rest to the bottom', () => {
    const nissa = card('Nissa, Resurgent Animist');
    const s0 = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [nissa], ai2Hand: [],
      ai2Library: deck('Opt', 'Divination', 'Llanowar Elves', 'Island', 'Elvish Mystic') });
    const one = landfall(s0, [card('Forest')]);
    expect(one.ai2Hand).toHaveLength(0);
    const two = landfall(one, [card('Forest')]);
    expect(names(two.ai2Hand)).toEqual(['Llanowar Elves']);
    expect(names(two.ai2Library).slice(0, 2)).toEqual(['Island', 'Elvish Mystic']);
    expect(names(two.ai2Library).slice(2).sort()).toEqual(['Divination', 'Opt']);
    // One mana from each landfall.
    expect(Object.entries(two.ai2ManaPool).filter(([k]) => k !== 'lots').reduce((n, [, v]) => n + v, 0)).toBe(2);
  });
  it('the human\'s Nissa: the colour asked each time, the count carried by the answer', () => {
    const nissa = card('Nissa, Resurgent Animist', 'player');
    let s = human(fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', playerBattlefield: [nissa], playerHand: [],
      playerLibrary: ['Opt', 'Llanowar Elves', 'Island'].map(n => card(n, 'player')) }), 'player');
    const answer = (st, green = 4) => {
      const r = resolveScriptedItem(st, st.stack.at(-1), ctx());
      expect(r.requests?.[0]?.labels?.[green]).toBe('Add 1×{G} (Green)');
      return applyMutations({ ...st, stack: st.stack.slice(0, -1) }, r.requests[0].optionMutations[green], 'player', ctx());
    };
    for (let k = 0; k < 2; k++) {
      const land = card('Forest', 'player');
      s = applyMutations({ ...s, playerHand: [land] }, [{ type: 'MOVE_CARD', cardId: land.instanceId, to: 'battlefield', controller: 'player' }], 'player', { ...ctx(), forceStackTriggers: true });
      s = answer(s);
    }
    expect(s.playerManaPool.G).toBe(2);
    expect(names(s.playerHand)).toEqual(['Llanowar Elves']);
    expect(s.logHistory.filter(l => /Nissa.*time this ability has resolved this turn/.test(l)).map(l => l.match(/the (\w+) time/)[1])).toEqual(['first', 'second']);
  });
  it('Sephiroth transforms on the fourth death of the turn, draining each time', () => {
    const sephiroth = card('Sephiroth, Fabled SOLDIER // Sephiroth, One-Winged Angel');
    const bears = [1, 2, 3, 4].map(() => card('Grizzly Bears', 'ai3'));
    let s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [sephiroth], ai3Battlefield: bears });
    for (const bear of bears) {
      s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: bear.instanceId, to: 'graveyard' }], 'ai2', { ...ctx(), forceStackTriggers: true });
      for (let guard = 0; s.stack.length && guard < 10; guard++) s = resolveScriptedItem(s, s.stack.at(-1), ctx()).state;
    }
    expect(s.ai2Life).toBe(44);
    const face = s.ai2Battlefield.find(c => c.instanceId === sephiroth.instanceId);
    expect(face.name).toMatch(/One-Winged Angel/);
  });
  it('the count is the source object\'s: kept by its waiting triggers if it leaves, and a new object starts again', () => {
    const tannuk = card('Tannuk, Memorial Ensign');
    const a = card('Forest'), b = card('Mountain');
    const s0 = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [tannuk], ai2Hand: [a, b], ai2Library: deck('Opt', 'Opt', 'Opt') });
    const both = applyMutations(s0, [{ type: 'MOVE_CARD', cardId: a.instanceId, to: 'battlefield', controller: 'ai2' },
      { type: 'MOVE_CARD', cardId: b.instanceId, to: 'battlefield', controller: 'ai2' }], 'ai2', { ...ctx(), forceStackTriggers: true });
    expect(both.stack.filter(i => /Tannuk/.test(i.card.name))).toHaveLength(2);
    // Tannuk leaves with both triggers waiting; the second still draws.
    const gone = { ...both, ai2Battlefield: both.ai2Battlefield.filter(c => c.instanceId !== tannuk.instanceId), ai2Graveyard: [tannuk] };
    const first = resolveScriptedItem(gone, gone.stack.at(-1), ctx()).state;
    const second = resolveScriptedItem(first, first.stack.at(-1), ctx()).state;
    expect(second.ai2Hand).toHaveLength(1);
    // Back on the battlefield it is a new object: its first landfall again.
    const back = { ...second, ai2Graveyard: [], ai2Battlefield: [...second.ai2Battlefield, { ...tannuk, enteredAt: 999 }] };
    const again = landfall(back, [card('Forest')]);
    expect(again.ai2Hand).toHaveLength(1);
  });
  it('a resolution that fizzles is not counted', () => {
    const cub = card('Scythecat Cub'), bear = card('Grizzly Bears');
    const s0 = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [cub, bear], ai2Hand: [], ai2Library: deck('Opt') });
    const land = card('Forest');
    const stacked = applyMutations({ ...s0, ai2Hand: [land] }, [{ type: 'MOVE_CARD', cardId: land.instanceId, to: 'battlefield', controller: 'ai2' }], 'ai2', { ...ctx(), forceStackTriggers: true });
    const item = { ...stacked.stack.at(-1), targetCardId: bear.instanceId };
    // The Bears leave before the trigger resolves.
    const fizzled = resolveScriptedItem({ ...stacked, stack: [item], ai2Battlefield: stacked.ai2Battlefield.filter(c => c.instanceId !== bear.instanceId) }, item, ctx()).state;
    expect(fizzled.logHistory.some(l => /^\[Fizzle\]/.test(l))).toBe(true);
    expect(fizzled.ai2Battlefield.find(c => c.instanceId === cub.instanceId).nthResolutions).toBeUndefined();
    // So the next landfall is the first: a counter, not a doubling.
    const next = landfall(fizzled, [card('Forest')]);
    expect(next.ai2Battlefield.find(c => c.instanceId === cub.instanceId).counters['+1/+1']).toBe(1);
  });
});

describe('146: Ashling', () => {
  const cast = (s, spell) => {
    let next = pushSpellToStack(s, { instanceId: `stack_${spell.instanceId}`, card: spell, controller: 'ai2', castFrom: 'hand' }, { ...ctx(), forceStackTriggers: true }).state;
    for (let guard = 0; next.stack.some(i => i.card.isTrigger) && guard < 10; guard++) next = resolveScriptedItem(next, next.stack.at(-1), ctx()).state;
    return next;
  };
  it('rummages each time; the second time 2 damage to each opponent and their creatures; the third, {R}{R}{R}{R}', () => {
    const ashling = card('Ashling, Flame Dancer'), bear = card('Grizzly Bears', 'ai3'), own = card('Grizzly Bears');
    let s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [ashling, own], ai3Battlefield: [bear],
      ai2Hand: deck('Island', 'Island', 'Island'), ai2Library: deck('Opt', 'Opt', 'Opt', 'Opt') });
    s = cast(s, card('Lightning Bolt'));
    expect(s.ai2Hand).toHaveLength(3);
    expect(s.ai2Graveyard.filter(c => c.name === 'Island')).toHaveLength(1);
    s = cast({ ...s, stack: [] }, card('Lightning Bolt'));
    expect(s.ai3Battlefield.find(c => c.instanceId === bear.instanceId)?.damageMarked ?? 2).toBe(2);
    expect(s.ai2Battlefield.find(c => c.instanceId === own.instanceId).damageMarked || 0).toBe(0);
    expect(s.playerLife).toBe(38);
    s = cast({ ...s, stack: [] }, card('Lightning Bolt'));
    expect(s.ai2ManaPool.R).toBe(4);
  });
  it('the human rummages in order: the draw waits for the discard', () => {
    const ashling = card('Ashling, Flame Dancer', 'player');
    const withHuman = human(fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', playerBattlefield: [ashling],
      playerHand: ['Island', 'Island'].map(n => card(n, 'player')), playerLibrary: ['Opt', 'Opt'].map(n => card(n, 'player')) }), 'player');
    let next = pushSpellToStack(withHuman, { instanceId: 'stack_bolt', card: card('Lightning Bolt', 'player'), controller: 'player', castFrom: 'hand' }, { ...ctx(), forceStackTriggers: true }).state;
    const trig = next.stack.at(-1);
    expect(trig.card.originalCard?.name).toBe('Ashling, Flame Dancer');
    next = resolveScriptedItem(next, trig, ctx()).state;
    expect(next.pendingDiscardRequest).toMatchObject({ side: 'player', count: 1, thenMutations: [expect.objectContaining({ type: 'DRAW_CARDS', amount: 1 })] });
    expect(next.playerHand).toHaveLength(2);
  });
});

describe('146: mana kept as steps and phases end', () => {
  const pool = (o = {}) => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...o });
  it('reads the three sentences', () => {
    expect(manaRetentionOf("You don't lose unspent red mana as steps and phases end.")).toEqual({ who: 'you', colors: ['R'] });
    expect(manaRetentionOf("Players don't lose unspent mana as steps and phases end.")).toEqual({ who: 'each', all: true });
    expect(manaRetentionOf('If you would lose unspent mana, that mana becomes colorless instead.')).toEqual({ who: 'you', colorless: true });
    const ashling = compileAbilities({ ...card('Ashling, Flame Dancer'), instanceId: 'x' });
    expect(ashling[0]).toMatchObject({ kind: 'static' });
  });
  it('Ashling keeps her controller\'s red mana as the step ends, and through to the next turn; the rest empties', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'main1', ai2Battlefield: [card('Ashling, Flame Dancer')],
      ai2ManaPool: pool({ R: 3, G: 2 }), aiManaPool: pool({ R: 1 }) });
    const next = progressPhase(s);
    expect(next.ai2ManaPool).toMatchObject({ R: 3, G: 0 });
    expect(next.aiManaPool.R).toBe(0);
    // Into ai2's next turn: the untap step keeps it too.
    const end = progressPhase({ ...fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'cleanup', ai2Battlefield: [card('Ashling, Flame Dancer')] }),
      turnOrder: ['player', 'ai', 'ai2', 'ai3'], ai2ManaPool: pool({ R: 2, U: 1 }) });
    expect(end.activePlayer).toBe('ai2');
    expect(end.ai2ManaPool).toMatchObject({ R: 2, U: 0 });
  });
  it('Kruphix turns the rest colorless, Upwelling keeps every player\'s, and an Ashling that lost her abilities keeps nothing', () => {
    const k = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'main1', ai2Battlefield: [card('Kruphix, God of Horizons')], ai2ManaPool: pool({ G: 2, C: 1 }) });
    expect(progressPhase(k).ai2ManaPool).toMatchObject({ G: 0, C: 3 });
    const u = progressPhase(fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'main1', ai3Battlefield: [card('Upwelling', 'ai3')],
      ai2ManaPool: pool({ G: 2 }), playerManaPool: pool({ W: 1 }) }));
    expect([u.ai2ManaPool.G, u.playerManaPool.W]).toEqual([2, 1]);
    const ashling = card('Ashling, Flame Dancer'), lignify = card('Lignify', 'ai3', { attachedTo: ashling.instanceId });
    const l = progressPhase(fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'main1', ai2Battlefield: [ashling], ai3Battlefield: [lignify],
      ai2ManaPool: pool({ R: 2 }) }));
    expect(l.ai2ManaPool.R).toBe(0);
  });
});

describe('146: each opponent and the creatures they control', () => {
  it('Sarkhan\'s Unsealing\'s second trigger hits each opponent and each creature and planeswalker they control', () => {
    const own = card('Grizzly Bears'), theirs = card('Grizzly Bears', 'ai3'), chandra = card('Chandra, Torch of Defiance', 'ai3', { counters: { loyalty: 4 } });
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [card("Sarkhan's Unsealing"), own], ai3Battlefield: [theirs, chandra] });
    let next = pushSpellToStack(s, { instanceId: 'stack_ghalta', card: card('Ghalta, Primal Hunger'), controller: 'ai2', castFrom: 'hand' }, { ...ctx(), forceStackTriggers: true }).state;
    next = resolveScriptedItem(next, next.stack.at(-1), ctx()).state;
    expect([next.playerLife, next.aiLife, next.ai3Life, next.ai2Life]).toEqual([36, 36, 36, 40]);
    expect(names(next.ai3Graveyard).sort()).toEqual(['Chandra, Torch of Defiance', 'Grizzly Bears']);
    expect(next.ai2Battlefield.some(c => c.instanceId === own.instanceId)).toBe(true);
  });
  it('End the Festivities and Tectonic Hazard hit every opponent and their creatures, not the caster\'s', () => {
    const mine = card('Grizzly Bears'), theirs = card('Grizzly Bears', 'player');
    for (const name of ['End the Festivities', 'Tectonic Hazard']) {
      const spell = card(name);
      const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [mine], playerBattlefield: [theirs],
        stack: [{ instanceId: 'stack_sweep', card: spell, controller: 'ai2' }] });
      const r = resolveScriptedItem(s, s.stack[0], ctx());
      expect(r.handled, name).toBe(true);
      expect([r.state.playerLife, r.state.aiLife, r.state.ai3Life, r.state.ai2Life], name).toEqual([39, 39, 39, 40]);
      expect(r.state.playerBattlefield.find(c => c.instanceId === theirs.instanceId).damageMarked, name).toBe(1);
      expect(r.state.ai2Battlefield.find(c => c.instanceId === mine.instanceId).damageMarked || 0, name).toBe(0);
    }
  });
});

describe('146: the rummage', () => {
  it('Fear of Missing Out\'s entry rummages: the practice seat discards, then draws; the human draws after choosing', () => {
    const fomo = card('Fear of Missing Out');
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Hand: [fomo, card('Island')], ai2Library: deck('Opt') });
    let r = applyMutations(s, [{ type: 'MOVE_CARD', cardId: fomo.instanceId, to: 'battlefield', controller: 'ai2' }], 'ai2', { ...ctx(), forceStackTriggers: true });
    for (let guard = 0; r.stack.length && guard < 5; guard++) r = resolveScriptedItem(r, r.stack.at(-1), ctx()).state;
    expect(names(r.ai2Hand)).toEqual(['Opt']);
    expect(names(r.ai2Graveyard)).toEqual(['Island']);
    const hfomo = card('Fear of Missing Out', 'player');
    const h = human(fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', playerHand: [hfomo, card('Island', 'player'), card('Island', 'player')],
      playerLibrary: [card('Opt', 'player')] }), 'player');
    let hr = applyMutations(h, [{ type: 'MOVE_CARD', cardId: hfomo.instanceId, to: 'battlefield', controller: 'player' }], 'player', { ...ctx(), forceStackTriggers: true });
    hr = resolveScriptedItem(hr, hr.stack.at(-1), ctx()).state;
    expect(hr.pendingDiscardRequest).toMatchObject({ side: 'player', count: 1, thenMutations: [expect.objectContaining({ type: 'DRAW_CARDS' })] });
    expect(names(hr.playerHand)).toEqual(['Island', 'Island']);
  });
});

describe('146: the review', () => {
  it('the human\'s Ashling: the second time, the damage waits for the discard too', () => {
    const ashling = card('Ashling, Flame Dancer', 'player', { nthResolutions: {} });
    const theirs = card('Grizzly Bears', 'ai');
    let s = human(fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', playerBattlefield: [ashling], aiBattlefield: [theirs],
      playerHand: ['Island', 'Island'].map(n => card(n, 'player')), playerLibrary: ['Opt', 'Opt'].map(n => card(n, 'player')) }), 'player');
    // Her first resolution already happened this turn.
    const key = compileAbilities(ashling).find(a => a.nthResolution).id;
    s = { ...s, playerBattlefield: [{ ...ashling, nthResolutions: { [key]: { turn: turnOrdinal(s), count: 1 } } }] };
    let next = pushSpellToStack(s, { instanceId: 'stack_bolt2', card: card('Lightning Bolt', 'player'), controller: 'player', castFrom: 'hand' }, { ...ctx(), forceStackTriggers: true }).state;
    next = resolveScriptedItem(next, next.stack.at(-1), ctx()).state;
    expect(next.pendingDiscardRequest.thenMutations.map(m => m.type)).toEqual(['DRAW_CARDS', 'DAMAGE_CREATURE', 'CHANGE_LIFE', 'CHANGE_LIFE', 'CHANGE_LIFE']);
    expect(next.aiLife).toBe(40);
    expect(next.aiBattlefield.find(c => c.instanceId === theirs.instanceId).damageMarked || 0).toBe(0);
  });
  it('a trigger that waits while its source dies keeps the count from when it triggered', () => {
    const tannuk = card('Tannuk, Memorial Ensign');
    const s0 = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [tannuk], ai2Hand: [], ai2Library: deck('Opt', 'Opt') });
    const one = landfall(s0, [card('Forest')]);
    const land = card('Mountain');
    const stacked = applyMutations({ ...one, ai2Hand: [land] }, [{ type: 'MOVE_CARD', cardId: land.instanceId, to: 'battlefield', controller: 'ai2' }], 'ai2', { ...ctx(), forceStackTriggers: true });
    // Tannuk dies in response.
    const dead = { ...stacked, ai2Battlefield: stacked.ai2Battlefield.filter(c => c.instanceId !== tannuk.instanceId), ai2Graveyard: [tannuk] };
    const r = resolveScriptedItem(dead, dead.stack.at(-1), ctx()).state;
    expect(r.logHistory.some(l => /Tannuk.*the second time/.test(l))).toBe(true);
    expect(r.ai2Hand).toHaveLength(1);
  });
  it('"Resolve It Myself" and the enactor count the resolution too', () => {
    const tannuk = card('Tannuk, Memorial Ensign');
    const s0 = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [tannuk], ai2Hand: [], ai2Library: deck('Opt', 'Opt') });
    for (const byHand of [(s, item) => resolveWithFallback(s, item, ctx()), (s, item) => applyEnactorResolution(s, item, [], ctx())]) {
      const land = card('Forest');
      const stacked = applyMutations({ ...s0, ai2Hand: [land] }, [{ type: 'MOVE_CARD', cardId: land.instanceId, to: 'battlefield', controller: 'ai2' }], 'ai2', { ...ctx(), forceStackTriggers: true });
      const first = byHand(stacked, stacked.stack.at(-1));
      const two = landfall(first, [card('Mountain')]);
      expect(two.ai2Hand).toHaveLength(1);
    }
  });
  it('a kept colour keeps its restricted mana; the step between two damage steps keeps it too', () => {
    const pool = (o = {}) => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...o });
    const lot = { id: 'lot_1', mana: pool({ G: 2 }), restriction: 'creatureSpells' };
    const u = progressPhase(fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'main1', ai3Battlefield: [card('Upwelling', 'ai3')],
      ai2ManaPool: { ...pool({ G: 3 }), lots: [lot] } }));
    expect(u.ai2ManaPool.G).toBe(3);
    expect(u.ai2ManaPool.lots).toEqual([expect.objectContaining({ id: 'lot_1', mana: expect.objectContaining({ G: 2 }), restriction: 'creatureSpells' })]);
    const k = progressPhase(fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'main1', ai2Battlefield: [card('Kruphix, God of Horizons')],
      ai2ManaPool: { ...pool({ G: 2 }), lots: [lot] } }));
    expect(k.ai2ManaPool).toMatchObject({ G: 0, C: 2 });
    expect(k.ai2ManaPool.lots).toEqual([expect.objectContaining({ mana: expect.objectContaining({ G: 0, C: 2 }), restriction: 'creatureSpells' })]);
    expect(emptyManaAtBoundary({ ...pool({ R: 2, G: 1 }) }, 9, { colors: new Set(['R']), all: false, colorless: false })).toMatchObject({ R: 2, G: 0 });
  });
  it('a saved scenario keeps this turn\'s counts, re-keyed to the loaded card', async () => {
    const tannuk = card('Tannuk, Memorial Ensign');
    const s0 = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [tannuk], ai2Hand: [], ai2Library: deck('Opt', 'Opt') });
    const one = landfall(s0, [card('Forest')]);
    const spec = toScenario(one, { name: 'nth' });
    const entry = spec.ai2.battlefield.find(e => (typeof e === 'string' ? e : e.name) === 'Tannuk, Memorial Ensign');
    expect(entry.nthResolutionsThisTurn).toEqual({ [compileAbilities(tannuk).find(a => a.nthResolution).id.split('#')[1]]: 1 });
  });
  // Triggers raised without forcing the stack (an effect's land, a spell's
  // creature, a death), resolved to the end.
  const settle = (s0, muts, who = 'ai2') => {
    let s = applyMutations(s0, muts, who, ctx());
    for (let guard = 0; s.stack.length && guard < 10; guard++) {
      const r = resolveScriptedItem(s, s.stack.at(-1), ctx());
      expect(r.handled, s.stack.at(-1).card.name).toBe(true);
      s = r.state;
    }
    return s;
  };
  it('unforced triggers resolve every time: Tannuk\'s effect-put lands, Rumor Gatherer\'s creatures, Sephiroth\'s deaths', () => {
    const tannuk = card('Tannuk, Memorial Ensign');
    let t = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [tannuk], ai2Hand: [], ai2Library: deck('Opt', 'Opt') });
    for (const land of [card('Forest'), card('Mountain')]) t = settle({ ...t, ai2Hand: [...t.ai2Hand, land] }, [{ type: 'MOVE_CARD', cardId: land.instanceId, to: 'battlefield', controller: 'ai2' }]);
    expect(t.playerLife).toBe(38);
    expect(t.ai2Hand).toHaveLength(1);
    const gatherer = card('Rumor Gatherer');
    let g = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [gatherer], ai2Hand: [], ai2Library: deck('Opt', 'Island', 'Opt') });
    for (const bear of [card('Grizzly Bears'), card('Grizzly Bears')]) g = settle({ ...g, ai2Hand: [...g.ai2Hand, bear] }, [{ type: 'MOVE_CARD', cardId: bear.instanceId, to: 'battlefield', controller: 'ai2' }]);
    expect(g.ai2Hand.filter(c => c.name !== 'Grizzly Bears')).toHaveLength(1);
    const sephiroth = card('Sephiroth, Fabled SOLDIER // Sephiroth, One-Winged Angel');
    const bears = [1, 2, 3, 4].map(() => card('Grizzly Bears', 'ai3'));
    let d = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [sephiroth], ai3Battlefield: bears });
    for (const bear of bears) d = settle(d, [{ type: 'MOVE_CARD', cardId: bear.instanceId, to: 'graveyard' }]);
    expect(d.ai2Life).toBe(44);
    expect(d.ai2Battlefield.find(c => c.instanceId === sephiroth.instanceId).name).toMatch(/One-Winged Angel/);
  });
  it('Ashling keeps an until-end-of-turn lot of red past its window', () => {
    const pool = (o = {}) => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...o });
    const kept = emptyManaAtBoundary({ ...pool({ R: 2, G: 1 }), lots: [{ id: 'lot_eot', mana: pool({ R: 2 }), retainThroughTurn: 3 }] }, 4,
      { colors: new Set(['R']), all: false, colorless: false });
    expect(kept).toMatchObject({ R: 2, G: 0 });
    expect(kept.lots).toEqual([expect.objectContaining({ id: 'lot_eot', mana: expect.objectContaining({ R: 2 }) })]);
  });
  it('the step between the first-strike and regular damage keeps a retained colour', () => {
    const s = podState(); s.currentPhase = 'declareBlockers';
    s.ai2Battlefield = [card('Leyline Tyrant'), creature('striker', { owner: 'ai2', attacking: true, attackingPlayer: 'ai3', keywords: ['First strike'] }),
      creature('plain', { owner: 'ai2', attacking: true, attackingPlayer: 'ai3' })];
    s.ai2ManaPool = { W: 0, U: 0, B: 0, R: 2, G: 1, C: 0 };
    const first = resolveCombatDamageStep(s);
    expect(first.pendingCombatDamage?.step).toBe('normal');
    const regular = resolveCombatDamageStep({ ...first, stack: [] });
    expect(regular.ai2ManaPool).toMatchObject({ R: 2, G: 0 });
  });
  it('the practice seat aims Scythecat Cub at the creature with the most counters', () => {
    const cub = card('Scythecat Cub'), bear = card('Grizzly Bears', 'ai2', { counters: { '+1/+1': 3 } });
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [cub, bear], ai2Hand: [] });
    expect(aiSingleTargetFor(s, 'ai2', trigger('Scythecat Cub'), cub)).toEqual({ targetCardId: bear.instanceId });
    // At the table: 3 → 4, then doubled to 8.
    const two = landfall(landfall(s, [card('Forest')]), [card('Forest')]);
    expect(two.ai2Battlefield.find(c => c.instanceId === bear.instanceId).counters['+1/+1']).toBe(8);
    expect(two.ai2Battlefield.find(c => c.instanceId === cub.instanceId).counters['+1/+1'] || 0).toBe(0);
  });
  it('pools empty as the upkeep ends too (the draw step had skipped it), but for what a seat keeps', () => {
    const pool = (o = {}) => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...o });
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'upkeep', ai2Battlefield: [card('Leyline Tyrant')],
      ai2Library: deck('Opt'), ai2ManaPool: pool({ R: 1, G: 2 }), playerManaPool: pool({ W: 1 }) });
    const draw = progressPhase(s);
    expect(draw.currentPhase).toBe('draw');
    expect(draw.ai2ManaPool).toMatchObject({ R: 1, G: 0 });
    expect(draw.playerManaPool.W).toBe(0);
  });
});

