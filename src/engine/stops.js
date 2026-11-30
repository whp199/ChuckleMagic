// Stops — when the game should actually pause and wait for you.
//
// 0.4.0 W3. Priority without auto-pass is unplayable: a window opens after
// every object hits the stack and at the start of every step, and stopping at
// all of them turns a turn into forty clicks. Arena's answer, and ours: pass
// automatically unless the player could actually do something, and let them
// choose which of the remaining windows are worth interrupting for.
//
// This is policy, not rules. engine/priority.js decides what is LEGAL; this
// decides what is WANTED. Keeping them apart is why the stop settings can be
// as opinionated as we like without ever making an illegal game state.

import { normalizeStep, nextTurnOf, STOP_STEPS } from './phases';
import { canRespond, respondableOptions } from './priority';
import { getExtraLandAllowance } from '../services/triggers';
import { ghostHandEntries } from './abilities';
import { hasLandFace } from './modalFaces';
import { viableAttackers, proposedAttackers, attackersAimedAt } from './attackers';
import { isEliminated, seatIsAi, nextSeatAfter, liveSeats, zoneKey, labelFor, allOf } from './seats';

// 0.51.0 — the ten steps a stop can be set on (engine/phases.js), re-exported
// so a reader of the stop settings needs one import.
export { STOP_STEPS };

/**
 * Does `side` have a decision here that is NOT a spell?
 *
 * This exists because `canRespond` deliberately knows nothing about
 * sorcery-speed play — a land drop and a sorcery are not responses, so it
 * answers "no" for a completely ordinary main phase. Gating auto-pass on it
 * alone would pass through the player's own main phase and their own declare
 * attackers step, which is to say the game would play itself and never let
 * anyone do anything. Found while wiring W3, before it ever ran.
 *
 * Three windows qualify, and ALL THREE require an empty stack:
 *   your main phase                — lands and sorceries
 *   your declare attackers step    — who attacks
 *   declare blockers, defending    — who blocks, and only if attacked
 *
 * **The empty-stack condition is the whole load-bearing part** and it applies
 * to combat exactly as it applies to a main phase. A turn-based action is
 * something you do when nothing is resolving; the moment an object is on the
 * stack the same window is a RESPONSE window, owned by the priority loop.
 *
 * Shipped deadlock (0.4.0, from a reported game): the main-phase branch
 * checked the stack and the two combat branches did not. The AI cast Lightning
 * Greaves in its own declare-attackers step, so `hasTurnBasedAction(state,
 * 'ai')` stayed true with a spell on the stack — the priority loop deferred to
 * the action queue ("queue owns it"), and the action queue was parked waiting
 * for the stack to drain. Each was waiting for the other and the game hung
 * with the Greaves on the stack forever. Same shape on the defending side:
 * a combat trick during declare-blockers froze the blocker declaration.
 *
 * Four-seat series, step 2C (plan §6.3, §0.4 M10): the blockers window is
 * owed only to a seat something is AIMED AT — `attackersAimedAt` reads each
 * attacker's stored defender (the sole opponent at two seats, so nothing
 * stored changes) — and an eliminated seat owes nothing at all. Either one
 * left as "the other side has attackers" is the third occurrence of the
 * 0.4.0 W4 / 0.7.20 deadlock: a seat with nothing to block waited on forever.
 */
export const hasTurnBasedAction = (state, side) => {
  const step = normalizeStep(state?.currentPhase);
  const isActive = state?.activePlayer === side;
  if ((state?.stack || []).length > 0) return false;
  if (isEliminated(state, side)) return false;

  if (isActive && (step === 'main1' || step === 'main2')) return true;
  // 0.7.20 ZC / CR 508.1 — the PLAYER's declare-attackers window is a
  // turn-based one only until the declaration is made; after it the step is
  // an ordinary priority window (instants after attackers are declared, the
  // classic combat-trick moment), stopped by the step's own setting and
  // `canRespond` like any other. The AI's side keeps the old answer on
  // purpose: its action queue owns the whole step — it declares through
  // DECLARE_ATTACK actions and closes with PASS_PHASE — and flipping this
  // mid-queue would let the loop pass for the AI while it is still deciding
  // (architecture rule 10a).
  // Four-seat series 3A — "the AI's side" is the KIND of the seat, never its
  // id (PROJECT_STATE §2aj rule 1): on a seat's view the deciding seat is
  // `ai`, and an AI in the player's chair reads the same answer on the real
  // table. With no queue running for it (a scenario loaded mid-declaration)
  // the table's loop treats the window as an ordinary one itself
  // (services/tableSeats.js `idleDeclarationWindow`) — the engine cannot see
  // the queue and keeps rule 10a's answer.
  if (isActive && step === 'declareAttackers') return seatIsAi(state, side) || !state?.attackersDeclared;
  if (!isActive && step === 'declareBlockers') return !state.blocksDeclared &&
    !state.blocksDeclaredBy?.[side] && attackersAimedAt(state, side).length > 0;
  return false;
};

export const STOP_MODES = {
  /** Pass unless there is something worth stopping for. The default. */
  AUTO: 'auto',
  /** Stop at every window you legally hold. Arena's "full control". */
  FULL: 'full',
  /** Never stop; pass everything. For watching a game play itself. */
  NEVER: 'never'
};

/**
 * Defaults chosen to match where a Commander player actually wants the game
 * to wait: their own main phases, the two combat steps where a trick or a
 * block matters, and their end step. Untap has no priority at all, and
 * begin-combat / end-of-combat almost never carry a decision.
 *
 * These only apply in AUTO mode, and only when `canRespond` already said the
 * player has a legal play — a stop on a step where you can do nothing would
 * be a dialog box that says "OK".
 */
