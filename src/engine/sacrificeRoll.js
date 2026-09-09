import {applyMutations,enterBattlefieldBatch,prepareBattlefieldBatch,cloneCandidates,entryOriginOf,entryOriginStillPresent} from './mutations';
import {auraEntryHostRefs} from './auraEntry';
import {registerEntryTransaction,parkEntryTransaction,entryTransactionContext} from './entryTransactions';
import {cloneShapeOf} from './abilities';
import {liveSeats,zoneKey,seatIsHuman,labelFor,isEliminated} from './seats';
import {computeStatics,effectiveStats} from './statics';
import {effectiveTypeLine} from './replacements';
import {registerResumer} from './resumers';
import {performRoll,rollLogLines} from './dice';
import {emitEvent} from './events';

const candidates=(state,controller)=>{
 const statics=computeStatics(state);
 return (state[zoneKey(controller,'Battlefield')]||[]).filter(c=>!c.phasedOut&&!c.isToken&&/\bcreature\b/i.test(effectiveTypeLine(c,statics)));
};
const finish=(state,data,ids,ctx)=>{
 const cards=liveSeats(state).flatMap(side=>state[zoneKey(side,'Graveyard')]||[])
  .filter(c=>ids.includes(c.instanceId)&&data.selected.some(p=>p.cardId===c.instanceId)&&/\bcreature\b/i.test(c.typeLine||'')&&
    (!data.entryOrigins||data.entryOrigins.some(origin=>origin.cardId===c.instanceId&&entryOriginStillPresent(state,origin))));
 // Entry choices see the battlefield before either creature returns.
 if(seatIsHuman(state,data.item.controller))for(const card of cards){
  const shape=cloneShapeOf(card),pool=shape?cloneCandidates(state,card,data.item.controller,shape):[];
  if(pool.length&&data.cloneChoices?.[card.instanceId]===undefined)return ask(state,
   {...data,stage:'clone',targetCardIds:ids,cloneCardId:card.instanceId},data.item.controller,pool,0,1,`choose what ${card.name} copies as it returns (choose none to enter as itself)`);
 }
 const overrides={cloneChoices:data.cloneChoices,eligibleHosts:data.eligibleHosts||auraEntryHostRefs(state),
   auraAttachments:data.auraAttachments,asEntersAnswers:data.asEntersAnswers};
 const plan=prepareBattlefieldBatch(state,cards,data.item.controller,ctx,overrides);
 if(plan.choice){
  const answerKey=plan.choice.deferredBatch?.answerKey??plan.choice.answerKey;
  const entryOrigins=data.entryOrigins||cards.map(card=>entryOriginOf(state,card)).filter(Boolean);
  return parkEntryTransaction(state,plan.choice,{resumeKey:'sacrificeRoll',controller:data.item.controller,context:entryTransactionContext(ctx),
   answerKey,eligibleHosts:overrides.eligibleHosts,origin:entryOrigins.find(origin=>origin.cardId===answerKey),
   payload:{...data,targetCardIds:ids,eligibleHosts:overrides.eligibleHosts,entryOrigins}});
 }
 const entrants=cards.filter(card=>!plan.blockedIds.includes(card.instanceId));
 let next={...state,stack:state.stack.filter(i=>i.instanceId!==data.item.instanceId)};
 const returned=new Set(entrants.map(c=>c.instanceId));
 for(const side of liveSeats(next))next[zoneKey(side,'Graveyard')]=(next[zoneKey(side,'Graveyard')]||[]).filter(c=>!returned.has(c.instanceId));
 next=enterBattlefieldBatch(next,entrants,data.item.controller,{...ctx,deferStateBasedActions:true},{...overrides,preparedEntries:plan.entries});
 return applyMutations(next,[],data.item.controller,{...ctx,resolvingCard:data.item.card});
};
registerEntryTransaction('sacrificeRoll',(state,data,ctx)=>finish(state,data,data.targetCardIds,ctx));
const ask=(state,data,controller,cards,min,max,label)=>({...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'cards',cards,min,max,
 controller:data.item.controller,who:controller,audience:controller,sourceCardName:data.item.card.name,choiceLabel:label,
 resumeKey:'sacrificeRoll',remainingSeats:[],answers:[],payload:data}});

