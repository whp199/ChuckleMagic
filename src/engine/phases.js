// The turn structure, in one place.
//
// 0.4.0 W1: `combat` was a single phase until now, which meant there was no
// moment between "blockers are declared" and "damage happens" — and that is
// exactly where every combat trick in Magic is cast. Heroic Intervention,
// Boros Charm, Deadly Rollick and Flawless Maneuver are all top-200 cards with
// nowhere to go. Splitting combat into its five CR steps gives priority
// somewhere to live (0.4.0 W2).
//
// This module is pure and imports nothing but the seats leaf (engine/seats.js,
// which itself imports nothing), so both `services/` and `engine/` can depend
// on it without cycling. The seats leaf is what makes the turn clock below
// positional (the four-seat series, step 2A).

import { seatsOf, isEliminated } from './seats';

/** Every step of a turn, in order. */
export const STEPS = [
  'untap',
  'upkeep',
  'draw',
  'main1',
  'beginCombat',
  'declareAttackers',
  'declareBlockers',
  'combatDamage',
  'endCombat',
  'main2',
  'end'
];

export const COMBAT_STEPS = [
  'beginCombat',
  'declareAttackers',
  'declareBlockers',
  'combatDamage',
  'endCombat'
];

/**
 * The pre-0.4.0 name for the whole of combat.
 *
 * Undo snapshots, every fixture written before today, and any state a player
 * has in flight all carry `currentPhase: 'combat'`. It stays a first-class
 * input forever — the same reasoning as architecture rule 10 (match BOTH
 * oracle templatings): old state does not rewrite itself. It maps to
 * `declareAttackers` because that is where the old single phase put its UI.
 */
export const LEGACY_COMBAT = 'combat';

/** Legacy `combat` → `declareAttackers`; everything else passes through. */
export const normalizeStep = (step) =>
  step === LEGACY_COMBAT ? 'declareAttackers' : step;

export const isCombatStep = (step) =>
  step === LEGACY_COMBAT || COMBAT_STEPS.includes(step);

export const isMainPhase = (step) => step === 'main1' || step === 'main2';

/**
 * Steps in which a player receives priority (CR 117.5). Untap is the only one
 * that grants none — there is no cleanup step, deliberately.
 *
 * This lives here rather than in engine/priority.js so that gameEngine can ask
 * the question without pulling in the ability compiler, and so the rule has
 * exactly one definition. engine/priority.js re-exports it.
 */
export const stepGrantsPriority = (step) => normalizeStep(step) !== 'untap';

/**
 * 0.7.15 ZK / CR 508.1 — attackers are declared by the ACTIVE player, in the
 * DECLARE ATTACKERS step, and nowhere else.
 *
 * There was no such answer anywhere in the app. `CardWidget` renders the attack
 * button off the type line with no phase input at all, and `handleDeclareAttacker`
 * gated only on `canDeclareAttacker`, which asks about the CREATURE — type,
 * tapped, sickness, defender — and never about the STEP. So an attack declared
 * in MAIN 1 was accepted: it tapped the creature and fired the `attack` event,
 * and `progressPhase`'s beginCombat reset then threw the declaration away
 * WITHOUT untapping (its sibling `handleClearAttackers` does untap). The
 * creature was stranded tapped for the rest of the turn.
 *
 * Reported live as a crew bug — "I crewed The Indomitable, then in attack phase
 * I was asked to crew again with Eggman not a choice since he was tapped".
 * Crew was innocent and persists correctly; the Vehicle was tapped by an
 * attack declared a step early, so the refusal left the crew bolt as the only
 * affordance on the card. The user's own earlier log has the same misclick
 * survived — debug-2026-08-28T03-46-56, entry 848: «Combat: PLAYER declares
 * attacking "Belisarius Cawl"» while the phase reads main1. That time they
 * cancelled, and cancelling untaps.
 *
 * Here rather than in a component so the card button, the declare-all button
 * and the AI validator cannot drift into three answers.
 */
