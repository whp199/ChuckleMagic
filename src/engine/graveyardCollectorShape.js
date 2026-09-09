export const GRAVEYARD_COLLECT_LINE=/^Whenever a creature card is put into an opponent's graveyard from anywhere, you may pay life equal to its mana value\. If you do, put it onto the battlefield under your control\. It's a Warlock in addition to its other types\.?$/i;
export const WARLOCK_EXILE_LINE=/^If a Warlock you control would die, exile it instead\.?$/i;
export const graveyardCollectorAbility=card=>{
 const raw=String(card?.rulesText||'').split('\n').find(line=>GRAVEYARD_COLLECT_LINE.test(line.trim()));
 return raw?{kind:'triggered',graveyardCollector:true,trigger:"a creature card is put into an opponent's graveyard from anywhere",
  raw,effects:[{kind:'graveyardCollect',raw}],confidence:'exact'}:null;
};
