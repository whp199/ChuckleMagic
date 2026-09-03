// 0.7.20 ZE — "This ability triggers only once each turn."
//
// Four cards in the play-rate top 1000 and three across the presets (Elvish
// Warmaster, Losheel) refused on this one sentence, and the trigger it rides
// on was otherwise readable. The rider is hoisted onto the ability
// (`oncePerTurn`), abilityTriggers.js filters an ability already stamped for
// this turn, and events.js stamps the permanent when the ability fires or
// stacks. The stamp is keyed by the turn (two spellings — below), and
// freshOnEntry scrubs it on a zone change (CR 400.7).
//
// Four-seat series, step 2A — the key has two spellings (phases.js's clock
// header): a state that carries its seating (`turnOrder` — every pod) is
// keyed by the positional turn ordinal, `String(turnOrdinal(state))`, because
// `4:ai` cannot tell the seats apart from a third chair and the ordinal reads
// the same from every chair once the seating is swapped with the active
// player; a seatless state — this file's fixtures, every two-seat game — keeps
// the 0.7.20 key `${turnNumber}:${activePlayer}`, byte for byte. (The mirror
// does not relabel that seatless key — a standing limit of the two-seat
// harness that only a state carrying its seating fixes; the bare ordinal
// would drift by one between the chairs instead.)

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
  it('turnKeyOf: the 0.7.20 key for a seatless state, the positional ordinal for a state carrying its seating, none for a probe', () => {
    expect(turnKeyOf({ turnNumber: 4, activePlayer: 'player' })).toBe('4:player');
    expect(turnKeyOf({ turnNumber: 4, activePlayer: 'ai' })).toBe('4:ai');
    // with the seating: (4, player) = 4*2 + 0, (4, ai) = 4*2 + 1 — one key per TURN, not per round
    expect(turnKeyOf({ turnNumber: 4, activePlayer: 'player', turnOrder: ['player', 'ai'] })).toBe('8');
    expect(turnKeyOf({ turnNumber: 4, activePlayer: 'ai', turnOrder: ['player', 'ai'] })).toBe('9');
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
    expect(s.playerBattlefield[0].oncePerTurnFired).toEqual({ [compileAbilities(OPPORTUNIST)[0].id]: '4:player' });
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
    const spent = { ...OPPORTUNIST, oncePerTurnFired: { [compileAbilities(OPPORTUNIST)[0].id]: '4:player' } };
    const s = enterBattlefield(state({ playerBattlefield: [] }), spent, 'player', {});
    expect(s.playerBattlefield[0].oncePerTurnFired).toBeUndefined();
  });
});
