// EDHREC cluster 122 — extra turns (CR 500.7): the delayed loss.
//
// "Take an extra turn after this one. At the beginning of that turn's end
// step, you lose the game." (Final Fortune, Last Chance, Warrior's Oath,
// Chance for Glory). The rider rides the queued turn (`loseAtEndStep`, with
// the `loser` who cast it); when that turn's first end step begins, a delayed
// trigger goes on the stack and, resolving, its controller loses the game.
// The flag is consumed as the trigger is made, so an additional end step in
// the same turn does not ask again. The queue, the clock and the turn wrap
// live in engine/phases.js (`nextTurnOf`) and services/gameEngine.js.

import { extraTurnOf } from './phases';
import { isEliminated, seatsOf, labelFor } from './seats';

/** The loss trigger due as this end step begins, as stack items. */
export const extraTurnLossTriggersFor = (state, event, makeId) => {
  if (event.type !== 'endStep') return { state, items: [] };
  const extra = extraTurnOf(state);
  if (!extra?.loseAtEndStep) return { state, items: [] };
  const loser = extra.loser || extra.seat;
  const next = { ...state, currentExtraTurn: { ...extra, loseAtEndStep: false, lossTriggered: true } };
  if (!seatsOf(state).includes(loser) || isEliminated(state, loser)) return { state: next, items: [] };
  const sourceName = extra.source || 'The extra turn';
  return {
    state: next,
    items: [{ instanceId: makeId('stack'), controller: loser, isTrigger: true,
      card: { instanceId: makeId('trigger'), isTrigger: true, typeLine: 'Triggered Ability',
        name: `${sourceName} — end of the extra turn`, extraTurnLoss: { loser, sourceName },
        rulesText: `At the beginning of that turn's end step, ${labelFor(loser)} loses the game.` } }]
  };
};
