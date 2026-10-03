// src/services/tableTalk.js — one table, four voices (four-seat series, wave
// 4, step 4C; plan §10.4, §0.4 P2).
//
// THE PROBLEM THIS SOLVES. At two seats table talk is a conversation: the AI
// says something, the other voice answers, at most once a turn. Fan the same
// rule out over four seats and every line is heard by three personas who each
// answer it — the panel becomes a transcript nobody reads, and (with a
// connected provider) three model calls per remark. So every unprompted line
// gets AT MOST ONE addressee, chosen here, under a per-turn cap and a
// cooldown, and the taunts get a WITNESS rule so the persona who speaks is the
// one the event happened to.
//
// PURE. Seat ids, counts and timestamps in; a seat id, a boolean or a number
// out. No refs, no timers, no React, no model — Tabletop holds the transcripts
// and the timers (5A wires them) and asks these questions. That is what lets
// `__tests__/table-talk.test.js` pin four-seat pacing on values instead of
// watching a browser. The ONE side effect in the file is a single
// `console.warn` the first time `talkAllowance` is handed something that is
// not a table size (see there) — a silent guess about the table size is the
// exact defect this module has been reviewed for four rounds running.
//
// THE TWO-SEAT PIN. 0.8.0 S4's behaviour is the floor: at two live seats the
// one other seat answers, once per turn, and neither the table cap nor the
// cooldown can bind (there is only ever one reactive line per turn to cap).
// Every rule below that could silence a two-seat table says so explicitly.

import { delayFor, seatCountOf } from './pacing';

/**
 * Reactive lines per turn, table-wide, BEYOND the acting seat's own play
 * lines: a seat narrating its own turn is not "the table reacting", so the
 * dialogue that rides an actor's decision is not counted here — this caps the
 * cross-talk it provokes.
 */
export const TABLE_LINE_CAP = 2;

/** No two reactive lines closer together than this, table-wide. */
export const REPLY_COOLDOWN_MS = 6000;

/** A reply is posted after `chatReply` plus a deterministic jitter, 1.5-4 s at 'normal'. */
export const REPLY_JITTER_FACTOR = 5 / 3;   // 1500 + 1500 × 5/3 = 4000

// ─── The record ─────────────────────────────────────────────────────────────

/**
 * The whole bookkeeping the caps need: the turn the counter belongs to, how
 * many reactive lines that turn has had, and when the last one was posted.
 * `lastLineAt` deliberately survives a turn change — the cooldown is a
 * wall-clock rule about how fast the panel scrolls, not a per-turn budget.
 */
export const emptyTalkRecord = () => ({ turn: null, linesThisTurn: 0, lastLineAt: null });

const recordFor = (record, turn) => {
  const r = record || emptyTalkRecord();
  return r.turn === turn ? r : { ...r, turn, linesThisTurn: 0 };
};

/**
 * The table size assumed when the caller did not give one: the POD, where both
 * caps bind. The alternative — assuming a duel — hands an unknown table the
 * ONE answer that switches every rule in this module off, and this module
 * exists because a pod without the caps is a transcript nobody reads.
 */
const SEATS_WHEN_UNKNOWN = 4;

