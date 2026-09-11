import {applyDrawRevealAnswer, drawRevealRequest} from './drawReveals';
import {applyMutations} from './mutations';
import {consumeDrawEvents, orderSimultaneousTriggers} from './events';
import {orderNewControllerTriggers} from './triggerOrder';
import {registerResumer, resumerFor} from './resumers';
import {progressPhase} from '../services/gameEngine';
import {resumeRequest} from './requests';
import {rankForAi} from './cardPick';
import {seatIsHuman, zoneKey, labelFor} from './seats';

registerResumer('firstDrawReveal', (request, ctx) => ({decide:() => null,
  settle:(state, answers) => {
    const data = request.payload;
    let next = applyDrawRevealAnswer(state, data, answers.at(-1)?.answer === 0);
    if (data.index + 1 < data.offers.length) return {...next,
      pendingResolutionChoice:drawRevealRequest({...data, index:data.index + 1})};
    next = consumeDrawEvents(next, {...ctx, forceStackTriggers:true, deferTriggerAnnouncement:true});
    const steps = [...(data.remainingDraws > 0 ? [{controller:data.controller,
      mutations:[{type:'DRAW_CARDS', controller:data.controller, amount:data.remainingDraws}], context:{deferStateBasedActions:true}}] : []), ...data.continuations];
    for (const step of steps) next = applyMutations(next, step.mutations, step.controller, {...ctx, ...step.context, forceStackTriggers:true, deferTriggerAnnouncement:true});
    if (!next.pendingResolutionChoice && !data.continuations.at(-1)?.context?.deferStateBasedActions) next = applyMutations(next, [], data.controller, ctx);
    const baseline = data.previousStack || [];
    return next.pendingResolutionChoice ? next : orderNewControllerTriggers(orderSimultaneousTriggers(next, baseline), baseline);
  }
}));

// Deck D — the empty-library draw replacement (Out of the Tombs: return a
// creature card instead, or lose; Laboratory Maniac: win instead). Parked by
// the draw loop for every seat; an AI seat is answered at once by
// `answerAiDrawPark` (the applier's draw closure and the draw-step helper
// both call it), a human through the resolution-choice modal. Settling
// applies the result, draws what the loop still owed, then the halted
// continuations — the same tail the first-draw reveal runs.
registerResumer('emptyLibraryDraw', (request, ctx) => ({
  decide:() => request.kind === 'cards' ? rankForAi(request.cards).slice(0, 1).map(c => c.instanceId) : 0,
  settle:(state, answers) => {
    const data = request.payload, seat = data.controller;
    const answer = answers.at(-1)?.answer;
    const apply = (current, muts, context = {}) => applyMutations(current, muts, seat, {...ctx, ...context, forceStackTriggers:true, deferTriggerAnnouncement:true});
    let next = state;
    if (data.kind === 'emptyLibraryWin') {
      next = apply(next, [{type:'WIN_GAME', winner:seat, sourceName:data.sourceName}]);
    } else if (request.kind !== 'cards') {
      next = apply(next, [{type:'LOSE_GAME', loser:seat, sourceName:data.sourceName}]);
    } else {
      const graveyard = next[zoneKey(seat, 'Graveyard')] || [];
      const chosenId = Array.isArray(answer) ? answer[0] : null;
      // The chosen card as it still lies in the graveyard; a pick that left
      // meanwhile falls back to the best creature card still there, and
      // none at all is the printed loss.
      const live = graveyard.find(c => c.instanceId === chosenId) ||
        rankForAi(graveyard.filter(c => /\bcreature\b/i.test(String(c?.typeLine || ''))))[0] || null;
      next = live
        ? apply(next, [{type:'LOG_MESSAGE', message:`[Replacement] "${data.sourceName}": ${labelFor(seat)} returns "${live.name}" from their graveyard to the battlefield instead of drawing.`},
          {type:'MOVE_CARD', cardId:live.instanceId, to:'battlefield', controller:seat}])
        : apply(next, [{type:'LOSE_GAME', loser:seat, sourceName:data.sourceName}]);
    }
    if (data.remainingDraws > 0 && !next.gameOver && !next.pendingResolutionChoice) {
      next = apply(next, [{type:'DRAW_CARDS', controller:seat, amount:data.remainingDraws}], {deferStateBasedActions:true});
    }
    for (const step of data.continuations || []) {
      if (next.pendingResolutionChoice) break;
      next = applyMutations(next, step.mutations, step.controller, {...ctx, ...step.context, forceStackTriggers:true, deferTriggerAnnouncement:true});
    }
    if (!next.pendingResolutionChoice) next = applyMutations(next, [], seat, ctx);
    const baseline = data.previousStack || [];
    return next.pendingResolutionChoice ? next : orderNewControllerTriggers(orderSimultaneousTriggers(next, baseline), baseline);
  }
}));

/** An AI seat's parked empty-library replacement is answered here, at once; a human's is left for the table. */
export const answerAiDrawPark = (state, ctx = {}) => {
  const req = state?.pendingResolutionChoice;
  if (req?.resumeKey !== 'emptyLibraryDraw' || seatIsHuman(state, req.controller)) return state;
  const callbacks = resumerFor('emptyLibraryDraw')(req, ctx);
  const resumed = resumeRequest(state, req, callbacks.decide(state, req.controller, []), ctx);
  return resumed.request ? {...resumed.state, pendingResolutionChoice:resumed.request} : resumed.state;
};

// The turn-based draw completes before anybody receives draw-step priority.
export const advancePhaseWithDraws = (state, ctx = {}) => {
  const advanced = progressPhase(state);
  // Deck D — a draw REPLACED by the empty-library shape made no draw event,
  // but it parked a request that must be settled before priority.
  const parkedReplacement = advanced.pendingResolutionChoice?.resumeKey === 'emptyLibraryDraw';
  if (!advanced.pendingDrawEvents?.length && !parkedReplacement) return advanced;
  let next = advanced.pendingDrawEvents?.length
    ? consumeDrawEvents(advanced, {...ctx, forceStackTriggers:true, deferTriggerAnnouncement:true}) : advanced;
  const req = next.pendingResolutionChoice;
  if (req?.resumeKey === 'firstDrawReveal') return {...next, pendingResolutionChoice:{...req,
    payload:{...req.payload, previousStack:state.stack || []}}};
  // Deck D — the empty-library replacement parked by the turn's draw.
  if (req?.resumeKey === 'emptyLibraryDraw') {
    const stamped = {...next, pendingResolutionChoice:{...req, payload:{...req.payload, previousStack:state.stack || []}}};
    if (seatIsHuman(next, req.controller)) return stamped;
    return answerAiDrawPark(stamped, ctx);
  }
  next = applyMutations(next, [], advanced.activePlayer, ctx);
  return orderNewControllerTriggers(orderSimultaneousTriggers(next, state.stack), state.stack);
};
