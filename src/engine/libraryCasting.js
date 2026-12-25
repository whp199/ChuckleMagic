import {libraryCastingOf} from './libraryCastingShape';
import {computeStatics,effectiveStats} from './statics';
import {cardColors} from './colors';
import {creatureTypeNames} from './creatureTypeEffects';
import {isEliminated,seatIsHuman,zoneKey} from './seats';
import {classGatedLines} from './classLevels';
import {turnOrdinal} from './phases';
import {spellManaValue} from './delayedMana';

// EDHREC cluster 304 — every permission on `controller`'s battlefield that
// lets `card` be cast from the top of their library, as { source, shape }.
// `onStack` asks after the cast moved it there (which permission it used).
export const topCastPermissions = (state, card, controller, {onStack=false} = {}) => {
 if(!card?.instanceId||isEliminated(state,controller))return [];
 if(!onStack&&state?.[zoneKey(controller,'Library')]?.[0]?.instanceId!==card.instanceId)return [];
 if(/\bland\b/i.test(card.typeLine||''))return [];
 // Most boards lend no such permission: the statics are asked for only when one does.
 const sources=(state[zoneKey(controller,'Battlefield')]||[]).filter(source=>!source.phasedOut&&classGatedLines(source).some(line=>libraryCastingOf(line)));
 if(!sources.length)return [];
 const statics=computeStatics(state),creature=/\bcreature\b/i.test(card.typeLine||'');
 const allows=(source,shape)=>{
  if(shape.whileAttached&&!source.attachedTo)return false;
  // EDHREC cluster 262 — coven: three or more creatures with different powers.
  if(shape.coven&&new Set((state[zoneKey(controller,'Battlefield')]||[]).filter(c=>!c.phasedOut&&/\bcreature\b/i.test(c.typeLine||''))
    .map(c=>effectiveStats(state,c).power)).size<3)return false;
  // EDHREC cluster 304 — a spell cast this turn (Fortune Teller's Talent); once each turn (Assemble the Players).
  if(shape.ifCastThisTurn&&!(Number(state?.spellsCastThisTurn?.[controller]?.all)>0))return false;
  if(shape.oncePerTurn&&state?.topCastsThisTurn?.[source.instanceId]===turnOrdinal(state))return false;
  if(shape.historic)return /\b(?:artifact|legendary|saga)\b/i.test(card.typeLine||'');
  if(shape.artifactOrColorless)return /\bartifact\b/i.test(card.typeLine||'')||cardColors(card).size===0;
  if(shape.minMv!=null)return spellManaValue({...card,xValue:0})>=shape.minMv;
  // EDHREC cluster 176 — any spell, or one of a subtype.
  if(shape.any)return true;
  if(shape.subtype)return creatureTypeNames(card,statics).some(t=>t.toLowerCase()===shape.subtype)||new RegExp(`\\b${shape.subtype}\\b`,'i').test(card.typeLine||'');
  if(shape.subtypes)return creatureTypeNames(card,statics).some(t=>shape.subtypes.includes(t.toLowerCase()))||shape.subtypes.some(s=>new RegExp(`\\b${s}\\b`,'i').test(card.typeLine||''));
  if(shape.cardType)return new RegExp(`\\b${shape.cardType}\\b`,'i').test(card.typeLine||'');
  if(!creature)return false;
  if(shape.minPower!=null||shape.maxPower!=null){
   const power=Number(card.power);
   return Number.isFinite(power)&&(shape.minPower==null||power>=shape.minPower)&&(shape.maxPower==null||power<=shape.maxPower);
  }
  return !shape.chosenType||!!source.chosenType&&creatureTypeNames(card,statics).some(t=>t.toLowerCase()===String(source.chosenType).toLowerCase());
 };
 return sources.filter(source=>!statics.get(source.instanceId)?.losesAbilities)
  .flatMap(source=>classGatedLines(source).map(libraryCastingOf).filter(shape=>shape&&allows(source,shape)).map(shape=>({source,shape})));
};

export const canCastFromTop = (state, card, controller) => topCastPermissions(state,card,controller).length>0;

// CR 118.9 — the permission that asks life equal to the spell's mana value
// instead of its mana cost (Bolas's Citadel). Beside another permission for
// the same card its controller chooses which one the cast uses: a person's
// answer rides the card as `lifeForTop`, a computer seat pays life while 10
// is left after it.
const topLifeOf = (state, card, controller) => {
 const permissions=topCastPermissions(state,card,controller),life=permissions.filter(p=>p.shape.forLife);
 return {life:life[0]?.source||null,choice:life.length>0&&life.length<permissions.length};
};
/** The source whose life payment `card` may choose or decline for its mana cost, or null when there is nothing to choose. */
export const topLifeChoice = (state, card, controller) => {const {life,choice}=topLifeOf(state,card,controller);return choice?life:null;};
export const topCastForLife = (state, card, controller) => {
 const {life,choice}=topLifeOf(state,card,controller);
 if(!life)return false;
 if(!choice)return true;
 return card.lifeForTop??(!seatIsHuman(state,controller)&&(Number(state[zoneKey(controller,'Life')])||0)-(Number(card.cmc)||0)>=10);
};
/** `card`, the top of `controller`'s library, with the permission every cast path reads when it is cast for life. */
export const withTopPermission = (state, card, controller) => {
 if(topCastForLife(state,card,controller))return {...card,lifeForTop:true,castPermission:{by:controller,free:true,lifeForMana:true,zone:'library'}};
 if(card?.castPermission?.zone!=='library')return card;
 const plain={...card};delete plain.castPermission;return plain;
};

// EDHREC cluster 304 — the permission a cast from the top used: Thundermane
// Dragon's gives the creature haste until end of turn (the cast's haste
// stamp), and Assemble the Players' is spent for the turn when nothing else
// allowed the cast.
export const recordTopCast = (state, stackItem) => {
 if(stackItem?.card?.lifeForTop!==undefined){
  const paid=stackItem.card.lifeForTop,card={...stackItem.card};delete card.lifeForTop;
  stackItem={...stackItem,card};state={...state,stack:state.stack.map(i=>i.instanceId===stackItem.instanceId?stackItem:i)};
  if(paid)return state;
 }
 const card=stackItem?.card,controller=stackItem?.controller;
 const permissions=topCastPermissions(state,card,controller,{onStack:true});
 if(!permissions.length)return state;
 const hasty=permissions.find(p=>p.shape.haste),free=permissions.find(p=>!p.shape.oncePerTurn);
 const used=hasty||free||permissions[0];
 let next=state;
 if(used.shape.haste)next={...next,stack:next.stack.map(i=>i.instanceId===stackItem.instanceId?{...i,card:{...i.card,castManaHasteTurn:turnOrdinal(next)}}:i),
  logHistory:[...next.logHistory,`"${used.source.name}": "${card.name}" gains haste until end of turn.`]};
 if(used.shape.oncePerTurn)next={...next,topCastsThisTurn:{...(next.topCastsThisTurn||{}),[used.source.instanceId]:turnOrdinal(next)}};
 return next;
};
