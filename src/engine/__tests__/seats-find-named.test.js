// 4A (fix pass, round 2) — A PERMANENT BY NAME, ON THE RIGHT SEAT'S BOARD
// (four-seat series, wave 4; plan §0.4 M27).
//
// `findPermanentNamed` is `findPermanent`'s sibling for the callers that hold
// a NAME rather than an instance id — the DEV harness verbs, where a name is
// what a scenario author writes. The reason it exists rather than a bare
// "first seat holding one" search: every board this playtester ships plays a
// MIRROR, so a bare name matches on BOTH sides. The first cut of 4A's
// `d.block('Wall of Omens', 'Grizzly Bears')` resolved the ATTACKER to the
// caller's own copy at two seats, whereupon the block handler saw one seat
// for both cards and returned the state unchanged — no block, no log line,
// no error, on the table shape this project has driven since 0.1.
//
// ROUND 3 (the adversarial verifier's problem 1) — and the knob that says
// "on this board" has to be able to say NO. Round 2 asked for the blocker
// with `prefer: h => h.seat === 'player'`, which is a RANK: a name absent
// from the human's board fell through to somebody else's copy, so
// `d.block('Swamp', 'Grizzly Bears')` on the mirror board blocked with the
// OPPONENT's Swamp and, the attacker being searched `exceptSeat` that seat,
// aimed it at the human's own non-attacking Grizzly Bears. A log line, no
// throw, no refusal. `onlySeat` is the FILTER the caller meant, and the two
// kinds of knob are pinned apart below.
//
// Applied state only: real battlefields under real zone keys, at four seats
// and at two, and the two-seat rows are pinned against the field lookup they
// replace (`playerBattlefield.find(...)` / `aiBattlefield.find(...)`).

import { describe, it, expect } from 'vitest';
import { findPermanentNamed, findPermanent, allOf } from '../seats';

const card = (seat, name, n, extra = {}) => ({ instanceId: `${seat}_${n}`, name, ...extra });

/** A table with a battlefield per seat; `boards` maps seat -> cards. */
const table = (seats, boards) => {
  const s = { turnOrder: [...seats], seats: seats.reduce((a, seat) => ({ ...a, [seat]: { kind: seat === 'player' ? 'human' : 'ai' } }), {}) };
  seats.forEach(seat => { s[`${seat}Battlefield`] = boards[seat] || []; });
  return s;
};

// The mirror this project actually plays: the same creature on both boards.
const MIRROR2 = () => table(['player', 'ai'], {
  player: [card('player', 'Wall of Omens', 1), card('player', 'Grizzly Bears', 2)],
  ai: [card('ai', 'Grizzly Bears', 1, { attacking: true, tapped: true }), card('ai', 'Serra Angel', 2)]
});

const POD4 = () => table(['player', 'ai', 'ai2', 'ai3'], {
  player: [card('player', 'Wall of Omens', 1), card('player', 'Grizzly Bears', 2)],
  ai: [card('ai', 'Grizzly Bears', 1, { attacking: true }), card('ai', 'Llanowar Elves', 2)],
  ai2: [card('ai2', 'Grizzly Bears', 1)],
  ai3: [card('ai3', 'Serra Angel', 1, { attacking: true })]
});

