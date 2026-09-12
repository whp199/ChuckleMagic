// These grants belong to the creature dealing damage. Capture
// them with the damage event so removing its Equipment in response is harmless.
export const damageTokenAtom=text=>{
 const match=/^create that many (Treasure|Clue|Food) tokens?\.?$/i.exec(String(text||'').trim());
 return match?{kind:'damageTokens',token:match[1].toLowerCase()}:null;
};
export const damageTokenGrant=line=>{
 const match=/^(?:Equipped|Enchanted) creature (?:gets [+-]\d+\/[+-]\d+ and )?has (?:trample and )?"(Whenever this creature deals combat damage to a player(?: or planeswalker)?, (create that many (?:Treasure|Clue|Food) tokens?\.?))"\.?$/i.exec(String(line||'').trim());
 const atom=match&&damageTokenAtom(match[2]);
 return atom?{raw:match[1],trigger:match[1].split(',')[0],effects:[atom],targets:/or planeswalker/i.test(match[1])?['player','planeswalker']:['player']}:null;
};
export const damageTokenGrants=card=>String(card?.rulesText||'').split('\n').map(damageTokenGrant).filter(Boolean);
export const grantedDamageTokenAbility=(grant,index)=>({
 id:`damageTokenGrant:${index}`,kind:'triggered',confidence:'exact',costs:[],scope:'self',
 raw:grant.raw,trigger:grant.trigger,effects:grant.effects,grantedDamageTokens:true
});
