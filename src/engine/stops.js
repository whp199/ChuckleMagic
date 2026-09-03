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

import { normalizeStep } from './phases';
import { canRespond, respondableOptions } from './priority';
import { getExtraLandAllowance } from '../services/triggers';
import { ghostHandEntries } from './abilities';
import { viableAttackers, proposedAttackers, attackersAimedAt } from './attackers';
import { isEliminated, seatIsAi } from './seats';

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
  if (!isActive && step === 'declareBlockers') return attackersAimedAt(state, side).length > 0;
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
  /** Stop whenever an object you do not control is on the stack. */
  opponentSpell: true
};

/** Fills in anything a stored settings blob is missing. */
export const normalizeStops = (settings) => ({
  ...DEFAULT_STOPS,
  ...(settings || {}),
  steps: { ...DEFAULT_STOPS.steps, ...(settings?.steps || {}) }
});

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
      return stops.opponentSpell
        ? { stop: true, reason: 'an opponent object is on the stack' }
        : { stop: false, reason: 'opponent-spell stops are off' };
    }
    // Your own spell, and you did not hold priority for it. Arena passes
    // here, and so do we: you already had your chance when you cast it.
    return { stop: false, reason: 'your own object is on the stack' };
  }

  // Empty stack — this is a step stop.
  //
  // On the OPPONENT'S turn an empty-stack stop means almost nothing: there is
  // nothing on the stack to respond to, so the only plays available are
  // proactive ones. The one window players actually want is their opponent's
  // end step, so that is the only one honoured; everything else auto-passes.
  //
  // This shipped broken and deadlocked a real game. The defaults switch on
  // main1/main2 — meaning YOUR main phases — but this branch never checked
  // whose turn it was, so holding any instant during the AI's main phase
  // stopped the game there. On the opponent's turn the "Next Step" button is
  // disabled and the "Pass Priority" button only renders with a non-empty
  // stack, so the player held priority with no way to pass it. Practice-Mode
  // decks never had anything castable on the AI's turn, so canRespond was
  // false and the stop was never reached in testing.
  if (state.activePlayer !== side && step !== 'end') {
    return { stop: false, reason: `${step} on the opponent's turn — nothing to respond to` };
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
 * blockers, defending: always (the attackers are the reason the window
 * exists). Read by `shouldStop` so a turn is never auto-passed away from a
 * player who had a play.
 */
export const turnActionAvailable = (state, side) => {
  const step = normalizeStep(state?.currentPhase);
  const isActive = state?.activePlayer === side;
  if (isActive && (step === 'main1' || step === 'main2')) {
    const fieldKey = side === 'player' ? 'playerBattlefield' : 'aiBattlefield';
    const handKey = side === 'player' ? 'playerHand' : 'aiHand';
    const isLand = (c) => /\bland\b/i.test(String(c?.typeLine || ''));
    const drops = 1 + getExtraLandAllowance(state[fieldKey] || []) + (state.extraLandDrops?.[side] || 0);
    const played = state.landsPlayedThisTurn || (state.hasPlayedLandThisTurn ? 1 : 0);
    if (played < drops &&
        ((state[handKey] || []).some(isLand) || ghostHandEntries(state, side).some(e => isLand(e.card)))) {
      return 'a land to play';
    }
    const { spells, abilities } = respondableOptions(state, side, { firstOnly: true, anySpeed: true });
    if (spells.length > 0) return 'a spell you can cast';
    if (abilities.length > 0) return 'an ability you can activate';
    return null;
  }
  if (isActive && step === 'declareAttackers') {
    return (viableAttackers(state, side).length > 0 || proposedAttackers(state, side).length > 0)
      ? 'creatures that can attack' : null;
  }
  if (!isActive && step === 'declareBlockers') return 'blockers to declare';
  return null;
};
