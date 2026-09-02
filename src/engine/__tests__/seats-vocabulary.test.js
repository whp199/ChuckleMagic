// The seat vocabulary (four-seat series, step 0A) — engine/seats.js.
//
// Two halves. The first pins that every helper reduces to today's two-seat
// answer on a state with NO `turnOrder` — the 213 hand-built fixture files,
// the 59 scenarios, every save and the coverage probes are that state, and
// the FOUR SEATLESS DEFAULTS are defined once, in seats.js, and nowhere else.
// The second is a four-seat table with `ai3` already out of the game, asked
// every question the later steps will ask: who is live, who is an opponent,
// who acts next, what APNAP order is when the active seat has left.

import { describe, it, expect } from 'vitest';
import {
  SEAT_ID_RE, DEFAULT_ORDER, SEAT_SUFFIXES, ZONE_KEY_RE, DEFAULT_SEATS,
  isSeatId, asSeat, seatsOf, seatOf, seatIsAi, seatIsHuman, seatPersonaId,
  isEliminated, liveSeats, opponentsOf, nextSeatAfter, activeSeatForPriority,
  apnapOrder, seatsFromActive, apnapSort, humanSeat, isAiVersusAi,
  zoneKey, parseZoneKey, isZoneKey, allOf, findPermanent, seatOfPermanent,
  defaultDefender, labelFor, turnsUntil
} from '../seats';
import { opponentOf } from '../priorityCore';
import * as priorityCore from '../priorityCore';

const card = (id, name) => ({ instanceId: id, name, owner: id.split('_')[0] });

const twoSeat = (over = {}) => ({
  playerBattlefield: [card('player_a', 'Bears'), card('player_b', 'Elves')],
  aiBattlefield: [card('ai_a', 'Wurm')],
  playerGraveyard: [card('player_g', 'Bolt')],
  aiGraveyard: [],
  activePlayer: 'player',
  ...over
});

/** Four seats in the order player → ai → ai2 → ai3; ai3 has left the game. */
const fourSeat = (over = {}) => ({
  turnOrder: ['player', 'ai', 'ai2', 'ai3'],
  seats: {
    player: { kind: 'human', personaId: null },
    ai: { kind: 'ai', personaId: 'jace' },
    ai2: { kind: 'ai', personaId: 'liliana' },
    ai3: { kind: 'ai', personaId: 'chandra', eliminated: { reason: 'life', turn: 9, sweep: 1, by: null } }
  },
  activePlayer: 'player',
  playerBattlefield: [card('player_a', 'Bears')],
  aiBattlefield: [card('ai_a', 'Wurm')],
  ai2Battlefield: [card('ai2_a', 'Kraken'), card('ai2_b', 'Sphinx')],
  ai3Battlefield: [card('ai3_a', 'Phoenix')],
  playerGraveyard: [], aiGraveyard: [card('ai_g', 'Rot')], ai2Graveyard: [], ai3Graveyard: [],
  ...over
});

