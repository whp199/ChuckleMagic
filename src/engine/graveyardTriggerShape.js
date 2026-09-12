const selfReference=(ref,source)=>/^this (?:creature|artifact|enchantment|permanent)$/i.test(ref)||
 [source?.name,source?.name?.split(',')[0]].some(name=>name&&name.toLowerCase()===ref.toLowerCase());
export const graveyardTriggerAbility=(raw,source)=>{
 const draw=/^Whenever one or more (land|creature|artifact) cards are put into your graveyard from anywhere, draw a card\.?$/i.exec(raw.trim());
 const drain=/^Whenever a card is put into an opponent's graveyard from anywhere, if (.+?) has (three|\d+) or more ([\w+/-]+) counters on it, you may have that player lose (\d+) life\. If you do, you gain (\d+) life\.?$/i.exec(raw.trim());
 const effect=draw?{kind:'graveyardArrivalDraw',cardType:draw[1].toLowerCase(),amount:1}:
  drain&&selfReference(drain[1],source)?{kind:'graveyardArrivalDrain',counterType:drain[3].toLowerCase(),
    minCounters:drain[2].toLowerCase()==='three'?3:Number(drain[2]),amount:Number(drain[4]),gain:Number(drain[5])}:null;
 return effect?{kind:'triggered',timing:'triggered',costs:[],raw,trigger:raw.split(',')[0],effects:[effect],
  ...(drain?{interveningIf:{kind:'sourceCounters',counterType:effect.counterType,min:effect.minCounters}}:{}),confidence:'exact'}:null;
};
export const graveyardTriggerAbilities=source=>String(source?.rulesText||'').split('\n').map(raw=>graveyardTriggerAbility(raw,source)).filter(Boolean);
export const graveyardArrivalEffect=ability=>ability?.effects?.length===1&&
 ['graveyardArrivalDraw','graveyardArrivalDrain'].includes(ability.effects[0].kind)?ability.effects[0]:null;