// FIX ROUND 2 (problem 1). `liveSeats` had the default `4`, so a caller that
// simply OMITTED the key got the pod caps with nothing said about it — and a
// duel wired that way loses replies it has posted since 0.2.2 (plan §10.4
// pins "at N=2 … the caps never bind"). The guess itself stays — assuming a
// duel is worse, see `SEATS_WHEN_UNKNOWN` — but it is no longer silent: the
// key has no default, the answer carries the size it decided on, and a caller
// that never said says so once on the console.
//
// FIX ROUND 3 (problem 1). Round 2 asked `'liveSeats' in options`, which is
// the wrong question: the commonest way to forget a key in JS is to pass it
// holding `undefined` — an unpopulated ref, a destructured prop nobody passed,
// a spread of an object that never had the key — and `in` answers TRUE for
// every one of those, so the exact call this warning exists to catch (a duel
// wired without a size, losing the replies it has posted since 0.2.2) went
// through it in silence. The question is the VALUE, since `undefined` is
// precisely what an absent key reads as: both spellings warn.
//
// FIX ROUND 4 (problem 2). `=== undefined` was still only one accident shape.
// `[]` is what an unpopulated `useRef([])`/`useState([])` holds and `0` is
// what `.length` on one gives, and both took the pod caps with NOTHING on the
// console — the same forgetful call, and the doc below had declared them "an
// explicit I-do-not-know" only because `seatCountOf` happens to map them to
// null. So the question is now the ANSWER: a value that is not a positive
// table size is a caller that did not say, however it is spelled. The one
// exception is an explicit `null`, which is the WORD for "I do not know" —
// it is what `seatCountOf` returns for an unknown size and what this function
// reports as `tableSize` — so a caller that says it is answered, not scolded.
//
// WHAT `engine/seats.liveSeats` ACTUALLY DOES BEFORE A GAME EXISTS, because
// round 3's comment named it as a shape this warning catches and it is not
// one. `liveSeats(null)` — `liveSeats(gameStateRef.current)` before boot —
// returns `['player', 'ai']`, because `seatsOf` falls back to `DEFAULT_ORDER`
// for any state with no usable `turnOrder`. That is a CONFIDENT TWO, and two
// is the one answer that switches both caps off: the answer reads
// `tableSize: 2`, not null, and nothing is printed. It is worse than the
// silence round 3 fixed, and it is a DECLARED LIMIT rather than a hole this
// module can close, because the engine cannot tell those two states apart
// either and must not try: a two-seat game writes no `turnOrder` at all (only
// a pod does — see `scenario.js`), so the fallback is the right answer for
// every real duel and wrong only before the table exists. Rejecting a state
// without `turnOrder` would take the duel exemption away from every
// two-player game — the regression this whole guard exists to prevent.
//
// The caller's rule instead: ask this gate only while a game is in progress.
// Pre-boot there is no transcript to post into and no chat timer armed, so
// the wrong answer is unreachable — and `__tests__/table-talk.test.js` pins
// the whole chain (unbooted, a two-seat game, a booted pod) so that stays a
// checked claim rather than an asserted one.
//
// The line is once per SESSION and not once per call site: keying the flag on
// a stack frame would be engine-dependent magic in a pure module, and this is
// asked every few seconds by a chat gate. So the console line is the loud
// first word, and `tableSize: null` in EVERY answer is the standing
// disclosure — including to a second forgetful call site, which the console
// never scolds but which can read the guess out of the answer it got.
let warnedNoSeats = false;
/**
 * What the caller handed over, named without trusting it: `String(value)`
 * throws on a symbol and runs a hostile `toString`, and this string is going
 * on a console the developer reads.
 */
const describeSeats = (value) => {
  if (value === undefined) return 'nothing at all';
  if (Array.isArray(value)) return `an array of ${value.length}`;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (typeof value === 'string') return `the string "${value}"`;
  return `a ${typeof value}`;
};
const warnMissingSeats = (value) => {
  if (warnedNoSeats) return;
  warnedNoSeats = true;
  console.warn(
    `tableTalk.talkAllowance: \`liveSeats\` was not a table size (got ${describeSeats(value)}) — ` +
    'assuming a pod, so the table cap and the cooldown bind. Pass the live seat count (2 at a duel, ' +
    'where the caps must never bind), or an explicit `null` to say you do not know.'
  );
};