export const DEFAULT_STOPS = {
  mode: STOP_MODES.AUTO,
  steps: {
    upkeep: false,
    draw: false,
    main1: true,
    beginCombat: false,
    declareAttackers: true,
    declareBlockers: true,
    combatDamage: false,
    endCombat: false,
    main2: true,
    end: true
  },
  /**
   * 0.51.0 — the second row, Arena's: the steps of OPPONENTS' turns worth
   * stopping at, one row for every opponent. AUTO only, and like `steps`
   * gated on `canRespond` — a marked step waits only while you have an
   * instant-speed play there (an instant, a flash card, an ability such as
   * The Beamtown Bullies' {T}, which is ONLY legal on an opponent's turn).
   * `end` is further filtered by `endStepStopPolicy` below: which opponents'
   * end steps. Until this row existed `steps.end` governed the opponents' end
   * step as well as your own, so the default keeps exactly that one stop and
   * `normalizeStops` carries a stored `steps.end` over into it.
   * Play report 2026-10-27 — an attack aimed at you is not this row's to
   * pass by: `attackedStop` waits in both declare steps, set or not.
   */
  opponentSteps: {
    upkeep: false,
    draw: false,
    main1: false,
    beginCombat: false,
    declareAttackers: false,
    declareBlockers: false,
    combatDamage: false,
    endCombat: false,
    main2: false,
    end: true
  },
  /** Stop whenever an object you do not control is on the stack. */
  opponentSpell: true,
  /**
   * Four-seat series, step 4D (plan §5's stops paragraph). WHICH opponents'
   * end steps the empty-stack `end` stop is owed at. At two seats there is
   * one opponent and all three answers are the same screen; at four the
   * difference is one wait per round versus three.
   */
  endStepStopPolicy: 'last',
  /**
   * How many times in one of ANOTHER seat's turns the game stops for an
   * opponent's SPELL on the stack. `'auto'` — the default — is unlimited at
   * two seats (today's behaviour, byte for byte) and ONE per turn in a pod,
   * where three opponents cast three times as much and every stop is a wait
   * the human did not ask for. A number overrides it.
   *
   * SECOND fix pass (problem 1) — this block used to say `0` is "never", one
   * line above saying your own turn and every ability are outside the cap.
   * Both could not be true, and the settings surface 5A builds off this
   * comment would have shipped a control that lies. What is true:
   *
   *   the cap governs exactly ONE window — an opponent's SPELL, on another
   *   seat's TURN, with no SPELL of YOURS underneath it on the stack
   *   (`isBudgetedSpellStop`, the one predicate its reader and its writer
   *   share). `0` means "never stop in THAT window". Your own turn, an
   *   opponent's triggered or activated ability, a counter-war over your own
   *   spell, your own end step, every step stop and `holdingPriority` are
   *   all outside it and answer exactly as they always did.
   *
   * THIRD fix pass (problem 3) — "no SPELL of yours underneath" is a correction
   * of this block AND of the code it described. Both said "nothing of yours",
   * and the predicate implemented that literally: any object of yours anywhere
   * beneath — a triggered or an activated ability included — exempted the whole
   * height of the stack above it. That is a routine pod state, not a rare one
   * ("at the beginning of each opponent's upkeep", a dies trigger in someone
   * else's combat), and while it exempted the budget was unspendable and the
   * cap did nothing at all. The exemption is now the shape its own argument
   * always asked for — a fight over a SPELL of yours — and an ability of yours
   * beneath is budgeted like any other window.
   *
   * THE VALUE SPACE, in full, because 5A builds a control from it
   * (`SPELL_CAP_NAMED_VALUES` is the enumerable half, `isSpellCapValue` the
   * whole predicate — FOURTH fix pass, problem 3's nit: `END_STEP_STOP_POLICIES`
   * beside it is a frozen array a settings surface can map over, and this
   * space existed only in this prose):
   *
   *   `'auto'`      (`SPELL_CAP_AUTO`, the default) — unlimited at two live
   *                 seats, ONE per turn above two.
   *   `'unlimited'` (`SPELL_CAP_UNLIMITED`) — never capped, at any table size.
   *   a non-negative integer — that many, at any table size.
   *
   * THIRD fix pass (problem 4) — `'unlimited'` is new, and it exists because
   * above two live seats there was no way to say it: `Infinity`, the value a
   * reader naturally writes, is not an integer, so `normalizeStops` rejected it
   * and fell back to `'auto'`, which is 1 there — the opposite answer. It could
   * not be stored either (`JSON.stringify(Infinity)` is `null`). A string
   * survives the round trip, so that is what the settings blob holds;
   * `normalizeStops` still ACCEPTS a literal `Infinity` from a hand-written
   * object and rewrites it to the sentinel.
   *
   * `opponentSpell: false` is the switch that turns the whole opponent-object
   * stop off; this is a budget INSIDE it. 5A must label the control for the
   * window it governs — "stops for an opponent's spell, per opponent's turn"
   * — and must not offer `0` as "never stop".
   *
   * FOURTH fix pass (problem 3) — and "must not offer 0 as never stop" still
   * understates `0`. It is not a floor on opponent-spell stops in an
   * opponent's turn either: the counter-war exemption above is OUTSIDE the
   * budget, so with `0` set, four opponent spells stacked over one SPELL of
   * yours all stop and the counter stays at 0 (measured at four seats). `0`
   * means "no stop for a FRESH opponent spell on another seat's turn", and a
   * control that reads it as a number of waits per turn will be wrong in
   * exactly the window the human cares about most. It is also not a floor in
   * the other direction, for the reason the fourth pass exists: a window
   * already granted is never taken back (`spellStopSpentOn`), so lowering the
   * cap to `0` mid-turn leaves the stop the human is sitting in standing.
   */
  opponentSpellCapPerTurn: 'auto'
};

