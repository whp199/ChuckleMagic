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

    // The block pair: the blocker prefers the human's chair, the attacker is
    // looked for anywhere BUT the blocker's seat. Two different seats, which
    // is the whole precondition of a block (CR 509.1).
    const blocker = findPermanentNamed(st, 'Wall of Omens', { prefer: h => h.seat === 'player' });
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
    const blocker = findPermanentNamed(st, 'Wall of Omens', { prefer: h => h.seat === 'player' });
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

  it('four seats: a third seat attacking a third seat is reachable, and the human chair is only a PREFERENCE', () => {
    const st = POD4();
    // ai3's Serra Angel — on no board the two-seat lookup would have read.
    expect(findPermanentNamed(st, 'Serra Angel', { exceptSeat: 'player' })).toMatchObject({ seat: 'ai3' });
    // The blocker preference is a rank, not a filter: a creature the human
    // does NOT have still resolves, on the seat that does have it.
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
