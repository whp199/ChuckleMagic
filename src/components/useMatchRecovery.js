// The table's half of the safety net (0.101): the hooks Tabletop uses to
// tell services/matchRecovery.js what stood, to hear what failed, and to act
// on the answer. Tabletop itself only calls them.

import { useEffect as useReactEffect, useLayoutEffect, useRef, useState } from 'react';
import { matchRecovery } from '../services/matchRecovery';
import { answerFault, hasQuestion, stepKeyOf } from '../engine/recovery';
import { humanSeat } from '../engine/seats';
import { faultChoices, faultText, answersItself, ownAnswer } from './engineFaultModel';
import { toast } from './Toast';

// Long enough to read the line in the log of a table nobody plays at.
const SELF_ANSWER_MS = 300;

/**
 * `useEffect` for the table: an effect that throws is a fault on the table
 * instead of the crash screen in its place. Tabletop imports it under React's
 * own name, so every effect in that file is covered, the next one included.
 * Before there is a match to put back (setting one up failed), it is the
 * crash screen's after all.
 */
export const useGuardedEffect = (effect, deps) => {
  useReactEffect(() => {
    try { return effect(); } catch (error) {
      if (!matchRecovery.report(error)) throw error;
      return undefined;
    }
  }, deps); // the caller's own list, checked where it is written
};

/** Is this uncaught error the program's, rather than a refused fetch, a stopped request or a blocked sound? */
export const isProgramError = (error) => error instanceof Error &&
  !(typeof DOMException !== 'undefined' && error instanceof DOMException) &&
  !/fetch|network|load failed|importing a module/i.test(error.message || '');

/**
 * A failure nothing caught: a timer or a click handler of the table's. Does
 * it leave the player able to act? With priority theirs and nothing open, a
 * press that failed changed nothing and the next one works, so they are only
 * told. Anywhere else the table may be waiting for exactly the thing that
 * just died, and it becomes a fault; so does the second failure of a step
 * (`toldIn`: the step they were last told in), because then the control that
 * keeps failing may be the only one that leads on.
 */
export const playerCanGoOn = (state, pending, toldIn = null) => {
  const human = humanSeat(state);
  return !!human && !pending && !hasQuestion(state) && state.priorityPlayer === human && stepKeyOf(state) !== toldIn;
};

/**
 * @param {object} table
 *   gameState, setRaw          the state and its unguarded setter
 *   initial                    the state this table opened on (null: a new match)
 *   history                    the undo snapshots
 *   pending                    is a question, picker or answer open around the state?
 *   reset()                    let go of everything in flight (prompts, queue, timers, flags)
 *   goBackTo({ target, remaining })   put an earlier state on the table, with the undo history left behind it
 *   nameOf(seat), possessiveOf(seat)
 * @returns what EngineFaultDialog draws, or null while there is nothing for a player to answer.
 */
export const useMatchRecovery = (table) => {
  const { gameState } = table;
  const latest = useRef(table);
  const [, setPointsRead] = useState(0);
  const fault = gameState?.engineFault || null;
  const choices = fault ? faultChoices(gameState, { nameOf: table.nameOf, canStepBack: !!matchRecovery.stepBack(gameState, table.history) }) : [];
  const choicesRef = useRef(choices);
  useLayoutEffect(() => { latest.current = table; choicesRef.current = choices; });

  useReactEffect(() => {
    matchRecovery.open(latest.current.initial);
    const silence = matchRecovery.listen(latest.current.setRaw, () => latest.current.gameState);
    let toldIn = null;
    const uncaught = (error) => {
      if (!isProgramError(error)) return;
      const { gameState: state, pending } = latest.current;
      if (!state || state.engineFault || !playerCanGoOn(state, pending, toldIn)) { toldIn = null; matchRecovery.report(error); return; }
      toldIn = stepKeyOf(state);
      matchRecovery.note(error, 'a control of the table');
      toast('That could not be done because of a program error. If the table looks wrong, press Undo.', 'warn', { tag: 'engine-error' });
    };
    const onError = (event) => uncaught(event.error);
    const onRejection = (event) => uncaught(event.reason);
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      silence();
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);

  // A state counts as good once it has rendered and this commit's effects
  // have all run. The microtask comes after them; a table the crash screen
  // has replaced by then has said that its state did not stand.
  const onScreen = useRef(false);
  useLayoutEffect(() => { onScreen.current = true; return () => { onScreen.current = false; }; }, []);
  useReactEffect(() => {
    queueMicrotask(() => {
      if (onScreen.current) matchRecovery.settle(gameState, { pending: latest.current.pending, undo: latest.current.history });
    });
  }, [gameState, table.pending]);

  useReactEffect(() => {
    if (gameState?.gameOver) matchRecovery.close();
  }, [gameState?.gameOver]);

  const choose = (choice) => {
    const { gameState: state, history, setRaw, goBackTo } = latest.current;
    const answered = state?.engineFault;
    if (!answered) return;
    const back = choice === 'back' ? matchRecovery.stepBack(state, history) : null;
    if (back) { goBackTo(back); return; }
    setRaw(prev => (prev?.engineFault?.id === answered.id ? answerFault(prev, choice) : prev));
  };

  useReactEffect(() => {
    if (!fault) return undefined;
    matchRecovery.log(fault);
    latest.current.reset();
    matchRecovery.ready().then(() => setPointsRead(n => n + 1));   // "Step back" may only now have somewhere to go
    if (!answersItself(latest.current.gameState)) return undefined;
    toast(latest.current.gameState.logHistory.at(-1).replace(/^System: /, ''), 'warn', { tag: 'engine-error' });
    const timer = setTimeout(() => choose(ownAnswer(choicesRef.current, fault)), SELF_ANSWER_MS);
    return () => clearTimeout(timer);
  }, [fault?.id]); // once per fault; the rest is read when it runs

  if (!fault || answersItself(gameState)) return null;
  return {
    id: fault.id,
    text: faultText(gameState, { possessiveOf: table.possessiveOf }),
    choices,
    onChoose: choose,
    diagnostics: () => matchRecovery.diagnostics(fault, gameState)
  };
};
