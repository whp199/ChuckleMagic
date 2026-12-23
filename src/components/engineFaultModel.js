// What the table says about a program error, and which ways on it offers
// (0.101). Pure: EngineFaultDialog draws it, useMatchRecovery picks from the
// same list when nobody is at the table, so the two cannot disagree about
// what a fault can be answered with. The answers themselves are
// engine/recovery.js `answerFault`.
//
// The text names the failing item only by its public name (`fault.item.name`)
// and an AI player only by its step: an action it tried and what it tried it
// with are its own business, so "something Liliana was doing" is all it gets.

import { labelOf } from '../engine/phases';
import { seatIsAi, humanSeat } from '../engine/seats';
import { hasQuestion } from '../engine/recovery';
import { noteUnresolved } from '../engine/unreadNotices';

/**
 * The failing stack item, when taking it off the stack leaves its effect to
 * the player: it is theirs, and they are at the table. The by-hand panel then
 * opens for it (Tabletop.jsx). For an AI player's item nobody is asked to do
 * anything, and at a table of AI players nobody could press Done.
 */
export const itemToDoByHand = (state) => {
  const human = humanSeat(state);
  const item = human && state.engineFault?.item ? (state.stack || []).find(entry => entry.instanceId === state.engineFault.item.id) : null;
  return item?.controller === human ? item : null;
};

/** The table after "Take it off the stack", with the by-hand panel open for that item. */
export const openByHand = (state, item) => (state.engineFault || state.byHand || (state.stack || []).some(entry => entry.instanceId === item.instanceId)
  ? state : noteUnresolved(state, item, state, { reason: 'byHand' }));

const capitalised = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * The ways on from the fault on `state`, best first: `[{ id, label, hint }]`.
 *
 * `carry` (go on from the restored table) is offered once per failing item
 * or step — the second failure has shown that trying again is no way on.
 * `canStepBack` is services/matchRecovery.js `stepBack`; `nameOf` a seat's
 * short name.
 */
export const faultChoices = (state, { canStepBack = false, nameOf = (seat) => seat } = {}) => {
  const fault = state?.engineFault;
  if (!fault) return [];
  const again = fault.tries < 2;
  const turn = fault.often && fault.step !== 'mulligan'
    ? [{ id: 'turn', label: 'End this turn', hint: 'Everything on the stack is taken off and the next turn begins.' }] : [];
  const back = canStepBack ? [{ id: 'back', label: 'Step back', hint: fault.item
    ? `Go back to a point before ${fault.item.name} was on the stack.` : 'Go back to an earlier point of the match.' }] : [];
  if (fault.item) {
    const nothing = `${fault.item.isCard ? `It goes to its owner's ${fault.item.exiles ? 'exile' : 'graveyard'} and does` : 'It does'} nothing`;
    return [
      { id: 'drop', label: 'Take it off the stack', hint: itemToDoByHand(state)
        ? `${nothing} by itself. A panel then opens so you can do its effect by hand.` : `${nothing}.` },
      ...back,
      ...(again ? [{ id: 'carry', label: 'Carry on', hint: 'Leave it on the stack and let it try once more.' }] : []),
      ...turn
    ];
  }
  const carry = again ? [{ id: 'carry', label: 'Carry on', hint: seatIsAi(state, fault.seat) && fault.step !== 'mulligan'
    ? `Play on from here. ${nameOf(fault.seat)} does nothing more in this step.` : 'Play on from here.' }] : [];
  const top = (state.stack || []).at(-1);
  const skip = fault.step === 'mulligan' ? { id: 'skip', label: 'Start the first turn', hint: 'Everybody keeps the hand they have.' }
    : hasQuestion(state) ? { id: 'skip', label: 'Close the open choice', hint: 'It is closed without an answer.' }
      : top ? { id: 'skip', label: 'Clear the top of the stack', hint: 'It is taken off without its effect.' }
        : { id: 'skip', label: 'Skip the rest of this step', hint: 'Move on to the next step.' };
  return [...carry, skip, ...back, ...turn];
};

/** The heading and the explanation. `possessiveOf` names a seat: "Your", "Liliana's". */
export const faultText = (state, { possessiveOf = (seat) => `${seat}'s` } = {}) => {
  const fault = state?.engineFault;
  if (!fault) return null;
  const safe = 'The table is back to just before it happened, and nothing else was changed.';
  const repeat = fault.tries > 1 ? ' This is not the first time, so trying again will probably not help.' : '';
  if (fault.item) {
    return { title: `${capitalised(fault.item.name)} could not finish`,
      body: `The program ran into an error while resolving it. ${safe}${repeat}`,
      after: fault.often ? 'This keeps happening. You can also leave the match and come back to it later.' : null };
  }
  const where = fault.step === 'mulligan' ? 'the opening hands' : `${possessiveOf(fault.seat)} ${labelOf(fault.step)} step`;
  return { title: `${capitalised(where)} ran into an error`,
    body: `The program could not finish something in ${where.replace(/^Your/, 'your')}. ${safe}${repeat}`,
    after: fault.often ? 'This keeps happening. You can also leave the match and come back to it later.' : null };
};

/** Is there nobody to ask? An AI-only table answers for itself. */
export const answersItself = (state) => !!state?.engineFault && !humanSeat(state);

/**
 * What such a table answers: the first way on that does not undo anything.
 * A turn that has failed too often is ended, so that no board, however
 * broken, holds the match in one turn.
 */
export const ownAnswer = (choices, fault) =>
  ((fault?.exhausted && choices.find(entry => entry.id === 'turn')) || choices.find(entry => entry.id !== 'back'))?.id;
