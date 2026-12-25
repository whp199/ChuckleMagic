// 0.3.0 R5 — planeswalkers.
//
// Most of this was already built: loyalty is a typed counter (Q1), loyalty
// abilities compile to the R1 IR with a `loyalty:±n` cost that validateCosts
// and payNonManaCosts already understand. What's genuinely new is starting
// loyalty on entry, the once-per-turn limit, death at 0, and combat damage
// redirected to a walker.

import { describe, it, expect } from 'vitest';
import {
  isPlaneswalker, startingLoyalty, loyaltyOf, withStartingLoyalty,
  canActivateLoyalty, markLoyaltyActivated, clearLoyaltyActivations,
  planeswalkersOn, damagePlaneswalker, sweepDeadPlaneswalkers, hasKnownLoyalty
} from '../planeswalkers';
import { runStateBasedActions } from '../sba';
import { applyMutations, enterBattlefield } from '../mutations';
import { activatableAbilities, toMutations } from '../abilities';
import { validateCosts, payNonManaCosts } from '../abilityCosts';
import { resolveCombatSide } from '../../services/combat';
import { validateAiAction } from '../../services/aiValidation';

const walker = (over = {}) => ({
  instanceId: over.instanceId || 'pw1',
  name: over.name || 'Test Walker',
  typeLine: 'Legendary Planeswalker — Testy',
  manaCost: '{2}{U}',
  cmc: 3,
  power: null, toughness: null,
  loyalty: over.loyalty ?? '4',
  rulesText: '+1: You gain 2 life.\n−3: Draw a card.',
  ...over
});

const creature = (name, over = {}) => ({
  instanceId: over.instanceId || `c_${name.replace(/\W+/g, '_')}`,
  name, typeLine: 'Creature — Bear',
  power: over.power ?? '3', toughness: over.toughness ?? '3',
  rulesText: '', ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerHand: [], aiHand: [],
  playerGraveyard: [], aiGraveyard: [],
  playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40,
  playerManaPool: {}, aiManaPool: {},
  aiCommandZone: { commander: null, inZone: false, taxCount: 0 },
  stack: [], logHistory: [], activePlayer: 'player',
  ...over
});

describe('R5 — loyalty as a counter', () => {
  it('recognises planeswalkers and reads printed loyalty', () => {
    expect(isPlaneswalker(walker())).toBe(true);
    expect(isPlaneswalker(creature('Bear'))).toBe(false);
    expect(startingLoyalty(walker({ loyalty: '4' }))).toBe(4);
    expect(startingLoyalty(walker({ loyalty: 'X' }))).toBe(0);
    expect(startingLoyalty(creature('Bear'))).toBe(0);
  });

  it('stamps starting loyalty on entry, and only once', () => {
    const entered = withStartingLoyalty(walker());
    expect(loyaltyOf(entered)).toBe(4);
    // Already carrying loyalty (returning mid-effect) keeps what it has
    const damaged = { ...entered, counters: { loyalty: 1 } };
    expect(loyaltyOf(withStartingLoyalty(damaged))).toBe(1);
  });

  it('enterBattlefield gives a walker its loyalty', () => {
    const state = enterBattlefield(baseState(), walker(), 'player', {});
    expect(loyaltyOf(state.playerBattlefield[0])).toBe(4);
  });
});

describe('R5 — loyalty abilities', () => {
  const w = withStartingLoyalty(walker());

  it('compiles plus, minus and zero abilities with the oracle minus sign', () => {
    const abilities = activatableAbilities(w);
    expect(abilities.map(a => a.costs[0].amount)).toEqual([1, -3]);
    expect(abilities.every(a => a.kind === 'loyalty')).toBe(true);
    expect(abilities.every(a => a.timing === 'sorcery')).toBe(true);
    // effectText must not repeat the cost — the log read "+2: +2: ..." without it
    expect(abilities[0].effectText).toBe('You gain 2 life.');
    expect(abilities[0].effectText).not.toMatch(/^\+/);
  });

  it('resolves Jace Beleren\'s symmetrical draw without an enactor', () => {
    const jace = withStartingLoyalty(walker({
      name: 'Jace Beleren',
      loyalty: '3',
      rulesText: '+2: Each player draws a card.\n−1: Target player draws a card.\n−10: Target player mills twenty cards.'
    }));
    const plus = activatableAbilities(jace)[0];
    expect(plus.effectText).toBe('Each player draws a card.');
    const muts = toMutations(plus, { controller: 'player' });
    expect(muts).toEqual([
      { type: 'DRAW_CARDS', controller: 'player', amount: 1 },
      { type: 'DRAW_CARDS', controller: 'ai', amount: 1 }
    ]);
  });

  it('refuses a minus ability the walker cannot pay for', () => {
    const abilities = activatableAbilities(w);
    const minus = abilities.find(a => a.costs[0].amount < 0);
    expect(validateCosts(minus, w, baseState(), 'player').ok).toBe(true);

    const low = { ...w, counters: { loyalty: 2 } };
    const check = validateCosts(minus, low, baseState(), 'player');
    expect(check.ok).toBe(false);
    expect(check.reason).toMatch(/2 loyalty; 3 needed/);
  });

  it('adds and removes loyalty when the cost is paid', () => {
    const abilities = activatableAbilities(w);
    const state = baseState({ playerBattlefield: [w] });

    const plus = payNonManaCosts(state, abilities[0], w, 'player');
    expect(loyaltyOf(applyMutations(plus.state, plus.mutations, 'player').playerBattlefield[0])).toBe(5);

    const minus = payNonManaCosts(state, abilities[1], w, 'player');
    expect(loyaltyOf(minus.state.playerBattlefield[0])).toBe(1);
  });

  it('allows one activation per turn, reset at untap', () => {
    expect(canActivateLoyalty(w).ok).toBe(true);
    const used = markLoyaltyActivated(w);
    const blocked = canActivateLoyalty(used);
    expect(blocked.ok).toBe(false);
    expect(blocked.reason).toMatch(/already used a loyalty ability/);
    expect(canActivateLoyalty(clearLoyaltyActivations([used])[0]).ok).toBe(true);
  });

  it('a non-planeswalker has no loyalty activation', () => {
    expect(canActivateLoyalty(creature('Bear')).ok).toBe(false);
  });
});