describe('4A — findPermanentNamed: the seat matters as much as the name (§0.4 M27)', () => {
  it('two seats, mirror: unranked it is the first battlefield in seat order — and the block pair is NOT that', () => {
    const st = MIRROR2();
    // The naive search, which is what the returned value is when nobody ranks
    // it: both copies exist and the player's comes first.
    expect(findPermanentNamed(st, 'Grizzly Bears')).toMatchObject({ seat: 'player', card: { instanceId: 'player_2' } });

    // The block pair: the blocker is ON the human's chair and nowhere else,
    // the attacker is looked for anywhere BUT the blocker's seat. Two
    // different seats, which is the whole precondition of a block (CR 509.1).
    const blocker = findPermanentNamed(st, 'Wall of Omens', { onlySeat: 'player' });
    const attacker = findPermanentNamed(st, 'Grizzly Bears', { exceptSeat: blocker.seat, prefer: h => !!h.card.attacking });
    expect(blocker.seat).toBe('player');
    expect(attacker.seat).toBe('ai');
    expect(attacker.card.instanceId).toBe('ai_1');
    expect(blocker.seat).not.toBe(attacker.seat);
  });

  it('two seats: the pair is DEEP EQUAL to the field lookups it replaces (the pre-step behaviour)', () => {
    const st = MIRROR2();
    // What the dev API did before 4A: the blocker on the player's field by
    // name, the attacker on the AI's. The ranked search must agree card for
    // card, or a scenario written against the old verb changed meaning.
    const wasBlocker = st.playerBattlefield.find(c => c.name.toLowerCase() === 'wall of omens');
    const wasAttacker = st.aiBattlefield.find(c => c.name.toLowerCase() === 'grizzly bears');
    const blocker = findPermanentNamed(st, 'Wall of Omens', { onlySeat: 'player' });
    const attacker = findPermanentNamed(st, 'Grizzly Bears', { exceptSeat: blocker.seat, prefer: h => !!h.card.attacking });
    expect(blocker.card).toEqual(wasBlocker);
    expect(attacker.card).toEqual(wasAttacker);
    // And the ids round-trip through the by-id sibling to the same seats.
    expect(findPermanent(st, blocker.card.instanceId).seat).toBe('player');
    expect(findPermanent(st, attacker.card.instanceId).seat).toBe('ai');
  });

  it('four seats: `attacking` picks the copy that is actually in combat, over two idle ones', () => {
    const st = POD4();
    // Three seats hold a Grizzly Bears; only the AI's is attacking.
    expect(allOf(st, 'Battlefield').filter(c => c.name === 'Grizzly Bears')).toHaveLength(3);
    const hit = findPermanentNamed(st, 'Grizzly Bears', { exceptSeat: 'player', prefer: h => !!h.card.attacking });
    expect(hit).toMatchObject({ seat: 'ai', card: { instanceId: 'ai_1' } });
    // With nothing attacking, the preference finds nobody and seat order
    // decides among the survivors — ai2's, the player's being excluded.
    const idle = table(['player', 'ai', 'ai2', 'ai3'], {
      player: [card('player', 'Grizzly Bears', 1)], ai: [], ai2: [card('ai2', 'Grizzly Bears', 1)], ai3: []
    });
    expect(findPermanentNamed(idle, 'Grizzly Bears', { exceptSeat: 'player', prefer: h => !!h.card.attacking }))
      .toMatchObject({ seat: 'ai2' });
  });

  it('four seats: a third seat attacking a third seat is reachable, and `prefer` never excludes', () => {
    const st = POD4();
    // ai3's Serra Angel — on no board the two-seat lookup would have read.
    expect(findPermanentNamed(st, 'Serra Angel', { exceptSeat: 'player' })).toMatchObject({ seat: 'ai3' });
    // `prefer` is a RANK: a creature NO hit satisfies still resolves, on the
    // seat that does have it. This is the documented meaning — and it is
    // exactly why the round-2 blocker lookup was wrong to use it (round 3's
    // section below), not a bug in the ranking.
    expect(findPermanentNamed(st, 'Llanowar Elves', { prefer: h => h.seat === 'player' })).toMatchObject({ seat: 'ai' });
  });

  it('an eliminated seat is still searched — its cards leave with the sweep, not with this read', () => {
    // The seat list is the table's; a departure empties the battlefield, and
    // an empty battlefield contributes nothing without a special case here.
    const st = POD4();
    const departed = { ...st, ai2Battlefield: [] };
    expect(findPermanentNamed(departed, 'Grizzly Bears', { exceptSeat: 'player', prefer: h => !!h.card.attacking }))
      .toMatchObject({ seat: 'ai' });
    const noAttackers = { ...departed, aiBattlefield: [card('ai', 'Llanowar Elves', 2)] };
    expect(findPermanentNamed(noAttackers, 'Grizzly Bears', { exceptSeat: 'player' })).toBe(null);
  });

  it('misses and edges: absent name, empty table, no name at all — null, never a throw', () => {
    expect(findPermanentNamed(MIRROR2(), 'Black Lotus')).toBe(null);
    expect(findPermanentNamed(MIRROR2(), null)).toBe(null);
    expect(findPermanentNamed(undefined, 'Grizzly Bears')).toBe(null);
    // Case-insensitive, like every other name lookup the harness offers.
    expect(findPermanentNamed(MIRROR2(), 'grizzly BEARS')).toMatchObject({ seat: 'player' });
    // Excluding the only seat that holds it is a miss, not the other copy.
    const only = table(['player', 'ai'], { player: [], ai: [card('ai', 'Serra Angel', 1)] });
    expect(findPermanentNamed(only, 'Serra Angel', { exceptSeat: 'ai' })).toBe(null);
  });
});

