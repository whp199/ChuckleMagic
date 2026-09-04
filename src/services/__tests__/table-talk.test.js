// 4C (the four-seat series, wave 4) — table talk for N voices (plan §10.4,
// §0.4 P2).
//
// At two seats a line and its reply are a conversation. At four, the same rule
// makes every remark three replies — a transcript nobody reads, and three
// model calls per line. So: ONE addressee per line, chosen by a rule that
// knows who was hurt and whose turn is next; a per-turn table cap and a
// cooldown; a witness rule so the persona who taunts is the one the event
// happened to; and a seeded picker so a practice game says the same thing on
// the same board every run.
//
// Everything here is pure, so it is pinned on VALUES: the four-seat pacing and
// the two-seat behaviour 0.8.0 S4 shipped, side by side, in the same file.

import { describe, it, expect, vi } from 'vitest';
import {
  resolveAddressee, talkAllowance, noteTalkLine, emptyTalkRecord, witnessFor, practicePick,
  replyDelay, TABLE_LINE_CAP, REPLY_COOLDOWN_MS
} from '../tableTalk';
import { OPPONENTS, getOpponent, normalizePersona } from '../opponents';
// Aliased on purpose: `liveSeats` is the name of an OPTION several tests below
// bind as a loop variable, and the engine helper must stay reachable inside
// them. Imported at all because fix round 4 pins what that helper actually
// hands this gate on a state that has not booted.
import { liveSeats as liveSeatsOf } from '../../engine/seats';
import { twoSeatState, fourSeatState } from './seats-prompts.fixture';

/** The four-seat table in turn order: the human, Jace, Liliana, Chandra. */
const POD = [
  { seat: 'player', short: 'Player' },
  { seat: 'ai', short: 'Jace' },
  { seat: 'ai2', short: 'Liliana' },
  { seat: 'ai3', short: 'Chandra' }
];
/** Today's table. */
const DUEL = [{ seat: 'player', short: 'Player' }, { seat: 'ai', short: 'Jace' }];

/**
 * The module with its "have I already warned about a missing `liveSeats`"
 * flag unarmed. That flag is module state ON PURPOSE (the warn is once per
 * session, because a chat gate asks every few seconds), so every test that
 * wants to WATCH the console line takes its own copy of the module instead of
 * depending on which test ran first — fix round 3 made a second call shape
 * warn, and an order-dependent pin would have quietly stopped watching.
 */
const freshTableTalk = async () => {
  vi.resetModules();
  return import('../tableTalk');
};

