// Would the table take this play? A seat without a model plans with the very
// question the table asks before it makes a play: the check of
// aiValidation.js, then the executor's own, on a copy of the seat's view. A
// play that is refused does nothing, and a list whose only play is refused is
// a turn given away, so it is not planned (CR 601.2, 602.2).

import { validateAiAction } from './aiValidation';
import { applyAiAction } from '../engine/aiExecutor';
import { refusedOnly } from '../engine/tapPlan';
import { countTry } from './decisionLimit';

// What makes two casts of one card different plays: the face, the way in, and
// the cost paid for it. Its targets are not among them: a play refused at one
// target would be planned at the same one again.
const WAYS = ['castFace', 'graveyardMode', 'abilityId', 'door', 'faceIndex', 'faceDown', 'dashed', 'blitzed', 'warped', 'pitched', 'prototyped', 'emerged', 'offered', 'prowled',
  'freerunning', 'surged', 'spectacled', 'awakened', 'mutated', 'castConverted', 'cleaved', 'teamwork', 'webSlinging', 'sneaked', 'bestow'];
const CAST = 'CAST_SPELL';

/** The name of a play: what is played, and how. */
export const playKey = (action) => [action?.type, action?.cardId, ...WAYS.filter(w => action?.[w] != null && action[w] !== false).map(w => `${w}:${action[w]}`)].join('|');
/** …and of every play of one card of its kind, for one no narrower name keeps away. */
export const cardKey = (action) => `${action?.type}|${action?.cardId}|*`;
/** Is this play among the refused ones? */
export const isRefusedPlay = (refused, action) => !!refused?.size && (refused.has(playKey(action)) || refused.has(cardKey(action)));

const WAITS = new Set(['PASS_PHASE', 'DECLARE_ATTACK', 'TAP_CARD']);

/**
 * The first play of `actions` the table would refuse, `{ action, reason }`, or
 * null. `view` is the seat's own (it acts as `ai`). It looks as far as the
 * table can be known: a play that uses the stack, or asks something, ends it.
 */
export const refusedPlay = (view, actions) => {
  let state = view;
  for (const action of actions || []) {
    if (!action || action.type === 'PASS_PHASE') return null;
    countTry();
    let checked, result;
    try {
      checked = validateAiAction(state, action);
      if (!checked.ok) return WAITS.has(action.type) ? null : { action, reason: checked.reason };
      if (action.type === 'DECLARE_ATTACK') return null;
      // A cast made while something resolves is the resolver's to make.
      if (state.pendingResolutionCast) return null;
      result = applyAiAction(state, checked.action);
    } catch {
      return null;   // a table it cannot be tried on proves nothing
    }
    if (refusedOnly(state, result)) return { action, reason: result.notes[0] };
    if (result.shouldPause || (result.state?.stack || []).length > (state.stack || []).length || action.type === CAST) return null;
    state = result.state;
  }
  return null;
};
