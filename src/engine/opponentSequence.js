import {askEachSeat,ask} from './requests';
import {registerResumer} from './resumers';
import {applyMutations} from './mutations';
import {computeStatics,effectiveStats} from './statics';
import {effectiveTypeLine} from './replacements';
import {opponentsOf,liveSeats,seatIsHuman,zoneKey,isEliminated,labelFor} from './seats';
import {orderSimultaneousTriggers} from './events';
import {orderNewControllerTriggers} from './triggerOrder';
import {legalPlayerTargets} from './playerProtection';

const KEY='opponentSequence';
const candidates=(state,controller,shape,stage)=>{
 if(isEliminated(state,controller))return [];
 if(stage==='discard')return state[zoneKey(controller,'Hand')]||[];
 const statics=computeStatics(state);
 return (state[zoneKey(controller,'Battlefield')]||[]).filter(c=>!c.phasedOut&&
  (shape.sacrificeType==='permanent'||shape.sacrificeType.split(' or ').some(type=>new RegExp(`\\b${type}\\b`,'i').test(effectiveTypeLine(c,statics)))));
};
const amount=(shape,stage)=>stage==='discard'?shape.discard:1;
const alive=(state,item)=>state.stack.some(i=>i.instanceId===item.instanceId);
const park=result=>result.request?{...result.state,pendingResolutionChoice:result.request}:result.state;
const deferred=ctx=>({...ctx,resolvingCard:null,deferStateBasedActions:true,deferTriggerAnnouncement:true,forceStackTriggers:true});
const audienceOf=(state,data)=>(data.shape.audience==='all'?liveSeats(state):opponentsOf(state,data.item.controller))
 .filter(side=>(!data.shape.targeted||side===data.item.targetCardId)&&
  (data.stage!=='discard'||!data.shape.discardIfUnable||data.unableSacrifice?.some(r=>r.controller===side)));

const discardPolicy=(state,controller,cards)=>{
 const isLand=c=>/\bland\b/i.test(c.typeLine||'');
 const landsInPlay=(state[zoneKey(controller,'Battlefield')]||[]).filter(isLand).length;
 const lands=cards.filter(isLand),wanted=landsInPlay>=5?0:Math.max(0,4-landsInPlay);
 const surplus=Math.max(0,lands.length-wanted);
 return [...lands.slice(0,surplus),...cards.filter(c=>!isLand(c)).sort((a,b)=>(b.cmc||0)-(a.cmc||0)),...lands.slice(surplus)];
};

