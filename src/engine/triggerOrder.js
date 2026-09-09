import {seatIsHuman} from './seats';
import {registerResumer} from './resumers';
import {announceZoneTargets} from './zoneTargets';
import {triggerStage} from './stackCopies';

// Order only the new triggers controlled by this player. Their APNAP slots
// and every pre-existing stack item stay fixed. Choices are in resolution
// order, so the finished group is written back to the stack in reverse.
const chooseNext=(state,controller,targetCardIds,ordered=[],remainingGroups=[])=>{
 const remaining=targetCardIds.filter(id=>!ordered.includes(id)&&state.stack.some(i=>i.instanceId===id));
 if(remaining.length<=1){
  const byId=new Map(state.stack.map(i=>[i.instanceId,i]));
  const sorted=[...ordered,...remaining].reverse().map(id=>byId.get(id)).filter(Boolean);
  let index=0;
  const next={...state,stack:state.stack.map(i=>targetCardIds.includes(i.instanceId)?sorted[index++]:i).filter(Boolean)};
  const [group,...rest]=remainingGroups;
  return group?chooseNext(next,group.controller,group.targetCardIds,[],rest):announceZoneTargets(next);
 }
 const cards=remaining.map(id=>{const item=state.stack.find(i=>i.instanceId===id);return {...item.card,instanceId:id,
  rulesText:item.card.ability?.raw||item.card.rulesText};});
 return {...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'cards',cards,min:1,max:1,
  controller,who:controller,audience:controller,sourceCardName:'Simultaneous triggers',
  choiceLabel:'order your triggered abilities',prompt:`Choose the ability that should resolve ${ordered.length?'next':'first'}.`,
  resumeKey:'triggerOrder',remainingSeats:[],answers:[],payload:{stage:'triggerOrder',index:ordered.length,controller,targetCardIds,ordered,
   ...(remainingGroups.length?{remainingGroups}:{})}}};
};
registerResumer('triggerOrder',request=>({decide:()=>null,settle:(state,answers)=>{
 const {controller,targetCardIds,ordered,remainingGroups=[]}=request.payload;
 const id=answers.at(-1)?.answer?.[0];
 return chooseNext(state,controller,targetCardIds,id?[...ordered,id]:[...ordered,...targetCardIds.filter(id=>!ordered.includes(id))],remainingGroups);
}}));

export const orderCopyEntryTriggers=(state,event,previousStack=[])=>{
 if(event.type!=='etb'||!event.subject?.copyAddedAbilities?.length||state.pendingResolutionChoice)return state;
 const old=new Set(previousStack.map(i=>i.instanceId));
 const group=state.stack.filter(i=>!old.has(i.instanceId)&&i.controller===event.controller);
 return group.length>1&&seatIsHuman(state,event.controller)
   ? chooseNext(state,event.controller,group.map(i=>i.instanceId)) : state;
};

// A resolution can create several triggers at once (exploit and the
// sacrificed creature's death abilities). All exist before targets are chosen.
export const orderNewControllerTriggers=(state,previousStack=[])=>{
 if(state.pendingResolutionChoice)return state;
 const old=new Set(previousStack.map(i=>i.instanceId));
 const fresh=state.stack.filter(i=>!old.has(i.instanceId)&&(i.isTrigger||i.card?.isTrigger));
 const groups=[0,1].flatMap(stage=>[...new Set(fresh.map(i=>i.controller))].filter(controller=>seatIsHuman(state,controller))
  .map(controller=>({controller,targetCardIds:fresh.filter(i=>i.controller===controller&&triggerStage(i)===stage).map(i=>i.instanceId)})))
  .filter(group=>group.targetCardIds.length>1);
 const [group,...remainingGroups]=groups;
 return group?chooseNext(state,group.controller,group.targetCardIds,[],remainingGroups):announceZoneTargets(state);
};

export const orderLifeLossTriggers=(state,event,previousStack=[])=>{
 if(event.type!=='endStep'||state.pendingResolutionChoice)return announceZoneTargets(state);
 const old=new Set(previousStack.map(i=>i.instanceId));
 const fresh=state.stack.filter(i=>!old.has(i.instanceId));
 const controllers=[...new Set(fresh.filter(i=>i.card.ability?.effects?.some(e=>e.kind==='drainEqualLifeLost')).map(i=>i.controller))];
 for(const controller of controllers){
  const group=fresh.filter(i=>i.controller===controller);
  if(group.length<2)continue;
  if(seatIsHuman(state,controller))return chooseNext(state,controller,group.map(i=>i.instanceId));
  // Practice AI resolves other life-loss triggers before doubling the loss.
  const ordered=[...group].sort((a,b)=>Number(!a.card.ability?.effects?.some(e=>e.kind==='drainEqualLifeLost'))-
    Number(!b.card.ability?.effects?.some(e=>e.kind==='drainEqualLifeLost')));
  let index=0;const ids=new Set(group.map(i=>i.instanceId));
  state={...state,stack:state.stack.map(i=>ids.has(i.instanceId)?ordered[index++]:i)};
 }
 return announceZoneTargets(state);
};
