// Getting a match going again after the program itself failed (0.101).
//
// An exception thrown while a spell resolved used to leave the spell on the
// stack for good, or replace the table with the crash screen; "Resolve
// manually…" and Resume both ran the failing code again. The answer to that
// cannot be more engine: everything here is plain data work on a state that
// is known to be good — no statics, no triggers, no state-based actions — so
// it still works when those are what is broken. The one exception is
// `skipStep`, which tries the ordinary step change first and has a
// hand-written one to fall back on.
//
// The fault rides on the state as `engineFault` (plain JSON), so the table
// that shows it is the good table, it freezes with the question open, and it
// survives anything a state survives. Who catches what, and which state is
// "good", is services/matchRecovery.js.

import { STEPS, normalizeStep, labelOf, stepGrantsPriority, extraTurnTag } from './phases';
import { seatsOf, liveSeats, zoneKey, labelFor, seatIsAi, nextSeatAfter, activeSeatForPriority, allOf } from './seats';
import { ownerOf } from './ownership';
import { restoreCastFace } from './castFaces';
import { isFaceDownObject, restoreFaceDown } from './faceDown';
import { PENDING_REQUEST_SLOTS, hasOpenRequest } from './requests';
import { openingDrawSkipLine, skipsOpeningDraw } from './twoPlayerOpening';
import { progressPhase } from '../services/gameEngine';

const withLines = (state, ...lines) => ({ ...state, logHistory: [...(state.logHistory || []), ...lines] });

/** One player's turn, as a key: the round, the seat, and which extra turn it is. */
export const turnKeyOf = (state) => `${state?.turnNumber ?? 0}${extraTurnTag(state)}/${state?.activePlayer ?? ''}`;

/** One step of one turn. */
export const stepKeyOf = (state) => `${turnKeyOf(state)}/${state?.mulliganPhase ? 'mulligan' : state?.currentPhase ?? ''}`;

const isStackOnly = (item) => !!(item?.isTrigger || item?.isAbility || item?.isCopy ||
  item?.card?.isTrigger || item?.card?.isAbility || item?.card?.isCopy);

/**
 * What everybody at the table may call this stack item. An object on the
 * stack is public — except what a face-down spell really is.
 */
export const publicItemName = (item) => (isFaceDownObject(item?.card) ? 'a face-down spell' : `"${item?.card?.name || 'an effect'}"`);

/** The part of a stack item a fault carries: its id, its public name, whether it is a card that has to go somewhere. */
export const faultItemOf = (item) => (item ? { id: item.instanceId, name: publicItemName(item), isCard: !isStackOnly(item), exiles: !!item.exileOnResolve } : null);

// The printed card again, as every other way off the stack files it. The two
// helpers are small, but they are engine code: a card is never lost to them.
const asPrinted = (card) => {
  try { return restoreFaceDown(restoreCastFace(card)); } catch { return card; }
};

/**
 * Take one item off the stack without running it. A trigger, an ability or a
 * copy ceases to exist; a card goes to its owner's graveyard, or to exile
 * when that is where it was bound (flashback). `state` itself when the item
 * is not there.
 */
export const removeStackItem = (state, itemId) => {
  const item = (state?.stack || []).find(entry => entry.instanceId === itemId);
  if (!item) return state;
  const next = { ...state, stack: state.stack.filter(entry => entry !== item) };
  if (next.pendingSplice?.item?.instanceId === itemId) delete next.pendingSplice;
  const said = `System: ${publicItemName(item)} was taken off the stack without its effect.`;
  if (isStackOnly(item) || !item.card) return withLines(next, said);
  const zone = zoneKey(ownerOf(item.card, item.controller), item.exileOnResolve ? 'Exile' : 'Graveyard');
  return withLines({ ...next, [zone]: [...(state[zone] || []), asPrinted(item.card)] }, said);
};

/** Is this state waiting for an answer from someone? */
export const hasQuestion = (state) => !!state && (hasOpenRequest(state) || !!state.isSearchingLibrary || !!state.isBrainstorming || !!state.pendingSplice?.request);

/** Close every open question unanswered. */
export const dropQuestions = (state) => {
  const next = { ...state, isSearchingLibrary: false, isBrainstorming: false };
  PENDING_REQUEST_SLOTS.forEach(({ key, list }) => { if (next[key]) next[key] = list ? [] : null; });
  delete next.pendingSplice;
  return withLines(next, 'System: The open choice was closed without an answer.');
};

