export const SACRIFICE_RETURN_LINE=/^Whenever an opponent sacrifices a nontoken permanent, put that card onto the battlefield under your control\.?$/i;
export const sacrificeReturnAbility=card=>{
 const raw=String(card?.rulesText||'').split('\n').find(line=>SACRIFICE_RETURN_LINE.test(line.trim()));
 return raw?{kind:'triggered',sacrificeReturn:true,trigger:'Whenever an opponent sacrifices a nontoken permanent',
  costs:[],effects:[{kind:'returnSacrificed',raw}],raw,confidence:'exact'}:null;
};

// Zone changes invalidate the link even when an effect later returns the same
// card to that zone. This also covers bulk moves that bypass MOVE_CARD.
export const clearMovedSacrificeLinks=state=>{
 let next=state;
 for(const [key,cards] of Object.entries(state)){
  if(!/^(player|ai\d*)(Hand|Library|Graveyard|Exile|Battlefield)$/.test(key)||!Array.isArray(cards)||
   !cards.some(c=>c.sacrificeReturn&&c.sacrificeReturn.zoneKey!==key))continue;
  next={...next,[key]:cards.map(c=>{
   if(!c.sacrificeReturn||c.sacrificeReturn.zoneKey===key)return c;
   const clean={...c};delete clean.sacrificeReturn;return clean;
  })};
 }
 return next;
};