export const canDeclareAttackersIn = (state, side) =>
  normalizeStep(state?.currentPhase) === 'declareAttackers' &&
  state?.activePlayer === side &&
  // 2A / CR 800.4: a seat that left the game mid-turn stays named as
  // `activePlayer` (the positional stamps depend on it) but owes no
  // turn-based action and declares nothing.
  !isEliminated(state, side);

/**
 * 0.7.20 ZC / CR 508.1 — is `side`'s declaration of attackers still owed?
 *
 * The declare attackers step opens with a turn-based action, and nobody
 * receives priority until it has happened. `attackersDeclared` is stamped by
 * engine/attackers.js when the declaration is made (with attackers or with
 * none) and cleared by `progressPhase` on entering the next combat. While
 * this answers true the active player's casts and activations are refused
 * (engine/attackers.js DECLARE_FIRST_RULE) and the priority loop holds the
 * window as a turn-based one (engine/stops.js).
 */
export const declarationPending = (state, side) =>
  canDeclareAttackersIn(state, side) && !state?.attackersDeclared;

/**
 * Whether a step can tick past on its own, because nobody has a decision to
 * make in it.
 *
 * `beginCombat` and `endCombat` never do — they exist to hold a priority
 * window (0.4.0 W2) and nothing else. `declareBlockers` and `combatDamage`
 * only mean anything while something is attacking; in an empty combat they
 * are pure ceremony.
 *
 * That last clause is load-bearing and was found by driving a real game, not
 * by the test suite. On the AI's turn the only combat step the AI acts in is
 * `declareAttackers` — so with no attackers declared, `declareBlockers` had
 * nobody to advance it and **the AI's turn hung there forever**. A step with
 * no decision in it and no human watching must move by itself.
 */
export const isAutoAdvanceStep = (step, { hasAttackers = false } = {}) => {
  const s = normalizeStep(step);
  if (s === 'beginCombat' || s === 'endCombat') return true;
  if (s === 'declareBlockers' || s === 'combatDamage') return !hasAttackers;
  return false;
};

/** Position in STEPS, accepting the legacy name. -1 if unknown. */
export const stepIndex = (step) => STEPS.indexOf(normalizeStep(step));

/** The next step, or null at `end` (where the turn wraps to the next player). */
export const nextStep = (step) => {
  const i = stepIndex(step);
  if (i < 0) return null;
  return i + 1 < STEPS.length ? STEPS[i + 1] : null;
};

/** True when `to` comes strictly after `from`. Unknown steps are never after. */
export const isAfter = (to, from) => {
  const a = stepIndex(to);
  const b = stepIndex(from);
  return a >= 0 && b >= 0 && a > b;
};

export const STEP_LABEL = {
  untap: 'Untap',
  upkeep: 'Upkeep',
  draw: 'Draw',
  main1: 'Main 1',
  beginCombat: 'Begin Combat',
  declareAttackers: 'Declare Attackers',
  declareBlockers: 'Declare Blockers',
  combatDamage: 'Combat Damage',
  endCombat: 'End of Combat',
  main2: 'Main 2',
  end: 'End'
};

export const labelOf = (step) => STEP_LABEL[normalizeStep(step)] || String(step ?? '');

/**
 * The phase ribbon shows SEVEN chips, not eleven. Combat is one chip that
 * names whichever sub-step is current — which is how Arena presents it, and
 * eleven chips in a ribbon is noise rather than information.
 */
export const RIBBON_GROUPS = [
  { key: 'untap', label: 'Untap', steps: ['untap'] },
  { key: 'upkeep', label: 'Upkeep', steps: ['upkeep'] },
  { key: 'draw', label: 'Draw', steps: ['draw'] },
  { key: 'main1', label: 'Main 1', steps: ['main1'] },
  { key: 'combat', label: 'Combat', steps: COMBAT_STEPS },
  { key: 'main2', label: 'Main 2', steps: ['main2'] },
  { key: 'end', label: 'End', steps: ['end'] }
];