// Round 3 (the adversarial verifier's problem 1) — `onlySeat` is a FILTER,
// and `prefer` is a RANK, and the block verb needs one of each.
describe('findPermanentNamed: onlySeat filters, prefer ranks (round 3)', () => {
  // The verifier's board, card for card: a two-seat MIRROR in which the AI
  // holds a Swamp the human does not, and both seats hold a Grizzly Bears.
  const VERIFIER2 = () => table(['player', 'ai'], {
    player: [card('player', 'Wall of Omens', 1), card('player', 'Grizzly Bears', 2),
      card('player', 'Forest', 3), card('player', 'Forest', 4)],
    ai: [card('ai', 'Grizzly Bears', 1, { attacking: true, tapped: true }),
      card('ai', 'Wall of Omens', 2), card('ai', 'Swamp', 3, { tapped: true })]
  });

  it('TWO SEATS: a blocker the human does not have is a MISS, not the opponent\'s copy', () => {
    const st = VERIFIER2();
    // THE BUG, stated as the two calls the dev verb makes. As a RANK the
    // predicate walked past the human's empty result to the AI's Swamp...
    const ranked = findPermanentNamed(st, 'Swamp', { prefer: h => h.seat === 'player' });
    expect(ranked).toMatchObject({ seat: 'ai' });
    // ...whereupon the attacker, searched on every seat BUT that one,
    // resolved to the human's own Grizzly Bears, which is not attacking.
    const wrongAttacker = findPermanentNamed(st, 'Grizzly Bears', { exceptSeat: ranked.seat, prefer: h => !!h.card.attacking });
    expect(wrongAttacker).toMatchObject({ seat: 'player' });
    expect(wrongAttacker.card.attacking).toBeUndefined();

    // THE FIX. As a FILTER there is nothing to find, and the verb throws
    // rather than blocking with a land on behalf of the opponent.
    expect(findPermanentNamed(st, 'Swamp', { onlySeat: 'player' })).toBe(null);
  });

  it('TWO SEATS: the pair the verb really makes is the human\'s blocker and the attacking copy', () => {
    const st = VERIFIER2();
    const b = findPermanentNamed(st, 'Wall of Omens', { onlySeat: 'player' });
    const a = findPermanentNamed(st, 'Grizzly Bears', { exceptSeat: b.seat, prefer: h => !!h.card.attacking });
    expect(b).toMatchObject({ seat: 'player', card: { instanceId: 'player_1' } });
    expect(a).toMatchObject({ seat: 'ai', card: { instanceId: 'ai_1' } });
    expect(a.card.attacking).toBe(true);
    // And it is the field lookup the verb used before 4A, card for card.
    expect(b.card).toEqual(st.playerBattlefield.find(c => c.name === 'Wall of Omens'));
  });

  it('FOUR SEATS: onlySeat reads one board however many hold the name', () => {
    const st = POD4();
    // Three seats hold a Grizzly Bears; `onlySeat` picks the human's, which
    // is neither first-in-seat-order-among-opponents nor the attacking one.
    expect(findPermanentNamed(st, 'Grizzly Bears', { onlySeat: 'player' }))
      .toMatchObject({ seat: 'player', card: { instanceId: 'player_2' } });
    expect(findPermanentNamed(st, 'Grizzly Bears', { onlySeat: 'ai2' }))
      .toMatchObject({ seat: 'ai2', card: { instanceId: 'ai2_1' } });
    // A name on OTHER boards only is a miss — the pod shape of the bug: at a
    // pod the round-2 lookup could reach any of three wrong seats.
    expect(findPermanentNamed(st, 'Serra Angel', { onlySeat: 'player' })).toBe(null);
    expect(findPermanentNamed(st, 'Llanowar Elves', { onlySeat: 'player' })).toBe(null);
    // The block pair at a pod: the human's blocker, the attacker on a third
    // seat's board, and the two seats are still different.
    const b = findPermanentNamed(st, 'Wall of Omens', { onlySeat: 'player' });
    const a = findPermanentNamed(st, 'Serra Angel', { exceptSeat: b.seat, prefer: h => !!h.card.attacking });
    expect(b.seat).toBe('player');
    expect(a.seat).toBe('ai3');
  });

  it('FOUR SEATS: an eliminated seat named by onlySeat reads its (empty) board, not a neighbour\'s', () => {
    const departed = { ...POD4(), ai2Battlefield: [] };
    expect(findPermanentNamed(departed, 'Grizzly Bears', { onlySeat: 'ai2' })).toBe(null);
  });

  it('onlySeat and exceptSeat together, and an unknown seat: null, never a fallback', () => {
    const st = POD4();
    // Contradictory knobs mean nothing survives; a seat that is not at the
    // table means the same. Neither may quietly widen the search.
    expect(findPermanentNamed(st, 'Grizzly Bears', { onlySeat: 'player', exceptSeat: 'player' })).toBe(null);
    expect(findPermanentNamed(st, 'Grizzly Bears', { onlySeat: 'ai9' })).toBe(null);
    // `prefer` alongside `onlySeat` still only ranks WITHIN that board.
    const two = table(['player', 'ai'], {
      player: [card('player', 'Grizzly Bears', 1), card('player', 'Grizzly Bears', 2, { attacking: true })],
      ai: [card('ai', 'Grizzly Bears', 1, { attacking: true })]
    });
    expect(findPermanentNamed(two, 'Grizzly Bears', { onlySeat: 'player', prefer: h => !!h.card.attacking }))
      .toMatchObject({ seat: 'player', card: { instanceId: 'player_2' } });
  });
});

