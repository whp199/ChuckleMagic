// Threat — whom to attack, whom to drain, whose board to wipe (four-seat
// series, step 1F; plan §8.4).
//
// At two players "target opponent" has one answer. At four it is a choice,
// and every arm of the machinery that takes `options[0]` today — the practice
// actor's attacks and removal, the validator when the model omits or
// hallucinates a target, the resolution AI arms, the compiler's
// `scope: 'target'` emitters for an AI controller, Forbidden Orchard's
// payment-time Spirit, a Curse's attachment at cast time — asks ONE function:
// `chooseOpponent(state, seat, { purpose, … })`. Its per-candidate breakdown
// (`threatScores`) is printed in the actor prompt as advice the model may
// override.
//
// PURE AND DETERMINISTIC. No randomness; ties break by turn order after
// `seat`, so the same state and options always name the same seat. Candidates
// are LIVE by construction: the default is `opponentsOf(state, seat)`, and an
// explicit list is intersected with the live seats (an eliminated seat is
// never chosen even when the caller lists it — §0.4 R14). `seat` itself may
// be listed ("enchant player", Sign in Blood's "target player") and is never
// preferred: it is chosen only when it is the sole candidate.
//
// PURPOSES (§8.4). Each maps to a family with one heuristic:
//   damage, drain, mill, burn, defender  → lowest life; tie → most commander
//                                          damage already taken from `seat`
//   attack (with `attacker`)             → the seat whose untapped potential
//                                          blockers cannot profitably block
//                                          it, then closest to lethal; a seat
//                                          at ≥15 from SOMEONE ELSE's
//                                          commander is deprioritised
//   wipe, tapAll, steal, bounce          → largest board (summed effective
//                                          power, statics-aware)
//   handPeek, discard                    → most cards in hand
//   librarySteal, exileTop               → most cards in library
//   curse, enchantOpponent, enchantPlayer, attack without an attacker
//                                        → the biggest threat (board, then life)
//   anything else                        → the `damage` answer
// `defender` is the `damage` answer over the ATTACKED seats — the caller
// passes them as `candidates`; likewise `attack` candidates are the seats the
// creature CAN attack (2C's `canAttackSeat`): this leaf owns no combat rule.
//
// PERSONA KNOBS, supplied by the caller (`knobs: { grudge, politics }`, each
// 0..1; `DEFAULT_KNOBS` when omitted — the same numbers `normalizePersona`
// stamps on a persona in services/opponents.js, so a caller that forgets the
// persona and one that passes its defaults agree). `grudge` favours the seat
// recorded in `seats[seat].lastAttackedBy` (the last seat that attacked me);
// `politics` disfavours the current LEADER (highest life + board over the live
// seats, never `seat` itself). Both are nudges in the family's own units,
// never overrides: a lethal gap still wins.
//
// IMPORTS — three, pinned by threat.test.js: seats.js (the vocabulary),
// statics.js (`computeStatics`/`staticsFor`, the effective-stats map) and
// `getStats` from services/rules.js, the one P/T reader. The step record
// says "seats.js and statics.js only"; the third import is a recorded
// deviation, not a wider closure — statics.js itself imports rules.js, so
// the module graph below this leaf is unchanged — taken because statics.js
// re-exports `hasKeywordWithStatics` but not `getStats` (and statics.js is
// another step's file this wave), and its `effectiveStats(state, card)`
// recomputes the whole map per card and cannot read the caller's
// `staticsMap`. The knobs are an option so this leaf never reads the
// persona roster.

import { liveSeats, opponentsOf, seatsOf, seatOf, zoneKey, isSeatId } from './seats';
import { computeStatics, staticsFor } from './statics';
import { getStats } from '../services/rules';

/** The knob values a persona has unless its record says otherwise. = opponents.js. */
export const DEFAULT_KNOBS = Object.freeze({ grudge: 0.5, politics: 0.5 });

const FAMILY_OF = Object.freeze({
  damage: 'lowestLife', drain: 'lowestLife', mill: 'lowestLife', burn: 'lowestLife', defender: 'lowestLife',
  attack: 'attack',
  wipe: 'largestBoard', tapAll: 'largestBoard', steal: 'largestBoard', bounce: 'largestBoard',
  handPeek: 'fullestHand', discard: 'fullestHand',
  librarySteal: 'largestLibrary', exileTop: 'largestLibrary',
  curse: 'biggestThreat', enchantOpponent: 'biggestThreat', enchantPlayer: 'biggestThreat',
  // EDHREC cluster 107 — the hand-over (Wishclaw Talisman) reads the same
  // ranking and takes its LOWEST row: the opponent least able to use the gift.
  passControl: 'biggestThreat',
  // EDHREC cluster 120 — a gift (Baleful Mastery's "an opponent draws a
  // card") the same way: the lowest row of the same ranking.
  gift: 'biggestThreat'
});