describe('4C — the addressee resolver picks at most one seat', () => {
  it('never the speaker, however the other candidates point at it', () => {
    expect(resolveAddressee(POD, 'anything', { speaker: 'ai2', hurt: 'ai2', nextSeat: 'ai2' })).not.toBe('ai2');
    // Jace named himself; the line still goes to someone else.
    expect(resolveAddressee(POD, 'Jace has this in hand.', { speaker: 'ai' })).not.toBe('ai');
  });

  it('never a seat that has left the game', () => {
    const to = resolveAddressee(POD, 'Liliana, you are next.', {
      speaker: 'ai3', hurt: 'ai2', nextSeat: 'ai2', eliminated: ['ai2']
    });
    expect(to).not.toBe('ai2');
    expect(['player', 'ai']).toContain(to);
    // Everyone else gone: nobody answers.
    expect(resolveAddressee(POD, 'hello?', { speaker: 'ai', eliminated: ['player', 'ai2', 'ai3'] })).toBeNull();
  });

  it('never a seat that already replied this turn', () => {
    expect(resolveAddressee(POD, 'Liliana?', { speaker: 'ai', hurt: 'ai2', repliedThisTurn: ['ai2'] })).not.toBe('ai2');
    expect(resolveAddressee(POD, 'well?', {
      speaker: 'ai', repliedThisTurn: ['player', 'ai2', 'ai3']
    })).toBeNull();
  });

  it('never the seat taking its turn — its own actor call already carries a line', () => {
    const to = resolveAddressee(POD, 'nice board', { speaker: 'ai', hurt: 'ai2', nextSeat: 'ai2', acting: 'ai2' });
    expect(to).not.toBe('ai2');
    expect(to).toBe('ai3');
  });

  it('picks the persona NAMED in the line, before anything else', () => {
    expect(resolveAddressee(POD, 'Careful, Chandra.', { speaker: 'ai', hurt: 'ai2', nextSeat: 'player' })).toBe('ai3');
    expect(resolveAddressee(POD, '@Liliana that was mine.', { speaker: 'ai3', nextSeat: 'player' })).toBe('ai2');
    // The FIRST name in the line wins.
    expect(resolveAddressee(POD, 'Chandra, ask Liliana what she thinks.', { speaker: 'ai' })).toBe('ai3');
    // A name inside a longer word is not a name.
    expect(resolveAddressee(POD, 'That was a jaceless play.', { speaker: 'ai2', nextSeat: 'ai3' })).toBe('ai3');
  });

  // FIX ROUND 1. `seatShortOf` calls the human's chair "Player", so an
  // unqualified match on it made the commonest noun in a Magic sentence name
  // the human — and because naming is the FIRST rung it beat both the hurt
  // seat and the seat whose turn is next. In a pod that misrouted most talk
  // ABOUT the board to the one seat nobody had addressed.
  it('a name that is an ordinary word only names a seat with the @ sigil', () => {
    expect(resolveAddressee(POD, 'Any player would have blocked that.', {
      speaker: 'ai', hurt: 'ai2', nextSeat: 'ai3'
    })).toBe('ai2');
    expect(resolveAddressee(POD, 'That player is dead on board.', { speaker: 'ai', nextSeat: 'ai3' })).toBe('ai3');
    // The sigil still addresses the human, and so does a real name.
    expect(resolveAddressee(POD, '@Player, your move.', { speaker: 'ai', hurt: 'ai2' })).toBe('player');
    expect(resolveAddressee(
      [{ seat: 'player', short: 'Nissa' }, { seat: 'ai', short: 'Jace' }, { seat: 'ai2', short: 'Liliana' }],
      'Nissa is the threat here.', { speaker: 'ai', hurt: 'ai2' }
    )).toBe('player');
    // Two seats: the one other seat answers whatever the sigil rule does.
    expect(resolveAddressee(DUEL, 'Any player would have blocked that.', { speaker: 'ai' })).toBe('player');
    expect(resolveAddressee(DUEL, '@Player, your move.', { speaker: 'ai' })).toBe('player');
  });

  // FIX ROUND 1. Taking only the FIRST name abandoned the whole naming rung
  // when that name was the speaker's own — a line that names someone else went
  // to whoever happened to be hurt instead.
  it('when the first name named is ineligible the NEXT name in the line wins', () => {
    expect(resolveAddressee(POD, 'Chandra does not fold - ask Liliana.', {
      speaker: 'ai3', hurt: 'player', nextSeat: 'player'
    })).toBe('ai2');
    // Ineligible for the other reasons too: gone, and already spoken for.
    expect(resolveAddressee(POD, 'Liliana or Chandra, one of you has an answer.', {
      speaker: 'ai', eliminated: ['ai2']
    })).toBe('ai3');
    expect(resolveAddressee(POD, 'Liliana or Chandra, one of you has an answer.', {
      speaker: 'ai', repliedThisTurn: ['ai2']
    })).toBe('ai3');
    // Every name in the line ineligible → the rung falls through as before.
    expect(resolveAddressee(POD, 'Jace and Liliana have both talked enough.', {
      speaker: 'ai', repliedThisTurn: ['ai2'], nextSeat: 'ai3'
    })).toBe('ai3');
  });

  it('else the seat the play HURT, else the seat whose turn is next', () => {
    expect(resolveAddressee(POD, 'that had to happen', { speaker: 'ai', hurt: 'player', nextSeat: 'ai2' })).toBe('player');
    expect(resolveAddressee(POD, 'that had to happen', { speaker: 'ai', nextSeat: 'ai2' })).toBe('ai2');
    // Hurt seat ineligible → fall through to next; next ineligible → round-robin.
    expect(resolveAddressee(POD, 'x', { speaker: 'ai', hurt: 'ai', nextSeat: 'ai2' })).toBe('ai2');
    expect(resolveAddressee(POD, 'x', { speaker: 'ai', hurt: 'ai', nextSeat: 'ai', acting: 'ai' })).toBe('ai2');
  });

  it('finally round-robin, from the seat after the speaker in turn order', () => {
    expect(resolveAddressee(POD, 'anyone?', { speaker: 'player' })).toBe('ai');
    expect(resolveAddressee(POD, 'anyone?', { speaker: 'ai3' })).toBe('player');
    expect(resolveAddressee(POD, 'anyone?', { speaker: 'ai', repliedThisTurn: ['ai2'] })).toBe('ai3');
    // A speaker not seated at this table (a human message typed at @Table)
    // starts from the top of the turn order.
    expect(resolveAddressee(POD, 'anyone?', { speaker: null })).toBe('player');
  });

  it('accepts a bare seat-id array when no name matching is wanted', () => {
    expect(resolveAddressee(['player', 'ai', 'ai2'], 'Liliana?', { speaker: 'ai' })).toBe('ai2');
  });

  // FIX ROUND 2 (problem 3). The trailing `\b` came after whatever the name
  // ended in, and after a `.` it asserts that a WORD character follows — so a
  // persona whose short ends in punctuation matched only when the next
  // character was a letter, which in practice is never: "Dr. is the threat"
  // fell through the naming rung entirely and the line went to whoever was
  // hurt. Only reachable through a custom persona short, which the library
  // lets a user type.
  it('a persona whose short ends in punctuation is nameable too', () => {
    const odd = [{ seat: 'player', short: 'Dr.' }, { seat: 'ai', short: 'Jace' }, { seat: 'ai2', short: 'Liliana' }];
    expect(resolveAddressee(odd, 'Dr. is the threat.', { speaker: 'ai', nextSeat: 'ai2' })).toBe('player');
    expect(resolveAddressee(odd, 'ask Dr. about it', { speaker: 'ai', nextSeat: 'ai2' })).toBe('player');
    // Earliest mention still wins when one of the names is the odd one.
    expect(resolveAddressee(odd, 'Liliana, Dr. is bluffing.', { speaker: 'ai' })).toBe('ai2');
    // And the boundary still binds for an ordinary name: a longer word that
    // merely STARTS with a persona's short does not name it.
    expect(resolveAddressee(odd, 'Jacetic magic, all of it.', { speaker: 'player', nextSeat: 'ai2' })).toBe('ai2');
    // Two seats: the one other seat answers either way.
    const oddDuel = [{ seat: 'player', short: 'Dr.' }, { seat: 'ai', short: 'Jace' }];
    expect(resolveAddressee(oddDuel, 'Dr. again', { speaker: 'ai' })).toBe('player');
    expect(resolveAddressee(oddDuel, 'anything at all', { speaker: 'player' })).toBe('ai');
  });

  // FIX ROUND 3 (problem 7b). The other half of round 2's boundary fix — the
  // mention's index is the match index PLUS the boundary character the regex
  // consumed, which only matters for a short that starts with a non-word
  // character — shipped with no test at all. It has one now: a short whose
  // first character is not a word character is found, and its position in the
  // line is the one the ordering rung sorts on.
  it('a short that starts with a non-word character is named, and ordered by where it appears', () => {
    const odd = [
      { seat: 'player', short: 'Player' }, { seat: 'ai', short: 'Jace' },
      { seat: 'ai2', short: '«Vess' }, { seat: 'ai3', short: 'Chandra' }
    ];
    // At the head of the line — the boundary consumes nothing there.
    expect(resolveAddressee(odd, '«Vess, that was mine.', { speaker: 'ai', hurt: 'ai3' })).toBe('ai2');
    // Mid-line, after a space the boundary DOES consume: still found...
    expect(resolveAddressee(odd, 'ask «Vess about it', { speaker: 'ai', hurt: 'ai3' })).toBe('ai2');
    // ...and still sorted by the mention's real position, both ways round.
    expect(resolveAddressee(odd, '«Vess and Chandra both have answers.', { speaker: 'ai' })).toBe('ai2');
    expect(resolveAddressee(odd, 'Chandra, ask «Vess about it.', { speaker: 'ai' })).toBe('ai3');
    // Two seats: the one other seat answers, named or not.
    const oddDuel = [{ seat: 'player', short: '«Vess' }, { seat: 'ai', short: 'Jace' }];
    expect(resolveAddressee(oddDuel, '«Vess again', { speaker: 'ai' })).toBe('player');
    expect(resolveAddressee(oddDuel, 'nothing named here', { speaker: 'ai' })).toBe('player');
  });

  // FIX ROUND 3 (problem 6) — a DECLARED LIMIT, pinned so it stays declared.
  // `SIGIL_ONLY_NAMES` is an allowlist of six words, not a dictionary, so the
  // round-1 misroute is still reachable for any persona short that is an
  // ordinary English word — and the persona library builds one from a card
  // name. Both general fixes cost more than the limit (see the comment beside
  // the allowlist): a dictionary in a pure module, or a capitalisation rule
  // that would drop a human's lowercase "jace, stop that". If someone closes
  // the class, this test is the one that says so out loud.
  it('a persona short that is an ordinary word still takes the line — a known limit', () => {
    expect(normalizePersona({ name: 'Storm Crow' }).short).toBe('Storm');
    const table = [
      { seat: 'player', short: 'Player' }, { seat: 'ai', short: 'Jace' },
      { seat: 'ai2', short: 'Storm' }, { seat: 'ai3', short: 'Chandra' }
    ];
    // The word, not the seat, is what the line is about — and the naming rung
    // still beats both the hurt seat and the seat whose turn is next.
    expect(resolveAddressee(table, 'That was a storm of removal.', {
      speaker: 'ai', hurt: 'ai3', nextSeat: 'player'
    })).toBe('ai2');
    // The six allowlisted words are the ones that do NOT do this...
    expect(resolveAddressee(table, 'Any player would have blocked that.', {
      speaker: 'ai', hurt: 'ai3', nextSeat: 'player'
    })).toBe('ai3');
    // ...and the sigil names any seat unambiguously, which is 5A's chip.
    expect(resolveAddressee(table, '@Storm, your turn to answer it.', {
      speaker: 'ai', hurt: 'ai3'
    })).toBe('ai2');
    // Two seats: the one other seat answers whatever the word rung does.
    const wordDuel = [{ seat: 'player', short: 'Player' }, { seat: 'ai', short: 'Storm' }];
    expect(resolveAddressee(wordDuel, 'That was a storm of removal.', { speaker: 'ai' })).toBe('player');
    expect(resolveAddressee(wordDuel, 'That was a storm of removal.', { speaker: 'player' })).toBe('ai');
  });
});