describe('R5 — death at zero loyalty', () => {
  it('sweeps a walker at 0 into the graveyard', () => {
    const dead = { ...withStartingLoyalty(walker()), counters: { loyalty: 0 } };
    const { state, changed } = sweepDeadPlaneswalkers(baseState({ playerBattlefield: [dead] }));
    expect(changed).toBe(true);
    expect(state.playerBattlefield).toHaveLength(0);
    expect(state.playerGraveyard.map(c => c.name)).toEqual(['Test Walker']);
  });

  it('leaves a walker with loyalty alone', () => {
    const alive = withStartingLoyalty(walker());
    const { changed } = sweepDeadPlaneswalkers(baseState({ playerBattlefield: [alive] }));
    expect(changed).toBe(false);
  });

  it('does not sweep a walker whose printed loyalty was never known', () => {
    // Missing Scryfall data would otherwise read as 0 and kill it on arrival.
    const unknown = walker({ loyalty: null });
    expect(loyaltyOf(unknown)).toBe(0);
    expect(hasKnownLoyalty(unknown)).toBe(false);
    const { changed } = sweepDeadPlaneswalkers(baseState({ playerBattlefield: [unknown] }));
    expect(changed).toBe(false);
  });

  it('a walker damaged to exactly 0 is still known, and dies', () => {
    // normalizeCounters drops entries at <= 0, so "known" must read the raw
    // counters — otherwise this walker would be immortal.
    const zeroed = damagePlaneswalker(withStartingLoyalty(walker()), 4);
    expect(loyaltyOf(zeroed)).toBe(0);
    expect(hasKnownLoyalty(zeroed)).toBe(true);
    const { changed } = sweepDeadPlaneswalkers(baseState({ playerBattlefield: [zeroed] }));
    expect(changed).toBe(true);
  });

  it('runs as part of state-based actions', () => {
    const dying = { ...withStartingLoyalty(walker()), counters: { loyalty: 0 } };
    const after = runStateBasedActions(baseState({ aiBattlefield: [dying] }));
    expect(after.aiBattlefield).toHaveLength(0);
    expect(after.aiGraveyard).toHaveLength(1);
  });

  it('does NOT fire the `dies` event — a walker is not a creature (CR 700.4)', () => {
    const artist = creature('Blood Artist', {
      instanceId: 'ba1', typeLine: 'Creature — Vampire',
      rulesText: 'Whenever Blood Artist or another creature dies, target player loses 1 life and you gain 1 life.'
    });
    const dying = { ...withStartingLoyalty(walker()), counters: { loyalty: 0 } };
    const after = runStateBasedActions(baseState({
      playerBattlefield: [artist], aiBattlefield: [dying]
    }));
    expect(after.aiBattlefield).toHaveLength(0);
    expect(after.playerLife).toBe(40); // no drain
    expect(after.aiLife).toBe(40);
  });
});