// How much a knob at 1.0 moves a score, in the family's own units (life for
// the life families, power for the board families, cards for the counts).
const KNOB_WEIGHT = Object.freeze({
  lowestLife: 6, attack: 6, largestBoard: 4, fullestHand: 2, largestLibrary: 4, biggestThreat: 4
});

// Attack: a seat that cannot block the creature profitably is worth this
// much more than one that can — more than the whole life range (0..40 → 0..10
// after scaling) so "safe" outranks "close to lethal" and the life term only
// orders the safe seats among themselves.
const SAFE_ATTACK_BONUS = 20;
const LIFE_SCALE = 4;
const FINISHING_COMMANDER = 15;
const FINISHING_PENALTY = 8;

// `seat` itself, when listed: chosen only when nothing else is.
const SELF_SCORE = -1e9;

const clamp01 = (v, fallback) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(1, Math.max(0, n));
};

/** The family for a purpose (unknown purposes read as `damage`). */
export const familyOf = (purpose) => FAMILY_OF[purpose] || 'lowestLife';

const isCreature = (card) => /creature/i.test(String(card?.typeLine || ''));

const lifeOf = (state, seat) => {
  const life = state?.[zoneKey(seat, 'Life')];
  if (Number.isFinite(life)) return life;
  const starting = state?.startingLife?.[seat];
  return Number.isFinite(starting) ? starting : 40;
};

const countOf = (state, seat, suffix) => (state?.[zoneKey(seat, suffix)] || []).length;

const creaturesOf = (state, seat) => (state?.[zoneKey(seat, 'Battlefield')] || []).filter(isCreature);

// Commander damage rows are keyed by the commander's instance id, whose
// prefix is its owner's seat WITH the underscore — `ai_cmd_…` never matches
// `ai2_…`.
const commanderDamageWhere = (state, seat, keep) => {
  const row = state?.commanderDamage?.[seat] || {};
  let best = 0;
  for (const [id, amount] of Object.entries(row)) {
    if (Number.isFinite(amount) && keep(String(id))) best = Math.max(best, amount);
  }
  return best;
};
const commanderDamageOn = (state, seat, from) => commanderDamageWhere(state, seat, id => id.startsWith(`${from}_`));
const commanderDamageFromOthers = (state, seat, me) => commanderDamageWhere(state, seat, id => !id.startsWith(`${me}_`));

/**
 * The candidate list, live and in turn order after `seat`: the default
 * audience is every live opponent; an explicit list is intersected with the
 * live seats and re-ordered (the caller's order is not a tie-break).
 */
export const candidateSeats = (state, seat, candidates) => {
  if (!Array.isArray(candidates)) return opponentsOf(state, seat);
  const wanted = new Set(candidates.filter(isSeatId));
  const live = new Set(liveSeats(state));
  const seats = seatsOf(state);
  const idx = seats.indexOf(seat);
  const rotated = idx < 0 ? seats : [...seats.slice(idx + 1), ...seats.slice(0, idx + 1)];
  return rotated.filter(s => wanted.has(s) && live.has(s));
};

/**
 * The per-candidate breakdown behind `chooseOpponent`, in candidate order:
 * `[{ seat, life, board, hand, library, cmdFromMe, attackedMe, leader, score,
 * canBlockProfitably? }]` — `score` higher is better for the purpose; the
 * prompt prints these as the suggestion's reasons.
 */