describe('4C — at TWO seats the 0.8.0 S4 behaviour is the pin', () => {
  it('always the one other seat, both directions', () => {
    expect(resolveAddressee(DUEL, 'anything at all', { speaker: 'ai', acting: 'ai' })).toBe('player');
    expect(resolveAddressee(DUEL, 'anything at all', { speaker: 'player', acting: 'player' })).toBe('ai');
  });

  it('the ACTING exclusion is a pod rule and does not bind here', () => {
    // The AI in the player's seat speaks while `ai` is taking its turn: today
    // `replyAcrossTable` answers from `ai`, and it still does.
    expect(resolveAddressee(DUEL, 'your move', { speaker: 'player', acting: 'ai' })).toBe('ai');
  });

  it('the per-seat once-a-turn rule is the one that still binds', () => {
    expect(resolveAddressee(DUEL, 'again?', { speaker: 'ai', repliedThisTurn: ['player'] })).toBeNull();
  });

  it('neither the table cap nor the cooldown can bind at two live seats', () => {
    let record = emptyTalkRecord();
    for (let i = 0; i < 6; i += 1) {
      expect(talkAllowance(record, { turn: 4, now: i, liveSeats: 2 })).toMatchObject({ ok: true, reason: null });
      record = noteTalkLine(record, { turn: 4, now: i });
    }
    expect(record.linesThisTurn).toBe(6);
  });
});

