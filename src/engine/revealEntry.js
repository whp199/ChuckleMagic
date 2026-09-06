import {applyMutations,enterBattlefieldBatch,cloneCandidates} from './mutations';
import {cloneShapeOf} from './abilities';
import {zoneKey,seatIsHuman,findPermanent,labelFor} from './seats';
import {shuffle} from '../services/gameEngine';
import {registerResumer} from './resumers';

const finish=(state,item,revealed,hit,cloneId,ctx)=>{
  const controller=item.controller,key=zoneKey(controller,'Library'),ids=new Set(revealed.map(c=>c.instanceId));
  const source=findPermanent(state,item.card.originalCard.instanceId)?.card || item.card.originalCard;
  let next={...state,stack:state.stack.filter(i=>i.instanceId!==item.instanceId),
    [key]:[...(state[key]||[]).filter(c=>!ids.has(c.instanceId)),...shuffle(revealed.filter(c=>c.instanceId!==hit?.instanceId))]};
  if(hit)next=enterBattlefieldBatch(next,[hit],controller,{...ctx,deferStateBasedActions:true},
    {cloneChoices:cloneId!==undefined?{[hit.instanceId]:cloneId}:undefined});
  next={...next,logHistory:[...next.logHistory,`${revealed.length-(hit?1:0)} revealed card(s) go to the bottom of ${labelFor(controller)}'s library in a random order.`]};
  return applyMutations(next,[{type:'CHANGE_LIFE',target:controller,amount:-revealed.length,isDamage:true,
    sourceCard:source,sourceSide:controller,sourceName:source.name}],controller,{...ctx,resolvingCard:item.card});
};

registerResumer('revealEntry',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>{
  const {item,revealed,hit}=request.payload,ids=answers.at(-1)?.answer;
  return finish(state,item,revealed,hit,Array.isArray(ids)?ids[0]??null:null,ctx);
}}));

// Reveal, optional replacement choice, entry, and self-damage are one resolution.
// A clone chooses before entering; the source ability stays on the stack while
// the serialized choice is pending so no player gets an intervening response.
export const resolveRevealEntry = (state,item,shape,ctx={})=>{
  const controller=item.controller,library=state[zoneKey(controller,'Library')]||[];
  const index=library.findIndex(c=>new RegExp(`\\b${shape.cardType}\\b`,'i').test(c.typeLine||''));
  const revealed=index<0?library:library.slice(0,index+1),hit=index<0?null:library[index];
  const next={...state,logHistory:[...state.logHistory,`[Reveal] ${labelFor(controller)} reveals ${revealed.map(c=>c.name).join(', ')||'no cards'} for "${item.card.originalCard.name}".`]};
  const clone=hit&&cloneShapeOf(hit),candidates=clone?cloneCandidates(next,hit,controller,clone).filter(c=>!c.phasedOut):[];
  if(seatIsHuman(next,controller)&&candidates.length)return {...next,pendingResolutionChoice:{
    type:'resolutionChoice',kind:'cards',sourceCardName:hit.name,controller,who:controller,audience:controller,
    prompt:`Choose what ${hit.name} enters as a copy of, or choose none`,cards:candidates,min:0,max:1,
    resumeKey:'revealEntry',remainingSeats:[],answers:[],payload:{item,revealed,hit}
  }};
  return finish(next,item,revealed,hit,undefined,ctx);
};