/**
 * May the table post one more reactive line right now?
 *
 * `{ ok, reason, linesThisTurn, tableSize }` — `reason` is `'cap'` or
 * `'cooldown'` when it may not, so a caller (and a test) can say WHICH rule
 * bound, and `tableSize` is the size the answer was decided on (`null` when
 * the caller gave none and `SEATS_WHEN_UNKNOWN` was assumed), so a chat audit
 * can tell a decision from a guess. Both rules are switched off at two live
 * seats: there the only possible reactive line is the one other seat's single
 * reply per turn, which the per-seat rule already limits, and capping it
 * further would silence a two-player game that has talked since 0.2.2.
 *
 * That exemption is the one dangerous answer in this module, so an UNKNOWN
 * table size never gets it: `seatCountOf` returns null for `null`, `NaN`, `0`,
 * `[]` and a boolean (a bare `Number(null)` would be 0 and `Number(true)` 1 —
 * both finite, both ≤ 2, and therefore "duel"), and null falls back to the POD
 * default, where both caps bind. A caller that has not worked out the table
 * size gets the rules this module exists for, not the exemption from them —
 * and, when it never said anything at all, one console line telling it to.
 *
 * `liveSeats` is therefore the second thing every call site puts IN THE
 * OPTIONS OBJECT — the count, or the array `engine/seats.liveSeats` returns.
 * Anything that is not a positive count — an absent key, `undefined`, `[]`,
 * `0`, `NaN`, a word — is read as a caller that DID NOT SAY: the pod answer,
 * `tableSize: null`, and the console line once per session. An explicit
 * `null` is how a caller SAYS it does not know, and gets the same answer
 * without the line. Neither is fatal, but both are caller bugs. The second
 * argument is that options object and nothing else: `talkAllowance(record, 4)`
 * and `talkAllowance(record, liveSeats(state))` are read as "no options at
 * all" — warned, never thrown.
 */
export const talkAllowance = (record, options = {}) => {
  // FIX ROUND 3 (problem 2). Round 2's `in` throws on a primitive second
  // argument (`talkAllowance(record, 4)`, which the paragraph above used to
  // invite) and destructuring throws on `null`, so a caller bug inside a gate
  // that runs every few seconds became a crash — worse than a wrong answer.
  // Anything that is not an object is read as "no options"; an ARRAY passes
  // this guard but carries none of the keys, so it lands in the same place.
  // Both warn, like any other missing size.
  const opts = options && typeof options === 'object' ? options : {};
  const {
    turn = null, now = 0,
    cap = TABLE_LINE_CAP, cooldownMs = REPLY_COOLDOWN_MS
  } = opts;
  const tableSize = seatCountOf(opts.liveSeats);
  // FIX ROUND 4 (problem 2) — see above: the test is the ANSWER, not the
  // spelling, so every shape that failed to name a size is told once. Only an
  // explicit `null` is a caller SAYING it does not know.
  if (tableSize === null && opts.liveSeats !== null) warnMissingSeats(opts.liveSeats);
  const r = recordFor(record, turn);
  const answer = (ok, reason) => ({ ok, reason, linesThisTurn: r.linesThisTurn, tableSize });
  if ((tableSize ?? SEATS_WHEN_UNKNOWN) <= 2) return answer(true, null);
  if (r.linesThisTurn >= cap) return answer(false, 'cap');
  if (r.lastLineAt !== null && now - r.lastLineAt < cooldownMs) return answer(false, 'cooldown');
  return answer(true, null);
};

/** The record after one reactive line was posted. Never mutates the one passed in. */
export const noteTalkLine = (record, { turn = null, now = 0 } = {}) => {
  const r = recordFor(record, turn);
  return { turn, linesThisTurn: r.linesThisTurn + 1, lastLineAt: now };
};

// ─── The addressee resolver ─────────────────────────────────────────────────

const normalizeTable = (table) => (Array.isArray(table) ? table : [])
  .map(entry => (typeof entry === 'string' ? { seat: entry, short: '' } : entry))
  .filter(entry => entry && entry.seat);

const escapeRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Seat names that are also ordinary English words, and so name a seat ONLY
 * with the explicit `@` sigil.
 *
 * `seatShortOf` (gemini.js) calls the human's chair "Player" — an unqualified
 * match on it turns "Any player would have blocked that" into a line addressed
 * to the human. The naming rung is the FIRST rung, ahead of both the hurt seat
 * and the seat whose turn is next, so in a pod most cross-talk ABOUT the board
 * would be misrouted to the one seat nobody was talking to. `@Player` still
 * addresses the human, and a human seat that has been given a real name
 * matches on that name like any persona. `AI` is here for the same reason
 * (`labelFor` hands an un-personified seat "AI"/"AI2", and "the AI" is how
 * every persona's canned banter refers to an opponent — the numbered ones are
 * `LOG_TOKEN_NAME_RE` below rather than three more strings), and `Table`
 * because `@Table` is 5A's address chip for "anyone", never a seat.
 *
 * A DECLARED LIMIT, not a claim to have closed the class. This is an
 * allowlist, not a dictionary, so a persona whose short is some OTHER ordinary
 * English word keeps the misroute: `normalizePersona({ name: 'Storm Crow' })`
 * is short "Storm", and "that was a storm of removal" then names that seat
 * ahead of both the hurt seat and the seat whose turn is next. The persona
 * library lets a user type such a name, so the case is reachable. Both general
 * fixes are worse than the limit: a dictionary is not something this module
 * can carry, and requiring the mention to match the short's
 * CAPITALISATION would cost a human typing "jace, stop that" the addressee it
 * plainly meant — the case the naming rung exists for. `@` names any seat
 * unambiguously, which is why 5A's address chip writes the sigil.
 */
const SIGIL_ONLY_NAMES = new Set(['player', 'ai', 'table', 'opponent', 'you', 'everyone']);

// FIX ROUND 4 (problem 4). `AI` was on that list because `labelFor` names an
// un-personified seat by its log token — and `labelFor` names the THIRD and
// FOURTH such seats `AI2` and `AI3`, which the list did not have, so the
// inconsistency was the round-1 misroute again at a pod-only seat: "the AI2
// board is the problem" is prose ABOUT that seat, and the naming rung is the
// first rung, so it took the line ahead of the seat the play actually hurt.
// One rule for the whole family instead of three more strings. Reachable only
// in a pod (a duel's seats are `player` and `ai`), so no two-seat line moves.
const LOG_TOKEN_NAME_RE = /^ai\d+$/;
const sigilOnly = (lowerName) => SIGIL_ONLY_NAMES.has(lowerName) || LOG_TOKEN_NAME_RE.test(lowerName);

/**
 * Every seat whose persona is NAMED in the line — `@Jace`, or just "Jace" as a
 * word — in the order they are mentioned, EARLIEST FIRST. A tie at the same
 * index goes to the longer name, so a persona called "Jace" never steals a
 * line meant for a custom "Jace Beleren".
 *
 * A list rather than one seat, because the first name mentioned is often the
 * speaker's own ("Chandra does not fold — ask Liliana"): taking only the first
 * would hand the rung a seat that `resolveAddressee` must reject and abandon
 * the naming rule altogether, sending a line that names someone to whoever
 * happened to be hurt. The caller takes the first ELIGIBLE name instead.
 */
const namedSeats = (seats, line) => {
  const text = String(line || '');
  if (!text) return [];
  const hits = [];
  for (const { seat, short } of seats) {
    const name = String(short || '').trim();
    if (!name) continue;
    const sigil = sigilOnly(name.toLowerCase()) ? '@' : '@?';
    // FIX ROUND 2 (problem 3). The trailing boundary is `\b` only when the
    // name ENDS in a word character. `\b` after punctuation asserts that a
    // word character follows, so a persona whose short ends in a `.` ("Dr.")
    // matched only when the next character was a letter — "Dr. is the threat"
    // never named it, and such a persona was permanently unnameable. The
    // punctuation is its own boundary — so "Dr.Who is the threat" does name
    // the "Dr." seat, which is the right reading: the name ended at the dot.
    //
    // And the leading boundary CONSUMES a character, so the mention's index
    // is the match index plus that character: `exec` with the boundary as a
    // group, not `search`, or a name matched at position 0 and one matched
    // one character later sort by indices that are not comparable.
    const tail = /\w$/.test(name) ? '\\b' : '';
    const hit = new RegExp(`(^|[^\\w])(${sigil}${escapeRe(name)})${tail}`, 'i').exec(text);
    if (!hit) continue;
    hits.push({ seat, at: hit.index + hit[1].length, len: name.length });
  }
  return hits.sort((a, b) => a.at - b.at || b.len - a.len).map(hit => hit.seat);
};

