import {compileAbilities} from './abilities';
import {selfTapDamage,selfTapAbility,selfManaTapToken,selfManaTapAbility,observedTapType,manaTapWatcherShape,emblemTapType,attachedTapType,attachedManaTapType} from './tappedTriggerShape';
import {quotedEmblemsOf,quotedEmblemCard} from './quotedEmblem';
import {allOf,findPermanent,isEliminated,seatsOf,zoneKey} from './seats';
import {computeStatics,hasLostAllAbilities} from './statics';
import {effectiveTypeLine,extraTriggerTimes} from './replacements';
import {creatureTypeNames} from './creatureTypeEffects';
import {effectTimestamp} from './effectTimestamps';
import {hasHauntedOneGrant} from './grantedTriggers';
import {matchTriggeredAbilities} from './abilityTriggers';
import {readTriggerPhrase} from './triggerReading';
import {says,saying} from './fieldTexts';
import {rememberReads} from './rememberedReads';

export {hasHauntedOneGrant} from './grantedTriggers';

const sameObject = (a,b) => a?.instanceId===b?.instanceId&&(a?.enteredAt??null)===(b?.enteredAt??null);

const MANA_COLOR_KEYS = ['W', 'U', 'B', 'R', 'G'];
export const manaColorsFromBundle = bundle => MANA_COLOR_KEYS.filter(c => (bundle?.[c] || 0) > 0);
export const manaByCardIdFromPlan = tapPlan => {
 const map = {};
 for (const t of (tapPlan || [])) {
  if (t.preFloated || t.noTap) continue;
  const cols = manaColorsFromBundle(t.produces);
  if (cols.length) map[t.instanceId] = [...new Set([...(map[t.instanceId] || []), ...cols])];
 }
 return map;
};

// Record the ability when the tap happens. Costs can remove its source or
// its Background before the ability is put on the stack (CR 603.3).
// Nearly no table has a word about a tap: then there is nothing to look for.
const saysTapped = text => /\bbecomes? tapped\b/i.test(text);
const hearsTap = rememberReads(card => compileAbilities(card).some(a => a.kind==='triggered'&&/\btap(?:s|ped)?\b/i.test(a.trigger||'')));
const anyoneHearsTaps = state => !!state.emblems?.length||seatsOf(state).some(seat=>{
 const field=state[zoneKey(seat,'Battlefield')]||[];
 return says(field,saysTapped)||field.some(hearsTap);
});
export const tappedTriggerRecords = (state,ids,options={}) => ids.length&&anyoneHearsTaps(state)?recordsOf(state,ids,options):[];
/** The same for creatures declared as attackers in this order. */
export const attackTapRecords = (state,ids,together) =>
 ids.length&&anyoneHearsTaps(state)?ids.flatMap(id=>recordsOf(state,[id],{together})):[];
const recordsOf = (state,ids,{forMana=false,manaByCardId=null,together=new Set()}={}) => {
 const wanted=new Set(ids),statics=computeStatics(state);
 return [...tapWatcherRecords(state,statics,wanted,together),...seatsOf(state).flatMap(controller => (state[zoneKey(controller,'Battlefield')]||[]).flatMap(subject => {
  if(!wanted.has(subject.instanceId)||subject.phasedOut||isEliminated(state,controller))return [];
  const copies=1+extraTriggerTimes(state,subject,controller,{type:'tapped',controller,subject});
  const printed=[...(hasLostAllAbilities(statics,subject)?[]:compileAbilities(subject).filter(ability=>selfTapDamage(ability)||selfTapAbility(ability,subject)||forMana&&(selfManaTapToken(ability)||selfManaTapAbility(ability))).flatMap(ability=>
    Array.from({length:copies},()=>({controller,subject:{...subject},ability})))),...observedTapRecords(state,statics,controller,subject),
    ...emblemTapRecords(state,statics,controller,subject),...attachedTapRecords(state,statics,controller,subject,{forMana,manaColors:manaByCardId?.[subject.instanceId]||null}),
    ...(forMana?manaTapWatcherRecords(state,statics,controller,subject):[])];
  if(!subject.isCommander||!/\bcreature\b/i.test(effectiveTypeLine(subject,statics)))return printed;
  const loss=statics.get(subject.instanceId),owner=subject.owner||controller;
  const lossAt=Math.max(loss?.abilityLossAt??-1,...(subject.controlEffects||[])
   .filter(e=>e.lockAbilitiesAndCombat).map(e=>e.timestamp??Infinity));
  const backgrounds=(state[zoneKey(owner,'Battlefield')]||[]).filter(c=>!c.phasedOut&&!hasLostAllAbilities(statics,c)&&hasHauntedOneGrant(c.rulesText)&&
   (!loss?.losesAbilities||effectTimestamp(c)>(lossAt<0?Infinity:lossAt))&&
   (!subject.vanillaOf||effectTimestamp(c)>(subject.vanillaOf.abilityLossAt??Infinity)));
  return [...printed,...backgrounds.flatMap(background=>Array.from({length:copies},()=>({controller,subject:{...subject},
   grantedTap:{kind:'hauntedOne',sourceId:subject.instanceId,sourceEnteredAt:subject.enteredAt??null,
    sourceName:background.name,creatureTypes:creatureTypeNames(subject,statics)}})))];
 }))];
};