/** Which ribbon chip a step belongs under. */
export const groupOf = (step) => {
  const s = normalizeStep(step);
  const group = RIBBON_GROUPS.find(g => g.steps.includes(s));
  return group ? group.key : null;
};

/** The step a ribbon chip jumps to — the first step in that group. */
export const firstStepOfGroup = (groupKey) => {
  const group = RIBBON_GROUPS.find(g => g.key === groupKey);
  return group ? group.steps[0] : null;
};

/**
 * The trigger-bus event a step owes on the way OUT, or null (0.4.4 A1).
 *
 * Stated here rather than as two string comparisons inside the component,
 * because getting this list wrong is invisible: a step that owes an event and
 * is not asked simply produces a game where those triggers never happen.
 *
 * Reported live as "my Cemetery Tampering did not do my upkeep trigger". There
 * were two paths out of the upkeep step, only one of which fired anything —
 * the passive-phase automation did, on an 800ms timer, and the priority loop's
 * ADVANCE_STEP called progressPhase directly and did not. Whichever won the
 * race decided whether the trigger existed. The `end` step was worse: its
 * triggers were only ever fired on the branch that handles the AI's turn, so a
 * player's own end-step trigger never fired at all.
 */
export const phaseTriggerEventFor = (step) => {
  const s = normalizeStep(step);
  if (s === 'upkeep') return 'upkeep';
  // 0.8.0 S7 — "At the beginning of your draw step" (Mana Vault). The draw
  // itself is turn-based and happens first; the trigger goes on the stack
  // after it, in the same step (CR 504.1–504.2).
  if (s === 'draw') return 'drawStep';
  // 0.8.3 S15 — "At the beginning of combat on your turn" (Helm of the Host,
  // Innkeeper's Talent, Loyal Apprentice).
  if (s === 'beginCombat') return 'beginCombat';
  if (s === 'end') return 'endStep';
  return null;
};

// ---------------------------------------------------------------------------
// 0.6.2 G1 — turn windows for impulse exile.
//
// "Until end of turn" and "until the end of your NEXT turn" are the two
// durations the impulse-exile shape uses (Prosper, Light Up the Stage, Ignite
// the Future). Expressing them needs an ordering over turns, and
// `state.turnNumber` is NOT one: it counts ROUNDS. It increments only when the
// turn wraps past the first seat in turn order (`gameEngine.progressPhase`),
// so the player's turn 3 and the AI's turn 3 share a number and cannot be
// compared.
//
// These live here because the turn structure has exactly one definition, and
// because this module imports only the seats leaf — `services/gameEngine`
// (which expires the windows) and `engine/abilities` (which reads them) can
// both depend on it.
//
// THE CLOCK IS POSITIONAL (the four-seat series, step 2A; PROJECT_STATE rule
// "turn-scoped stamps are positional"). Every stamp derived from it —
// `expiresAfterTurn`, `endStepKeyOf`, `abilityTriggers.turnKeyOf`, the
// once-per-turn latches — is a count of turns from the start of the game,
// never `${turnNumber}:${side}`. Two properties follow:
//
//   - it is unaffected by eliminations: a departed seat's would-be turns are
//     simply skipped ordinals, so a duration keyed to "the end of your next
//     turn" keeps the ordinal that turn has, whoever sits between; and
//     `activePlayer` keeps naming a seat that left mid-turn until the wrap,
//     so nothing stamped in that turn moves;
//   - it is seat-invariant under the transposition (engine/mirror.js) when
//     the state carries its seating: `turnOrder` and `activePlayer` are
//     swapped together, so the active seat's index — and the ordinal — read
//     the same from every chair. (A two-seat state with no `turnOrder` reads
//     the default seating, which the mirror cannot rotate; its view is one
//     ordinal ahead, as `turnOrdinal` has always been in the mirror.)
// ---------------------------------------------------------------------------

