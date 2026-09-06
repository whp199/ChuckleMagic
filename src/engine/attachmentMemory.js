// A resolving attachment ability uses the current attachment, or its last
// battlefield information after departure (CR 608.2h). Keep that information
// on the pending trigger, so leaving and returning cannot substitute a new host.
import { allOf } from './seats';

export const rememberAttachmentDeparture = (state, departed, controller = null) => {
  let changed = false;
  const stack = (state.stack || []).map(item => {
    const original = item.card?.originalCard;
    if (!original || !item.card?.ability?.effects?.some(e => e.kind === 'tokenCopyOfHost')) return item;
    const memory = item.triggerContext?.attachmentMemory || {};
    const source = memory.sourceLeft ? memory.source :
      allOf(state, 'Battlefield').find(c => c.instanceId === original.instanceId) || original;
    const sourceLeft = !memory.sourceLeft && departed.instanceId === original.instanceId;
    const hostLeft = !memory.hostLeft && departed.instanceId === source.attachedTo;
    if (!sourceLeft && !hostLeft) return item;
    changed = true;
    return { ...item, triggerContext: { ...item.triggerContext, attachmentMemory: {
      ...memory,
      ...(sourceLeft ? { sourceLeft: true, source: { ...departed } } : {}),
      ...(hostLeft ? { hostLeft: true, host: { ...departed } } : {})
    } } };
  });
  const remembered = stack.map(item => {
    const source = item.card?.originalCard?.instanceId === departed.instanceId && !item.triggerContext?.sourceLastKnown;
    const subject = item.triggerContext?.subject?.instanceId === departed.instanceId && !item.triggerContext?.subjectLastKnown;
    if (!source && !subject) return item;
    changed = true;
    return { ...item, triggerContext: { ...item.triggerContext,
      ...(source ? { sourceLastKnown: { ...departed, ...(controller ? {controller} : {}) } } : {}),
      ...(subject ? { subjectLastKnown: { ...departed, ...(controller ? {controller} : {}) } } : {}) } };
  });
  return changed ? { ...state, stack: remembered } : state;
};

export const attachmentHost = (state, original, memory = {}) => {
  const source = memory.sourceLeft ? memory.source :
    allOf(state, 'Battlefield').find(c => c.instanceId === original?.instanceId) || original;
  if (!source?.attachedTo) return null;
  if (memory.hostLeft && memory.host?.instanceId === source.attachedTo) return memory.host;
  return allOf(state, 'Battlefield').find(c => c.instanceId === source.attachedTo && !c.phasedOut) || null;
};