/** The three answers to "whose end step do I wait at?" — 5A's setting. */
export const END_STEP_STOP_POLICIES = Object.freeze([
  /** The seat whose turn is followed by yours: one wait per round. */
  'last',
  /** Every opponent's end step, as a two-player game already does. */
  'every',
  /** None of them; only your own end step and the stack. */
  'none'
]);

/** The `opponentSpellCapPerTurn` value that means "read it off the table size". */
export const SPELL_CAP_AUTO = 'auto';

/**
 * The `opponentSpellCapPerTurn` value that means "never cap", at any table
 * size (THIRD fix pass, problem 4). A STRING rather than `Infinity` because
 * this rides in the stored `priority_stops` blob and `JSON.stringify(Infinity)`
 * is `null`, which normalises back to `'auto'` — 1 above two live seats, the
 * opposite of what the writer meant. `normalizeStops` accepts a literal
 * `Infinity` and rewrites it to this, so a hand-written object still works.
 */
export const SPELL_CAP_UNLIMITED = 'unlimited';

/**
 * The NAMED answers to "how many opponent-spell stops per opponent's turn?"
 * — the enumerable half of `opponentSpellCapPerTurn`'s value space, beside
 * `END_STEP_STOP_POLICIES` (FOURTH fix pass, problem 3's nit). The other half
 * is every non-negative integer, which no array can list; `isSpellCapValue`
 * is the whole predicate and `normalizeStops` is its only enforcer.
 */
export const SPELL_CAP_NAMED_VALUES = Object.freeze([SPELL_CAP_AUTO, SPELL_CAP_UNLIMITED]);

/**
 * Is `value` something `opponentSpellCapPerTurn` may hold? One of the two
 * named values, or a non-negative integer. `Infinity` is deliberately NOT
 * one: it is accepted by `normalizeStops` and rewritten to the sentinel (it
 * cannot survive the settings blob's JSON round trip), so a control that
 * offers it would be offering a value it can never read back.
 */
export const isSpellCapValue = (value) =>
  SPELL_CAP_NAMED_VALUES.includes(value) || (Number.isInteger(value) && value >= 0);

/** Fills in anything a stored settings blob is missing. */
export const normalizeStops = (settings) => {
  const stored = settings || {};
  // 0.51.0 — a blob stored before the opponents' row existed inherits its
  // End from `steps.end`, which is what that one flag used to mean on an
  // opponent's turn. Once the row exists it is never re-derived; its values
  // are coerced to booleans and its keys limited to the ten stop steps, so a
  // hand-edited or future blob cannot smuggle a truthy string into the policy.
  const theirs = stored.opponentSteps && typeof stored.opponentSteps === 'object'
    ? stored.opponentSteps
    : (typeof stored.steps?.end === 'boolean' ? { end: stored.steps.end } : {});
  const merged = {
    ...DEFAULT_STOPS,
    ...stored,
    steps: { ...DEFAULT_STOPS.steps, ...(stored.steps || {}) },
    opponentSteps: Object.fromEntries(STOP_STEPS.map(step =>
      [step, !!(step in theirs ? theirs[step] : DEFAULT_STOPS.opponentSteps[step])]))
  };
  // 4D — a `priority_stops` blob stored by any build before this one has
  // neither key, and the spread above has already filled both from the
  // defaults. These two lines are for the OTHER shapes a stored blob can
  // have: an explicit `undefined` (which the spread copies, unlike a missing
  // key), and a value from a future or hand-edited settings file that is not
  // one of the answers. Both read as the default rather than as "no policy",
  // because every reader below treats an unknown policy as "stop nowhere".
  if (!END_STEP_STOP_POLICIES.includes(merged.endStepStopPolicy)) {
    merged.endStepStopPolicy = DEFAULT_STOPS.endStepStopPolicy;
  }
  const cap = merged.opponentSpellCapPerTurn;
  // THIRD fix pass (problem 4) — `Infinity` is the value a reader writes for
  // "unlimited" and it is not an integer, so it used to fall through to the
  // default: `'auto'`, which above two live seats is 1, the OPPOSITE answer.
  // Accepted here and rewritten to the sentinel, which is what gets stored —
  // a JSON round trip turns `Infinity` into `null` and would lose the intent.
  if (cap === Infinity) {
    merged.opponentSpellCapPerTurn = SPELL_CAP_UNLIMITED;
  } else if (!isSpellCapValue(cap)) {
    merged.opponentSpellCapPerTurn = DEFAULT_STOPS.opponentSpellCapPerTurn;
  }
  return merged;
};

/**
 * 4D fix pass (problem 2) — a stack object that is a SPELL: a card being
 * cast, or a copy of one, as opposed to a triggered or an activated ability.
 * The same shape engine/resolution.js reads for its own spell-only work.
 *
 * This is the ONE definition shared by the per-turn cap's reader (below) and
 * its writer (services/tableSeats.js `noteSpellStopSeen`), so the budget can
 * never be spent by a class of object the cap does not govern. It was not,
 * and the first draft of this step paid for it: an opponent's routine upkeep
 * trigger spent the human's only window for the whole turn, and the threat
 * cast in that opponent's main phase was auto-passed with the answer in hand.
 */
export const isSpellObject = (item) =>
  !!item?.card && !item.isTrigger && !item.isAbility && !item.card.isTrigger && !item.card.isAbility;

