export const sacrificeRollShape=card=>{
 const text=String(card?.rulesText||'').replace(/\([^)]*\)/g,'').trim();
 return /^Each player sacrifices a nontoken creature(?: of their choice)?\. Roll a d20 and add the toughness of the creature you sacrificed this way\.\s*1[—–-]14\s*\|\s*Return a creature card put into a graveyard this way to the battlefield under your control\.\s*15\+\s*\|\s*Return up to two creature cards put into graveyards this way to the battlefield under your control\.?$/i.test(text)
  ? {kind:'sacrificeRollReanimate',sides:20,threshold:15,highMax:2}:null;
};