const rollAndReturn=(state,data,ctx)=>{
 const controller=data.item.controller,bonus=data.selected.find(p=>p.controller===controller)?.toughness||0;
 let next=applyMutations(state,[{type:'SACRIFICE_ALL',filter:{cardIds:data.selected.map(p=>p.cardId)}}],controller,{...ctx,resolvingCard:null,deferStateBasedActions:true});
 const roll=performRoll(next,controller,data.shape.sides),result=roll.kept[0]+bonus;
 next={...next,logHistory:[...next.logHistory,...rollLogLines(roll,{controller,sides:data.shape.sides,label:data.item.card.name}),
  `[Dice] ${labelFor(controller)} adds ${bonus} toughness: ${result}.`]};
 next=emitEvent(next,{type:'diceRolled',controller},{...ctx,deferStateBasedActions:true}).state;
 const cards=liveSeats(next).flatMap(side=>(next[zoneKey(side,'Graveyard')]||[]).filter(c=>
  data.selected.some(p=>p.cardId===c.instanceId)&&/\bcreature\b/i.test(c.typeLine||''))
  .map(c=>({...c,targetZoneLabel:`${labelFor(side)}'s graveyard`})));
 const min=result>=data.shape.threshold?0:Math.min(1,cards.length),max=Math.min(result>=data.shape.threshold?data.shape.highMax:1,cards.length);
 if(!cards.length)return finish(next,data,[],ctx);
 if(!seatIsHuman(next,controller))return finish(next,data,[...cards].sort((a,b)=>(b.cmc||0)-(a.cmc||0)).slice(0,max).map(c=>c.instanceId),ctx);
 return ask(next,{...data,stage:'return',result},controller,cards,min,max,`return ${min?'one':'up to '+max} creature${max===1?'':'s'} sacrificed this way (result ${result})`);
};
const select=(state,data,controller,id)=>{
 const card=candidates(state,controller).find(c=>c.instanceId===id);
 return {...data,index:data.index+1,selected:[...data.selected,...(card?[{controller,cardId:id,toughness:effectiveStats(state,card).toughness}]:[])]};
};
const choose=(state,data,controller,id,ctx)=>{
 const card=candidates(state,controller).find(c=>c.instanceId===id);
 const next=card?{...state,logHistory:[...state.logHistory,`[Choice] ${labelFor(controller)} chooses "${card.name}" for ${data.item.card.name}; sacrifices wait for all players' choices.`]}:state;
 return walk(next,select(state,data,controller,id),ctx);
};
const walk=(state,data,ctx)=>{
 if(data.index>=data.turnOrder.length)return rollAndReturn(state,data,ctx);
 const controller=data.turnOrder[data.index],cards=isEliminated(state,controller)?[]:candidates(state,controller);
 if(!cards.length)return walk(state,{...data,index:data.index+1},ctx);
 if(!seatIsHuman(state,controller)){
  const pick=[...cards].sort((a,b)=>(a.cmc||0)-(b.cmc||0))[0];return choose(state,data,controller,pick.instanceId,ctx);
 }
 return ask(state,{...data,stage:'sacrifice'},controller,cards,1,1,'choose a nontoken creature to sacrifice before the die roll');
};
registerResumer('sacrificeRoll',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>{
 const data=request.payload,ids=answers.at(-1).answer;
 if(data.stage==='clone')return finish(state,{...data,cloneChoices:{...data.cloneChoices,[data.cloneCardId]:ids[0]||null}},data.targetCardIds,ctx);
 return data.stage==='return'?finish(state,data,ids,ctx):choose(state,data,request.who,ids[0],ctx);
}}));
export const resolveSacrificeRoll=(state,item,shape,ctx={})=>{
 const seats=liveSeats(state),at=seats.indexOf(item.controller),turnOrder=[...seats.slice(at),...seats.slice(0,at)];
 return {handled:true,state:walk(state,{item,shape,turnOrder,index:0,selected:[]},ctx)};
};