// Every other printed "becomes tapped": each permanent on the table is asked
// about each permanent tapped (abilityTriggers.js). "One or more … become
// tapped" is one trigger for all that were tapped together (CR 603.2c):
// `together` remembers it where they are recorded one by one (an attack).
const tapWatcherRecords = (state,statics,wanted,together) => {
 const seats=seatsOf(state).filter(seat=>!isEliminated(state,seat));
 const tapped=seats.flatMap(seat=>(state[zoneKey(seat,'Battlefield')]||[]).filter(c=>wanted.has(c.instanceId)&&!c.phasedOut).map(subject=>({seat,subject})));
 if(!tapped.length)return [];
 return seats.flatMap(controller=>saying(state[zoneKey(controller,'Battlefield')],saysTapped)
  .filter(source=>!source.phasedOut&&!hasLostAllAbilities(statics,source)).flatMap(source=>{
   const key=ability=>`${source.instanceId}|${ability.id}`;
   return tapped.flatMap(({seat,subject})=>matchTriggeredAbilities(source,'becameTapped',{state,controller,subjectController:seat,subject,happening:true})
    .filter(ability=>!ability.unreadTrigger&&!ofItsOwnShape(ability,source)&&!together.has(key(ability))).flatMap(ability=>{
     if(readTriggerPhrase(ability.trigger,source).many)together.add(key(ability));
     const copies=1+extraTriggerTimes(state,source,controller,{type:'tapped',controller:seat,subject});
     return Array.from({length:copies},()=>({controller,subject:{...subject},source:{...source},ability,tap:{type:'becameTapped',controller:seat,subject:{...subject}}}));
    }));
  }));
};
// "You may": its player is asked as it resolves, which the readers around this one do not do (Judge of Currents).
const isMay = ability => /\byou may\b/i.test(ability.effectText||ability.raw||'');
// The shapes recorded by the readers around this one.
const ofItsOwnShape = (ability,source) => !!(selfTapDamage(ability)||selfTapAbility(ability,source)||(observedTapType(ability)&&!isMay(ability))||attachedTapType(ability));

// EDHREC cluster 178 — the watchers on the tapped permanent's side (Magda):
// the subject must be a creature of the named type as it is now.
const observedTapRecords = (state,statics,controller,subject) => {
 if(!/\bcreature\b/i.test(effectiveTypeLine(subject,statics)))return [];
 return (state[zoneKey(controller,'Battlefield')]||[]).filter(source=>!source.phasedOut&&!hasLostAllAbilities(statics,source)).flatMap(source=>
  compileAbilities(source).flatMap(ability=>{
   const type=observedTapType(ability);
   if(!type||isMay(ability)||(type!=='creature'&&!creatureTypeNames(subject,statics).includes(type)))return [];
   const copies=1+extraTriggerTimes(state,source,controller,{type:'tapped',controller,subject});
   return Array.from({length:copies},()=>({controller,subject:{...subject},source:{...source},ability}));
  }));
};

// EDHREC cluster 543 — the emblems of the tapped permanent's controller
// (Tezzeret, Betrayer of Flesh): the subject must be an artifact as it is
// now. An emblem is no permanent: nothing doubles or removes its trigger.
const emblemTapRecords = (state,statics,controller,subject) => {
 if(!state.emblems?.length||!/\bartifact\b/i.test(effectiveTypeLine(subject,statics)))return [];
 return quotedEmblemsOf(state,controller).flatMap(emblem=>{
  const source=quotedEmblemCard(emblem);
  return compileAbilities(source).filter(ability=>emblemTapType(ability)==='artifact').map(ability=>({controller,subject:{...subject},source,ability}));
 });
};

