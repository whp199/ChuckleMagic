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
// which itself imports nothing) and the two-player opening's, so both `services/` and `engine/` can depend
// on it without cycling. The seats leaf is what makes the turn clock below
// positional (the four-seat series, step 2A).

import { seatsOf, isEliminated } from './seats';
import { skipsOpeningDraw } from './twoPlayerOpening';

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

/** The beginning phase's steps (CR 501.1). */
export const BEGINNING_STEPS = ['untap', 'upkeep', 'draw'];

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
 * that grants none. Cleanup is retained as a visible step only when a
 * choice, state-based action or triggered ability interrupts it.
 *
 * This lives here rather than in engine/priority.js so that gameEngine can ask
 * the question without pulling in the ability compiler, and so the rule has
 * exactly one definition. engine/priority.js re-exports it.
 */
export const stepGrantsPriority = (step) => normalizeStep(step) !== 'untap';

/**
 * 0.51.0 — the steps a stop can be set on: every step that grants priority,
 * which is all of them but untap. One list for the engine's two stop rows
 * (engine/stops.js `steps` / `opponentSteps`), the ribbon's stop chips, the
 * settings panel and the tests, so the four can never offer different steps.
 */
export const STOP_STEPS = Object.freeze(STEPS.filter(s => stepGrantsPriority(s)));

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
export const stepIndex = (step) => step==='cleanup'?STEPS.length:STEPS.indexOf(normalizeStep(step));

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
  cleanup: 'Cleanup',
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
  if(step==='cleanup')return 'end';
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
  if (s === 'main1') return 'firstMain';
  // EDHREC cluster 290 — and the postcombat main phase (Frontier Siege).
  if (s === 'main2') return 'secondMain';
  // 0.8.0 S7 — "At the beginning of your draw step" (Mana Vault). The draw
  // itself is turn-based and happens first; the trigger goes on the stack
  // after it, in the same step (CR 504.1–504.2).
  if (s === 'draw') return 'drawStep';
  // 0.8.3 S15 — "At the beginning of combat on your turn" (Helm of the Host,
  // Innkeeper's Talent, Loyal Apprentice).
  if (s === 'beginCombat') return 'beginCombat';
  // EDHREC cluster 131 — "at end of combat" (the Ring's blocker sacrifice).
  if (s === 'endCombat') return 'endCombat';
  if (s === 'end') return 'endStep';
  return null;
};

export const phaseTriggerKey = state =>
  `${state?.turnNumber}:${state?.activePlayer}:${normalizeStep(state?.currentPhase)}${extraTurnTag(state)}${
    normalizeStep(state?.currentPhase) === 'end' && (state?.endStepOrdinal || 1) > 1 ? `:${state.endStepOrdinal}` : ''}${
    // EDHREC cluster 61 — an additional combat phase (and the main phase that
    // follows it) is a new step: its beginning-of-combat triggers fire again.
    (COMBAT_STEPS.includes(normalizeStep(state?.currentPhase)) || normalizeStep(state?.currentPhase) === 'main2') && (state?.combatOrdinal || 1) > 1 ? `:c${state.combatOrdinal}` : ''}${
    // EDHREC cluster 542 — and so is a step of an additional beginning phase,
    // or an additional upkeep step: its "at the beginning of" triggers fire again.
    additionalStepTag(state)}`;

