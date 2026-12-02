import {validCardNameAnswer} from './cardNames';
import { resumeRequest } from './requests';
import { advanceSpliceIfIdle } from './resumers';
import {validDamageAssignments} from './combatDistribution';

// A serializable resolution choice may lead to another choice for a different
// player. The resumer owns that transition; priority stays parked throughout.
export const answerResolutionChoice = (state,answer,ctx={}) => {
  const req=state.pendingResolutionChoice;
  if (!req) return state;
  const valid=req.kind==='cardName' ? validCardNameAnswer(req,answer) : req.kind==='damage' ? validDamageAssignments(req.assignments,answer) : req.kind==='cards' ? Array.isArray(answer) && answer.length >= (req.min??0) &&
    answer.length <= (req.max??req.cards.length) && (!req.exactOrNone || answer.length===0 || answer.length===req.max) &&
    new Set(answer).size===answer.length &&
    answer.every(id=>req.cards.some(c=>c.instanceId===id)&&(!req.selectableIds||req.selectableIds.includes(id)))
    : req.multiple ? Array.isArray(answer) && answer.length >= req.min && answer.length <= req.max &&
      new Set(answer).size === answer.length && answer.every(i => Number.isInteger(i) && i >= 0 && i < req.labels.length)
    : Number.isInteger(answer) && answer>=0 && answer<req.labels.length;
  if (!valid) return state;
  const resumed=resumeRequest(state,req,answer,ctx);
  if (resumed.request) return {...resumed.state,pendingResolutionChoice:resumed.request};
  return !resumed.state.pendingResolutionChoice && resumed.state.pendingSplice
    ? advanceSpliceIfIdle(resumed.state, ctx)
    : resumed.state;
};
