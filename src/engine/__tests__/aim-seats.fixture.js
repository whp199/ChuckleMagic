// The `aimSeats` contract, pinned from both ends (the four-seat series, 3C
// and 3E; plan §0.4 M17, Appendix C).
//
//   aimSeats(spec, effects, controller, state) → seatId[]
//
// The seat form of polarity.js's `aimFieldKeys`: the LIVE seats whose
// battlefields a targeted mode should be aimed at, best first. The ORDER is
// `aimOrder`'s — a printed restriction on the spec outranks everything
// (`opponentOnly` → the opponents only, `ownSideOnly` → the controller only),
// else the polarity of the aimed atoms puts the controller's own board first
// for a GIFT and the opponents' first for HARM or UNKNOWN — with "the
// opponent" expanded to EVERY live opponent in cyclic turn order after
// `controller` (`opponentsOf`), so an eliminated seat is never aimed at. At
// two seats the answer is exactly `aimFieldKeys`' keys through
// `parseZoneKey`; on a seatless state (the coverage probes) it is the same
// two seats.
//
// 3C's dummyAi.js consumes this through an interim shim; 3E lands the real
// export in engine/polarity.js. Both test files import THIS list, so the two
// ends cannot drift: a change to the contract is a change here first.

const seat = (id) => ({
  [`${id}Battlefield`]: [], [`${id}Hand`]: [], [`${id}Graveyard`]: [], [`${id}Exile`]: [],
  [`${id}Library`]: [], [`${id}Life`]: 40
});

const gone = (id, eliminated) =>
  (eliminated.includes(id) ? { eliminated: { reason: 'life', turn: 9, sweep: 1, by: null } } : {});

/** Four seats in turn order; `eliminated` names the seats that have left. */
export const aimSeatsState = ({ eliminated = [] } = {}) => ({
  ...seat('player'), ...seat('ai'), ...seat('ai2'), ...seat('ai3'),
  turnOrder: ['player', 'ai', 'ai2', 'ai3'],
  seats: {
    player: { kind: 'human', personaId: null, ...gone('player', eliminated) },
    ai: { kind: 'ai', personaId: 'jace', ...gone('ai', eliminated) },
    ai2: { kind: 'ai', personaId: 'liliana', ...gone('ai2', eliminated) },
    ai3: { kind: 'ai', personaId: 'chandra', ...gone('ai3', eliminated) }
  },
  activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', turnNumber: 5, stack: [], logHistory: []
});

/** A two-seat state as every 0.8.x game writes it (no `turnOrder`, no `seats`). */
export const aimSeatsTwoSeatState = () => ({
  ...seat('player'), ...seat('ai'),
  activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', turnNumber: 5, stack: [], logHistory: []
});

// The atom shapes zl-aim-polarity.test.js classifies: removal (HARM), a
// keyword grant (GIFT), a debuff counter (UNKNOWN).
export const HARM = [{ kind: 'destroy', target: 'creature' }];
export const GIFT = [{ kind: 'targetGrant', keywords: ['double strike'], target: 'creature' }];
export const UNKNOWN = [{ kind: 'counter', counterType: 'slime', target: 'creature' }];

/**
 * Every case: `{ name, spec, effects, controller, state, expected }`. The
 * expected list is the CONTRACT; `aimFieldKeys(spec, effects, controller)`
 * mapped through `zoneKey(seat, 'Battlefield')` must equal it on the two
 * two-seat cases.
 */
export const aimSeatsCases = () => [
  { name: 'HARM by ai: every live opponent in turn order after ai, then ai itself',
    spec: null, effects: HARM, controller: 'ai', state: aimSeatsState(),
    expected: ['ai2', 'ai3', 'player', 'ai'] },
  { name: 'GIFT by ai: ai first, then every live opponent',
    spec: null, effects: GIFT, controller: 'ai', state: aimSeatsState(),
    expected: ['ai', 'ai2', 'ai3', 'player'] },
  { name: 'UNKNOWN keeps the order it always had — opponents first',
    spec: null, effects: UNKNOWN, controller: 'ai', state: aimSeatsState(),
    expected: ['ai2', 'ai3', 'player', 'ai'] },
  { name: 'a printed opponentOnly restriction: the live opponents only, even for a GIFT',
    spec: { opponentOnly: true }, effects: GIFT, controller: 'ai', state: aimSeatsState(),
    expected: ['ai2', 'ai3', 'player'] },
  { name: 'a printed ownSideOnly restriction: the controller only, even for HARM',
    spec: { ownSideOnly: true }, effects: HARM, controller: 'ai', state: aimSeatsState(),
    expected: ['ai'] },
  { name: 'an eliminated seat is never aimed at',
    spec: null, effects: HARM, controller: 'ai', state: aimSeatsState({ eliminated: ['ai3'] }),
    expected: ['ai2', 'player', 'ai'] },
  { name: 'two eliminated seats leave one opponent',
    spec: { opponentOnly: true }, effects: HARM, controller: 'ai', state: aimSeatsState({ eliminated: ['ai2', 'ai3'] }),
    expected: ['player'] },
  { name: 'HARM by the player seat: ai, ai2, ai3, then player',
    spec: null, effects: HARM, controller: 'player', state: aimSeatsState(),
    expected: ['ai', 'ai2', 'ai3', 'player'] },
  { name: 'GIFT by ai2: ai2 first, then its opponents in turn order after it',
    spec: null, effects: GIFT, controller: 'ai2', state: aimSeatsState(),
    expected: ['ai2', 'ai3', 'player', 'ai'] },
  { name: 'HARM by ai3 with ai eliminated',
    spec: null, effects: HARM, controller: 'ai3', state: aimSeatsState({ eliminated: ['ai'] }),
    expected: ['player', 'ai2', 'ai3'] },
  // The two-seat game, and the seatless probe boards: exactly `aimFieldKeys`.
  { name: 'two seats, HARM by ai: player then ai (= aimFieldKeys)',
    spec: null, effects: HARM, controller: 'ai', state: aimSeatsTwoSeatState(),
    expected: ['player', 'ai'], twoSeat: true },
  { name: 'two seats, GIFT by ai: ai then player (= aimFieldKeys)',
    spec: null, effects: GIFT, controller: 'ai', state: aimSeatsTwoSeatState(),
    expected: ['ai', 'player'], twoSeat: true },
  { name: 'two seats, opponentOnly by player: ai (= aimFieldKeys)',
    spec: { opponentOnly: true }, effects: GIFT, controller: 'player', state: aimSeatsTwoSeatState(),
    expected: ['ai'], twoSeat: true },
  { name: 'a seatless state (the coverage probes), HARM by ai: player then ai',
    spec: null, effects: HARM, controller: 'ai', state: {},
    expected: ['player', 'ai'], twoSeat: true }
];
