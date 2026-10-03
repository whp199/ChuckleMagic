// EDHREC cluster 297 — rad counters (Fallout). A player's rad counters carry
// their own triggered ability (the game's, with no source): "At the beginning
// of your precombat main phase, if you have one or more rad counters, mill
// that many cards. For each nonland card milled this way, lose 1 life and a
// rad counter." It goes on the stack with the phase's other triggers and is
// its player's; the RAD_MILL applier (mutations.js) resolves it.
import { playerCountersOf } from './playerCounters';
import { generateInstanceId } from '../services/gameEngine';
import { labelFor } from './seats';

export const RAD_RULE = 'At the beginning of your precombat main phase, if you have one or more rad counters, mill that many cards. For each nonland card milled this way, lose 1 life and a rad counter.';

export const radCountersOf = (state, seat) => playerCountersOf(state, seat).rad || 0;

export const stackRadTrigger = (state, seat) => {
  if (!seat || radCountersOf(state, seat) <= 0) return state;
  const source = { instanceId: `rad_counters_${seat}`, name: 'Rad counters', typeLine: '', rulesText: RAD_RULE, owner: seat };
  const item = {
    instanceId: generateInstanceId('trigger'), controller: seat, isTrigger: true, targetCardId: null, countered: false,
    card: { name: 'Rad Counters Trigger', typeLine: 'Triggered Ability', manaCost: '', cmc: 0, rulesText: RAD_RULE,
      instanceId: source.instanceId, isTrigger: true, originalCard: source,
      ability: { kind: 'triggered', timing: 'triggered', trigger: 'At the beginning of your precombat main phase', raw: RAD_RULE,
        effectText: RAD_RULE, effects: [{ kind: 'radMill', raw: RAD_RULE }] } },
    triggerContext: { eventType: 'firstMain', subjectName: 'Rad counters', subjectController: seat, subject: null, payload: null }
  };
  return { ...state, stack: [...(state.stack || []), item],
    logHistory: [...(state.logHistory || []), `[Rad] ${labelFor(seat)}'s ${radCountersOf(state, seat)} rad counter(s) trigger.`] };
};