/**
 * WHO, if anyone, answers this line (plan §10.4 item 2). At most one seat, so
 * a remark never fans out into three model calls.
 *
 * `table` is every seat at the table as `{ seat, short }` in TURN ORDER (a
 * bare seat-id array is accepted when no name matching is wanted). `short` is
 * whatever `gemini.seatShortOf(state, seat)` says — exported for this, so the
 * rule for a seat's display name lives in one place instead of being
 * reimplemented by the caller that builds this list.
 *
 * TWO SENSES OF `speaker`, and a caller wires both in one code path: HERE it
 * is a SEAT ID (`'ai2'`), because everything this function compares is a seat;
 * in `gemini.compileChatPrompt` it is a persona SHORT NAME (`'Liliana'`),
 * because that one goes into English prose the model reads. `seatShortOf` is
 * the conversion, in that direction only.
 *
 * The candidates are tried in order: the personas named in the text, earliest
 * mention first (a name that is a common word — "Player" — counts only with
 * the `@` sigil); the seat the accompanying play HURT (attacked or targeted
 * this turn); the seat whose turn is NEXT; and finally round-robin — the first
 * eligible seat after the speaker in turn order, which is what makes a human's
 * `@Table` message always get exactly one answer.
 *
 * Never the speaker. Never a seat that has left the game. Never a seat that
 * already replied this turn (the per-seat rate limit — 0.8.0's rule, now
 * keyed by seat id).
 *
 * `acting` — the seat taking its turn — is excluded too, because its own actor
 * call already carries a `dialogue` line and asking it to react as well is the
 * second model call this module exists to avoid. That is a POD rule: at two
 * live seats it is skipped, because every line a two-seat table generates
 * comes FROM the acting seat (the actor's dialogue), so excluding it there
 * could only silence the reply that 0.8.0 S4 shipped.
 */
export const resolveAddressee = (table, line, {
  speaker = null, hurt = null, nextSeat = null,
  repliedThisTurn = [], eliminated = [], acting = null
} = {}) => {
  const seats = normalizeTable(table);
  const gone = new Set(eliminated || []);
  const replied = new Set(repliedThisTurn || []);
  const live = seats.filter(s => !gone.has(s.seat));
  const soloTable = live.length === 2;
  const eligible = (seat) => !!seat && live.some(s => s.seat === seat) &&
    seat !== speaker && !replied.has(seat) && (soloTable || seat !== acting);

  for (const candidate of [...namedSeats(live, line), hurt, nextSeat]) {
    if (eligible(candidate)) return candidate;
  }
  // Round-robin: walk the turn order from the seat after the speaker. A
  // speaker who is not at this table (a spectator's line) starts at the top.
  if (live.length === 0) return null;
  const start = live.findIndex(s => s.seat === speaker);
  for (let i = 1; i <= live.length; i += 1) {
    const seat = live[(start + i + live.length) % live.length].seat;
    if (eligible(seat)) return seat;
  }
  return null;
};

// ─── The witness rule for taunts (plan §10.4 item 4) ────────────────────────

