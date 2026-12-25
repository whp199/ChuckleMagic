import {commanderHandCandidates} from './commanderHandShape';
import {commanderEntry,updateCommander} from './commandZone';
import {zoneKey,seatIsHuman,labelFor} from './seats';
import {registerResumer} from './resumers';
import {markCommanderHome} from './commanderHome';

const finish=(state,itemId,cardId)=>{
 const item=state.stack.find(i=>i.instanceId===itemId);if(!item)return state;
 const card=commanderHandCandidates(state,item.controller).find(c=>c.instanceId===cardId),key=zoneKey(item.controller,'CommandZone');
 const next={...state,stack:state.stack.filter(i=>i!==item),logHistory:[...state.logHistory,card?
  `[Command zone] ${labelFor(item.controller)} puts "${card.name}" into their hand.`:
  `[Command zone] "${item.card.originalCard.name}": no commander is available to put into hand.`]};
 return card?{...next,[key]:updateCommander(state[key],card,{inZone:false}),
  [zoneKey(item.controller,'Hand')]:[...(state[zoneKey(item.controller,'Hand')]||[]),markCommanderHome({...card,owner:item.controller,isCommander:true},'hand')]}:next;
};
registerResumer('commanderToHand',(req)=>({decide:()=>null,settle:(state,answers)=>finish(state,req.payload.itemId,answers.at(-1)?.answer?.[0])}));
export const resolveCommanderToHand=(state,item)=>{
 const cards=commanderHandCandidates(state,item.controller);
 if(cards.length<=1||!seatIsHuman(state,item.controller)){
  const zone=state[zoneKey(item.controller,'CommandZone')];
  const best=[...cards].sort((a,b)=>(commanderEntry(zone,b)?.taxCount||0)-(commanderEntry(zone,a)?.taxCount||0));
  return {handled:true,state:finish(state,item.instanceId,best[0]?.instanceId)};
 }
 return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'cards',
  controller:item.controller,who:item.controller,audience:item.controller,sourceCardName:item.card.originalCard.name,
  prompt:'Choose one commander to put into your hand.',cards,min:1,max:1,resumeKey:'commanderToHand',
  remainingSeats:[],answers:[],payload:{itemId:item.instanceId}}}};
};
