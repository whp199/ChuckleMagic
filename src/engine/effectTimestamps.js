// Continuous effects and permanent entries share one chronological sequence.
// Old scenarios may have card timestamps without a saved sequence counter.
import {allOf} from './seats';
export const effectTimestamp = card => card?.attachedAt ?? card?.enteredAt ?? 0;
export const nextEffectTimestamp = state => 1+Math.max(state.entryOrdinal||0,...(state.emblems||[]).map(effectTimestamp),
  ...allOf(state,'Battlefield').flatMap(c=>[effectTimestamp(c),...Object.values(c.counterTimestamps||{}),...['tempCharacteristics','tempKeywordGrants','tempKeywordLosses','tempTriggeredAbilities','tempActivatedAbilities','permanentActivatedAbilities'].flatMap(field=>(c[field]||[]).map(g=>g.timestamp||0))]));