export const threatScores = (state, seat, { purpose = 'damage', candidates, attacker = null, staticsMap = null, knobs = null } = {}) => {
  const list = candidateSeats(state, seat, candidates);
  if (list.length === 0) return [];
  const family = familyOf(purpose);
  const statics = staticsMap || computeStatics(state);
  const stats = (card) => getStats(card, staticsFor(statics, card));
  const grudge = clamp01(knobs?.grudge, DEFAULT_KNOBS.grudge);
  const politics = clamp01(knobs?.politics, DEFAULT_KNOBS.politics);
  const weight = KNOB_WEIGHT[family];

  const facts = (s) => {
    const creatures = creaturesOf(state, s);
    return {
      seat: s,
      life: lifeOf(state, s),
      board: creatures.reduce((sum, c) => sum + Math.max(0, stats(c).power), 0),
      hand: countOf(state, s, 'Hand'),
      library: countOf(state, s, 'Library'),
      cmdFromMe: commanderDamageOn(state, s, seat),
      creatures
    };
  };

  // The leader is read over EVERY live seat (the chooser included, so a
  // chooser who leads penalises nobody), by life + board.
  let leader = null;
  let leaderStanding = -Infinity;
  for (const s of liveSeats(state)) {
    const f = facts(s);
    const standing = f.life + f.board;
    if (standing > leaderStanding) { leader = s; leaderStanding = standing; }
  }
  const grudgeSeat = seatOf(state, seat)?.lastAttackedBy?.seat || null;
  const attackerStats = attacker ? stats(attacker) : null;

  return list.map(s => {
    const f = facts(s);
    const row = {
      seat: s, life: f.life, board: f.board, hand: f.hand, library: f.library, cmdFromMe: f.cmdFromMe,
      attackedMe: s === grudgeSeat, leader: s === leader
    };
    let score;
    if (s === seat) {
      score = SELF_SCORE;
    } else if (family === 'lowestLife') {
      // Life first; the commander-damage tie-break (≤ 21) never outranks a life point.
      score = -f.life + f.cmdFromMe / 100;
    } else if (family === 'attack' && attackerStats) {
      const blockers = f.creatures.filter(c => !c.tapped);
      const canBlockProfitably = blockers.some(b => {
        const bs = stats(b);
        return bs.toughness > attackerStats.power || bs.power >= attackerStats.toughness;
      });
      const finishing = commanderDamageFromOthers(state, s, seat) >= FINISHING_COMMANDER;
      row.canBlockProfitably = canBlockProfitably;
      score = (canBlockProfitably ? 0 : SAFE_ATTACK_BONUS) - f.life / LIFE_SCALE - (finishing ? FINISHING_PENALTY : 0);
    } else if (family === 'largestBoard') {
      score = f.board;
    } else if (family === 'fullestHand') {
      score = f.hand;
    } else if (family === 'largestLibrary') {
      score = f.library;
    } else {
      // biggestThreat — and `attack` with no creature in hand to measure by.
      score = f.board + f.life / LIFE_SCALE;
    }
    if (s !== seat) {
      if (row.attackedMe) score += grudge * weight;
      if (row.leader) score -= politics * weight;
    }
    row.score = score;
    return row;
  });
};

/**
 * The seat to aim at for `purpose`, or null when no candidate is live. The
 * best `threatScores` row wins; ties go to the earlier seat in turn order
 * after `seat` (the first row).
 */
export const chooseOpponent = (state, seat, options = {}) => {
  // Round-3 game (2026-09-18) — a graveyard exile (Bojuka Bog, Angel of
  // Finality's entry) aims where the cards are: the threat ranking sent it
  // at an empty graveyard, and the log said "No cards in any graveyard".
  if (options.purpose === 'exileGraveyard') {
    const among = Array.isArray(options.candidates) && options.candidates.length ? options.candidates : opponentsOf(state, seat);
    const fullest = among.map(s => ({ s, n: (state?.[zoneKey(s, 'Graveyard')] || []).length })).sort((a, b) => b.n - a.n)[0];
    if (fullest && fullest.n > 0) return fullest.s;
  }
  // EDHREC cluster 317 — Astarion's Feed: the opponent who lost the most life this turn.
  if (options.purpose === 'feed') {
    const among = Array.isArray(options.candidates) && options.candidates.length ? options.candidates : opponentsOf(state, seat);
    const most = among.map(s => ({ s, n: Number(state?.lifeLostThisTurn?.[s]) || 0 })).sort((a, b) => b.n - a.n)[0];
    if (most && most.n > 0) return most.s;
  }
  // EDHREC cluster 374 — a count of the chosen player's own permanents
  // (Villainous Wrath's "the number of creatures they control"): the
  // opponent with the most of them.
  { const mostOf = /^mostOf:(\w+)$/.exec(String(options.purpose || ''));
    if (mostOf) {
      const among = Array.isArray(options.candidates) && options.candidates.length ? options.candidates : opponentsOf(state, seat);
      const re = new RegExp(`\\b${mostOf[1]}\\b`, 'i');
      const most = among.map(s => ({ s, n: (state?.[zoneKey(s, 'Battlefield')] || []).filter(c => !c.phasedOut && re.test(c.typeLine || '')).length })).sort((a, b) => b.n - a.n)[0];
      if (most && most.n > 0) return most.s;
    } }
  // EDHREC cluster 333 — The Black Gate's leader: an opponent among them when
  // there is one, since the creature it frees attacks an opponent.
  if (options.purpose === 'mostLife') {
    const among = (options.candidates || []).filter(s => s !== seat);
    return among.length ? chooseOpponent(state, seat, { ...options, purpose: 'damage', candidates: among }) : (options.candidates?.[0] ?? null);
  }
  const rows = threatScores(state, seat, options);
  // EDHREC cluster 107 — handing a permanent over (Wishclaw Talisman's "an
  // opponent gains control"): the opponent LEAST able to use it, the lowest
  // threat, where every other purpose wants the highest.
  // EDHREC cluster 120 — and a GIFT (Baleful Mastery's "an opponent draws a
  // card"), the same way.
  if (options.purpose === 'passControl' || options.purpose === 'gift') {
    let weakest = null;
    for (const row of rows) {
      if (!weakest || row.score < weakest.score) weakest = row;
    }
    return weakest ? weakest.seat : null;
  }
  let best = null;
  for (const row of rows) {
    if (!best || row.score > best.score) best = row;
  }
  return best ? best.seat : null;
};