// The verifier's problem 5 — a TIEBREAK the old fixtures could not reach.
// Every table above puts `player` at `turnOrder[0]`, and `seatsOf` returns
// `turnOrder`, so `prefer: h => h.seat === 'player'` was indistinguishable
// from `hits[0]` in all of them: the rank was never exercised as a rank.
describe('findPermanentNamed: an AI on the play, so seat order and the rank disagree', () => {
  // The AI took the first turn. `seatsOf` is turn order, so `ai` is scanned
  // FIRST and the human's copy is the second hit, not the first.
  const AI_ON_THE_PLAY = () => table(['ai', 'player'], {
    ai: [card('ai', 'Grizzly Bears', 1, { attacking: true, tapped: true }), card('ai', 'Swamp', 2)],
    player: [card('player', 'Grizzly Bears', 1), card('player', 'Wall of Omens', 2)]
  });

  it('unranked it is the AI\'s copy — seat order, and seat order is turn order', () => {
    expect(findPermanentNamed(AI_ON_THE_PLAY(), 'Grizzly Bears')).toMatchObject({ seat: 'ai' });
  });

  it('`prefer` really does outrank seat order here, and `onlySeat` gives the same answer', () => {
    const st = AI_ON_THE_PLAY();
    expect(findPermanentNamed(st, 'Grizzly Bears', { prefer: h => h.seat === 'player' })).toMatchObject({ seat: 'player' });
    expect(findPermanentNamed(st, 'Grizzly Bears', { onlySeat: 'player' })).toMatchObject({ seat: 'player' });
    // Where they part company is the MISS: the rank falls back to the AI's
    // Swamp, the filter finds nothing. This is the whole bug, on the board
    // that makes both knobs visibly different from `hits[0]`.
    expect(findPermanentNamed(st, 'Swamp', { prefer: h => h.seat === 'player' })).toMatchObject({ seat: 'ai' });
    expect(findPermanentNamed(st, 'Swamp', { onlySeat: 'player' })).toBe(null);
  });

  it('the block pair with the AI on the play: the human blocks the AI\'s attacker', () => {
    const st = AI_ON_THE_PLAY();
    const b = findPermanentNamed(st, 'Wall of Omens', { onlySeat: 'player' });
    const a = findPermanentNamed(st, 'Grizzly Bears', { exceptSeat: b.seat, prefer: h => !!h.card.attacking });
    expect(b.seat).toBe('player');
    expect(a).toMatchObject({ seat: 'ai', card: { instanceId: 'ai_1' } });
  });
});
