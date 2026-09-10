import {applyDrawRevealAnswer, drawRevealRequest} from './drawReveals';
import {applyMutations} from './mutations';
import {consumeDrawEvents, orderSimultaneousTriggers} from './events';
import {orderNewControllerTriggers} from './triggerOrder';
import {registerResumer} from './resumers';
import {progressPhase} from '../services/gameEngine';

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

// The turn-based draw completes before anybody receives draw-step priority.
export const advancePhaseWithDraws = (state, ctx = {}) => {
  const advanced = progressPhase(state);
  if (!advanced.pendingDrawEvents?.length) return advanced;
  let next = consumeDrawEvents(advanced, {...ctx, forceStackTriggers:true, deferTriggerAnnouncement:true});
  const req = next.pendingResolutionChoice;
  if (req?.resumeKey === 'firstDrawReveal') return {...next, pendingResolutionChoice:{...req,
    payload:{...req.payload, previousStack:state.stack || []}}};
  next = applyMutations(next, [], advanced.activePlayer, ctx);
  return orderNewControllerTriggers(orderSimultaneousTriggers(next, state.stack), state.stack);
};
