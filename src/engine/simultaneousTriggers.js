import {apnapOrder} from './seats';
import {triggerStage} from './stackCopies';

// Keep ordering independent of the event bus: zone primitives can collect
// exile abilities without importing the compiler and resolution engine.
export const orderSimultaneousTriggers = (state, previousStack = []) => {
  const oldIds = new Set((previousStack || []).map(i => i.instanceId));
  const added = (state.stack || []).filter(i => !oldIds.has(i.instanceId) && (i.isTrigger || i.card?.isTrigger));
  if (added.length === 0) return state;
  const ids = new Set(added.map(i => i.instanceId));
  const order = apnapOrder(state);
  added.sort((a, b) => triggerStage(a)-triggerStage(b)||order.indexOf(a.controller) - order.indexOf(b.controller));
  return { ...state, stack: [...state.stack.filter(i => !ids.has(i.instanceId)), ...added] };
};