/**
 * A monotonically increasing ordinal for the turn in progress:
 * `round * N + index of the active seat in turn order`, with N the number of
 * seats at the table (eliminated seats included — they keep their index).
 *
 * At two seats this is exactly the old `n*2 + (ai ? 1 : 0)`: (1,player)=2,
 * (1,ai)=3, (2,player)=4. At four: (1,player)=4, (1,ai)=5, (1,ai2)=6,
 * (1,ai3)=7, (2,player)=8. An active player that is not a seat reads index 0.
 */
export const turnOrdinal = (state) => {
  const round = Math.max(1, parseInt(state?.turnNumber, 10) || 1);
  const seats = seatsOf(state);
  return round * seats.length + Math.max(0, seats.indexOf(state?.activePlayer));
};

/**
 * 0.8.4 S16 — the end step IN PROGRESS, as a key a delayed trigger can name,
 * or null outside the end step.
 *
 * "Sacrifice it at the beginning of the NEXT end step" (The Fire Crystal)
 * means the end step of the turn in progress — unless the ability resolved
 * DURING an end step, whose beginning has already passed: then it is the
 * following turn's. So the stamp records the end step it was written in, and
 * the sweep skips a permanent whose stamp names the step being begun.
 *
 * The key is `${turnOrdinal}:${endStepOrdinal}` (2A) — positional, unique per
 * end step in a pod, and seat-invariant under the transposition for the
 * reason the clock's header gives. It used to be `${turnNumber}:${ordinal}:
 * own|opp`, which was seat-invariant at two seats but COLLIDES at four: two
 * opponents' end steps in the same round both read `4:1:opp` from a third
 * seat's chair, so a token minted during the first would have survived the
 * second. The `owner` argument is kept for the callers (mutations.js passes
 * the card's owner) and IGNORED: the position of the active seat, not its
 * relation to an owner, is what names the step. `endStepOrdinal` re-keys an
 * additional end step (Y'shtola Rhul), which IS the next end step after the
 * first. A stamp in the old format (a mid-turn 0.8.x save) never equals a
 * new key, so the sweep reads it as "not this step" and takes the permanent
 * at the next end step — one turn of one unreleased feature.
 */
// eslint-disable-next-line no-unused-vars
export const endStepKeyOf = (state, owner) => {
  if (normalizeStep(state?.currentPhase) !== 'end') return null;
  return `${turnOrdinal(state)}:${state?.endStepOrdinal || 1}`;
};

/**
 * The last turn ordinal on which a window granted NOW is still open.
 *
 * `endOfTurn` closes at the end of the turn in progress, whoever is taking it.
 * `endOfNextTurn` closes at the end of the CONTROLLER's next turn — a full
 * round out (N turns) when they are the active player, else the forward
 * distance in turn order from the active seat to the controller. At two
 * seats that is `+2 / +1`. Exact under elimination: the ordinal of "the
 * controller's next turn" does not move when a seat between them leaves,
 * because departed seats keep their index (see `turnOrdinal`).
 */
export const windowExpiry = (state, controller, duration) => {
  const now = turnOrdinal(state);
  if (duration !== 'endOfNextTurn') return now;
  const seats = seatsOf(state);
  const n = seats.length;
  if (state?.activePlayer === controller) return now + n;
  const active = seats.indexOf(state?.activePlayer);
  const idx = seats.indexOf(controller);
  const distance = active >= 0 && idx >= 0 ? (idx - active + n) % n : 1;
  return now + distance;
};

/**
 * Has a cast permission's window closed?
 *
 * A permission with no `expiresAfterTurn` never lapses — that is the 0.6.0
 * E12a shape (Villainous Wealth grants the permission for as long as the card
 * stays exiled), and it must stay unbounded rather than being read as
 * "expired at turn undefined".
 */
export const permissionLapsed = (permission, state) => {
  const until = permission?.expiresAfterTurn;
  if (!Number.isFinite(until)) return false;
  return turnOrdinal(state) > until;
};
