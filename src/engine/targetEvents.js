import { findPermanent, isEliminated } from './seats';
import { computeStatics } from './statics';
import { wardCosts } from './targeting';
import { generateInstanceId } from '../services/gameEngine';
import { extraTriggerTimes } from './replacements';
import { emitEvent, orderSimultaneousTriggers } from './events';
import {wardPaymentText} from './wardShape';

// Observe a stack object's newly announced permanent targets exactly once.
// Keeping the previous set also distinguishes a later retarget from a refresh.
export const observeTargetEvents = state => {
  const pending = [];
  let changed = false;
  const stack = (state.stack || []).map(item => {
    if (item.countered) return item;
    const ids = [...new Set([item.targetCardId, ...(item.targetCardIds || [])].filter(Boolean))];
    const before = item.observedTargets || [];
    const newlyTargeted = ids.filter(id=>!before.includes(id)).map(id=>findPermanent(state,id)).filter(Boolean);
    const observed = ids.filter(id=>before.includes(id) || newlyTargeted.some(found=>found.card.instanceId===id));
    if (observed.length===before.length && observed.every(id=>before.includes(id))) return item;
    changed = true;
    for (const target of newlyTargeted) if (!target.card.phasedOut) pending.push({item,target});
    return {...item,observedTargets:observed};
  });
  if (!changed) return state;
  let next = {...state,stack};
  const statics = computeStatics(state);
  const wards = [];
  for (const {item,target} of pending) {
    const event = {type:'becameTarget',controller:target.seat,subject:target.card,
      payload:{sourceSide:item.controller,stackItemId:item.instanceId,isSpell:!item.card?.isTrigger && !item.card?.isAbility && !item.isAbility && !item.isTrigger}};
    if (item.controller !== target.seat && !isEliminated(state,target.seat)) {
      for (const cost of wardCosts(target.card,statics)) {
        // EDHREC cluster 126 — the sacrifice and discard wards ride the trigger as their own payment kinds.
        // EDHREC cluster 285 — and mana with life together.
        const payment=typeof cost==='number'?{cost}:cost.sacrifice?{sacrifice:cost.sacrifice}:cost.discard?{discard:cost.discard}
          :cost.mana!==undefined?{cost:cost.mana,lifeCost:cost.life}:{lifeCost:cost.life},label=wardPaymentText(payment);
        const copies = 1 + extraTriggerTimes(state,target.card,target.seat,event);
        for(let i=0;i<copies;i++) wards.push({instanceId:generateInstanceId('ward'),controller:target.seat,isTrigger:true,
          card:{name:`${target.card.name} Ward ${label}`,typeLine:'Triggered Ability',isTrigger:true,
            instanceId:generateInstanceId('ward_card'),originalCard:target.card,rulesText:`Ward ${cost.life!==undefined?'— Pay ':cost.sacrifice||cost.discard?'— ':''}${label}`},
          ward:{...payment,who:item.controller,stackItemId:item.instanceId},targetCardId:null,countered:false});
      }
    }
    next = emitEvent(next,event).state;
  }
  if (wards.length) next = {...next,stack:[...next.stack,...wards],
    logHistory:[...next.logHistory,...wards.map(w=>`[Ward] "${w.card.originalCard.name}" triggers ward ${wardPaymentText(w.ward)}.`)]};
  return orderSimultaneousTriggers(next,stack);
};