describe('R5 — attacking a planeswalker', () => {
  it('routes unblocked damage to the walker instead of the player', () => {
    const attacker = { ...creature('Bear'), attacking: true, attackingWalkerId: 'pw1' };
    const res = resolveCombatSide({ attackers: [attacker], defenders: [], statics: null });
    expect(res.damageToDefender).toBe(0);
    expect(res.walkerDamage).toEqual([{ instanceId: 'pw1', amount: 3 }]);
  });

  it('still hits the player when no walker was declared', () => {
    const attacker = { ...creature('Bear'), attacking: true };
    const res = resolveCombatSide({ attackers: [attacker], defenders: [], statics: null });
    expect(res.damageToDefender).toBe(3);
    expect(res.walkerDamage).toEqual([]);
  });

  it('trample damage carries through to the walker', () => {
    const attacker = {
      ...creature('Trampler', { power: '5', toughness: '5' }),
      attacking: true, attackingWalkerId: 'pw1',
      rulesText: 'Trample', blockedBy: ['b1']
    };
    const blocker = creature('Chump', { instanceId: 'b1', power: '1', toughness: '2' });
    const res = resolveCombatSide({ attackers: [attacker], defenders: [blocker], statics: null });
    expect(res.damageToDefender).toBe(0);
    expect(res.walkerDamage).toEqual([{ instanceId: 'pw1', amount: 3 }]);
  });

  it('deals no commander damage when a walker is the target', () => {
    const cmd = {
      ...creature('General'), isCommander: true,
      attacking: true, attackingWalkerId: 'pw1'
    };
    const res = resolveCombatSide({ attackers: [cmd], defenders: [], statics: null });
    expect(res.commanderDamage).toEqual([]);
    expect(res.walkerDamage).toEqual([{ instanceId: 'pw1', amount: 3 }]);
  });

  it('damagePlaneswalker floors loyalty at zero', () => {
    const w = withStartingLoyalty(walker());
    expect(loyaltyOf(damagePlaneswalker(w, 3))).toBe(1);
    expect(loyaltyOf(damagePlaneswalker(w, 99))).toBe(0);
    // A creature is unaffected
    expect(damagePlaneswalker(creature('Bear'), 3).counters).toBeUndefined();
  });

  it('planeswalkersOn lists only walkers', () => {
    const field = [withStartingLoyalty(walker()), creature('Bear')];
    expect(planeswalkersOn(field).map(c => c.name)).toEqual(['Test Walker']);
  });
});

describe('R5 — the AI side', () => {
  const aiBear = creature('AI Bear', { instanceId: 'ab1' });
  // 0.7.15 ZK / CR 508.1 — DECLARE_ATTACK is legal only in the AI's own declare
  // attackers step, so that is the state these fixtures have to be in. They used
  // to leave the step unset, which is how the validator came to have no opinion
  // about it at all.
  const attackState = (over = {}) =>
    baseState({ currentPhase: 'declareAttackers', activePlayer: 'ai', ...over });

  it('accepts an attack on a real opposing planeswalker', () => {
    const state = attackState({
      aiBattlefield: [aiBear],
      playerBattlefield: [withStartingLoyalty(walker())]
    });
    const res = validateAiAction(state, { type: 'DECLARE_ATTACK', cardId: 'ab1', target: 'pw1' });
    expect(res.ok).toBe(true);
    expect(res.action.target).toBe('pw1');
  });

  it('refuses the very same attack outside the declare attackers step', () => {
    const state = attackState({
      currentPhase: 'main1',
      aiBattlefield: [aiBear],
      playerBattlefield: [withStartingLoyalty(walker())]
    });
    const res = validateAiAction(state, { type: 'DECLARE_ATTACK', cardId: 'ab1', target: 'pw1' });
    expect(res.ok).toBe(false);
    expect(res.reason).toMatch(/declare attackers step/i);
  });

  // Four-seat series, step 3B: the validator EMITS lowercase seat ids only
  // (`'player'`, the human's seat), never the legacy capitalised token, because
  // the mirror un-swaps a capitalised token only under the (player, ai) pair
  // (plan §0.4 M6, graft 3). The degrade itself is unchanged: a bad id still
  // becomes a legal attack on the sole opponent, now carried as
  // `{ defender: 'player', walkerId: null }` beside `target`.
  it('degrades a bogus walker target into an attack on the player', () => {
    // A hallucinated id must not reject the attack outright — it becomes legal.
    const state = attackState({ aiBattlefield: [aiBear], playerBattlefield: [] });
    const res = validateAiAction(state, { type: 'DECLARE_ATTACK', cardId: 'ab1', target: 'not-a-walker' });
    expect(res.ok).toBe(true);
    expect(res.action.target).toBe('player');
    expect(res.action).toMatchObject({ defender: 'player', walkerId: null });
  });

  it('will not let the AI target its OWN planeswalker', () => {
    const state = attackState({
      aiBattlefield: [aiBear, withStartingLoyalty(walker())],
      playerBattlefield: []
    });
    const res = validateAiAction(state, { type: 'DECLARE_ATTACK', cardId: 'ab1', target: 'pw1' });
    expect(res.action.target).toBe('player');
    expect(res.action.walkerId).toBeNull();
  });

  it('blocks a second loyalty activation in the same turn', () => {
    const used = markLoyaltyActivated(withStartingLoyalty(walker()));
    const ability = activatableAbilities(used)[0];
    const state = baseState({ aiBattlefield: [used] });
    const res = validateAiAction(state, {
      type: 'ACTIVATE_ABILITY', cardId: 'pw1', abilityId: ability.id
    });
    expect(res.ok).toBe(false);
    expect(res.reason).toMatch(/already used a loyalty ability/);
  });
});