// The step change by hand, for when the engine's own cannot run: the next
// step (or the next live player's untap step), an untapped board and a drawn
// card where the rules give them, attackers sent home when combat ends, and
// priority to the active player. Nothing "until end of turn" ends here and no
// card's text is read — that is what failed.
const bareAdvance = (state) => {
  const at = STEPS.indexOf(normalizeStep(state.currentPhase === 'cleanup' ? 'end' : state.currentPhase));
  const wraps = at + 1 >= STEPS.length;
  // CR 103.8a: the first turn of a two-player game has no draw step.
  const openingDraw = STEPS[at + 1] === 'draw' && skipsOpeningDraw(state);
  const step = wraps ? STEPS[0] : STEPS[at + (openingDraw ? 2 : 1)];
  const seats = seatsOf(state);
  const active = wraps ? nextSeatAfter(state, state.activePlayer) || state.activePlayer : state.activePlayer;
  const next = { ...state, currentPhase: step, activePlayer: active, phaseQueue: [], passedInSuccession: 0 };
  if (wraps || openingDraw) delete next.twoPlayerOpening; // the second player draws, however that turn ended
  if (wraps) {
    next.turnNumber = (state.turnNumber || 0) + (seats.indexOf(active) <= seats.indexOf(state.activePlayer) ? 1 : 0);
    next.hasPlayedLandThisTurn = false;
    next.landsPlayedThisTurn = 0;
    delete next.currentExtraTurn;
    const field = zoneKey(active, 'Battlefield');
    next[field] = (next[field] || []).map(card => (card.phasedOut ? card
      : { ...card, tapped: false, summoningSickness: false, loyaltyActivatedThisTurn: false }));
  }
  if (step === 'main2' || wraps) {
    seats.forEach(seat => {
      const field = zoneKey(seat, 'Battlefield');
      next[field] = (next[field] || []).map(card => {
        if (!card.attacking && !card.blocking && !card.blockedBy?.length) return card;
        const home = { ...card, attacking: false, blocking: null, blockedBy: [] };
        delete home.attackingPlayer; delete home.attackingWalkerId;
        return home;
      });
    });
  }
  if (step === 'draw') {
    const library = next[zoneKey(active, 'Library')] || [];
    if (library.length > 0) {
      next[zoneKey(active, 'Library')] = library.slice(1);
      next[zoneKey(active, 'Hand')] = [...(next[zoneKey(active, 'Hand')] || []), library[0]];
    }
  }
  next.priorityPlayer = stepGrantsPriority(step) ? activeSeatForPriority(next) : null;
  return withLines(next, ...(openingDraw ? [openingDrawSkipLine(labelFor(active))] : []), `${labelFor(active)} entering ${step.toUpperCase()} Phase.`);
};

const skipOnce = (state) => {
  if (state.mulliganPhase) {
    const kept = Object.fromEntries(liveSeats(state).map(seat => [zoneKey(seat, 'MulliganState'), 'kept']));
    return withLines({ ...state, ...kept, mulliganPhase: null, openingHandActions: null }, 'System: The rest of the opening-hand choices were skipped.');
  }
  if (hasQuestion(state)) return dropQuestions(state);
  const top = (state.stack || []).at(-1);
  if (top) return removeStackItem(state, top.instanceId);
  const said = withLines(state, `System: The rest of the ${labelOf(state.currentPhase)} step was skipped.`);
  try {
    return progressPhase(said) || bareAdvance(said);
  } catch {
    return bareAdvance(said);
  }
};

/**
 * Leave whatever the table is stuck on: the opening hands, else the open
 * question, else the top of the stack, else the step itself. `hops` repeats
 * that: when the state right after one skip is what cannot stand, the next
 * try goes one further instead of landing in the same place.
 */
export const skipStep = (state, hops = 1) => {
  let next = state;
  for (let i = 0; i < Math.max(1, hops); i += 1) next = skipOnce(next);
  return next;
};

/**
 * End the turn by hand: every open question and the whole stack go, and the
 * next player's turn begins. For a turn that keeps failing, so none of it
 * goes through the engine.
 */
