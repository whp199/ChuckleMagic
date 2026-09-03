// 0.7.20 ZE — "This ability triggers only once each turn."
//
// Four cards in the play-rate top 1000 and three across the presets (Elvish
// Warmaster, Losheel) refused on this one sentence, and the trigger it rides
// on was otherwise readable. The rider is hoisted onto the ability
// (`oncePerTurn`), abilityTriggers.js filters an ability already stamped for
// this turn, and events.js stamps the permanent when the ability fires or
// stacks. The stamp is keyed by the POSITIONAL turn ordinal, and
// freshOnEntry scrubs it on a zone change (CR 400.7).
//
// Four-seat series, step 2A — the key changed format ON PURPOSE, from
// `${turnNumber}:${activePlayer}` to `String(turnOrdinal(state))`
// (phases.js): the old key was not relabelled by the mirror (a stamp written
// in an AI seat's view named the view's chair, so the latch never matched
// from the other chair), and in a pod `4:ai` cannot tell the seats apart
// from a third chair. `{turnNumber: 4, activePlayer: 'player'}` is ordinal
// 8 at two seats, `'ai'` is 9 — the old values of `turnOrdinal`, so nothing
// stored two-seat changes meaning beyond the spelling.

import { describe, it, expect } from 'vitest';
import { compileAbilities } from '../abilities';
import { matchTriggeredAbilities, stampOncePerTurn, turnKeyOf } from '../abilityTriggers';
import { emitEvent } from '../events';
import { enterBattlefield } from '../mutations';

const OPPORTUNIST = {
  instanceId: 'ze_morbid', owner: 'player', name: 'Morbid Opportunist', typeLine: 'Creature — Human Rogue',
  rulesText: 'Whenever one or more other creatures die, draw a card. This ability triggers only once each turn.',
  power: '1', toughness: '3', counters: 0, tapped: false
};
const bear = (id, side = 'player') => ({
  instanceId: `${side}_${id}`, owner: side, name: `Bear ${id}`, typeLine: 'Creature — Bear', rulesText: '', power: '2', toughness: '2', counters: 0
});
const lib = (n) => Array.from({ length: n }, (_, i) => ({ instanceId: `ze_lib${i}`, owner: 'player', name: `Card ${i}`, typeLine: 'Instant', rulesText: '' }));
const state = (over = {}) => ({
  playerBattlefield: [OPPORTUNIST], aiBattlefield: [], playerHand: [], aiHand: [],
  playerGraveyard: [], aiGraveyard: [], playerLibrary: lib(6), aiLibrary: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [], turnNumber: 4, activePlayer: 'player', ...over
});
const dies = (s, victim) => emitEvent(s, { type: 'dies', controller: 'player', subject: victim }, {}).state;

describe('ZE — the rider folds onto the ability', () => {
  it('compiles whole, with oncePerTurn set and no unparsed atom', () => {
    const [a] = compileAbilities(OPPORTUNIST);
    expect(a).toMatchObject({ kind: 'triggered', oncePerTurn: true, confidence: 'parsed' });
    expect(a.effects.map(e => e.kind)).toEqual(['draw']);
  });
  it('turnKeyOf is the positional turn ordinal (2A), and a probe state has none', () => {
    // (4, player) = 4*2 + 0, (4, ai) = 4*2 + 1 — one key per TURN, not per round
    expect(turnKeyOf({ turnNumber: 4, activePlayer: 'player' })).toBe('8');
    expect(turnKeyOf({ turnNumber: 4, activePlayer: 'ai' })).toBe('9');
    // a pod: four seats to the round, the active seat's index after them
    expect(turnKeyOf({ turnNumber: 4, activePlayer: 'ai2', turnOrder: ['player', 'ai', 'ai2', 'ai3'] })).toBe('18');
    expect(turnKeyOf({})).toBeNull();
  });
});

describe('ZE — one draw per turn, however many creatures die', () => {
  it('the first death draws, the second in the same turn does not', () => {
    let s = state();
    s = dies(s, bear('a'));
    expect(s.playerHand).toHaveLength(1);
    expect(s.playerBattlefield[0].oncePerTurnFired).toEqual({ [compileAbilities(OPPORTUNIST)[0].id]: '8' });
    s = dies(s, bear('b'));
    expect(s.playerHand).toHaveLength(1);
  });

  it('fires again on the NEXT turn — and on the opponent\'s turn of the same number', () => {
    let s = dies(state(), bear('a'));
    s = dies({ ...s, activePlayer: 'ai' }, bear('b', 'ai'));
    expect(s.playerHand).toHaveLength(2);
    s = dies({ ...s, turnNumber: 5, activePlayer: 'player' }, bear('c'));
    expect(s.playerHand).toHaveLength(3);
  });

  it('matchTriggeredAbilities hides a spent ability, and stampOncePerTurn is a no-op with nothing to stamp', () => {
    const s = state();
    const ability = compileAbilities(OPPORTUNIST)[0];
    const ctx = { controller: 'player', subjectController: 'player', subject: bear('x'), state: s };
    expect(matchTriggeredAbilities(OPPORTUNIST, 'dies', ctx)).toHaveLength(1);
    const stamped = stampOncePerTurn(s, OPPORTUNIST, 'player', [ability]);
    expect(matchTriggeredAbilities(stamped.playerBattlefield[0], 'dies', { ...ctx, state: stamped })).toHaveLength(0);
    expect(stampOncePerTurn(s, OPPORTUNIST, 'player', [])).toBe(s);
  });

  it('a permanent that changes zones is a new object: the stamp does not follow it (CR 400.7)', () => {
    const spent = { ...OPPORTUNIST, oncePerTurnFired: { [compileAbilities(OPPORTUNIST)[0].id]: '8' } };
    const s = enterBattlefield(state({ playerBattlefield: [] }), spent, 'player', {});
    expect(s.playerBattlefield[0].oncePerTurnFired).toBeUndefined();
  });
});