const callbacks=(data,ctx)=>({
 decide:(state,controller,answers)=>{
  const cards=candidates(state,controller,data.shape,data.stage),count=Math.min(amount(data.shape,data.stage),cards.length);
  if(!count||!alive(state,data.item))return [];
  if(!seatIsHuman(state,controller)){
   const ranked=data.stage==='discard'?discardPolicy(state,controller,cards):[...cards].sort((a,b)=>(a.cmc||0)-(b.cmc||0)||
    effectiveStats(state,a).power-effectiveStats(state,b).power);
   return ranked.slice(0,count).map(c=>c.instanceId);
  }
  const prior=data.stage==='sacrifice'?answers.flatMap(a=>(a.answer||[]).map(id=>{
   const card=candidates(state,a.seat,data.shape,data.stage).find(c=>c.instanceId===id);
   return card?`${labelFor(a.seat)} chose ${card.name}.`:'';
  })).filter(Boolean).join(' '):'';
  return ask({type:'resolutionChoice',kind:'cards',cards,min:count,max:count,who:controller,audience:controller,
   controller:data.item.controller,sourceCardName:data.item.card.originalCard?.name||data.item.card.name,
   choiceLabel:data.stage==='sacrifice'?`choose a ${data.shape.sacrificeType} to sacrifice`:`choose ${count} card${count===1?'':'s'} to discard`,
   prompt:data.shape.discardIfUnable?(data.stage==='sacrifice'?`${prior}${prior?' ':''}All chosen permanents are sacrificed together. Players unable to sacrifice then discard a card.`:
    'You could not sacrifice a creature or planeswalker. Choose a card to discard.'):
    data.shape.targeted?(data.stage==='sacrifice'?`Choose a ${data.shape.sacrificeType} to sacrifice, then discard a card and lose life.`:
    'Choose a card to discard. Life loss follows; the ability’s controller then draws and gains life.'):
    data.stage==='sacrifice'?`${prior}${prior?' ':''}All chosen permanents are sacrificed together before anyone discards.`:
    'Choose from your hand. Choices stay hidden until all opponents discard together; life loss follows.',
   resumeKey:KEY,remainingSeats:[],answers:[],payload:data});
 },
 settle:(state,answers)=>{
  if(!alive(state,data.item))return state;
  const subjects=answers.filter(a=>!isEliminated(state,a.seat)).map(a=>({controller:a.seat,cardIds:a.answer||[]}));
  // A stale request must never sacrifice a blinked object, spend a card that
  // changed zones, or turn a mandatory instruction into an optional one.
  const stale=subjects.some(({controller,cardIds})=>{
   const pool=candidates(state,controller,data.shape,data.stage);
   return cardIds.length!==Math.min(amount(data.shape,data.stage),pool.length)||cardIds.some(id=>{
    const live=pool.find(c=>c.instanceId===id),old=data.snapshots.find(c=>c.controller===controller&&c.cardId===id);
    return !live||!old||(data.stage==='sacrifice'&&(live.enteredAt??null)!==old.enteredAt);
   });
  });
  if(stale)return beginStage(state,{...data,snapshots:undefined},ctx);
  if(data.stage==='sacrifice'){
   const next=applyMutations(state,[{type:'SACRIFICE_ALL',filter:{side:subjects.map(r=>r.controller),cardIds:subjects.flatMap(r=>r.cardIds)}}],
    data.item.controller,deferred(ctx));
   // EDHREC cluster 273 — no discard printed (Summon: Anima): the loss follows the sacrifice.
   if(!data.shape.discard&&!data.shape.discardIfUnable)return finishSequence(next,data,ctx);
   return beginStage(next,{...data,stage:'discard',snapshots:undefined,
    ...(data.shape.discardIfUnable?{unableSacrifice:subjects.filter(r=>r.cardIds.length===0).map(r=>({controller:r.controller}))}:{})},ctx);
  }
  return finishSequence(applyMutations(state,[{type:'DISCARD_SELECTED',subjects}],data.item.controller,deferred(ctx)),data,ctx);
 }
});

const finishSequence=(state,data,ctx)=>{
  const next=applyMutations({...state,stack:state.stack.filter(i=>i.instanceId!==data.item.instanceId)},
   [...(data.shape.lifeLoss?audienceOf(state,data).map(target=>({type:'CHANGE_LIFE',target,amount:-data.shape.lifeLoss})):[]),
    ...(data.shape.draw?[{type:'DRAW_CARDS',controller:data.item.controller,amount:data.shape.draw}]:[]),
    ...(data.shape.lifeGain?[{type:'CHANGE_LIFE',target:data.item.controller,amount:data.shape.lifeGain}]:[])],
   data.item.controller,{...ctx,resolvingCard:data.item.card,forceStackTriggers:true,deferTriggerAnnouncement:true});
  return orderNewControllerTriggers(orderSimultaneousTriggers(next,data.previousStack),data.previousStack);
};

const beginStage=(state,data,ctx)=>{
 const audience=audienceOf(state,data);
 const snapshots=audience.flatMap(controller=>candidates(state,controller,data.shape,data.stage)
  .map(c=>({controller,cardId:c.instanceId,enteredAt:c.enteredAt??null})));
 const updated={...data,snapshots};
 return park(askEachSeat(state,audience,{...callbacks(updated,ctx),resumeKey:KEY,controller:data.item.controller}));
};

registerResumer(KEY,(request,ctx)=>callbacks(request.payload,ctx));

// CR 101.4 / 608.2c: each instruction finishes for all opponents before the
// next begins. No state-based actions or triggered abilities resolve between
// the sacrifice, discard and life-loss instructions.
export const resolveOpponentSequence=(state,item,shape,ctx={})=>{
 if(shape.targeted&&(item.targetCardId===item.controller||!legalPlayerTargets(state,item.controller,item.card).includes(item.targetCardId)))
  return {handled:true,state:applyMutations({...state,stack:state.stack.filter(i=>i.instanceId!==item.instanceId),
   logHistory:[...state.logHistory,`[Fizzle] "${item.card.originalCard?.name||item.card.name}" has no legal opponent target.`]},[],
   item.controller,{...ctx,resolvingCard:item.card,fizzled:true})};
 return {handled:true,state:beginStage(state,{item,shape,stage:'sacrifice',previousStack:state.stack},ctx)};
};
