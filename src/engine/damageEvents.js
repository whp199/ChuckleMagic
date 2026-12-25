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
  // EDHREC cluster 141 — per SOURCE and RECIPIENT too: "deals combat damage
  // to an opponent, it deals that much …" reads what that source dealt that
  // player (Kediss, Super State), and fires once per pair — a trampler's hit
  // on its blocker must not spend the trigger its hit on the player owns.
  // `firstOfRecipients`: a player dealt damage by several sources at once is
  // dealt damage once ("whenever an opponent is dealt noncombat damage").
  const pairTotals = new Map(), pairs = new Set(), met = new Set();
  const recipientKey = hit => hit.targetKind === 'player' || !hit.target?.instanceId ? `p:${hit.targetSide}` : `c:${hit.target.instanceId}`;
  for (const hit of hits || []) if (hit.amount > 0 && hit.source?.instanceId) {
    const key = `${hit.step || ''}:${hit.source.instanceId}`;
    sourceTotals.set(key, (sourceTotals.get(key) || 0) + hit.amount);
    const pair = `${key}:${recipientKey(hit)}`;
    pairTotals.set(pair, (pairTotals.get(pair) || 0) + hit.amount);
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
      const pair = `${key}:${recipientKey(hit)}`;
      next = emitEvent(next, { type: 'damageDealt', controller: hit.sourceSide, subject: hit.source,
        ...(hit.target?.instanceId ? { damaged: { card: hit.target, side: hit.targetSide } } : {}),
        payload: { damage: hit.amount, damageBySource: sourceTotals.get(key), isCombat: !!hit.step,
          defender: hit.targetSide, targetKind: hit.targetKind,targetTypeLine:hit.target?effectiveTypeLine(hit.target,statics):null,
          damagedId: hit.targetKind === 'player' || !hit.target?.instanceId ? hit.targetSide : hit.target.instanceId,
          damagedEnteredAt: hit.target?.enteredAt ?? null,
          damageToRecipient: pairTotals.get(pair), firstForRecipient: !pairs.has(pair),
          grantedAbilities,combatTokenGrants,
          firstForSource: !sources.has(key), firstOfRecipients: !met.has(`${hit.step || ''}:${recipientKey(hit)}`) } }, ctx).state;
      met.add(`${hit.step || ''}:${recipientKey(hit)}`);
      sources.add(key);
      pairs.add(pair);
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
      payload: { damage: hit.amount, isCombat: !!hit.step, subjectPower: hit.targetPower,
        source: hit.source, sourceSide: hit.sourceSide } }, ctx).state;
  }
  return next;
};
