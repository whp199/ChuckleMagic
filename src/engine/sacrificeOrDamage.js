import { applyMutations } from './mutations';
import { computeStatics, effectiveStats } from './statics';
import { effectiveTypeLine } from './replacements';
import { findPermanent, seatIsHuman, zoneKey, labelFor } from './seats';
import { sacrificeOrDamageTargetSpec, zoneTargetLegal } from './zoneTargets';
import { registerResumer } from './resumers';

const poolFor=(state,seat)=>{
  const statics=computeStatics(state);
  return (state[zoneKey(seat,'Battlefield')]||[]).filter(c=>!c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c,statics)));
};
const finish=(state,item,ability,cardId,ctx)=>{
  const popped={...state,stack:(state.stack||[]).filter(i=>i.instanceId!==item.instanceId)};
  if(!zoneTargetLegal(state,sacrificeOrDamageTargetSpec(ability),item.controller,item.targetCardId)) return popped;
  const victim=poolFor(state,item.targetCardId).find(c=>c.instanceId===cardId);
  const snapshot=item.triggerContext?.sourceLastKnown||item.card.originalCard;
  const source=findPermanent(state,snapshot?.instanceId);
  const amount=ability.effects[0].amount;
  const muts=victim?[{type:'MOVE_CARD',cardId:victim.instanceId,to:'graveyard',sacrifice:true}]:[
    {type:'CHANGE_LIFE',target:item.targetCardId,amount:-amount,isDamage:true,
      sourceCard:source?.card||snapshot,sourceSide:source?.seat||snapshot?.controller||item.controller}
  ];
  return applyMutations({...popped,logHistory:[...popped.logHistory,
    `[Choice] ${labelFor(item.targetCardId)} ${victim?`sacrifices "${victim.name}"`:`chooses to take ${amount} damage`} for "${item.card.originalCard.name}".`]},muts,item.controller,ctx);
};

registerResumer('sacrificeOrDamage',(request,ctx)=>({
  decide:()=>null,
  settle:(state,answers)=>finish(state,request.payload.item,request.payload.ability,
    request.payload.ids[answers.at(-1)?.answer],ctx)
}));

export const resolveSacrificeOrDamage=(state,item,ability,ctx={})=>{
  const pool=poolFor(state,item.targetCardId);
  if(!zoneTargetLegal(state,sacrificeOrDamageTargetSpec(ability),item.controller,item.targetCardId) || !pool.length)
    return {handled:true,state:finish(state,item,ability,null,ctx)};
  const amount=ability.effects[0].amount;
  if(!seatIsHuman(state,item.targetCardId)){
    const weakest=[...pool].sort((a,b)=>(a.cmc||0)-(b.cmc||0)||effectiveStats(state,a).power-effectiveStats(state,b).power)[0];
    const sacrifice=(state[zoneKey(item.targetCardId,'Life')]||0)<=amount+5 || (weakest.cmc||0)<=2;
    return {handled:true,state:finish(state,item,ability,sacrifice?weakest.instanceId:null,ctx)};
  }
  return {handled:true,requests:[{type:'chooseOne',sourceCardName:item.card.originalCard.name,
    who:item.targetCardId,audience:item.targetCardId,controller:item.controller,min:1,max:1,
    labels:[...pool.map(c=>`Sacrifice ${c.name}`),`Take ${amount} damage`],
    resumeKey:'sacrificeOrDamage',remainingSeats:[],answers:[],payload:{item,ability,ids:pool.map(c=>c.instanceId)}}]};
};
