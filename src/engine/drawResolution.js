import {applyDrawRevealAnswer, drawRevealRequest} from './drawReveals';
import {applyMutations,continueEntryInstructions} from './mutations';
import {consumeDrawEvents, orderSimultaneousTriggers} from './events';
import {orderNewControllerTriggers} from './triggerOrder';
import {registerResumer, resumerFor} from './resumers';
import {progressPhase, drawCards} from '../services/gameEngine';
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
    next=continueEntryInstructions(next,steps,{...ctx,forceStackTriggers:true,deferTriggerAnnouncement:true});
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
    next=continueEntryInstructions(next,data.continuations||[],{...ctx,forceStackTriggers:true,deferTriggerAnnouncement:true});
    if (!next.pendingResolutionChoice && !ctx.midResolution) next = applyMutations(next, [], seat, ctx);
    const baseline = data.previousStack || [];
    return next.pendingResolutionChoice ? next : orderNewControllerTriggers(orderSimultaneousTriggers(next, baseline), baseline);
  }
}));

// EDHREC cluster 109 — dredge (Life from the Loam), parked by the draw loop
// for every seat. An engine seat answers by policy: it dredges when the
// library can spare it (more than three times N cards) and its hand holds no
// land — the case Loam exists for, a land drop dug back out of the
// graveyard; otherwise it draws.
// A human answers through the choice modal. Settling mills N and returns the
// card — a card that left the graveyard meanwhile, or a library now too
// short, draws instead — or draws the replaced card without a second offer;
// then the draws the loop still owed (each may offer again), then the halted
// continuations, the same tail as the empty-library replacement.
registerResumer('dredgeDraw', (request, ctx) => ({
  decide:(state) => {
    const data = request.payload, seat = data.controller;
    const library = (state[zoneKey(seat, 'Library')] || []).length, hand = state[zoneKey(seat, 'Hand')] || [];
    const grave = state[zoneKey(seat, 'Graveyard')] || [];
    const index = (data.dredges || []).findIndex(d => {
      const card = grave.find(c => c.instanceId === d.cardId);
      return !!card && library > 3 * d.amount && !hand.some(c => /\bland\b/i.test(c.typeLine || ''));
    });
    return index >= 0 ? index : (data.dredges || []).length;
  },
  settle:(state, answers) => {
    const data = request.payload, seat = data.controller;
    const answer = answers.at(-1)?.answer, index = Array.isArray(answer) ? answer[0] : answer;
    const apply = (current, muts, context = {}) => applyMutations(current, muts, seat, {...ctx, ...context, forceStackTriggers:true, deferTriggerAnnouncement:true});
    let next = state;
    const chosen = Number.isInteger(index) ? (data.dredges || [])[index] : null;
    const live = chosen ? (next[zoneKey(seat, 'Graveyard')] || []).find(c => c.instanceId === chosen.cardId) : null;
    if (chosen && live && (next[zoneKey(seat, 'Library')] || []).length >= chosen.amount) {
      next = apply(next, [{type:'LOG_MESSAGE', message:`[Dredge] ${labelFor(seat)} mills ${chosen.amount} card${chosen.amount === 1 ? '' : 's'} instead of drawing and returns "${live.name}" to their hand.`},
        {type:'MILL', controller:seat, amount:chosen.amount}, {type:'MOVE_CARD', cardId:live.instanceId, to:'hand'}], {deferStateBasedActions:true});
    } else {
      const drawn = drawCards(next, seat, 1, {skipDredge:true, stolenDraw:!!data.stolenDraw});
      next = consumeDrawEvents(drawn, {...ctx, forceStackTriggers:true, deferTriggerAnnouncement:true});
    }
    if (data.remainingDraws > 0 && !next.gameOver && !next.pendingResolutionChoice) {
      next = apply(next, [{type:'DRAW_CARDS', controller:seat, amount:data.remainingDraws}], {deferStateBasedActions:true});
    }
    next = continueEntryInstructions(next, data.continuations || [], {...ctx, forceStackTriggers:true, deferTriggerAnnouncement:true});
    if (!next.pendingResolutionChoice && !ctx.midResolution) next = applyMutations(next, [], seat, ctx);
    const baseline = data.previousStack || [];
    return next.pendingResolutionChoice ? next : orderNewControllerTriggers(orderSimultaneousTriggers(next, baseline), baseline);
  }
}));

/**
 * An AI seat's parked draw replacement (the empty library, a dredge offer) is
 * answered here, at once; a human's is left for the table. A draw in the middle
 * of a resolution hands its own context over (`midResolution`): the batch that
 * draws puts the spell into the graveyard and checks state-based actions once,
 * after its last instruction (CR 608.2n, 704.4). The answer does neither, or
 * each one would file the spell again.
 */
export const answerAiDrawPark = (state, from = {}) => {
  const req = state?.pendingResolutionChoice;
  if (!['emptyLibraryDraw', 'dredgeDraw'].includes(req?.resumeKey) || seatIsHuman(state, req.controller)) return state;
  const ctx = from.midResolution ? {...from, resolvingCard:null, deferStateBasedActions:true} : from;
  const callbacks = resumerFor(req.resumeKey)(req, ctx);
  const resumed = resumeRequest(state, req, callbacks.decide(state, req.controller, []), ctx);
  return resumed.request ? {...resumed.state, pendingResolutionChoice:resumed.request} : resumed.state;
};

// The turn-based draw completes before anybody receives draw-step priority.
export const advancePhaseWithDraws = (state, ctx = {}) => {
  const advanced = progressPhase(state);
  // Deck D — a draw REPLACED by the empty-library shape made no draw event,
  // but it parked a request that must be settled before priority.
  const parkedReplacement = ['emptyLibraryDraw', 'dredgeDraw'].includes(advanced.pendingResolutionChoice?.resumeKey);
  if (!advanced.pendingDrawEvents?.length && !parkedReplacement) return advanced;
  let next = advanced.pendingDrawEvents?.length
    ? consumeDrawEvents(advanced, {...ctx, forceStackTriggers:true, deferTriggerAnnouncement:true}) : advanced;
  const req = next.pendingResolutionChoice;
  if (req?.resumeKey === 'firstDrawReveal') return {...next, pendingResolutionChoice:{...req,
    payload:{...req.payload, previousStack:state.stack || []}}};
  // Deck D — the empty-library replacement parked by the turn's draw.
  if (['emptyLibraryDraw', 'dredgeDraw'].includes(req?.resumeKey)) {
    const stamped = {...next, pendingResolutionChoice:{...req, payload:{...req.payload, previousStack:state.stack || []}}};
    if (seatIsHuman(next, req.controller)) return stamped;
    return answerAiDrawPark(stamped, ctx);
  }
  next = applyMutations(next, [], advanced.activePlayer, ctx);
  return orderNewControllerTriggers(orderSimultaneousTriggers(next, state.stack), state.stack);
};