/**
 * SECOND fix pass (problem 5) — is the stop `side` is being offered right
 * now the KIND of stop the per-turn budget is about? This is the one
 * predicate the budget's reader (`shouldStop`, below) and its writer
 * (services/tableSeats.js `noteSpellStopSeen`) both call, so the two can
 * never disagree about what spends the budget — the exact defect the first
 * fix pass was called in for.
 *
 * Three clauses, and the third is the one this pass adds:
 *
 *   an opponent's object   — your own spell was never stopped for.
 *   a SPELL, not an ability — a pod's upkeep triggers are constant and would
 *     otherwise spend the whole turn's budget before an opponent had cast
 *     anything. They keep the two-player answer (stop, subject to
 *     `opponentSpell` and `canRespond`).
 *   no SPELL of YOURS underneath it — an opponent's spell sitting on top of
 *     one of your spells is a fight over YOUR spell, not a fresh threat you
 *     may safely ignore. The first fix pass wrote that argument into the
 *     comment beside the cap and then implemented only half of it ("your own
 *     turn"), so the failure it described still happened verbatim in the
 *     normal case for instants: on an opponent's turn you cast removal, they
 *     counter it, and with the budget already spent you were auto-passed off
 *     the counter-war with the answer still in hand. Anywhere beneath, not
 *     just directly beneath: [their spell, your response, their counter] is
 *     the same fight.
 *
 *     THIRD fix pass (problem 3) — a SPELL of yours, which is not what the
 *     second pass wrote. It tested the controller alone, so ANY object of
 *     yours anywhere beneath exempted everything above it, your own triggered
 *     and activated abilities included. That is not a fight over a spell of
 *     yours and it is not rare: an "at the beginning of each opponent's
 *     upkeep" trigger, or a dies trigger in someone else's combat, sits at the
 *     bottom of the stack for the whole of a routine pod exchange, and while
 *     it sat there the budget could not be spent and the cap governed
 *     nothing — six opponent spells stacked over one trigger of yours all
 *     stopped and the counter stayed 0 (measured). It erred toward MORE
 *     windows for the human, so nobody was harmed by it; it simply undid 4D.
 *     An ability of yours beneath is now budgeted like any other window: the
 *     cap is not "protect anything I am involved in", it is "one wait per
 *     opponent's turn", and the fight it exempts is the one the human paid a
 *     card and mana to start.
 *
 * Not a clause here, on purpose: "on another seat's turn". That one is the
 * READER's alone (`shouldStop` tests `activePlayer !== side` beside this
 * call) and it is provably invisible to the writer — the turn wrap clears
 * the counter at EVERY turn (services/gameEngine.js), so a count raised
 * during your own turn is gone before any other seat's turn can read it.
 * Adding it here would only churn the writer's pins for no behaviour.
 */
export const isBudgetedSpellStop = (state, side) => {
  const stack = state?.stack || [];
  const top = stack[stack.length - 1];
  if (!top || top.controller === side) return false;
  if (!isSpellObject(top)) return false;
  return !stack.slice(0, -1).some(item => item?.controller === side && isSpellObject(item));
};

/**
 * FOURTH fix pass (problem 1) — has the budget ALREADY been spent on this
 * object? `record` is `state.spellStopIds`: the instance ids of the objects
 * the human's budgeted stops were spent on THIS TURN, cleared by the same
 * turn wrap that clears the count (services/gameEngine.js).
 *
 * THE BUG THIS EXISTS FOR — the human's own stop was SELF-REVOKING. The cap
 * read a bare count, and the table raises that count FOR THE VERY OBJECT it
 * has just stopped on (`noteSpellStop`, Tabletop.jsx). The priority effect
 * re-asks `shouldStop` whenever any of its deps changes, and two of them are
 * live in-game controls — the stop settings themselves and `holdingPriority`
 * — so one click of any stop toggle, or one hold-priority on and off, re-ran
 * the ask against the IDENTICAL stack, found the count the first ask had
 * caused, and auto-passed the human off the window they were sitting in with
 * the answer in hand. That is the failure the second and third passes were
 * both called in for, this time inside a single window rather than across
 * two. It was invisible at two seats (the cap is Infinity there, so the
 * comparison never binds) and invisible to the pins, because every one of
 * them asked the second question about a DIFFERENT stack.
 *
 * The invariant the record restores, and the one to test against in future:
 * **`shouldStop` is stable while the window stands.** A count alone cannot
 * give that — "how many" cannot answer "is this a NEW one?" — so the state
 * carries WHICH as well as HOW MANY, and this is the one predicate the
 * budget's reader (`shouldStop`) and its writer (`noteSpellStopSeen`) share
 * for it, exactly as they already share `isBudgetedSpellStop` for what may
 * spend it. A record and a count are not the same fact stated twice: the
 * count is what the turn wrap owns and 5A displays, and an object with no
 * instance id spends the budget without being recordable (the writer's own
 * corner), so the count is the authority on how many and the record only ever
 * answers "this exact one, again".
 */
export const spellStopSpentOn = (record, instanceId) =>
  instanceId != null && (record || []).includes(instanceId);

// The cap off an ALREADY-normalised settings object. `shouldStop` normalises
// once at the top and calls this; the export below is the door for a caller
// holding a raw stored blob (5A's settings surface). Splitting them is what
// keeps `shouldStop` — which runs on every render of the table through
// `playerStoppedIn` — from merging the defaults three times per call.
const capOf = (state, stops) => {
  const cap = stops.opponentSpellCapPerTurn;
  if (cap === SPELL_CAP_UNLIMITED) return Infinity;
  if (cap !== SPELL_CAP_AUTO) return cap;
  return liveSeats(state).length > 2 ? 1 : Infinity;
};

/**
 * 4D (§0.4 M11) — how many opponent-SPELL stops this turn may have. The
 * counter itself is `state.spellStopsThisTurn`: the turn wrap resets it (2A,
 * services/gameEngine.js), the table increments it once per distinct
 * opponent spell the human actually stopped on (3A, services/tableSeats.js
 * `noteSpellStopSeen`), and this is the only reader. Beside it rides
 * `state.spellStopIds`, the ids of those same objects — one record, written
 * by the writer and read by the reader, so a window already granted can
 * never be revoked by the count it caused (`spellStopSpentOn`, FOURTH fix
 * pass); the wrap clears the two together.
 *
 * `'auto'` is Infinity at two seats — the two-player game is unchanged and
 * the comparison below can never bind — and 1 in a pod. Live seats, not
 * seats: a four-seat game down to two players is a two-player game again.
 */