// ---------------------------------------------------------------------------
// EDHREC cluster 542 — additional beginning phases and upkeep steps (CR 500.8,
// 500.9): "there is an additional beginning phase after this phase" (Sphinx
// of the Second Sun, Shadow of the Second Sun) and "that player gets an
// additional upkeep step after this step" (Paradox Haze). A grant
// (`state.extraPhases`, the ADD_PHASE applier) names the phase GROUP or the
// step it follows, exactly as an additional combat's does; as that group
// ends, `progressPhase` lays its steps at the head of the turn's queue of
// steps (`phaseQueue`), the most recently created first.
//
// `beginningOrdinal` counts the turn's beginning phases and `upkeepOrdinal`
// its upkeep steps, from 2 — both are absent in a turn that has had one of
// each, so an ordinary turn's state and keys read exactly as they did.
// ---------------------------------------------------------------------------
/** '' in a step the turn has had once; `:b<n>` in an additional beginning phase's steps, `:u<n>` in an upkeep step after the first. */
export const additionalStepTag = (state) => {
  const step = normalizeStep(state?.currentPhase);
  if (!BEGINNING_STEPS.includes(step)) return '';
  return `${(state?.beginningOrdinal || 1) > 1 ? `:b${state.beginningOrdinal}` : ''}${step === 'upkeep' && (state?.upkeepOrdinal || 1) > 1 ? `:u${state.upkeepOrdinal}` : ''}`;
};

/** Is this upkeep the first of its turn ("first upkeep each turn")? */
export const isFirstUpkeep = (state) => (state?.upkeepOrdinal || 1) === 1;

/**
 * The additional phase or step in progress, for the ribbon: 'beginning' in a
 * step of an additional beginning phase, 'upkeep' in an additional upkeep
 * step of the turn's own beginning phase, else null.
 */
export const additionalPhaseOf = (state) => {
  const step = normalizeStep(state?.currentPhase);
  if (!BEGINNING_STEPS.includes(step)) return null;
  if ((state?.beginningOrdinal || 1) > 1) return 'beginning';
  return step === 'upkeep' && (state?.upkeepOrdinal || 1) > 1 ? 'upkeep' : null;
};

/**
 * The grants taken as the step `leavingStep` ends, and the queue of steps the
 * turn holds once they are laid out:
 * `{ phaseQueue, extraCombats, extraPhases, combat, phases }`.
 *
 * EDHREC cluster 61 — an additional combat's grant names the phase GROUP it
 * follows; the first one waiting after the group that is ending is taken,
 * its combat (or combats, cluster 301) and its additional main phase laid
 * ahead of whatever the turn still owed. Cluster 542 — every additional
 * beginning phase and upkeep step waiting after that group (or after the
 * upkeep step) is taken with it, the most recently created first (CR 500.8):
 * a grant that found the combat's already waiting was created after it and
 * comes before it, the others behind. "end" stays the queue's last entry.
 */
export const takePhaseGrants = (state, leavingStep) => {
  const leaving = normalizeStep(leavingStep === 'cleanup' ? 'end' : leavingStep);
  const group = leaving === 'main1' ? 'main1' : leaving === 'endCombat' ? 'combat' : leaving === 'main2' ? 'main2' : leaving === 'upkeep' ? 'upkeep' : null;
  let phaseQueue = [...(state?.phaseQueue || [])];
  const extraCombats = [...(state?.extraCombats || [])];
  const waiting = state?.extraPhases || [];
  const combatIndex = group ? extraCombats.findIndex(g => g.after === group) : -1;
  const combat = combatIndex >= 0 ? extraCombats.splice(combatIndex, 1)[0] : null;
  const phases = group ? waiting.filter(g => g.after === group) : [];
  if (combat || phases.length) {
    const owed = phaseQueue.length ? phaseQueue : STEPS.slice(stepIndex(leaving) + 1);
    const stepsOf = g => g.phase === 'upkeep' ? ['upkeep'] : BEGINNING_STEPS;
    // EDHREC cluster 301 — Full Throttle's two combats, back to back.
    const combatSteps = combat ? [...Array.from({ length: combat.count || 1 }, () => COMBAT_STEPS).flat(), ...(combat.main ? ['main2'] : [])] : [];
    const newer = phases.filter(g => combat && g.olderCombats > 0).reverse();
    const older = phases.filter(g => !(combat && g.olderCombats > 0)).reverse();
    phaseQueue = [...newer.flatMap(stepsOf), ...combatSteps, ...older.flatMap(stepsOf), ...owed];
  }
  return { phaseQueue, extraCombats, extraPhases: phases.length ? waiting.filter(g => !phases.includes(g)) : waiting, combat, phases };
};