export const skipTurn = (state) => {
  let next = hasQuestion(state) ? dropQuestions(state) : state;
  [...(state.stack || [])].reverse().forEach(item => { next = removeStackItem(next, item.instanceId); });
  next = withLines(next, `System: The rest of ${labelFor(state.activePlayer)}'s turn was skipped.`);
  for (let i = 0; i < STEPS.length; i += 1) {
    next = bareAdvance(next);
    if (next.currentPhase === STEPS[0]) break;
  }
  return next;
};

/**
 * The fault answered: the table plays again. The stack, the seat records and
 * any question still open come back as new objects, because the table's timers
 * are armed on those identities, and every one of them was let go when the
 * fault was raised. The round of passes starts over (CR 117.4): the passes
 * counted so far led to the thing that was undone. It starts with the active
 * player after a failed resolution, as after any other, and when the stack is
 * empty; with something still waiting on it, whoever held priority keeps it.
 */
export const clearFault = (state) => {
  const next = { ...state, stack: [...(state.stack || [])], passedInSuccession: 0 };
  if (next.priorityPlayer && (state.engineFault?.item || !next.stack.length)) next.priorityPlayer = activeSeatForPriority(next);
  delete next.engineFault;
  if (next.seats) next.seats = { ...next.seats };
  PENDING_REQUEST_SLOTS.forEach(({ key }) => {
    const open = next[key];
    if (open) next[key] = Array.isArray(open) ? [...open] : { ...open };
  });
  if (next.pendingSplice?.request) next.pendingSplice = { ...next.pendingSplice, request: { ...next.pendingSplice.request } };
  return next;
};

/** The state after one of the fault's own answers: 'drop', 'skip', 'turn' or 'carry'. Anything else changes nothing. */
export const answerFault = (state, choice) => {
  const fault = state?.engineFault;
  if (!fault) return state;
  if (choice === 'carry') return clearFault(state);
  if (choice === 'drop') return clearFault(fault.item ? removeStackItem(state, fault.item.id) : skipStep(state));
  if (choice === 'skip') return clearFault(skipStep(state, fault.tries - 1));
  if (choice === 'turn') return clearFault(skipTurn(state));
  return state;
};

/**
 * Could the table step back to `point` to get away from this fault? It must
 * be earlier in this very match — its log is the beginning of this one's, so
 * a board that an Undo has since taken back does not count. Never the middle
 * of a question, never the moment that failed (an undo snapshot is a clone,
 * so that is told by what it holds), and never a board where the failing item
 * is already waiting on the stack.
 */
export const isWayBack = (point, state) => {
  const fault = state?.engineFault;
  if (!point || !fault || point.engineFault || point.gameOver || hasQuestion(point)) return false;
  if (fault.item && (point.stack || []).some(entry => entry.instanceId === fault.item.id)) return false;
  const [then, since] = [point.logHistory || [], state.logHistory || []];
  if (then.length > fault.logAt || then.some((line, i) => line !== since[i])) return false;
  return then.length < fault.logAt || stepKeyOf(point) !== stepKeyOf(state) || (point.stack || []).length !== (state.stack || []).length;
};

/**
 * An error's own words, safe to show the table: a message can quote the card
 * it choked on, and that card may be in a library, in an AI player's hand or
 * face down. Names that are also in plain sight stay.
 */
export const redactHidden = (text, state) => {
  const message = String(text ?? '');
  if (!state) return message;
  const names = (cards) => (cards || []).flatMap(card => [card?.name, ...String(card?.name || '').split(' // ')]).filter(name => name && name.length > 2);
  const field = allOf(state, 'Battlefield');
  const stack = (state.stack || []).map(entry => entry.card).filter(Boolean);
  const exile = allOf(state, 'Exile');
  const seen = new Set(names([...field, ...stack, ...allOf(state, 'Graveyard'), ...exile.filter(card => !card.faceDown)]));
  const hidden = new Set([
    ...names(allOf(state, 'Library')),
    ...seatsOf(state).filter(seat => seatIsAi(state, seat)).flatMap(seat => names(state[zoneKey(seat, 'Hand')])),
    ...names(exile.filter(card => card.faceDown)),
    ...names([...field, ...stack].map(card => card.faceDownFront).filter(Boolean))
  ].filter(name => !seen.has(name)));
  return [...hidden].sort((a, b) => b.length - a.length)
    .reduce((out, name) => out.split(name).join('a hidden card'), message);
};