/**
 * Which persona SPEAKS an event taunt. Before this the one AI opponent spoke
 * every one, which in a pod reads as a narrator; the rule is that the taunt
 * belongs to the seat the event happened to.
 *
 * `voices` is the seats that can speak it (the AI seats, un-muted), in turn
 * order; `eliminated` prunes it. Returns null when nobody has standing, and
 * the caller says nothing — silence is a better answer than the wrong voice.
 *
 * - `boardWipe`  — `lostBySeat: {seat: permanents lost}`: the seat that lost
 *   the most. Nobody lost anything → nobody is bitter → null.
 * - `commanderCast` — `caster` and `hasLine: {seat: bool}`: one OTHER seat,
 *   preferring a persona that actually has a `taunts.commanderCast` line, so
 *   the pick is not wasted on a persona with nothing to say.
 * - `lowLife` — `lowSeat`, `dealtBy`, `lifeBySeat`: the seat that dealt the
 *   damage; failing that (the human dropped itself, or the dealer has left)
 *   the HEALTHIEST seat, which is the one with the standing to gloat.
 *
 * `'eliminated'` is DELIBERATELY not one of them, and is not an omission: a
 * parting line (§10.4 item 5) has exactly one possible speaker — the seat that
 * just left — so there is no witness to choose. The caller reads that seat's
 * own `taunts.eliminated` (see `opponents.js`) instead of asking here.
 */
export const witnessFor = (eventKind, facts = {}) => {
  const gone = new Set(facts.eliminated || []);
  const voices = (facts.voices || []).filter(seat => !gone.has(seat));
  if (voices.length === 0) return null;

  if (eventKind === 'boardWipe') {
    const lost = facts.lostBySeat || {};
    let best = null;
    for (const seat of voices) {
      const n = Number(lost[seat]) || 0;
      if (n > 0 && (!best || n > best.n)) best = { seat, n };
    }
    return best?.seat || null;
  }

  if (eventKind === 'commanderCast') {
    const others = voices.filter(seat => seat !== facts.caster);
    const hasLine = facts.hasLine || {};
    return others.find(seat => hasLine[seat]) || others[0] || null;
  }

  if (eventKind === 'lowLife') {
    const others = voices.filter(seat => seat !== facts.lowSeat);
    if (others.length === 0) return null;
    if (facts.dealtBy && others.includes(facts.dealtBy)) return facts.dealtBy;
    const life = facts.lifeBySeat || {};
    return others.reduce((best, seat) => ((Number(life[seat]) || 0) > (Number(life[best]) || 0) ? seat : best), others[0]);
  }

  // Every other kind — 'eliminated' included, for the reason above — has no
  // witness rule, and silence is the answer rather than a guessed speaker.
  return null;
};

// ─── Practice mode ──────────────────────────────────────────────────────────

// FNV-1a, 32-bit. Any seed shape a caller has to hand — a line of text, a
// turn number, a card name, a seat id — becomes one stable index, so a
// practice game says the same thing on the same board every run and the
// drivers can diff its transcripts.
const hashOf = (seed) => {
  if (typeof seed === 'number' && Number.isFinite(seed)) return Math.abs(Math.trunc(seed));
  const text = String(seed ?? '');
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
};

/** One line from a canned pool, deterministic per seed; null for an empty pool. */
export const practicePick = (pool, seed) => {
  const list = (Array.isArray(pool) ? pool : []).filter(line => typeof line === 'string' && line.trim() !== '');
  if (list.length === 0) return null;
  return list[hashOf(seed) % list.length];
};

/**
 * How long before an unprompted reply is posted: the `chatReply` beat plus a
 * deterministic jitter, so two personas answering the same turn do not type in
 * lockstep — 1.5-4 s at 'normal', scaled by the table speed like every other
 * delay, and exactly 0 at 'instant' (a chat bubble reads no board, so it is
 * the one kind with no measured floor — see `pacing.js`).
 */
export const replyDelay = (seed, options = {}) => {
  const base = delayFor('chatReply', options);
  if (base <= 0) return 0;
  return base + Math.round(base * REPLY_JITTER_FACTOR * ((hashOf(seed) % 1000) / 1000));
};