describe('0A — the vocabulary at N=2 (no turnOrder) is today\'s two-seat game', () => {
  it('the four seatless defaults, defined once, on an empty state', () => {
    expect(seatsOf({})).toEqual(['player', 'ai']);
    expect(opponentsOf({}, 'player')).toEqual(['ai']);
    expect(liveSeats({})).toEqual(['player', 'ai']);          // an absent `eliminated` is live
    expect(nextSeatAfter({}, 'ai')).toBe('player');
    // and the same answers on undefined / null, which the probes may pass
    expect(seatsOf(undefined)).toEqual(['player', 'ai']);
    expect(liveSeats(null)).toEqual(['player', 'ai']);
    expect(apnapOrder({ activePlayer: 'ai' })).toEqual(['ai', 'player']);
    expect(allOf({}, 'Battlefield')).toEqual([]);
  });

  it('seatsOf is the frozen default order, and only a usable turnOrder overrides it', () => {
    expect(seatsOf(twoSeat())).toBe(DEFAULT_ORDER);
    expect(Object.isFrozen(DEFAULT_ORDER)).toBe(true);
    expect(seatsOf({ turnOrder: ['player'] })).toBe(DEFAULT_ORDER);      // one seat is not a table
    expect(seatsOf({ turnOrder: 'player,ai' })).toBe(DEFAULT_ORDER);
    expect(seatsOf({ turnOrder: ['ai', 'player'] })).toEqual(['ai', 'player']);
  });

  it('opponentsOf is [opponentOf] and nextSeatAfter ≡ opponentOf for both seats', () => {
    const s = twoSeat();
    expect(opponentsOf(s, 'player')).toEqual(['ai']);
    expect(opponentsOf(s, 'ai')).toEqual(['player']);
    for (const seat of ['player', 'ai']) {
      expect(nextSeatAfter(s, seat)).toBe(opponentOf(seat));
      expect(defaultDefender(s, seat)).toBe(opponentOf(seat));
    }
  });

  it('apnapOrder is [active, other] for either active seat; activeSeatForPriority is the active seat', () => {
    expect(apnapOrder(twoSeat({ activePlayer: 'player' }))).toEqual(['player', 'ai']);
    expect(apnapOrder(twoSeat({ activePlayer: 'ai' }))).toEqual(['ai', 'player']);
    expect(seatsFromActive).toBe(apnapOrder);
    expect(activeSeatForPriority(twoSeat({ activePlayer: 'player' }))).toBe('player');
    expect(activeSeatForPriority(twoSeat({ activePlayer: 'ai' }))).toBe('ai');
    expect(apnapSort(twoSeat({ activePlayer: 'ai' }), ['player', 'ai', 'player'])).toEqual(['ai', 'player']);
  });

  it('allOf is [...playerBattlefield, ...aiBattlefield] by reference, in that order', () => {
    const s = twoSeat();
    const all = allOf(s, 'Battlefield');
    expect(all).toEqual([...s.playerBattlefield, ...s.aiBattlefield]);
    expect(all[0]).toBe(s.playerBattlefield[0]);
    expect(all[2]).toBe(s.aiBattlefield[0]);
    expect(allOf(s, 'Graveyard')).toEqual([...s.playerGraveyard, ...s.aiGraveyard]);
    expect(allOf({ playerBattlefield: [card('player_x', 'X')] }, 'Battlefield')).toHaveLength(1); // no aiBattlefield key → []
  });

  it('asSeat: the two legacy capitalised tokens and lowercase ids, everything else the caller\'s fallback', () => {
    for (const fb of ['player', 'ai']) {
      expect(asSeat('Player', fb)).toBe('player');
      expect(asSeat('PLAYER', fb)).toBe('player');
      expect(asSeat('AI', fb)).toBe('ai');
      expect(asSeat('ai', fb)).toBe('ai');
      expect(asSeat('player', fb)).toBe('player');
      expect(asSeat('ai2', fb)).toBe('ai2');
      expect(asSeat(undefined, fb)).toBe(fb);
      expect(asSeat(null, fb)).toBe(fb);
      expect(asSeat('x', fb)).toBe(fb);
      expect(asSeat('both', fb)).toBe(fb);
      expect(asSeat('AI2', fb)).toBe(fb);       // a log LABEL, not a seat token
      expect(asSeat(2, fb)).toBe(fb);
    }
    expect(asSeat('nobody', null)).toBeNull();
    expect(asSeat('nobody', undefined)).toBeUndefined();
  });

  it('isSeatId and SEAT_ID_RE are anchored', () => {
    for (const ok of ['player', 'ai', 'ai2', 'ai3', 'ai10']) expect(isSeatId(ok)).toBe(true);
    for (const no of ['Player', 'AI', 'ai_', 'ai2_x', 'players', 'both', '', null, undefined, 2, 'stack']) expect(isSeatId(no)).toBe(false);
    expect(SEAT_ID_RE.test('ai2Battlefield')).toBe(false);
  });

  it('humanSeat is player; null when two AIs sit; isAiVersusAi as before', () => {
    expect(humanSeat(twoSeat())).toBe('player');
    const aivai = twoSeat({ seats: { player: { kind: 'ai', personaId: 'chandra' }, ai: { kind: 'ai', personaId: 'jace' } } });
    expect(humanSeat(aivai)).toBeNull();
    expect(isAiVersusAi(aivai)).toBe(true);
    expect(isAiVersusAi({})).toBe(false);
    expect(isAiVersusAi(twoSeat())).toBe(false);
  });

  it('seatOf keeps the 0.8.0 answers: the frozen defaults, the persona fallback, the human for junk', () => {
    expect(seatOf({}, 'player')).toBe(DEFAULT_SEATS.player);
    expect(seatOf({}, 'ai')).toBe(DEFAULT_SEATS.ai);
    expect(seatOf({}, 'nobody')).toBe(DEFAULT_SEATS.player);
    expect(seatOf({}, 'constructor')).toBe(DEFAULT_SEATS.player);   // never a prototype hit
    expect(seatOf({ seats: { player: { kind: 'ai', personaId: 'x' } } }, 'player')).toEqual({ kind: 'ai', personaId: 'x' });
    expect(seatIsHuman({}, 'player')).toBe(true);
    expect(seatIsAi({}, 'ai')).toBe(true);
    expect(seatPersonaId({ opponentId: 'liliana' }, 'ai')).toBe('liliana');
    expect(seatPersonaId({}, 'player')).toBeNull();
    expect(isEliminated({}, 'ai')).toBe(false);
  });

  it('labelFor is the log token', () => {
    expect(labelFor('player')).toBe('PLAYER');
    expect(labelFor('ai')).toBe('AI');
    expect(labelFor('ai2')).toBe('AI2');
    expect(labelFor(null)).toBe('');
  });

  it('turnsUntil at N=2: 0 for the active seat, 1 for the other', () => {
    expect(turnsUntil(twoSeat({ activePlayer: 'player' }), 'player')).toBe(0);
    expect(turnsUntil(twoSeat({ activePlayer: 'player' }), 'ai')).toBe(1);
    expect(turnsUntil(twoSeat({ activePlayer: 'ai' }), 'player')).toBe(1);
    expect(turnsUntil({}, 'ai')).toBe(0);
  });

  it('findPermanent / seatOfPermanent walk both fields in order', () => {
    const s = twoSeat();
    expect(findPermanent(s, 'ai_a')).toEqual({ card: s.aiBattlefield[0], seat: 'ai' });
    expect(findPermanent(s, 'ai_a').card).toBe(s.aiBattlefield[0]);
    expect(seatOfPermanent(s, 'player_b')).toBe('player');
    expect(seatOfPermanent(s, 'player_g')).toBeNull();     // a graveyard card is not a permanent
    expect(findPermanent(s, undefined)).toBeNull();
  });

  it('priorityCore re-exports the turn-order words from the leaf, unchanged', () => {
    expect(priorityCore.nextSeatAfter).toBe(nextSeatAfter);
    expect(priorityCore.liveSeats).toBe(liveSeats);
    expect(priorityCore.apnapOrder).toBe(apnapOrder);
    expect(priorityCore.activeSeatForPriority).toBe(activeSeatForPriority);
    expect(typeof priorityCore.grantPriority).toBe('function');
  });
});

