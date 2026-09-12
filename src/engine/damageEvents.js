// Damage is observed after prevention/replacement, with the source and recipient
// captured before casualties leave. Each combat damage step is a separate batch.
import { emitEvent } from './events';
import {activeDamageGrants} from './grantedTriggers';
import {computeStatics} from './statics';
import {allOf} from './seats';
import {damageTokenGrants} from './damageTokenShape';
import {effectiveTypeLine} from './replacements';

export const emitDamageEvents = (state, hits, ctx = {}) => {
  let next = state;
  const sources = new Set();
  const recipients = new Map();
  const sourceTotals = new Map();
  for (const hit of hits || []) if (hit.amount > 0 && hit.source?.instanceId) {
    const key = `${hit.step || ''}:${hit.source.instanceId}`;
    sourceTotals.set(key, (sourceTotals.get(key) || 0) + hit.amount);
  }
  for (const hit of hits || []) {
    if (!(hit.amount > 0)) continue;
    if (hit.source?.instanceId) {
      const key = `${hit.step || ''}:${hit.source.instanceId}`;
      const before=ctx.beforeBattlefieldState||state;
      const permanent=allOf(before,'Battlefield').find(c=>c.instanceId===hit.source.instanceId&&
        (c.enteredAt??null)===(hit.source.enteredAt??null));
      const statics=computeStatics(before);
      const grantedAbilities=hit.source.damageGrantedAbilities??activeDamageGrants(permanent,statics);
      const combatTokenGrants=permanent&&!statics.get(permanent.instanceId)?.losesAbilities?allOf(before,'Battlefield')
        .filter(c=>c.attachedTo===permanent.instanceId&&!c.phasedOut&&!statics.get(c.instanceId)?.losesAbilities)
        .flatMap(c=>damageTokenGrants(c).map(g=>({...g,sourceName:c.name}))):[];
      next = emitEvent(next, { type: 'damageDealt', controller: hit.sourceSide, subject: hit.source,
        payload: { damage: hit.amount, damageBySource: sourceTotals.get(key), isCombat: !!hit.step,
          defender: hit.targetSide, targetKind: hit.targetKind,targetTypeLine:hit.target?effectiveTypeLine(hit.target,statics):null,
          grantedAbilities,combatTokenGrants,
          firstForSource: !sources.has(key) } }, ctx).state;
      sources.add(key);
    }
    if (hit.target?.instanceId) {
      const key = `${hit.step || ''}:${hit.target.instanceId}`;
      const old = recipients.get(key);
      recipients.set(key, { ...hit, amount: (old?.amount || 0) + hit.amount });
    }
  }
  // Multiple blockers dealing simultaneous damage produce one enrage trigger.
  for (const hit of recipients.values()) {
    next = emitEvent(next, { type: 'damageReceived', controller: hit.targetSide, subject: hit.target,
      payload: { damage: hit.amount, subjectPower: hit.targetPower,
        source: hit.source, sourceSide: hit.sourceSide } }, ctx).state;
  }
  return next;
};
