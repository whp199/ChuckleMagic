// These grants belong to the creature dealing damage. Capture
// them with the damage event so removing its Equipment in response is harmless.
export const damageTokenAtom=text=>{
 const t=String(text||'').trim();
 const match=/^create that many (Treasure|Clue|Food) tokens?\.?$/i.exec(t);
 if(match)return {kind:'damageTokens',token:match[1].toLowerCase()};
 // EDHREC cluster 141 — Power Fist: "put that many +1/+1 counters on it" —
 // the creature that dealt the damage, sized by what it dealt that player.
 if(/^put that many \+1\/\+1 counters on it\.?$/i.test(t))return {kind:'counter',amount:'X',xFrom:{kind:'eventAmount'},counterType:'+1/+1',target:'this creature'};
 return null;
};
export const damageTokenGrant=line=>{
 const match=/^(?:Equipped|Enchanted) creature (?:gets [+-]\d+\/[+-]\d+ and )?has (?:trample and )?"(Whenever this creature deals combat damage to a player(?: or planeswalker)?, ((?:create that many (?:Treasure|Clue|Food) tokens?|put that many \+1\/\+1 counters on it)\.?))"\.?$/i.exec(String(line||'').trim());
 const atom=match&&damageTokenAtom(match[2]);
 return atom?{raw:match[1],trigger:match[1].split(',')[0],effects:[atom],targets:/or planeswalker/i.test(match[1])?['player','planeswalker']:['player']}:null;
};
export const damageTokenGrants=card=>String(card?.rulesText||'').split('\n').map(damageTokenGrant).filter(Boolean);
export const grantedDamageTokenAbility=(grant,index)=>({
 id:`damageTokenGrant:${index}`,kind:'triggered',confidence:'exact',costs:[],scope:'self',
 raw:grant.raw,trigger:grant.trigger,effects:grant.effects,grantedDamageTokens:true
});