/**
 * The steps the turn still holds after the one in progress, in order — the
 * printed turn, with every additional phase and step already granted where
 * `progressPhase` will take it. What the ribbon offers and a jump walks.
 */
export const stepsAhead = (state) => {
  const out = [];
  let step = normalizeStep(state?.currentPhase === 'cleanup' ? 'end' : state?.currentPhase);
  if (stepIndex(step) < 0) return out;
  let rest = { phaseQueue: state?.phaseQueue, extraCombats: state?.extraCombats, extraPhases: state?.extraPhases };
  let openingDraw = skipsOpeningDraw(state);
  while (out.length < 128) {
    rest = takePhaseGrants(rest, step);
    const next = rest.phaseQueue.length ? rest.phaseQueue[0] : nextStep(step);
    if (!next) break;
    rest = { ...rest, phaseQueue: rest.phaseQueue.slice(1) };
    // 0.101.0 — the draw step a two-player game's first turn does not have:
    // counted here, a click on "Main 1" from the upkeep walked past it.
    if (next === 'draw' && openingDraw) { openingDraw = false; step = next; continue; }
    out.push(next);
    step = next;
  }
  return out;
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
// THE CLOCK IS POSITIONAL (the four-seat series, step 2A — the series' rule
// "turn-scoped stamps are positional"; it reaches PROJECT_STATE §4 with the
// release). `turnOrdinal` is `round * N + the active seat's index in turn
// order`, and every stamp derived from it — `expiresAfterTurn`, the
// once-per-turn latches, `endStepKeyOf` and `abilityTriggers.turnKeyOf` in a
// state that carries its seating — is a count of turns from the start of the
// game, never `${turnNumber}:${side}`. Two properties follow:
//
//   - it is unaffected by eliminations: a departed seat's would-be turns are
//     simply skipped ordinals, so a duration keyed to "the end of your next
//     turn" keeps the ordinal that turn has, whoever sits between; and
//     `activePlayer` keeps naming a seat that left mid-turn until the wrap,
//     so nothing stamped in that turn moves;
//   - it is seat-invariant under the transposition (engine/mirror.js) WHEN
//     THE STATE CARRIES ITS SEATING: `turnOrder` and `activePlayer` are
//     swapped together, so the active seat's index — and the ordinal — read
//     the same from every chair.
//
// THE SEATLESS STATE. A state with no `turnOrder` — every two-seat game
// `initializeGame` writes, every 0.8.x save, every two-section scenario and
// fixture — reads the default seating, which the mirror cannot rotate: its
// view (the AI-in-the-human-seat harness, `mirrorState`) swaps `activePlayer`
// but not the index it is looked up at, so the view is one ordinal ahead, as
// `turnOrdinal` and `windowExpiry` have always been in the mirror. A stamp
// keyed on the bare ordinal would therefore drift by one between the two
// chairs of a two-seat game — a token minted in the mirrored chair's end
// step would survive one extra end step. So the two STRING stamps take the
// positional key only when `hasSeating(state)` and keep their pre-series
// spelling otherwise (`endStepKeyOf`: `${turnNumber}:${ordinal}:own|opp`,
// relative to the owner and so invariant under the swap; `turnKeyOf`:
// `${turnNumber}:${activePlayer}`). The two-seat game is byte-identical to
// the tree before this step, the harness keeps the invariance it had, and
// every pod — a state with `turnOrder` — gets the positional key it needs.
// The fix that makes the seatless state positional too is the state carrying
// its seating (or the mirror materialising the default order before it
// swaps, which is mirror.js's decision, not this module's).
// ---------------------------------------------------------------------------

/**
 * Does the state carry its seating? The predicate `seatsOf` reads — a usable
 * `turnOrder` — so a state either names its seats or is the two-seat game
 * with the default order, and the two string stamps branch on exactly that.
 */
export const hasSeating = (state) => Array.isArray(state?.turnOrder) && state.turnOrder.length >= 2;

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
  // EDHREC cluster 122 — an extra turn sits inside the slot of the normal
  // turn it follows (see "Extra turns" below).
  const extra = extraTurnOf(state);
  if (extra) return extra.slot + extra.index * EXTRA_TURN_STEP;
  return positionalOrdinal(state);
};

