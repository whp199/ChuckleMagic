import {applyMutations} from './mutations';
import {registerResumer} from './resumers';
import {seatIsHuman,zoneKey} from './seats';
import {computeStatics} from './statics';
import {effectiveTypeLine} from './replacements';

export const loyaltyChoiceShape=ability=>ability?.effects?.length===1&&['rummageUpTo','sacrificeReanimate','artifactReturnEmblem'].includes(ability.effects[0].kind)?ability.effects[0]:null;
const finish=(state,item,shape,ids,ctx)=>{
 const side=item.controller,pop={...state,stack:state.stack.filter(i=>i.instanceId!==item.instanceId)};
 if(shape.kind==='rummageUpTo')return applyMutations(pop,[{type:'DISCARD',controller:side,cardIds:ids,amount:ids.length},
  {type:'DRAW_CARDS',controller:side,amount:ids.length}],side,ctx);
 return applyMutations(pop,ids.length?[{type:'MOVE_CARD',cardId:ids[0],to:'graveyard',sacrifice:true},
  {type:'MOVE_CARD',cardId:item.targetCardId,to:'battlefield',controller:side}]:[],side,ctx);
};
registerResumer('loyaltyCardChoice',(request,ctx)=>({decide:()=>null,
 settle:(state,answers)=>finish(state,request.payload.item,request.payload.shape,answers.at(-1).answer,ctx)}));
export const resolveLoyaltyChoice=(state,item,shape,ctx={})=>{
 const side=item.controller,rummage=shape.kind==='rummageUpTo',statics=computeStatics(state);
 const cards=(state[zoneKey(side,rummage?'Hand':'Battlefield')]||[]).filter(c=>rummage||!c.phasedOut&&new RegExp(`\\b${shape.cardType}\\b`,'i').test(effectiveTypeLine(c,statics)));
 if(!cards.length)return finish(state,item,shape,[],ctx);
 if(!seatIsHuman(state,side)){
  const ranked=[...cards].sort((a,b)=>Number(b.isToken)-Number(a.isToken)||(a.cmc||0)-(b.cmc||0));
  const max=rummage?Math.min(shape.max,(state[zoneKey(side,'Library')]||[]).length):1;
  return finish(state,item,shape,ranked.slice(0,max).map(c=>c.instanceId),ctx);
 }
 return {...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'cards',cards,min:rummage?0:1,max:rummage?Math.min(shape.max,cards.length):1,
  controller:side,who:side,audience:side,sourceCardName:item.card.originalCard.name,choiceLabel:rummage?'discard, then draw that many':'sacrifice an artifact to return the announced target',
  resumeKey:'loyaltyCardChoice',remainingSeats:[],answers:[],payload:{item,shape}}};
};
