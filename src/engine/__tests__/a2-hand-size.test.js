// 0.4.4 A2 — maximum hand size and the cleanup discard (CR 514.1).
//
// Reported live as simply absent: "there is no keeping track of max hand size
// and discarding down to hand size when necessary." Not a bug — nothing in
// this engine had ever done it, for either side. `phases.js` said so outright:
// "there is no cleanup step, deliberately."

import { describe, it, expect } from 'vitest';
import { maxHandSizeFor, cleanupDiscardCount, DEFAULT_MAX_HAND_SIZE } from '../handSize';

const card = (name, rulesText = '') => ({ instanceId: name, name, typeLine: 'Artifact', rulesText });
const hand = (n) => Array.from({ length: n }, (_, i) => card(`H${i}`));

const state = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerHand: [], aiHand: [],
  ...over
});

describe('maxHandSizeFor', () => {
  it('is seven by default', () => {
    expect(maxHandSizeFor(state(), 'player')).toBe(DEFAULT_MAX_HAND_SIZE);
    expect(DEFAULT_MAX_HAND_SIZE).toBe(7);
  });

  it('is Infinity with Reliquary Tower out', () => {
    const s = state({ playerBattlefield: [card('Reliquary Tower', 'You have no maximum hand size.')] });
    expect(maxHandSizeFor(s, 'player')).toBe(Infinity);
  });

  it('reads an explicit maximum, spelled out as oracle text does', () => {
    const s = state({ playerBattlefield: [card('Null Profusion', 'Skip your draw step. Your maximum hand size is two.')] });
    expect(maxHandSizeFor(s, 'player')).toBe(2);
  });

  it('takes the SMALLEST explicit maximum when two apply', () => {
    // Without timestamps the smallest is the safe read: it can only ever
    // discard more, never let a hand grow past a limit that exists.
    const s = state({ playerBattlefield: [
      card('A', 'Your maximum hand size is five.'),
      card('B', 'Your maximum hand size is two.')
    ] });
    expect(maxHandSizeFor(s, 'player')).toBe(2);
  });

  it('lets "no maximum" beat an explicit maximum', () => {
    const s = state({ playerBattlefield: [
      card('A', 'Your maximum hand size is two.'),
      card('Reliquary Tower', 'You have no maximum hand size.')
    ] });
    expect(maxHandSizeFor(s, 'player')).toBe(Infinity);
  });

  it('reads only the side that controls it', () => {
    // Reliquary Tower does not remove your opponent's maximum.
    const s = state({ playerBattlefield: [card('Reliquary Tower', 'You have no maximum hand size.')] });
    expect(maxHandSizeFor(s, 'player')).toBe(Infinity);
    expect(maxHandSizeFor(s, 'ai')).toBe(7);
  });

  it('is not fooled by a card that merely mentions hand size', () => {
    const s = state({ playerBattlefield: [card('X', 'Draw cards equal to your maximum hand size.')] });
    expect(maxHandSizeFor(s, 'player')).toBe(7);
  });
});

describe('cleanupDiscardCount', () => {
  it('is zero at or under the maximum', () => {
    expect(cleanupDiscardCount(state({ playerHand: hand(7) }), 'player')).toBe(0);
    expect(cleanupDiscardCount(state({ playerHand: hand(3) }), 'player')).toBe(0);
    expect(cleanupDiscardCount(state({ playerHand: [] }), 'player')).toBe(0);
  });

  it('is the excess over the maximum', () => {
    expect(cleanupDiscardCount(state({ playerHand: hand(9) }), 'player')).toBe(2);
    expect(cleanupDiscardCount(state({ playerHand: hand(8) }), 'player')).toBe(1);
  });

  it('is zero with no maximum, however large the hand', () => {
    const s = state({
      playerHand: hand(20),
      playerBattlefield: [card('Reliquary Tower', 'You have no maximum hand size.')]
    });
    expect(cleanupDiscardCount(s, 'player')).toBe(0);
  });

  it('respects a lowered maximum', () => {
    const s = state({
      playerHand: hand(5),
      playerBattlefield: [card('Null Profusion', 'Your maximum hand size is two.')]
    });
    expect(cleanupDiscardCount(s, 'player')).toBe(3);
  });

  it('scores each side independently', () => {
    const s = state({ playerHand: hand(9), aiHand: hand(10) });
    expect(cleanupDiscardCount(s, 'player')).toBe(2);
    expect(cleanupDiscardCount(s, 'ai')).toBe(3);
  });
});

// The AI's discard ORDER, which A2 promoted from a rarely-hit path to
// something that runs at the end of every turn it floods.
//
// The old rule was board-only: "shed lands once you have 5+ in play, otherwise
// keep every land". Harmless while it only fired on a forced discard, and
// visibly wrong the moment cleanup made it routine — an AI holding one land in
// play, seven lands in hand and three spells pitched all three spells and kept
// all seven lands. A land it cannot play for four turns is a card, not a
// resource.
describe('the AI sheds surplus lands before spells', () => {
  const land = (n) => ({ instanceId: n, name: n, typeLine: 'Basic Land — Swamp', cmc: 0, counters: {} });
  const spell = (n, cmc) => ({ instanceId: n, name: n, typeLine: 'Sorcery', cmc, counters: {} });

  const discardFrom = async (aiHand, aiBattlefield, amount) => {
    const { applyMutations } = await import('../mutations');
    const st = {
      playerBattlefield: [], aiBattlefield,
      playerHand: [], aiHand,
      playerGraveyard: [], aiGraveyard: [],
      playerLibrary: [], aiLibrary: [],
      playerExile: [], aiExile: [],
      playerLife: 40, aiLife: 40, stack: [], logHistory: []
    };
    const next = applyMutations(st, [{ type: 'DISCARD', controller: 'ai', amount }], 'ai', {});
    return next.aiGraveyard.map(c => c.name);
  };

  it('the reported shape: keeps its spells, pitches the flood', async () => {
    const hand = [
      land('L1'), land('L2'), land('L3'), land('L4'), land('L5'), land('L6'), land('L7'),
      spell('Bears', 2), spell('Counterspell', 2), spell('Ponder', 1)
    ];
    const discarded = await discardFrom(hand, [land('P1')], 3);
    // Three lands go; every spell stays.
    expect(discarded.every(n => n.startsWith('L'))).toBe(true);
    expect(discarded).toHaveLength(3);
  });

  it('keeps lands when it is short of them', async () => {
    // Two lands in hand, one in play: it needs these, so a spell goes instead.
    const hand = [land('L1'), land('L2'), spell('Big', 8), spell('Small', 1)];
    const discarded = await discardFrom(hand, [land('P1')], 1);
    expect(discarded).toEqual(['Big']);
  });

  it('sheds the most expensive spell first once lands are not surplus', async () => {
    const hand = [spell('Cheap', 1), spell('Mid', 4), spell('Huge', 9)];
    const discarded = await discardFrom(hand, [land('P1')], 2);
    expect(discarded).toEqual(['Huge', 'Mid']);
  });

  it('still dumps lands first when flooded on board', async () => {
    const hand = [land('L1'), spell('Big', 7)];
    const board = [land('P1'), land('P2'), land('P3'), land('P4'), land('P5')];
    expect(await discardFrom(hand, board, 1)).toEqual(['L1']);
  });

  it('falls back to kept lands rather than discarding nothing', async () => {
    // Nothing but needed lands in hand — it still has to discard something.
    const hand = [land('L1'), land('L2')];
    const discarded = await discardFrom(hand, [land('P1')], 2);
    expect(discarded).toHaveLength(2);
  });
});
