// Linked exile and a single shared play allowance from Share the Spoils.
const SELF='(?:this enchantment|Share the Spoils)';
const ENTRY=new RegExp(`^When ${SELF} enters(?: the battlefield)?(?: and whenever| or) an opponent loses the game, exile the top card of each player's library\\.?$`,'i');
const PLAY=new RegExp(`^During each player's turn, that player may play a land or cast a spell from among cards exiled with ${SELF}, and they may spend mana as though it were mana of any color to cast that spell\\. When they do, exile the top card of their library\\.?$`,'i');
export const sharedExileKey=source=>`${source.instanceId}:${source.enteredAt??'initial'}:sharedExile`;
export const sharedExileAbility=card=>{
 const raw=String(card?.rulesText||'').split('\n').find(line=>ENTRY.test(line.trim()));
 return raw?{kind:'triggered',sharedExileTop:true,trigger:'When this enchantment enters',costs:[],effects:[{kind:'sharedExileTop',raw}],raw,confidence:'exact'}:null;
};
export const sharedPlayAbility=card=>{
 const raw=String(card?.rulesText||'').split('\n').find(line=>PLAY.test(line.trim()));
 return raw?{kind:'static',sharedExilePlay:true,costs:[],effects:[{kind:'sharedExilePlay',raw}],raw,confidence:'exact'}:null;
};