// ─── How much the table talks ───────────────────────────────────────────────
//
// 0.29.0 — every decision a seat makes carries a `dialogue` line, and the
// table used to post every one of them: a seat passing priority through each
// step of its turn narrated each step. The player now chooses how much the
// opponents talk:
//
//   'chatty'    every remark, as before;
//   'selective' only remarks that ride a decision worth one — a spell cast, an
//               ability activated, an attack — and at most
//               SELECTIVE_PLAY_LINES_PER_TURN of them per seat per turn. The
//               model is also asked to leave the line empty otherwise (see
//               `dialogueInstruction` in gemini.js); this is the backstop for a
//               model that talks anyway;
//   'quiet'     no unprompted remarks at all (the old mute).
//
// Replies to the player's own messages are never gated: someone who speaks to
// the table is answered at every level.

export const TALK_LEVELS = ['chatty', 'selective', 'quiet'];
export const DEFAULT_TALK_LEVEL = 'selective';
export const SELECTIVE_PLAY_LINES_PER_TURN = 2;
export const TALK_LEVEL_LABELS = { chatty: 'Chatty', selective: 'Only when it matters', quiet: 'Quiet' };

/** The stored level, or the old mute switch's answer ('taunts_enabled' = 'false' is 'quiet'). */
export const talkLevelFrom = (stored, legacyEnabled = null) => {
  if (TALK_LEVELS.includes(stored)) return stored;
  return String(legacyEnabled) === 'false' ? 'quiet' : DEFAULT_TALK_LEVEL;
};

/** The level one click on the header button moves to. */
export const nextTalkLevel = (level) => TALK_LEVELS[(TALK_LEVELS.indexOf(talkLevelFrom(level)) + 1) % TALK_LEVELS.length];

const NOTEWORTHY_ACTIONS = new Set(['CAST_SPELL', 'ACTIVATE_ABILITY', 'DECLARE_ATTACK', 'CYCLE_CARD', 'SUSPEND_CARD', 'TURN_FACE_UP', 'FORETELL_CARD', 'PLOT_CARD', 'UNLOCK_DOOR']);

/**
 * Did this decision DO something worth a remark? A land drop, a mana tap and a
 * pass are not; a spell, an ability, an attack, a cycle or a suspend is.
 */
export const isNoteworthyDecision = (actions) => (Array.isArray(actions) ? actions : [])
  .some(action => action && NOTEWORTHY_ACTIONS.has(action.type));

// 0.51.0 — fix pass 2: what a PASS is made of — nothing at all, a pass, or
// mana taps (which pay for nothing on their own: the table drops them).
const PASS_LIKE_ACTIONS = new Set(['PASS_PHASE', 'TAP_CARD']);

/** 0.51.0 — fix pass 2: did this decision only pass (no action beyond a pass or a mana tap)? */
export const passOnlyDecision = (actions) => !(Array.isArray(actions) ? actions : [])
  .some(action => action && !PASS_LIKE_ACTIONS.has(action.type));

/**
 * May a seat's remark that rode a decision be posted? `linesThisTurn` is how
 * many of that seat's play lines the table has already posted this turn.
 *
 * 0.51.0 — fix pass 2 (the AI poker face): a remark that rode a PASS is
 * never posted, at any level. A window the table answers without asking the
 * seat's model (a poker-face pause, an idle or sat-out own-turn window, the
 * practice actor) passes in silence, so at 'chatty' a seat that spoke while
 * passing told the table — and, through every other seat's transcript, every
 * other model — that it had been asked, i.e. that it held a play.
 */
export const playLineAllowed = (level, { actions = [], linesThisTurn = 0 } = {}) => {
  const current = talkLevelFrom(level);
  if (current === 'quiet') return false;
  if (passOnlyDecision(actions)) return false;
  if (current === 'chatty') return true;
  return isNoteworthyDecision(actions) && linesThisTurn < SELECTIVE_PLAY_LINES_PER_TURN;
};
