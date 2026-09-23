import {CREATURE_TYPES,creatureTypeNames} from './creatureTypeEffects';
import {computeStatics} from './statics';
import {isEliminated,zoneKey} from './seats';

export const conditionalGraveyardCastOf=text=>{
 const m=String(text||'').trim().match(/^You may cast this card from your graveyard as long as you control an? ([\w -]+)\.?$/i);
 return m&&CREATURE_TYPES.find(t=>t.toLowerCase()===m[1].toLowerCase())||null;
};
export const canCastSelfFromGraveyard=(state,card,controller)=>{
 if(!state||!controller||isEliminated(state,controller)||/\bland\b/i.test(card?.typeLine||'')||
   !state[zoneKey(controller,'Graveyard')]?.some(c=>c.instanceId===card?.instanceId))return false;
 const required=String(card.rulesText||'').split('\n').map(conditionalGraveyardCastOf).filter(Boolean);
 if(!required.length)return false;
 const statics=computeStatics(state);
 return (state[zoneKey(controller,'Battlefield')]||[]).some(c=>!c.phasedOut&&
   creatureTypeNames(c,statics).some(t=>required.includes(t)));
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
