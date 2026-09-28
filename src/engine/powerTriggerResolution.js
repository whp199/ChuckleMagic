import {powerTriggerShape} from './powerTriggerShape';
import {toMutations} from './abilities';
import {allOf,findPermanent,seatIsHuman,isEliminated,labelFor} from './seats';
import {effectiveStats} from './statics';
import {computeStatics} from './statics';
import {effectiveTypeLine} from './replacements';
import {applyMutations} from './mutations';
import {registerResumer} from './resumers';
import {normalizeCounters} from '../services/rules';

// A blink is a new object. A phased-out object supplies information but
// cannot receive counters; its stats were recorded before phasing removed
// its continuous effects. Neither case substitutes a later battlefield visit.
const objectFor = (state, original, departed) => {
 const live = findPermanent(state,original?.instanceId)?.card;
 const same = c => c?.instanceId === original?.instanceId && (c.enteredAt??null) === (original?.enteredAt??null);
 if(!departed && live && !live.phasedOut && same(live))return {card:live,power:effectiveStats(state,live).power};
 const remembered = departed || allOf(state,'PhasedOut').find(same) || original;
 return {card:null,power:remembered?.lastKnownPower ?? Number(remembered?.power)};
};

export const greatestPowerDrawRecipient = (state,item) => {
 const original=item.triggerContext?.subject,departed=item.triggerContext?.subjectLastKnown;
 const subject=objectFor(state,original,departed),statics=computeStatics(state);
 const power=subject.card&&!/\bcreature\b/i.test(effectiveTypeLine(subject.card,statics))?0:subject.power;
 const who=subject.card?findPermanent(state,subject.card.instanceId)?.seat:departed?.controller||item.triggerContext?.subjectController;
 if(!who||isEliminated(state,who)||!Number.isFinite(power))return null;
 const others=allOf(state,'Battlefield').filter(c=>!c.phasedOut&&/\bcreature\b/i.test(effectiveTypeLine(c,statics)) &&
  !(c.instanceId===original?.instanceId&&(c.enteredAt??null)===(original?.enteredAt??null)));
 return others.every(c=>power>effectiveStats(state,c).power)?who:null;
};
const finishGreatestDraw=(state,itemId,who,accept,ctx)=>{
 const item=state.stack.find(i=>i.instanceId===itemId);if(!item)return state;
 return applyMutations({...state,stack:state.stack.filter(i=>i!==item),logHistory:[...state.logHistory,
  `[Power] "${item.card.originalCard.name}": ${accept&&who?labelFor(who)+' draws a card':'no card is drawn'}.`]},
  accept&&who?[{type:'DRAW_CARDS',controller:who,amount:1}]:[],item.controller,{...ctx,resolvingCard:null,forceStackTriggers:true});
};
registerResumer('greatestPowerDraw',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>
 finishGreatestDraw(state,request.payload.itemId,request.controller,answers.at(-1)?.answer===0,ctx)}));
export const resolvePowerTrigger = (state,item,ctx={}) => {
 const shape = powerTriggerShape(item.card.ability), source = item.card.originalCard;
 if(shape.kind==='entryGreatestPowerDraw'){
  const who=greatestPowerDrawRecipient(state,item);
  if(!who||!seatIsHuman(state,who))return {handled:true,state:finishGreatestDraw(state,item.instanceId,who,true,ctx)};
  return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'options',controller:who,who,audience:who,
   sourceCardName:source.name,choiceLabel:'Greatest power',choiceNote:`${item.triggerContext.subject.name} has the greatest power. Draw a card?`,
   labels:['Draw a card','Decline'],min:1,max:1,resumeKey:'greatestPowerDraw',remainingSeats:[],answers:[],payload:{itemId:item.instanceId}}}};
 }
 const finish = (s,mutations) => ({handled:true,state:applyMutations({
  ...s,stack:s.stack.filter(i=>i.instanceId!==item.instanceId),
  logHistory:[...s.logHistory,`[Power] "${source.name}" resolves its power-based ability.`]
 },mutations,item.controller,{...ctx,resolvingCard:null,forceStackTriggers:true})});
 if(shape.kind === 'entryPowerBranch'){
  const subject = objectFor(state,item.triggerContext?.subject,item.triggerContext?.subjectLastKnown);
  return finish(state,subject.power >= shape.minPower ? [{type:'DRAW_CARDS',controller:item.controller,amount:shape.draw}] :
   subject.card ? [{type:'ADD_COUNTER',cardId:subject.card.instanceId,counterType:'+1/+1',amount:shape.counters}] : []);
 }
 const before = objectFor(state,source,item.triggerContext?.sourceLastKnown);
 // Counter replacements apply before the token count is measured. No SBA
 // or triggered choice interrupts the instructions of this one ability.
 const counted = applyMutations(state,before.card ? [{type:'ADD_COUNTER',cardId:before.card.instanceId,counterType:'+1/+1',amount:1}] : [],
  item.controller,{...ctx,resolvingCard:null,forceStackTriggers:true,deferStateBasedActions:true,deferTriggerAnnouncement:true});
 const after = objectFor(counted,source,item.triggerContext?.sourceLastKnown);
 // EDHREC cluster 166 — Anim Pakal counts its +1/+1 counters, and its
 // attacking tokens join the declaration's (first) defender.
 const amount = shape.countFrom === 'plusCounters'
  ? Number(normalizeCounters(after.card || item.triggerContext?.sourceLastKnown || {})['+1/+1']) || 0
  : Math.max(0,after.power);
 const defender = item.triggerContext?.payload?.defender ?? item.triggerContext?.payload?.defenders?.[0];
 return finish(counted,Number.isFinite(amount) && amount > 0 ? toMutations({effects:[{...shape.token,amount}]},{state:counted,controller:item.controller,sourceCard:source,
  ...(defender ? {defender} : {})}) : []);
};