// The ordinal the seating alone gives (round, active seat) — every normal turn's.
const positionalOrdinal = (state) => {
  const round = Math.max(1, parseInt(state?.turnNumber, 10) || 1);
  const seats = seatsOf(state);
  return round * seats.length + Math.max(0, seats.indexOf(state?.activePlayer));
};

// ---------------------------------------------------------------------------
// EDHREC cluster 122 — extra turns (CR 500.7).
//
// "Take an extra turn after this one." An extra turn is added directly after
// the turn in progress, and when several are waiting the one created most
// recently is taken first. The waiting turns are `state.extraTurns`, its head
// the next to begin; the turn in progress, when it is one, is
// `state.currentExtraTurn`:
//
//   { id, seat, by, source, slot, slotSeat, index, loseAtEndStep?, skipUntap? }
//
// `slot` is the ordinal of the NORMAL turn the chain of extra turns follows
// and `slotSeat` that turn's seat — the turn order resumes after it once the
// chain drains, whoever took the extra turns. `index` counts the chain from 1.
//
// THE CLOCK. An extra turn keeps its slot's positional ordinal and adds
// `index / 4096` — an exact binary fraction, so the ordinal is strictly after
// the slot's turn and every earlier turn of the chain, strictly before the
// next normal turn, and equal only to itself. Normal turns keep the ordinals
// the seating gives them, so a duration computed before an extra turn
// existed still names the turn it named: "until the end of your next turn",
// granted before an opponent's extra turn, still closes after your own next
// turn. One such duration an extra turn of YOURS interrupts ("your next
// turn" is now the extra one) ends at that turn's start where its record
// carries the seat (the next-turn grants, goad — swept by the turn wrap);
// otherwise it runs on to your next normal turn: generous, never stingy.
//
// The per-turn STRING keys spelled from (round, active seat) — the step
// trigger latch, the seatless end-step and once-per-turn keys — append
// `extraTurnTag`, which is empty in a normal turn, so a two-seat save reads
// exactly as it did.
// ---------------------------------------------------------------------------
export const EXTRA_TURN_STEP = 1 / 4096;
/** At most this many turns in one chain (the fraction must stay below 1). */
export const MAX_EXTRA_TURN_CHAIN = 4095;

/** The extra turn in progress, or null. */
export const extraTurnOf = (state) => {
  const x = state?.currentExtraTurn;
  return x && Number.isFinite(x.slot) && Number.isFinite(x.index) ? x : null;
};

/** '' in a normal turn; `:x<slot>.<index>` in an extra turn. */
export const extraTurnTag = (state) => {
  const x = extraTurnOf(state);
  return x ? `:x${x.slot}.${x.index}` : '';
};

/**
 * The turn that begins when the turn in progress ends:
 * `{ activePlayer, turnNumber, currentExtraTurn, extraTurns, skipped }`.
 *
 * The head of the queue, when there is one — keeping the round and the slot
 * of the chain it joins — else the next live seat after the chain's slot seat
 * (the active seat, in a normal turn), the round ticking when that wraps past
 * the first seat. `skip(record)` answers whether a waiting extra turn is
 * skipped instead of begun (Trouble in Pairs, a departed seat); the skipped
 * records come back in `skipped`, in the order they were passed over.
 * `departed` names the seats that left the game and whose turn would have
 * begun on the way to this one: what lasts "until your next turn" ends there
 * for them (CR 800.4k; `turnBeginsFor`).
 */
