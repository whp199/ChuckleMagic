import {nextEffectTimestamp} from './effectTimestamps';
export const parseAnthemEmblem = text => {
 const m=String(text||'').trim().match(/^you get an emblem with "creatures you control get ([+-]\d+)\/([+-]\d+)(?: and have (flying|first strike|double strike|vigilance|trample|haste|lifelink|deathtouch|hexproof|indestructible))?\."\.?$/i);
 return m?{kind:'anthemEmblem',power:Number(m[1]),toughness:Number(m[2]),keywords:m[3]?[m[3].toLowerCase()]:[]}:null;
};
export const anthemEmblemShape = ability => ability?.effects?.length===1&&ability.effects[0].kind==='anthemEmblem'?ability.effects[0]:null;
export const addAnthemEmblem = (state,controller,shape,source,makeId) => {
 const timestamp=nextEffectTimestamp(state),name=(source?.name||'Creature')+' Emblem';
 return {...state,entryOrdinal:timestamp,emblems:[...(state.emblems||[]),{id:makeId('emblem'),controller,kind:'creatureAnthem',name,power:shape.power,toughness:shape.toughness,keywords:shape.keywords,enteredAt:timestamp}],
  logHistory:[...(state.logHistory||[]),`${controller.toUpperCase()} gets a ${name}.`]};
};