describe('0A — the zone-key grammar', () => {
  it('SEAT_SUFFIXES is the mirror\'s list at the wave-0 base commit, frozen', () => {
    expect([...SEAT_SUFFIXES]).toEqual([
      'Battlefield', 'Hand', 'Graveyard', 'Exile', 'Library', 'Life', 'ManaPool',
      'CommandZone', 'MulliganState', 'MulliganCount', 'DeckedOut', 'StartLife',
      'DeckList', 'CmdInstance', 'CommanderCard', 'Lib', 'PhasedOut'
    ]);
    expect(Object.isFrozen(SEAT_SUFFIXES)).toBe(true);
  });

  it('parseZoneKey round-trips every suffix for ai2 (and for player and ai)', () => {
    for (const seat of ['player', 'ai', 'ai2']) {
      for (const suffix of SEAT_SUFFIXES) {
        const key = zoneKey(seat, suffix);
        expect(parseZoneKey(key)).toEqual({ seat, zone: suffix });
        expect(isZoneKey(key)).toBe(true);
        expect(ZONE_KEY_RE.test(key)).toBe(true);
      }
    }
  });

  it('is anchored: ai2Battlefield is ai2, never ai + 2Battlefield; ai4Foo and aiHand2 are not keys', () => {
    expect(parseZoneKey('ai2Battlefield')).toEqual({ seat: 'ai2', zone: 'Battlefield' });
    expect(parseZoneKey('ai4Foo')).toBeNull();
    expect(parseZoneKey('aiHand2')).toBeNull();
    expect(parseZoneKey('Battlefield')).toBeNull();
    expect(parseZoneKey('playerBattlefield ')).toBeNull();
    expect(parseZoneKey('xaiHand')).toBeNull();
    expect(parseZoneKey('AIHand')).toBeNull();
    expect(parseZoneKey(null)).toBeNull();
    expect(parseZoneKey(42)).toBeNull();
    expect(isZoneKey('stack')).toBe(false);
    expect(isZoneKey('logHistory')).toBe(false);
  });
});

