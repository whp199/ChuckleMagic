export const HOST_DEPARTURE_RETURN=/^when enchanted permanent dies or is put into exile$/i;

export const departureReturnShape=ability=>{
 if(ability?.kind!=='triggered'||ability.effects?.length!==1)return null;
 const effect=ability.effects[0],trigger=ability.trigger||'';
 if(effect.kind==='returnSubjectHand'&&/^when (?:this aura|.+?) is put into a graveyard from the battlefield$/i.test(trigger))
  return {destination:'hand',control:'owner'};
 if(effect.kind==='returnDepartedBattlefield'&&HOST_DEPARTURE_RETURN.test(trigger))
  return {destination:'battlefield',control:'controller'};
 if(effect.kind==='returnDepartedSelf'&&/^when .+? dies$/i.test(trigger))
  return {destination:'battlefield',control:'owner',tapped:effect.tapped===true,...(effect.transformed?{transformed:true}:{}),
   // EDHREC cluster 142 — a granted return's counter and Treasure.
   ...(effect.entryCounters?{entryCounters:effect.entryCounters}:{}),...(effect.treasure?{treasure:true}:{})};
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
