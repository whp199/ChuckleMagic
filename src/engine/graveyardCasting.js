import {CREATURE_TYPES,creatureTypeNames} from './creatureTypeEffects';
import {computeStatics,parseCountPhrase,evaluateCount} from './statics';
import {isEliminated,zoneKey} from './seats';

// A printed permission to cast this card from its owner's graveyard: a
// creature type the controller must control (Gravecrawler), no condition at
// all (EDHREC cluster 188: Squee, the Immortal — "or from exile" too), or a
// count (The Indomitable: "three or more tapped Pirates and/or Vehicles").
export const selfGraveyardCastShape=text=>{
 const t=String(text||'').trim();
 const always=t.match(/^You may cast this card from your graveyard( or from exile)?\.?$/i);
 if(always)return {always:true,...(always[1]?{exile:true}:{})};
 const typed=t.match(/^You may cast this card from your graveyard as long as you control an? ([\w -]+)\.?$/i);
 const type=typed&&CREATURE_TYPES.find(x=>x.toLowerCase()===typed[1].toLowerCase());
 if(type)return {type};
 const counted=t.match(/^You may cast this card from your graveyard as long as you control (one|two|three|four|five|\d+) or more (.+?)\.?$/i);
 const count=counted&&parseCountPhrase(`${counted[2]} you control`);
 const n=counted&&({one:1,two:2,three:3,four:4,five:5}[counted[1].toLowerCase()]??Number(counted[1]));
 return count&&Number.isFinite(n)?{count,min:n}:null;
};
// The type name for the typed form (as before), the shape for the others.
export const conditionalGraveyardCastOf=text=>{const shape=selfGraveyardCastShape(text);return shape?(shape.type||shape):null;};
/** EDHREC cluster 188 — "… or from exile" (Squee): the exile half, stamped as it lands there. */
export const printedExileSelfCast=card=>String(card?.rulesText||'').split('\n').some(line=>selfGraveyardCastShape(line)?.exile);
export const canCastSelfFromGraveyard=(state,card,controller)=>{
 if(!state||!controller||isEliminated(state,controller)||/\bland\b/i.test(card?.typeLine||'')||
   !state[zoneKey(controller,'Graveyard')]?.some(c=>c.instanceId===card?.instanceId))return false;
 const shapes=String(card.rulesText||'').split('\n').map(selfGraveyardCastShape).filter(Boolean);
 if(!shapes.length)return false;
 const statics=computeStatics(state);
 return shapes.some(shape=>shape.always||
   (shape.type&&(state[zoneKey(controller,'Battlefield')]||[]).some(c=>!c.phasedOut&&creatureTypeNames(c,statics).includes(shape.type)))||
   (shape.count&&(evaluateCount(shape.count,state,controller,{statics})??0)>=shape.min));
};

/** Whole Oracle grant clauses; reminder text does not change the grant. */
export const graveyardGrantOf = text => {
 const line=String(text||'').replace(/\([^)]*\)/g,'').trim();
 if(/^Each nonland card in your graveyard has escape\. The escape cost is equal to the card's mana cost plus exile three other cards from your graveyard\.?$/i.test(line))return {keyword:'escape',exile:3};
 if(/^During your turn, nonland permanent cards in your graveyard have retrace\.?$/i.test(line))return {keyword:'retrace',permanent:true,ownTurn:true};
 // EDHREC cluster 133 — Lier, Disciple of the Drowned.
 if(/^Each instant and sorcery card in your graveyard has flashback\. The flashback cost is equal to that card's mana cost\.?$/i.test(line))return {keyword:'flashback',types:['instant','sorcery']};
 return null;
};
export const graveyardGrants = (state,card,controller) => {
 if(!state||!controller||isEliminated(state,controller)||/\bland\b/i.test(card?.typeLine||'')||
   !state[zoneKey(controller,'Graveyard')]?.some(c=>c.instanceId===card?.instanceId))return [];
 const statics=computeStatics(state),result=[];
 for(const source of state[zoneKey(controller,'Battlefield')]||[]){
  if(source.phasedOut||statics.get(source.instanceId)?.losesAbilities)continue;
  for(const line of String(source.rulesText||'').split('\n')){
   const grant=graveyardGrantOf(line);
   if(!grant||!card.manaCost||grant.ownTurn&&state.activePlayer!==controller||grant.permanent&&!/\b(?:artifact|creature|enchantment|planeswalker|battle)\b/i.test(card.typeLine||''))continue;
   if(grant.types&&!grant.types.some(t=>new RegExp(`\\b${t}\\b`,'i').test(card.typeLine||'')))continue;
   if(!result.some(g=>g.keyword===grant.keyword))result.push(grant);
  }
 }
 return result;
};