// EDHREC cluster 558 — the Auras attached to the tapped permanent (Relic
// Putrescence), on any seat: the permanent must be of the type it enchants.
// EDHREC cluster 562 — and Fortifications on a fortified land (Darksteel Garrison, C.A.M.P.).
const attachedTapRecords = (state,statics,subjectSeat,subject,{forMana=false,manaColors=null}={}) => {
 const typeLine=effectiveTypeLine(subject,statics);
 return seatsOf(state).filter(seat=>!isEliminated(state,seat)).flatMap(seat=>(state[zoneKey(seat,'Battlefield')]||[])
  .filter(source=>source.attachedTo===subject.instanceId&&!source.phasedOut&&!hasLostAllAbilities(statics,source)).flatMap(source=>compileAbilities(source).filter(ability=>{
   const type=attachedTapType(ability)||(forMana?attachedManaTapType(ability):null);
   return !!type&&(type==='permanent'||new RegExp(`\\b${type}\\b`,'i').test(typeLine));
  }).flatMap(ability=>{
   const copies=1+extraTriggerTimes(state,source,seat,{type:'tapped',controller:subjectSeat,subject});
   return Array.from({length:copies},()=>({controller:seat,subject:{...subject},source:{...source},ability,subjectController:subjectSeat,...(manaColors?.length?{manaColors}:{})}));
  })));
};

// EDHREC cluster 185 — Manabarbs on any seat, for a land tapped for mana.
// EDHREC cluster 433 — and an opponent's land or artifact (Vorinclex, Treasure Nabber).
const manaTapWatcherRecords = (state,statics,subjectSeat,subject) => {
 const typeLine=effectiveTypeLine(subject,statics);
 return seatsOf(state).filter(seat=>!isEliminated(state,seat)).flatMap(seat=>(state[zoneKey(seat,'Battlefield')]||[])
  .filter(source=>!source.phasedOut&&!hasLostAllAbilities(statics,source)).flatMap(source=>compileAbilities(source).filter(ability=>{
   const shape=manaTapWatcherShape(ability);
   return !!shape&&new RegExp(`\\b${shape.type}\\b`,'i').test(typeLine)&&(!shape.opponent||seat!==subjectSeat);
  }).flatMap(ability=>{
   const copies=1+extraTriggerTimes(state,source,seat,{type:'tapped',controller:subjectSeat,subject});
   return Array.from({length:copies},()=>({controller:seat,subject:{...subject},source:{...source},ability,subjectController:subjectSeat}));
  })));
};

export const collectTappedTriggers = (before,after,options={}) => {
 const now=new Map();
 for(const c of allOf(after,'Battlefield'))if(c&&!now.has(c.instanceId))now.set(c.instanceId,c);
 const ids=allOf(before,'Battlefield').filter(c=>!c.tapped&&!c.phasedOut).filter(c=>{
  const next=now.get(c.instanceId);
  return next?.tapped&&!next.phasedOut&&sameObject(c,next);
 }).map(c=>c.instanceId);
 return ids.length?tappedTriggerRecords(after,ids,options):[];
};

export const queueTappedTriggers = (state,records) => records.length?
 {...state,pendingTappedTriggers:[...(state.pendingTappedTriggers||[]),...records]}:state;

// Source information is read on resolution. If it leaves first, retain its
// actual departure types, including changes made after the tap (CR 608.2h).
export const rememberTappedSource = (state,card,{left=true}={}) => {
 const remember=record=>record?.kind==='hauntedOne'&&record.sourceId===card.instanceId&&
  record.sourceEnteredAt===(card.enteredAt??null)?{...record,creatureTypes:creatureTypeNames(card),sourceLeft:left}:record;
 const update=item=>{
  const grantedTap=remember(item.card?.grantedTap);
  const original=item.card?.copyInstruction?.original;
  const rememberedOriginal=original?update(original):null;
  if(grantedTap===item.card?.grantedTap&&(!original||rememberedOriginal===original))return item;
  return {...item,card:{...item.card,...(grantedTap?{grantedTap}:{}),...(original?
   {copyInstruction:{...item.card.copyInstruction,original:rememberedOriginal}}:{})}};
 };
 return {...state,stack:(state.stack||[]).map(update),...(state.pendingTappedTriggers?.length?
  {pendingTappedTriggers:state.pendingTappedTriggers.map(r=>({...r,grantedTap:remember(r.grantedTap)}))}:{})};
};

export const hauntedOneMutations = (state,item) => {
 const data=item.card.grantedTap,found=findPermanent(state,data.sourceId);
 const source=!data.sourceLeft&&found&&(found.card.enteredAt??null)===data.sourceEnteredAt?found.card:null;
 const statics=computeStatics(state),types=source?creatureTypeNames(source,statics):data.creatureTypes;
 const ids=(state[zoneKey(item.controller,'Battlefield')]||[]).filter(c=>!c.phasedOut&&c!==source&&
  /\bcreature\b/i.test(effectiveTypeLine(c,statics))&&creatureTypeNames(c,statics).some(t=>types.includes(t))).map(c=>c.instanceId);
 // "It" still refers to the same permanent after a control or type change.
 if(source&&!source.phasedOut)ids.push(source.instanceId);
 return ids.length?[{type:'GRANT_TEMP',cardIds:ids,tempPower:2,flags:['undying']}]:[];
};
