export const HOST_DEPARTURE_RETURN=/^when enchanted permanent dies or is put into exile$/i;
// EDHREC cluster 167 — a death some other permanent watches.
export const OBSERVED_DEATH=/^whenever (?:a|an|another) .+ dies$/i;
/** Does a permanent watch other deaths to return the card (the link must be stamped for it)? */
export const observesDeathReturn=ability=>{const shape=departureReturnShape(ability);return !!shape&&OBSERVED_DEATH.test(ability.trigger||'');};

export const departureReturnShape=ability=>{
 if(ability?.kind!=='triggered'||ability.effects?.length!==1)return null;
 const effect=ability.effects[0],trigger=ability.trigger||'';
 if(effect.kind==='returnSubjectHand'&&/^when (?:this aura|.+?) is put into a graveyard from the battlefield$/i.test(trigger))
  return {destination:'hand',control:'owner'};
 if(effect.kind==='returnDepartedBattlefield'&&HOST_DEPARTURE_RETURN.test(trigger))
  return {destination:'battlefield',control:'controller'};
 // EDHREC cluster 167 — an observer's return of the card whose death it
 // watched: Necroskitter's "return that card to the battlefield under your
 // control", Luminous Broodmoth's "return it … under its owner's control
 // with a flying counter on it".
 if(effect.kind==='returnDepartedBattlefield'&&OBSERVED_DEATH.test(trigger))
  return {destination:'battlefield',control:'controller',...(effect.optional?{optional:true}:{})};
 if(effect.kind==='returnDepartedSelf'&&!effect.transformed&&!effect.flipped&&OBSERVED_DEATH.test(trigger))
  return {destination:'battlefield',control:'owner',tapped:effect.tapped===true,...(effect.entryCounters?{entryCounters:effect.entryCounters}:{})};
 // EDHREC cluster 547 — "… transformed under your control" (Harvest Hand): the trigger's controller.
 if(effect.kind==='returnDepartedSelf'&&/^when .+? dies$/i.test(trigger))
  return {destination:'battlefield',control:effect.underYourControl?'controller':'owner',tapped:effect.tapped===true,...(effect.transformed?{transformed:true}:{}),
   // EDHREC cluster 546 — Homura's "return it to the battlefield flipped".
   ...(effect.flipped?{flipped:true}:{}),
   // EDHREC cluster 142 — a granted return's counter and Treasure.
   ...(effect.entryCounters?{entryCounters:effect.entryCounters}:{}),...(effect.treasure?{treasure:true}:{}),
   // EDHREC cluster 280 — Not Dead After All's Role on the creature returned.
   ...(effect.role?{role:effect.role}:{})};
 return null;
};

// Invalidate the link on the first subsequent move, including bulk zone moves.
export const clearMovedDepartureLinks=state=>{
 let next=state;
 for(const [key,cards] of Object.entries(state)){
  if(!/^(player|ai\d*)(Hand|Library|Graveyard|Exile|Battlefield)$/.test(key)||!Array.isArray(cards)||
   !cards.some(c=>c.departureReturn&&c.departureReturn.zoneKey!==key))continue;
  next={...next,[key]:cards.map(c=>{
   if(!c.departureReturn||c.departureReturn.zoneKey===key)return c;
   const clean={...c};delete clean.departureReturn;return clean;
  })};
 }
 return next;
};