describe('0A — a four-seat table with ai3 eliminated', () => {
  it('liveSeats drops ai3; seatsOf keeps it (its keys still exist)', () => {
    const s = fourSeat();
    expect(seatsOf(s)).toEqual(['player', 'ai', 'ai2', 'ai3']);
    expect(liveSeats(s)).toEqual(['player', 'ai', 'ai2']);
    expect(isEliminated(s, 'ai3')).toBe(true);
    expect(isEliminated(s, 'ai2')).toBe(false);
  });

  it('opponentsOf is the live seats in cyclic order after the anchor and never contains ai3', () => {
    const s = fourSeat();
    expect(opponentsOf(s, 'player')).toEqual(['ai', 'ai2']);
    expect(opponentsOf(s, 'ai')).toEqual(['ai2', 'player']);
    expect(opponentsOf(s, 'ai2')).toEqual(['player', 'ai']);
    expect(opponentsOf(s, 'ai3')).toEqual(['player', 'ai', 'ai2']);      // a departed anchor still sees the live table
    for (const seat of seatsOf(s)) expect(opponentsOf(s, seat)).not.toContain('ai3');
    expect(opponentsOf(s, 'nobody')).toEqual(['player', 'ai', 'ai2']);
  });

  it('nextSeatAfter skips the eliminated seat and accepts an eliminated or unknown anchor', () => {
    const s = fourSeat();
    expect(nextSeatAfter(s, 'player')).toBe('ai');
    expect(nextSeatAfter(s, 'ai')).toBe('ai2');
    expect(nextSeatAfter(s, 'ai2')).toBe('player');            // ai3 is skipped
    expect(nextSeatAfter(s, 'ai3')).toBe('player');            // the eliminated anchor
    expect(nextSeatAfter(s, 'nobody')).toBe('player');         // unknown anchor → from index 0
    expect(nextSeatAfter(s, undefined)).toBe('player');
  });

  it('nextSeatAfter is null when no other live seat exists', () => {
    const alone = fourSeat({
      seats: {
        ai: { kind: 'ai', eliminated: { reason: 'life' } },
        ai2: { kind: 'ai', eliminated: { reason: 'life' } },
        ai3: { kind: 'ai', eliminated: { reason: 'life' } }
      }
    });
    expect(liveSeats(alone)).toEqual(['player']);
    expect(nextSeatAfter(alone, 'player')).toBeNull();
    expect(nextSeatAfter(alone, 'ai2')).toBe('player');
    expect(opponentsOf(alone, 'player')).toEqual([]);
    expect(defaultDefender(alone, 'player')).toBeNull();
  });

  it('activeSeatForPriority: the active seat while live, else the next live seat (CR 800.4)', () => {
    expect(activeSeatForPriority(fourSeat({ activePlayer: 'ai2' }))).toBe('ai2');
    expect(activeSeatForPriority(fourSeat({ activePlayer: 'ai3' }))).toBe('player');
    expect(activeSeatForPriority(fourSeat({ activePlayer: 'nobody' }))).toBe('player');
  });

  it('apnapOrder from ai2, and from a departed active seat', () => {
    expect(apnapOrder(fourSeat({ activePlayer: 'ai2' }))).toEqual(['ai2', 'player', 'ai']);
    expect(apnapOrder(fourSeat({ activePlayer: 'ai3' }))).toEqual(['player', 'ai', 'ai2']);
    expect(apnapOrder(fourSeat({ activePlayer: 'ai' }))).toEqual(['ai', 'ai2', 'player']);
  });

  it('apnapSort ignores the caller\'s order, deduplicates, and drops the eliminated and the unknown', () => {
    const s = fourSeat({ activePlayer: 'ai2' });
    expect(apnapSort(s, ['player', 'ai3', 'ai2', 'ai'])).toEqual(['ai2', 'player', 'ai']);
    expect(apnapSort(s, ['ai', 'ai', 'player'])).toEqual(['player', 'ai']);
    expect(apnapSort(s, ['ai9', 'nobody'])).toEqual([]);
    expect(apnapSort(s, undefined)).toEqual([]);
  });

  it('defaultDefender is null with two live opponents, the sole one when one is left', () => {
    const s = fourSeat();
    expect(defaultDefender(s, 'player')).toBeNull();
    const three = fourSeat({ seats: { ...fourSeat().seats, ai: { kind: 'ai', eliminated: { reason: 'decking' } } } });
    expect(opponentsOf(three, 'player')).toEqual(['ai2']);
    expect(defaultDefender(three, 'player')).toBe('ai2');
    expect(defaultDefender(three, 'ai2')).toBe('player');
  });

  it('humanSeat / isAiVersusAi read the live seats only', () => {
    expect(humanSeat(fourSeat())).toBe('player');
    expect(isAiVersusAi(fourSeat())).toBe(false);
    const humanOut = fourSeat({ seats: { ...fourSeat().seats, player: { kind: 'human', eliminated: { reason: 'life' } } } });
    expect(humanSeat(humanOut)).toBeNull();
    expect(isAiVersusAi(humanOut)).toBe(true);        // the three AIs play on
  });

  it('seatOf: an unknown ai\\d+ id is an AI with no persona, never the human\'s record', () => {
    expect(seatOf({}, 'ai2')).toEqual({ kind: 'ai', personaId: null });
    expect(seatIsAi({}, 'ai3')).toBe(true);
    expect(seatPersonaId({ opponentId: 'jace' }, 'ai2')).toBeNull();     // opponentId is the `ai` seat's fallback only
    expect(seatPersonaId(fourSeat(), 'ai2')).toBe('liliana');
    expect(seatOf(fourSeat(), 'ai3').eliminated.reason).toBe('life');
  });

  it('allOf, findPermanent and seatOfPermanent reach ai3\'s field (its keys still exist)', () => {
    const s = fourSeat();
    expect(allOf(s, 'Battlefield').map(c => c.name)).toEqual(['Bears', 'Wurm', 'Kraken', 'Sphinx', 'Phoenix']);
    expect(allOf(s, 'Graveyard').map(c => c.name)).toEqual(['Rot']);
    expect(findPermanent(s, 'ai3_a')).toEqual({ card: s.ai3Battlefield[0], seat: 'ai3' });
    expect(seatOfPermanent(s, 'ai2_b')).toBe('ai2');
    expect(seatOfPermanent(s, 'ai_g')).toBeNull();
  });

  it('turnsUntil is the forward positional distance, eliminations included', () => {
    const s = fourSeat({ activePlayer: 'ai' });
    expect(turnsUntil(s, 'ai')).toBe(0);
    expect(turnsUntil(s, 'ai2')).toBe(1);
    expect(turnsUntil(s, 'ai3')).toBe(2);       // positional: the departed seat's ordinal is still counted
    expect(turnsUntil(s, 'player')).toBe(3);
    expect(turnsUntil(s, 'nobody')).toBe(0);
  });

  it('a departed seat\'s zone keys still parse — the sweep, not the grammar, empties them', () => {
    expect(parseZoneKey('ai3Battlefield')).toEqual({ seat: 'ai3', zone: 'Battlefield' });
    expect(zoneKey('ai3', 'Library')).toBe('ai3Library');
  });
});