describe('4C — the table cap and the cooldown', () => {
  const pod = { liveSeats: 4 };

  it('two reactive lines a turn, and the third waits for the next turn', () => {
    expect(TABLE_LINE_CAP).toBe(2);
    let record = emptyTalkRecord();
    expect(talkAllowance(record, { turn: 7, now: 0, ...pod }).ok).toBe(true);
    record = noteTalkLine(record, { turn: 7, now: 0 });
    expect(talkAllowance(record, { turn: 7, now: 10_000, ...pod }).ok).toBe(true);
    record = noteTalkLine(record, { turn: 7, now: 10_000 });
    expect(talkAllowance(record, { turn: 7, now: 30_000, ...pod })).toMatchObject({ ok: false, reason: 'cap' });
    // The next turn resets the count; the cooldown is the only rule left.
    expect(talkAllowance(record, { turn: 8, now: 30_000, ...pod })).toMatchObject({ ok: true, reason: null });
  });

  it('six seconds between two lines, table-wide, and it survives a turn change', () => {
    expect(REPLY_COOLDOWN_MS).toBe(6000);
    const record = noteTalkLine(emptyTalkRecord(), { turn: 7, now: 100_000 });
    expect(talkAllowance(record, { turn: 7, now: 100_000 + 5999, ...pod })).toMatchObject({ ok: false, reason: 'cooldown' });
    expect(talkAllowance(record, { turn: 7, now: 100_000 + 6000, ...pod })).toMatchObject({ ok: true, reason: null });
    // A new turn does not reset the wall clock — the panel would still scroll.
    expect(talkAllowance(record, { turn: 8, now: 100_000 + 1, ...pod })).toMatchObject({ ok: false, reason: 'cooldown' });
  });

  it('the cap binds before the cooldown, so the reason a caller reports is the real one', () => {
    let record = emptyTalkRecord();
    record = noteTalkLine(record, { turn: 7, now: 0 });
    record = noteTalkLine(record, { turn: 7, now: 1 });
    expect(talkAllowance(record, { turn: 7, now: 2, ...pod }).reason).toBe('cap');
  });

  // FIX ROUND 1. `Number(null)` is 0 — finite and ≤ 2 — so an explicit but
  // unknown table size used to read as "a duel" and switch BOTH caps off,
  // which is strictly more permissive than the absent key. An unknown size
  // must get the rules, not the exemption from them.
  it('an unknown table size keeps the caps rather than reading as a duel', () => {
    // `undefined` is in this list AND warns since fix round 3 (it is what an
    // absent key reads as); the spy is only here to keep that line off the
    // test console — the warning itself is watched two tests down.
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const spent = noteTalkLine(emptyTalkRecord(), { turn: 9, now: 0 });
    for (const liveSeats of [null, undefined, NaN, 0, [], 'four']) {
      expect(talkAllowance(spent, { turn: 9, now: 1, liveSeats }), String(liveSeats))
        .toMatchObject({ ok: false, reason: 'cooldown' });
    }
    // A real duel is still exempt, however it is spelled.
    for (const liveSeats of [2, ['player', 'ai']]) {
      expect(talkAllowance(spent, { turn: 9, now: 1, liveSeats }), String(liveSeats))
        .toMatchObject({ ok: true, reason: null });
    }
    warn.mockRestore();
  });

  // FIX ROUND 2 (problem 1). Fix round 1 routed an EXPLICIT unknown to the pod
  // rules, but `liveSeats` still carried the default `4`, so a caller that
  // simply omitted the key got the pod caps with nothing said about it — and a
  // duel wired that way would lose the reply it has posted since 0.2.2 (§10.4
  // pins that at N=2 the caps never bind). The guess itself stays (assuming a
  // duel would switch every rule in the module off) but it is now visible in
  // the answer, and an ABSENT key says so on the console once.
  it('an absent liveSeats key still gets the pod caps, reports the guess, and warns once', async () => {
    const talk = await freshTableTalk();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const spent = talk.noteTalkLine(talk.emptyTalkRecord(), { turn: 3, now: 0 });
    expect(talk.talkAllowance(spent, { turn: 4, now: 1000 }))
      .toEqual({ ok: false, reason: 'cooldown', linesThisTurn: 0, tableSize: null });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('liveSeats');
    // Once per session, not once per line: a chat gate runs every few seconds.
    talk.talkAllowance(spent, { turn: 4, now: 2000 });
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  // FIX ROUND 3 (problem 1). `'liveSeats' in options` is TRUE for a key
  // holding `undefined`, which is the commonest way to forget one in JS — an
  // unpopulated ref, `liveSeats(state)` on a state that has not booted, a
  // spread of an object that never had the key. So the shape the warning
  // exists for reached the pod caps in complete silence, which is the defect
  // round 2 said it had fixed. Both spellings warn now; an explicit `null`
  // still does not, because that caller SAID it does not know.
  it('a liveSeats key holding undefined is a forgotten one, not "I do not know"', async () => {
    const talk = await freshTableTalk();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const spent = talk.noteTalkLine(talk.emptyTalkRecord(), { turn: 3, now: 0 });
    // Four seats: the pod caps, the guess disclosed, and the console line.
    expect(talk.talkAllowance(spent, { turn: 4, now: 1000, liveSeats: undefined }))
      .toEqual({ ok: false, reason: 'cooldown', linesThisTurn: 0, tableSize: null });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('liveSeats');
    // The same shape a real caller reaches it by: `{ ...state }` with no key.
    expect(talk.talkAllowance(spent, { turn: 4, now: 1000, ...{} }).tableSize).toBeNull();
    // TWO SEATS, which is what the warning is for: a duel wired this way is
    // told, because it is being given the pod caps and would otherwise lose
    // the reply it has posted since 0.2.2. Saying `2` gets the exemption.
    expect(talk.talkAllowance(spent, { turn: 4, now: 1000, liveSeats: 2 }))
      .toEqual({ ok: true, reason: null, linesThisTurn: 0, tableSize: 2 });
    warn.mockRestore();
  });

  // FIX ROUND 3 (problem 2). `in` throws on a primitive, so round 2 turned a
  // caller bug into a crash inside a gate 5A runs every few seconds — and the
  // doc comment invited exactly that call by saying `liveSeats` was "the
  // second thing every call site passes". A wrong answer that says it is a
  // guess beats a TypeError.
  it('a second argument that is not an options object is answered, not thrown', async () => {
    const talk = await freshTableTalk();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const spent = talk.noteTalkLine(talk.emptyTalkRecord(), { turn: 3, now: 0 });
    for (const bad of [4, '4', null, true, ['player', 'ai', 'ai2', 'ai3']]) {
      expect(() => talk.talkAllowance(spent, bad), String(bad)).not.toThrow();
      // Read as "no options at all": the pod caps, and the guess disclosed.
      expect(talk.talkAllowance(spent, bad), String(bad))
        .toEqual({ ok: false, reason: 'cooldown', linesThisTurn: 0, tableSize: null });
    }
    // TWO SEATS: a duel passed POSITIONALLY is the one that used to be read as
    // a duel by accident — it is a guess like any other, and it is warned.
    expect(talk.talkAllowance(spent, ['player', 'ai']).tableSize).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('a size the caller actually named is used, and named back in the answer', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const spent = noteTalkLine(emptyTalkRecord(), { turn: 3, now: 0 });
    // The two-seat regression for the same call: the duel is still exempt.
    expect(talkAllowance(spent, { turn: 4, now: 1000, liveSeats: 2 }))
      .toEqual({ ok: true, reason: null, linesThisTurn: 0, tableSize: 2 });
    expect(talkAllowance(spent, { turn: 4, now: 1000, liveSeats: ['player', 'ai'] }).tableSize).toBe(2);
    expect(talkAllowance(spent, { turn: 4, now: 1000, liveSeats: 4 }))
      .toEqual({ ok: false, reason: 'cooldown', linesThisTurn: 0, tableSize: 4 });
    // An explicit unknown is a caller SAYING it does not know: the caps bind
    // (fix round 1) and it is not scolded for saying so.
    expect(talkAllowance(spent, { turn: 4, now: 1000, liveSeats: null }))
      .toEqual({ ok: false, reason: 'cooldown', linesThisTurn: 0, tableSize: null });
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  // FIX ROUND 4 (problem 2). Round 3 asked `=== undefined`, which is one
  // accident shape out of several: `[]` is what an unpopulated `useRef([])` or
  // `useState([])` holds and `0` is what `.length` on one gives, and both took
  // the pod caps with NOTHING on the console — the same forgetful caller the
  // line exists for, silent again. The question is the ANSWER now: a value
  // that is not a positive table size is a caller that did not say, however it
  // is spelled.
  it('a value that is not a table size is a forgotten one too, however it is spelled', async () => {
    for (const [label, liveSeats] of [['[]', []], ['0', 0], ['NaN', NaN], ['"four"', 'four'], ['true', true], ['{}', {}]]) {
      const talk = await freshTableTalk();
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const spent = talk.noteTalkLine(talk.emptyTalkRecord(), { turn: 3, now: 0 });
      // Four seats' rules on an unknown table, and the guess disclosed.
      expect(talk.talkAllowance(spent, { turn: 4, now: 1000, liveSeats }), label)
        .toEqual({ ok: false, reason: 'cooldown', linesThisTurn: 0, tableSize: null });
      expect(warn, label).toHaveBeenCalledTimes(1);
      expect(String(warn.mock.calls[0][0]), label).toContain('liveSeats');
      warn.mockRestore();
    }
  });

  it('the duel that forgot with an empty array is told, and the one that named its size is not', async () => {
    const talk = await freshTableTalk();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const spent = talk.noteTalkLine(talk.emptyTalkRecord(), { turn: 3, now: 0 });
    // THE TWO-SEAT REGRESSION this whole guard exists for: a duel wired from
    // an unpopulated ref loses the exemption it has had since 0.2.2, and now
    // hears about it once instead of losing its replies in silence.
    expect(talk.talkAllowance(spent, { turn: 4, now: 1000, liveSeats: [] }))
      .toEqual({ ok: false, reason: 'cooldown', linesThisTurn: 0, tableSize: null });
    expect(warn).toHaveBeenCalledTimes(1);
    // Handing over the seats it actually has is the exemption, silently, and
    // the count is unchanged: only WHO IS SCOLDED moved in round 4.
    expect(talk.talkAllowance(spent, { turn: 4, now: 1000, liveSeats: ['player', 'ai'] }))
      .toEqual({ ok: true, reason: null, linesThisTurn: 0, tableSize: 2 });
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('the record is never mutated and a turn change zeroes only the count', () => {
    const before = noteTalkLine(emptyTalkRecord(), { turn: 7, now: 500 });
    const frozen = { ...before };
    const after = noteTalkLine(before, { turn: 8, now: 900 });
    expect(before).toEqual(frozen);
    expect(after).toEqual({ turn: 8, linesThisTurn: 1, lastLineAt: 900 });
    expect(emptyTalkRecord()).toEqual({ turn: null, linesThisTurn: 0, lastLineAt: null });
  });
});

// FIX ROUND 4 (problem 1). Round 3's comment named "`liveSeats(state)` on a
// state that has not booted" as one of the shapes that produce `undefined` and
// are therefore caught by the warning. It is not one: it produces the DUEL,
// which is the single answer that switches both caps off, reported as a KNOWN
// `tableSize: 2` and with nothing on the console — the opposite of the shape
// described, and worse than it.
//
// It stays a declared limit rather than a fix, because the engine cannot tell
// the two apart and must not try: a two-seat game writes NO `turnOrder` (only
// a pod does), so `seatsOf`'s fallback is right for every real duel and wrong
// only before a table exists. The caller's rule is "ask this gate only while a
// game is in progress"; these three states are pinned so the claim is checked.
describe('4C — what `engine/seats.liveSeats` hands this gate (fix round 4)', () => {
  it('an unbooted state reads as the duel, a two-seat game IS the duel, a pod is four', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const spent = noteTalkLine(emptyTalkRecord(), { turn: 3, now: 0 });
    const ask = (state) => talkAllowance(spent, { turn: 4, now: 1000, liveSeats: liveSeatsOf(state) });

    // NOT booted: `seatsOf` falls back to `DEFAULT_ORDER`, so the gate is told
    // "two" with confidence and takes the exemption. THE DECLARED LIMIT.
    expect(liveSeatsOf(null)).toEqual(['player', 'ai']);
    expect(liveSeatsOf(undefined)).toEqual(['player', 'ai']);
    expect(ask(null)).toEqual({ ok: true, reason: null, linesThisTurn: 0, tableSize: 2 });

    // A two-seat game — no `turnOrder`, exactly what one writes — is the same
    // answer, and there it is RIGHT: this is the duel keeping the replies it
    // has posted since 0.2.2, and the reason the fallback cannot become
    // "unknown" to close the case above.
    expect(liveSeatsOf(twoSeatState())).toEqual(['player', 'ai']);
    expect(ask(twoSeatState())).toEqual({ ok: true, reason: null, linesThisTurn: 0, tableSize: 2 });

    // A pod says four, and gets the caps.
    expect(liveSeatsOf(fourSeatState())).toEqual(['player', 'ai', 'ai2', 'ai3']);
    expect(ask(fourSeatState())).toEqual({ ok: false, reason: 'cooldown', linesThisTurn: 0, tableSize: 4 });
    // A pod down to two live seats is a duel again, and exempt again.
    expect(ask(fourSeatState({}, { eliminated: ['ai2', 'ai3'] })))
      .toEqual({ ok: true, reason: null, linesThisTurn: 0, tableSize: 2 });

    // None of these is a "you forgot": every one of them named a size, which
    // is exactly why the unbooted state is silent and why it is a limit.
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});

// FIX ROUND 4 (problem 4). `AI` was sigil-only because `labelFor` names an
// un-personified seat by its log token — and it names the third and fourth
// such seats `AI2`/`AI3`, which the allowlist did not have. So the round-1
// misroute survived at the one seat shape only a pod produces: the naming rung
// is the FIRST rung, so a line ABOUT that seat stole the reply from the seat
// the play actually hurt.
describe('4C — an un-personified pod seat is named by its log token', () => {
  /** `seatShortOf` on a pod seat with no persona: `labelFor`'s answer. */
  const UNNAMED_POD = [
    { seat: 'player', short: 'Player' },
    { seat: 'ai', short: 'Jace' },
    { seat: 'ai2', short: 'AI2' },
    { seat: 'ai3', short: 'Chandra' }
  ];

  it('"the AI2 board" is prose about a seat, not a line addressed to it', () => {
    expect(resolveAddressee(UNNAMED_POD, 'The AI2 board is the problem here.', { speaker: 'ai', hurt: 'ai3' }))
      .toBe('ai3');
    // The sigil still names it, like every other sigil-only word.
    expect(resolveAddressee(UNNAMED_POD, '@AI2, you are wide open.', { speaker: 'ai', hurt: 'ai3' }))
      .toBe('ai2');
    // A persona in the same chair is still nameable without one.
    expect(resolveAddressee(POD, 'Liliana is the problem here.', { speaker: 'ai', hurt: 'ai3' }))
      .toBe('ai2');
  });

  it('no two-seat line moves: a duel has no seat called "AI2"', () => {
    // A duel's seats are `player` and `ai`, so the new rule cannot fire there.
    // Whatever the line says, the answer is the one other eligible seat, which
    // is what it was before round 4.
    const duel = [{ seat: 'player', short: 'Player' }, { seat: 'ai', short: 'AI' }];
    for (const line of ['The AI2 board is the problem.', '@AI2, look out.', 'The AI has this.', '@Player, your turn.']) {
      expect(resolveAddressee(duel, line, { speaker: 'ai' }), line).toBe('player');
      expect(resolveAddressee(duel, line, { speaker: 'player' }), line).toBe('ai');
    }
  });
});

describe('4C — the witness rule (§10.4 item 4)', () => {
  const voices = ['ai', 'ai2', 'ai3'];

  it('a board wipe is spoken by the seat that lost the most permanents', () => {
    expect(witnessFor('boardWipe', { voices, lostBySeat: { ai: 2, ai2: 7, ai3: 3 } })).toBe('ai2');
    // Ties go to the earlier seat in turn order.
    expect(witnessFor('boardWipe', { voices, lostBySeat: { ai: 4, ai2: 4 } })).toBe('ai');
    // A seat that has left does not speak, however much it lost.
    expect(witnessFor('boardWipe', { voices, lostBySeat: { ai2: 9, ai3: 1 }, eliminated: ['ai2'] })).toBe('ai3');
    // Nobody lost anything: nobody is bitter.
    expect(witnessFor('boardWipe', { voices, lostBySeat: { player: 3 } })).toBeNull();
  });

  it('a commander cast is answered by ANOTHER seat, preferring one with a line for it', () => {
    expect(witnessFor('commanderCast', { voices, caster: 'ai', hasLine: { ai3: true } })).toBe('ai3');
    expect(witnessFor('commanderCast', { voices, caster: 'ai', hasLine: { ai: true } })).toBe('ai2');
    expect(witnessFor('commanderCast', { voices, caster: 'ai', hasLine: {} })).toBe('ai2');
    expect(witnessFor('commanderCast', { voices: ['ai'], caster: 'ai' })).toBeNull();
  });

  it('a low life total is answered by whoever dealt the damage, else the healthiest seat', () => {
    expect(witnessFor('lowLife', {
      voices, lowSeat: 'player', dealtBy: 'ai3', lifeBySeat: { ai: 40, ai2: 12, ai3: 9 }
    })).toBe('ai3');
    // The human dropped itself (a Phyrexian cost, a fetch): the healthiest
    // persona has the standing to gloat.
    expect(witnessFor('lowLife', {
      voices, lowSeat: 'player', dealtBy: null, lifeBySeat: { ai: 21, ai2: 34, ai3: 9 }
    })).toBe('ai2');
    // The dealer has left: fall back to the healthiest of the rest.
    expect(witnessFor('lowLife', {
      voices, lowSeat: 'player', dealtBy: 'ai3', eliminated: ['ai3'], lifeBySeat: { ai: 21, ai2: 34 }
    })).toBe('ai2');
    // A seat never taunts its own life total.
    expect(witnessFor('lowLife', { voices: ['ai2'], lowSeat: 'ai2', dealtBy: 'ai2' })).toBeNull();
  });

  it('no voices, or a kind with no rule, means silence rather than a wrong speaker', () => {
    expect(witnessFor('boardWipe', { voices: [] })).toBeNull();
    expect(witnessFor('eliminated', { voices })).toBeNull();   // the parting line has one possible speaker
    expect(witnessFor('boardWipe')).toBeNull();
  });
});

describe('4C — every built-in has a parting line (§10.4 item 5)', () => {
  it('a seat that leaves the game has one line of its own to leave on', () => {
    for (const o of OPPONENTS) {
      expect(o.taunts.eliminated, `${o.id} eliminated`).toBeTruthy();
      expect(o.taunts.eliminated, `${o.id} eliminated`).not.toBe(o.taunts.lowLife);
      expect(getOpponent(o.id).taunts.eliminated).toBe(o.taunts.eliminated);
    }
    // Seven distinct voices, not one line copied around.
    expect(new Set(OPPONENTS.map(o => o.taunts.eliminated)).size).toBe(OPPONENTS.length);
  });

  it('a custom persona may carry one, and its absence reads as "no voice for it"', () => {
    expect(normalizePersona({ name: 'Nobody Special' }).taunts.eliminated).toBe('');
    expect(normalizePersona({ name: 'Someone', taunts: { eliminated: 'Well. That happened.' } }).taunts.eliminated)
      .toBe('Well. That happened.');
  });
});

describe('4C — practice mode picks the same line every run', () => {
  const pool = ['one', 'two', 'three', 'four'];

  it('the same seed gives the same line, and different seeds spread over the pool', () => {
    expect(practicePick(pool, 'Turn 5: AI casts Murder')).toBe(practicePick(pool, 'Turn 5: AI casts Murder'));
    const picks = new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(s => practicePick(pool, s)));
    expect(picks.size).toBeGreaterThan(1);
    for (const pick of picks) expect(pool).toContain(pick);
  });

  it('a numeric seed indexes the pool and a negative one does not crash', () => {
    expect(practicePick(pool, 6)).toBe(pool[2]);
    expect(pool).toContain(practicePick(pool, -3));
  });

  it('an empty or blank pool is null, never undefined and never a crash', () => {
    expect(practicePick([], 'x')).toBeNull();
    expect(practicePick(null, 'x')).toBeNull();
    expect(practicePick(['', '   '], 'x')).toBeNull();
    expect(practicePick(['only', ''], 'x')).toBe('only');
  });
});

describe('4C — the reply delay rides the pacing table', () => {
  it('1.5-4 s at normal, deterministic per seed', () => {
    for (const seed of ['a', 'liliana', 42, 'a much longer seed than the others']) {
      const ms = replyDelay(seed, { speed: 'normal' });
      expect(ms).toBeGreaterThanOrEqual(1500);
      expect(ms).toBeLessThanOrEqual(4000);
      expect(replyDelay(seed, { speed: 'normal' })).toBe(ms);
    }
  });

  it('scales with the table speed and is exactly 0 at instant', () => {
    expect(replyDelay('a', { speed: 'brisk' })).toBeLessThan(replyDelay('a', { speed: 'normal' }));
    expect(replyDelay('a', { speed: 'instant' })).toBe(0);
    // A reply between two AI seats in a pod is brisk without the human asking.
    expect(replyDelay('a', { speed: 'normal', involvesHuman: false, liveSeats: 4 }))
      .toBeLessThan(replyDelay('a', { speed: 'normal', involvesHuman: true, liveSeats: 4 }));
  });
});