export const spellStopCapOf = (state, settings) => capOf(state, normalizeStops(settings));

// The policy off an already-normalised settings object; see `capOf`.
const endStepOwed = (state, side, stops) => {
  const policy = stops.endStepStopPolicy;
  if (policy === 'none') return false;
  if (policy === 'every') return true;
  // EDHREC cluster 122 — the turn that comes next may be an extra one.
  return (state?.extraTurns?.length || state?.currentExtraTurn ? nextTurnOf(state).activePlayer : nextSeatAfter(state, state?.activePlayer)) === side;
};

/**
 * 4D — is `side` owed the empty-stack `end` stop on the CURRENT active
 * seat's turn? Only asked on somebody else's turn (your own end step is your
 * own window and no policy touches it).
 *
 *   'last'  — the seat whose next LIVE seat is you. At two seats that is the
 *             one opponent, so the default answers exactly what shipped;
 *             at four it is one wait per round, immediately before your
 *             untap, which is where a held instant is worth the most.
 *             `nextSeatAfter` skips the eliminated, so when the seat before
 *             you leaves the table the one before IT inherits the wait.
 *   'every' — every opponent's end step: three waits a round, for a player
 *             who wants the whole table's rope.
 *   'none'  — none of them. NOT "never stop": the stack, your own turn and
 *             your own end step are untouched (0.7.22 ZN).
 */
export const endStepStopOwed = (state, side, settings) =>
  endStepOwed(state, side, normalizeStops(settings));

/**
 * Play report 2026-10-27 (debug-2026-10-27T01-52-29, entries 1753–1783) —
 * the two ATTACKED stops. An opponent's combat aimed at `side` (or at a
 * planeswalker it controls — `attackersAimedAt` reads the stored defender)
 * waits for it at the two windows it has to answer an attacker, whatever the
 * opponents' row says:
 *
 *   declare attackers, once the declaration is made (CR 508.2 — priority
 *     exists there only after it): the LAST window before blocks;
 *   declare blockers, after its own blocks (CR 509.2): the last window
 *     before combat damage. Reached only with its blocks in —
 *     `hasTurnBasedAction` answers first while they are owed, and nobody can
 *     respond while ANY seat's are (engine/declarationWindow.js).
 *
 * Reported live: a pod opponent attacked the human with Chatterfang. The
 * opponents' row leaves both steps off (`DEFAULT_STOPS`), so the declare
 * attackers step auto-passed in ~0.3 s with Swords to Plowshares in hand
 * and a white source up, and the human cast it in declare blockers BEFORE
 * blocks — the one window nobody has priority in, which hung the table and
 * is refused now. That refusal tells the player they get priority after
 * blocks, before damage; the second stop is what makes it true by default —
 * before it an armed defender's own blocks were followed by "no stop set
 * for declareBlockers on an opponent's turn" and the damage.
 *
 * This reverses 0.51.0's "stop off: the round passes itself" for the
 * attacked seat only (scripts/drive-ai-declare-round.mjs pins both now).
 * Like the beginning-of-combat crew stop: owed whatever the toggle says,
 * the toggle's own answer standing when it is on; never in NEVER (answered
 * above it), the only mode that turns it off; and only once `canRespond`
 * has proved a play, so an unarmed defender is never asked. Empty stack
 * only — an attack trigger on the stack is the opponent-object stop's
 * window — so the per-turn spell budget (4D) neither blocks it nor is spent
 * by it: `isBudgetedSpellStop` is false on an empty stack.
 */
const attackedStop = (state, side, step, stops) => {
  if (stops.opponentSteps[step]) return null;
  if (step === 'declareAttackers' ? !state.attackersDeclared : step !== 'declareBlockers') return null;
  const aimed = attackersAimedAt(state, side);
  if (aimed.length === 0) return null;
  const what = aimed.length === 1 ? `"${aimed[0].name}"` : `${aimed.length} creatures`;
  return { stop: true, reason: `${labelFor(state.activePlayer)} attacks you with ${what} — the last window before ${step === 'declareAttackers' ? 'blocks' : 'combat damage'}` };
};

/**
 * Should the game stop and wait for `side` right now?
 * Returns `{ stop, reason }` — the reason is logged and shown, because a game
 * that pauses without saying why is indistinguishable from a game that hung.
 */