export const nextTurnOf = (state, skip = () => false) => {
  const seats = seatsOf(state);
  const current = extraTurnOf(state);
  const slotSeat = current ? current.slotSeat : state?.activePlayer;
  const slot = current ? current.slot : positionalOrdinal(state);
  const queue = [...(state?.extraTurns || [])];
  const skipped = [];
  // EDHREC cluster 153 — "you skip your next two turns" (Eater of Days): a
  // seat's pending skips (`turnSkips`) are spent on the turns it would begin,
  // an extra turn included; `turnsSkipped` names them, `turnSkips` is what
  // remains once this turn begins.
  const turnSkips = { ...(state?.turnSkips || {}) };
  const turnsSkipped = [];
  const spend = (seat, extra = false) => {
    if (!((Number(turnSkips[seat]) || 0) > 0)) return false;
    turnSkips[seat] -= 1;
    if (!turnSkips[seat]) delete turnSkips[seat];
    turnsSkipped.push({ seat, extra });
    return true;
  };
  while (queue.length) {
    const head = queue.shift();
    const index = (current ? current.index : 0) + 1;
    if (isEliminated(state, head.seat) || !seats.includes(head.seat) || index > MAX_EXTRA_TURN_CHAIN || skip(head)) { skipped.push(head); continue; }
    if (spend(head.seat, true)) continue;
    return { activePlayer: head.seat, turnNumber: state.turnNumber, extraTurns: queue, skipped, turnSkips, turnsSkipped,
      currentExtraTurn: { ...head, slot, slotSeat, index }, departed: [] };
  }
  const departed = [];
  let activePlayer = slotSeat;
  const n = seats.length;
  const from = seats.indexOf(slotSeat);
  for (let k = 1; k <= n; k += 1) {
    const candidate = seats[(Math.max(0, from) + k) % n];
    if (candidate !== slotSeat && isEliminated(state, candidate)) departed.push(candidate);
    else if (candidate !== slotSeat) {
      if (spend(candidate)) continue;
      activePlayer = candidate; break;
    }
  }
  const tick = seats.indexOf(activePlayer) <= Math.max(0, from);
  return { activePlayer, turnNumber: (state?.turnNumber || 0) + (tick ? 1 : 0), extraTurns: [], skipped, turnSkips, turnsSkipped, currentExtraTurn: null, departed };
};

/** Does `seat`'s next turn begin with `upcoming` (from `nextTurnOf`), or would it have, had `seat` not left the game (CR 800.4k)? */
export const turnBeginsFor = (upcoming, seat) => upcoming.activePlayer === seat || (upcoming.departed || []).includes(seat);

/**
 * Which of its own turns `seat`, whose turn it is, is on: "your first,
 * second, or third turn of the game" (Starting Town). The round gives it,
 * except that an extra turn adds one to the seat that took it and a skipped
 * turn takes one from the seat that lost it. `turnCountShift` holds that
 * difference, and only for the seats that have one.
 *
 * An extra turn taken before the seat's normal turn of the round is counted
 * by the shift while the round still counts that normal turn as taken: one
 * too many until the round reaches it.
 */
export const seatTurnNumber = (state, seat) => {
  const seats = seatsOf(state);
  const extra = extraTurnOf(state);
  const early = !!extra && state.activePlayer === seat && seats.indexOf(seat) > seats.indexOf(extra.slotSeat);
  return (Number(state?.turnNumber) || 0) + (Number(state?.turnCountShift?.[seat]) || 0) - (early ? 1 : 0);
};

