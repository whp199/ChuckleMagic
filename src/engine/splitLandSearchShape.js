import {zoneKey} from './seats';

// Spell mastery replaces the search count; it is not a second search.
export const splitLandSearchShape=card=>{
 if(!/\b(?:instant|sorcery)\b/i.test(card?.typeLine||'')||card?.isAbility||card?.isTrigger)return null;
 const text=String(card.rulesText||'').replace(/\s+/g,' ').trim();
 if(!/^Search your library for up to two basic Forest cards, reveal those cards, and put one onto the battlefield tapped and the rest into your hand\. Then shuffle(?: your library)?\. Spell mastery [—–-] If there are two or more instant and\/or sorcery cards in your graveyard, search your library for up to three basic Forest cards instead of two\.?$/i.test(text))return null;
 return {kind:'search',filter:{types:['land'],basicOnly:true,subtypes:['forest']},destination:'battlefield',amount:2,tapped:true,reveal:true,splitRestToHand:true,spellMasteryAmount:3};
};
export const splitLandSearchLimit=(state,controller,spec)=>(state[zoneKey(controller,'Graveyard')]||[])
 .filter(c=>/\b(?:instant|sorcery)\b/i.test(c.typeLine||'')).length>=2?spec.spellMasteryAmount:spec.amount;
export const splitLandSearchCandidates=(state,controller)=>(state[zoneKey(controller,'Library')]||[])
 .filter(c=>/\bbasic\b/i.test(c.typeLine||'')&&/\bland\b/i.test(c.typeLine||'')&&/\bforest\b/i.test(c.typeLine||''));