export const shouldStop = (state, side, settings) => {
  const stops = normalizeStops(settings);

  if (!state || state.gameOver || state.mulliganPhase) {
    return { stop: false, reason: 'no live game' };
  }
  // SECOND fix pass (problem 3) — a seat that has LEFT the game is never
  // waited for, and this is checked before `holdingPriority`, which outranks
  // everything else and would otherwise park the table on a corpse. The
  // first pass added exactly these guards to `turnActionAvailable` for
  // exactly this argument and did not apply it to the far larger export
  // beside it. Unreachable on today's one live path (Tabletop's
  // `playerStoppedIn` resolves the human seat through `liveSeats`, and the
  // priority loop only asks about a seat holding priority) — but 4D's own
  // `endStepStopPolicy: 'every'` invented a state where a departed seat is
  // told "stop set for end", and an engine policy function must not depend
  // on its caller's filter to avoid the 0.4.0 W4 / 0.7.20 deadlock shape.
  // At two seats an elimination IS `gameOver`, so the line above answers
  // first. FOURTH fix pass (problem 2) — that used to end "…and the scenario
  // logs cannot move", which is true for the wrong reason and a later reader
  // would have built on it: no scenario log reaches this function AT ALL.
  // All seven deterministic scenarios seat an AI in the player's chair
  // (`player_seat_persona` in the driver), so the table's priority loop takes
  // its `seatIsAi` branch for every seat and `shouldStop` is never called —
  // `grep -c stops` is 0 in all seven baseline logs. Nothing driven covers
  // one line of this module; its unit tests are the whole belt.
  if (isEliminated(state, side)) {
    return { stop: false, reason: 'you have left the game' };
  }
  if (state.priorityPlayer !== side) {
    return { stop: false, reason: 'does not hold priority' };
  }

  // Holding priority is an explicit "wait, I am not done" from the player.
  // It outranks every other setting, including NEVER — they asked for it one
  // window ago and nothing has happened since.
  if (state.holdingPriority) {
    return { stop: true, reason: 'holding priority' };
  }

  if (stops.mode === STOP_MODES.NEVER) return { stop: false, reason: 'auto-pass everything' };
  if (stops.mode === STOP_MODES.FULL) return { stop: true, reason: 'full control' };

  // AUTO. A turn-based decision is not a response and must never be gated on
  // canRespond — see hasTurnBasedAction. This is the branch that keeps the
  // player's own main phase and combat from passing themselves by.
  const step = normalizeStep(state.currentPhase);
  if (hasTurnBasedAction(state, side)) {
    if (stops.steps[step]) return { stop: true, reason: `your ${step}` };
    // 0.7.22 ZN — a turn-based window with something to DO never passes
    // itself, whatever the step toggle says. Reported live: "If I remove
    // stops … it forces me to skip my turn." The toggle governs a window
    // with nothing in it — a main phase with no land to play and nothing
    // castable, a declare-attackers step with nothing that can attack.
    const todo = turnActionAvailable(state, side);
    return todo
      ? { stop: true, reason: `your ${step} — ${todo}` }
      : { stop: false, reason: `no stop set for ${step} and nothing to do` };
  }

  // EDHREC cluster 554 — a forecast is activated only in its owner's upkeep,
  // so that window waits while one in the hand can be: payable, and with a
  // legal target when it has one (the priority walk's own reading).
  if (step === 'upkeep' && state.activePlayer === side && !(state.stack || []).length &&
      respondableOptions(state, side).abilities.some(o => o.ability?.keyword === 'forecast')) {
    return { stop: true, reason: 'your upkeep — a forecast to activate' };
  }
  // The gate that makes real priority affordable: with no legal play, there
  // is nothing to stop FOR, whatever the other settings say.
  if (!canRespond(state, side)) {
    return { stop: false, reason: 'nothing to respond with' };
  }

  const stack = state.stack || [];
  const top = stack[stack.length - 1];

  if (top) {
    // Something you did not control is resolving. This is the window the
    // whole release exists for — a Counterspell in hand and an opponent's
    // threat on the stack.
    if (top.controller !== side) {
      if (!stops.opponentSpell) return { stop: false, reason: 'opponent-spell stops are off' };
      // 4D (§0.4 M11) — the per-turn cap. Three opponents cast three times as
      // much, and a table that asks "anything?" after each is the "too eager"
      // failure at the head of this file's test. The counter is raised by the
      // table only where this function ALREADY returned a stop, so the first
      // opponent spell of a pod turn always gets its window and the rest of
      // that turn auto-passes. At two seats the cap is Infinity and the
      // comparison is unreachable.
      //
      // TWO conditions, both the plan's own words ("1 per OPPONENT TURN …
      // the second opponent SPELL of a turn"):
      //
      //   `activePlayer !== side` — the budget is spent on OTHER seats'
      //   turns. On your own turn an opponent's object is a RESPONSE to
      //   something you did, which is the window you least want taken away:
      //   the first draft capped it, so you could cast, get countered,
      //   decline to fight over it, and then be auto-passed off the next
      //   fight that same turn with the answer still in hand. The counter
      //   still climbs on your own turn, and that is harmless: the wrap
      //   clears it at EVERY turn, so nothing it counted there is still
      //   there when the next seat's turn is read.
      //
      //   `isBudgetedSpellStop` — an opponent's SPELL with no SPELL of yours
      //   underneath it; the predicate's own comment argues each clause, and
      //   `noteSpellStopSeen` spends the budget on exactly the same answer.
      //
      // The counter is a single scalar and this read is seat-generic, but
      // `state.spellStopsThisTurn` means "how many times THIS TURN THE HUMAN
      // stopped" (plan §0.4 M11): one human seat writes it (3A, through the
      // table's `noteSpellStop`) and this is its only reader, which the one
      // caller — `playerStoppedIn` on `humanSeat` — asks only about that
      // seat. If a later wave consults stops for an AI seat as well, this
      // read must be keyed per seat FIRST or one seat will be auto-passed by
      // a budget another seat spent; the scalar's shape belongs to 2A (the
      // reset) and 3A (the increment), which is why this pass documents the
      // limit rather than changing it under them.
      //
      //   FOURTH fix pass (problem 1) — and the budget is never re-charged
      //   for a window it has already paid for. `spellStopSpentOn` reads the
      //   record of WHICH objects this turn's stops were spent on, because
      //   the table raises the count for the object the stop was granted
      //   for, and every re-ask about that same object — a stop toggle
      //   clicked, hold-priority flipped, any dep of the priority effect
      //   moving — would otherwise find the count its own first answer
      //   caused and pass the human off their own window. See the predicate.
      if (state.activePlayer !== side && isBudgetedSpellStop(state, side) &&
          !spellStopSpentOn(state.spellStopIds, top.instanceId)) {
        const cap = capOf(state, stops);
        const taken = state.spellStopsThisTurn || 0;
        if (taken >= cap) {
          // SECOND fix pass (problem 2) — "already stopped for an opponent 0×
          // this turn" is nonsense: a cap of 0 never stopped for anything.
          //
          // THIRD fix pass (problem 1) — and the sentence that used to stand
          // here, "it reached the table's auto-pass trace", was false. NO
          // stop:false reason reaches anything today: `Tabletop.jsx` renders
          // `s.reason` in exactly one place and it is inside `if (s.stop)`,
          // and the other caller (`playerStoppedIn`) reads `.stop` and drops
          // the object. This string is written for the day 5A puts the cap on
          // screen and for the reader of this file — not for a trace it has
          // never appeared in. Fixing the vocabulary was still right; the
          // justification recorded beside it was not, and a later reader would
          // have built on it.
          if (cap === 0) return { stop: false, reason: "the opponent-spell cap is 0 on another seat's turn" };
          return { stop: false, reason: `already stopped for an opponent ${taken}× this turn` };
        }
      }
      return { stop: true, reason: 'an opponent object is on the stack' };
    }
    // Your own spell, and you did not hold priority for it. Arena passes
    // here, and so do we: you already had your chance when you cast it.
    return { stop: false, reason: 'your own object is on the stack' };
  }

  // Empty stack — this is a step stop.
  //
  // On ANOTHER seat's turn the step is governed by the second row,
  // `opponentSteps` (0.51.0). Before it, this branch honoured only the
  // opponent's end step and auto-passed every other one with the reason
  // "nothing to respond to" — which was false exactly when it was reached,
  // because `canRespond` above had just said there WAS something. The
  // Beamtown Bullies is the case that found it: its {T} targets "opponent
  // whose turn it is", so it is legal only on an opponent's turn, and the
  // game walked past every one of those steps without asking.
  //
  // 4D — with three opponents "their end step" is three windows a round, and
  // two of them are followed by another AI turn rather than by yours. The
  // policy below picks which of them are worth the wait; `'last'`, the
  // default, is the one immediately before your untap, and is the only end
  // step there is at two seats.
  //
  // CR 508.8 — declare blockers and combat damage are skipped outright when
  // nothing attacks (the engine walks them as ceremony, phases.js
  // `isAutoAdvanceStep`), so a stop there never fires in an empty combat.
  //
  // This shipped broken once and deadlocked a real game. The defaults switch
  // on main1/main2 — meaning YOUR main phases — but this branch never checked
  // whose turn it was, so holding any instant during the AI's main phase
  // stopped the game there with no way to pass. The two rows can no longer
  // be confused, and the pass control on an opponent's turn is the ribbon's
  // "Pass Priority" (PhaseTracker `playerHasPriority`), which renders
  // whenever the human holds priority, stack or no stack.
  if (state.activePlayer !== side) {
    // Play report 2026-10-27 — being attacked waits, set or not (above).
    const attacked = attackedStop(state, side, step, stops);
    if (attacked) return attacked;
    if (!stops.opponentSteps[step]) {
      return { stop: false, reason: `no stop set for ${step} on an opponent's turn` };
    }
    // 4D — and WHICH opponent's end step, once there is more than one.
    if (step === 'end' && !endStepOwed(state, side, stops)) {
      return { stop: false, reason: `${labelFor(state.activePlayer)}'s end step — not the end step you wait at` };
    }
    if ((step === 'declareBlockers' || step === 'combatDamage') && !allOf(state, 'Battlefield').some(c => c.attacking)) {
      return { stop: false, reason: `${step} — nothing is attacking, so the step is skipped (CR 508.8)` };
    }
    return { stop: true, reason: `stop set for ${step}` };
  }

  // 0.7.20 ZC — the one step whose default stop is off and whose window
  // matters most often: beginning of combat is the LAST moment to crew a
  // Vehicle or animate a land that is going to attack (CR 508.1 — nobody has
  // priority in the declare attackers step until the declaration is made).
  // Arena stops here for exactly these two cases; so do we, without the
  // player having to know to set it. `canRespond` above already proved the
  // ability is affordable, so this never produces an empty prompt.
  if (step === 'beginCombat' && state.activePlayer === side && !stops.steps[step]) {
    const prep = combatPrepOptions(state, side);
    if (prep.length > 0) {
      const { card, ability } = prep[0];
      return { stop: true, reason: `"${card.name}" can be ${ability.keyword === 'crew' ? 'crewed' : 'animated'} before attackers are declared` };
    }
  }

  return stops.steps[step]
    ? { stop: true, reason: `stop set for ${step}` }
    : { stop: false, reason: `no stop set for ${step}` };
};