/** The shifts once the turn `next` (from `nextTurnOf`) begins, or undefined when no seat has one. */
export const turnCountShiftAfter = (state, next) => {
  const shift = { ...(state?.turnCountShift || {}) };
  const add = (seat, n) => { shift[seat] = (Number(shift[seat]) || 0) + n; if (!shift[seat]) delete shift[seat]; };
  if (next.currentExtraTurn) add(next.activePlayer, 1);
  (next.turnsSkipped || []).forEach(({ seat, extra }) => { if (!extra) add(seat, -1); });
  return Object.keys(shift).length ? shift : undefined;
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
 * Two spellings, one rule (the clock's header):
 *
 *   - a state that carries its seating (`hasSeating` — every pod, and a
 *     two-seat game led by the `ai` seat) is keyed `${turnOrdinal}:
 *     ${endStepOrdinal}` (2A): positional, unique per end step in a pod, and
 *     seat-invariant under the transposition because `turnOrder` and
 *     `activePlayer` are swapped together. The `owner` argument is IGNORED
 *     here: the position of the active seat, not its relation to an owner,
 *     names the step;
 *   - a seatless state — every two-seat game `initializeGame` writes, every
 *     0.8.x save and two-section scenario — keeps the 0.8.4 key
 *     `${turnNumber}:${endStepOrdinal}:own|opp`: `turnNumber` is shared by
 *     the two turns of one round, so the side must be part of it, and "is
 *     the active player this permanent's owner?" is what the mirror keeps
 *     (it swaps `activePlayer` and every `owner` together) while a bare side
 *     name — or the bare ordinal, which the mirror cannot rotate without a
 *     `turnOrder` — would not. Byte-identical to the tree before this step.
 *
 * The relative key is what COLLIDES at four seats — two opponents' end steps
 * in the same round both read `4:1:opp` from a third chair, so a token minted
 * during the first would have survived the second — which is why a state
 * with a third seat never uses it. `endStepOrdinal` re-keys an additional end
 * step (Y'shtola Rhul), which IS the next end step after the first. A key is
 * only ever compared with a key written in the same state's spelling (no
 * game gains or loses its `turnOrder` mid-way), and a stamp that somehow
 * carries the other spelling never equals the current key, so the sweep
 * reads it as "not this step" and takes the permanent at the next end step.
 */
export const endStepKeyOf = (state, owner) => {
  if (normalizeStep(state?.currentPhase) !== 'end') return null;
  const ordinal = state?.endStepOrdinal || 1;
  if (hasSeating(state)) return `${turnOrdinal(state)}:${ordinal}`;
  const turn = parseInt(state?.turnNumber, 10) || 1;
  return `${turn}:${ordinal}:${state?.activePlayer === owner ? 'own' : 'opp'}${extraTurnTag(state)}`;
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
  // EDHREC cluster 295 — "until your next end step": this turn's, when it is
  // the controller's and its end step has not begun; else their next turn's
  // (the permission also carries `closesAtEndStep`).
  if (duration === 'untilNextEndStep' && state?.activePlayer === controller && !['end', 'cleanup'].includes(String(state?.currentPhase || ''))) return now;
  if (duration !== 'endOfNextTurn' && duration !== 'untilNextEndStep') return now;
  const seats = seatsOf(state);
  const n = seats.length;
  // EDHREC cluster 122 — inside an extra turn, "your next turn" is counted
  // from the chain's slot: the normal turn order resumes after its seat.
  const extra = extraTurnOf(state);
  const base = extra ? extra.slot : now;
  const anchor = extra ? extra.slotSeat : state?.activePlayer;
  if (anchor === controller) return base + n;
  const active = seats.indexOf(anchor);
  const idx = seats.indexOf(controller);
  const distance = active >= 0 && idx >= 0 ? (idx - active + n) % n : 1;
  return base + distance;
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
  const now = turnOrdinal(state);
  // EDHREC cluster 295 — "until your next end step" closes as it begins.
  if (permission.closesAtEndStep && now === until && ['end', 'cleanup'].includes(String(state?.currentPhase || ''))) return true;
  return now > until;
};