/**
 * 0.7.20 ZC — the affordable abilities on `side`'s board that turn a
 * non-creature into an attacker: a Vehicle's crew, a land's (or other
 * permanent's) "becomes a creature" activation. Read off `respondableOptions`
 * so affordability, targets and timing are the priority module's answer and
 * not a second copy here. A permanent that is ALREADY a creature (a Vehicle
 * crewed in main phase 1, a land animated there) is left out: its window has
 * been used.
 */
export const combatPrepOptions = (state, side) => {
  const { abilities } = respondableOptions(state, side);
  return abilities.filter(({ card, ability }) => {
    if (/creature/i.test(card?.typeLine || '')) return false;
    if (ability?.keyword === 'crew') return true;
    return (ability?.effects || []).some(e => e.kind === 'animateSelf');
  });
};

/**
 * 0.7.22 ZN — what `side` could DO in its current turn-based window, as a
 * short reason, or null when the window is empty. Main phases: a land drop
 * still available with a land to play (hand or a ghost-hand zone), a spell
 * payable at any speed, an ability activatable at any speed. Declare
 * attackers: a creature that can attack, or one already marked. Declare
 * blockers: something aimed at you (the attackers are the reason the window
 * exists — 4D). Read by `shouldStop` so a turn is never auto-passed away
 * from a player who had a play.
 *
 * 4D fix pass (problem 3) — the first two lines are `hasTurnBasedAction`'s
 * own guards, repeated here on purpose. `shouldStop` only ever asks this
 * question after that function said yes, so both are dead code on the one
 * live path; but this is an export, and a caller that asks it directly (a
 * banner, a button label) must not be told an eliminated seat has blockers
 * to declare, or that a seat has a turn-based window while an object is
 * resolving on the stack. The comment this replaces claimed the two readers
 * "can never disagree"; they could, and these two lines are what makes the
 * claim true rather than the claim itself.
 */
export const turnActionAvailable = (state, side) => {
  const step = normalizeStep(state?.currentPhase);
  const isActive = state?.activePlayer === side;
  if ((state?.stack || []).length > 0) return null;
  if (isEliminated(state, side)) return null;
  if (isActive && (step === 'main1' || step === 'main2')) {
    const fieldKey = zoneKey(side, 'Battlefield');
    const handKey = zoneKey(side, 'Hand');
    // 0.51.0 fix pass — a land FACE, not the type line: a spell//land modal
    // double-faced card keeps only its front in `typeLine` (Disciple of
    // Freyalise reads 'Creature — Elf Druid'), so its land back was missed —
    // on an extra land drop, by the AI's idle skip and the human's stops
    // alike — and so was one playable from exile, the graveyard or the top
    // of the library. `hasLandFace` is the land-play path's own test.
    const isLand = (c) => hasLandFace(c);
    const drops = 1 + getExtraLandAllowance(state[fieldKey] || [], state) + (state.extraLandDrops?.[side] || 0);
    const played = state.landsPlayedThisTurn || (state.hasPlayedLandThisTurn ? 1 : 0);
    if (played < drops &&
        ((state[handKey] || []).some(isLand) || ghostHandEntries(state, side).some(e => isLand(e.card)))) {
      return 'a land to play';
    }
    const { spells, abilities, specialActions } = respondableOptions(state, side, { firstOnly: true, anySpeed: true });
    if(specialActions?.length>0)return specialActions[0].type==='TURN_FACE_UP'?'a face-down permanent you can turn face up'
      :specialActions[0].type==='UNLOCK_DOOR'?'a Room door you can unlock'
      :specialActions[0].type==='FORETELL_CARD'?'a card you can foretell'
      :specialActions[0].type==='PLOT_CARD'?'a card you can plot':'a card you can suspend';
    if (spells.length > 0) return 'a spell you can cast';
    if (abilities.length > 0) return 'an ability you can activate';
    return null;
  }
  if (isActive && step === 'declareAttackers') {
    return (viableAttackers(state, side).length > 0 || proposedAttackers(state, side).length > 0)
      ? 'creatures that can attack' : null;
  }
  // 4D (plan §5, §6.3) — "defending" is not "not the active player": in a pod
  // two of the three non-active seats are usually not being attacked at all,
  // and telling one of them it has "blockers to declare" would stop the game
  // on an empty window it cannot act in. `attackersAimedAt` is the same
  // reader `hasTurnBasedAction`'s blocker branch uses, and with the two
  // guards at the top of this function the two branches now answer alike for
  // every state, not just for the ones `shouldStop` reaches. At two seats the
  // window only ever opens for the attacked side, so the answer is the
  // unconditional string this replaces.
  if (!isActive && step === 'declareBlockers') {
    return hasTurnBasedAction(state, side) ? 'blockers to declare' : null;
  }
  return null;
};

/**
 * 0.51.0 — would `side` be STOPPED in this step if priority reached it now?
 * This is the question every timer that ENDS a step must ask before it
 * fires: the passive upkeep/draw walk, an AI seat's end-step walk and the
 * empty-combat auto-advance (Tabletop.jsx). The first two used to advance on
 * their own clock without asking, so a stop the priority loop had just
 * announced lasted one beat — 800 ms at an upkeep, 1 s at an AI's end step,
 * 50 ms at the 'instant' table speed — and the combat timer asked only once
 * the human already held priority, so at 'instant' it walked begin combat
 * before priority ever reached the human. Asked hypothetically
 * (`priorityPlayer` swapped to `side`) so the timer is held while the stop
 * is still AHEAD of the human in the round, not only once it has priority.
 *
 * Holding a step is always safe: the priority round ends it through
 * `passPriorityFor`'s ADVANCE_STEP once every live seat has passed. A stop
 * pending for a seat that has already passed this round therefore costs only
 * the timer's shortcut, never a deadlock.
 *
 * AUTO only, plus an explicit hold: FULL and NEVER keep the walk they have
 * always had — FULL is what most headless drivers run, and they rely on the
 * passive walk through upkeep, draw and the AI's end step. Untap (nobody
 * holds priority), a busy stack (the loop's business) and a seat that has
 * left the game never hold.
 */
export const stepStopPending = (state, side, settings) => {
  if (!state || !side || state.gameOver || state.mulliganPhase) return false;
  if (!state.priorityPlayer || (state.stack || []).length > 0) return false;
  if (isEliminated(state, side)) return false;
  if (state.priorityPlayer === side && state.holdingPriority) return true;
  const stops = normalizeStops(settings);
  if (stops.mode !== STOP_MODES.AUTO) return false;
  const asked = state.priorityPlayer === side ? state : { ...state, priorityPlayer: side, holdingPriority: false };
  return shouldStop(asked, side, stops).stop;
};

/**
 * 0.51.0 — the play that made an opponent's-turn stop fire, for the ribbon's
 * "Your stop" pill: `{ kind: 'ability' | 'spell' | 'action', name }`, or
 * null. Read off the same walk `canRespond` gates on, so the hint names
 * something actually playable. Display only; nothing decides on it.
 */
export const stopPlayHint = (state, side) => {
  const { spells, abilities, specialActions } = respondableOptions(state, side, { firstOnly: true });
  if (abilities?.[0]?.card) return { kind: 'ability', name: abilities[0].card.name };
  if (spells?.[0]?.card) return { kind: 'spell', name: spells[0].card.name };
  if (specialActions?.[0]?.card) return { kind: 'action', name: specialActions[0].card.name };
  return null;
};
