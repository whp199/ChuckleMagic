import {liveSeats,zoneKey,isEliminated,opponentsOf} from './seats';
import {normalizeCounters} from '../services/rules';

// Fixed, printed mana costs. Variable and nonmana suspend costs need their
// own choices before this reader may advertise the hand action.
export const SUSPEND_LINE = /^suspend\s+(\d+)\s*[—–-]\s*((?:\{(?:\d+|[WUBRGC])\}\s*)+)\.?$/i;
export const suspendCost = card => {
 const lines=String(card?.rulesText||'').replace(/\([^)]*\)/g,'').split('\n').map(s=>s.trim());
 const entries=lines.filter(line=>/^suspend\b/i.test(line));
 const match=entries.length===1&&SUSPEND_LINE.exec(entries[0]);
 return match&&Number.isSafeInteger(Number(match[1]))?{count:Number(match[1]),manaCost:match[2].trim()}:null;
};
export const hasSuspend = card => /(?:^|\n)suspend\b/i.test(card?.rulesText||'')||card?.keywords?.some(k=>String(k).toLowerCase()==='suspend')||!!card?.gainedSuspend;
export const suspended = card => hasSuspend(card)&&(normalizeCounters(card).time||0)>0;
export const SUSPEND_GRAVEYARD_LINE=/^Whenever a card is put into an opponent's graveyard from anywhere, if this card is suspended, you may remove a time counter from this card\.?$/i;
export const suspendGraveyardObserver=card=>String(card?.rulesText||'').split('\n').some(line=>SUSPEND_GRAVEYARD_LINE.test(line.trim()));
export const hasSuspendGraveyardObserver=state=>liveSeats(state).some(side=>(state[zoneKey(side,'Exile')]||[]).some(c=>suspended(c)&&suspendGraveyardObserver(c)));
export const suspendedCard = (state,record) => !isEliminated(state,record.controller)&&
 (state[zoneKey(record.controller,'Exile')]||[]).find(c=>c.instanceId===record.cardId&&c.suspendId===record.suspendId);
export const suspendTrigger = (card,controller,action,makeId) => ({
 instanceId:makeId('stack'),controller,isTrigger:true,
 card:{instanceId:makeId('trigger'),name:`${card.name} Suspend`,typeLine:'Triggered Ability',isTrigger:true,originalCard:card,
  suspend:{action,controller,cardId:card.instanceId,suspendId:card.suspendId},
  rulesText:action==='cast'?'You may cast this card without paying its mana cost. If it is a creature spell, it gains haste until you lose control of it.':action==='graveyard'?'If this card is suspended, you may remove a time counter from it.':'If this card is suspended, remove a time counter from it.'}
});
export const suspendTriggersFor = (state,event,makeId) => {
 if(event.type==='graveyardArrival'){
  const items=[];let next=state;
  for(const side of liveSeats(state)){
   if(!opponentsOf(state,side).includes(event.controller))continue;
   const key=zoneKey(side,'Exile');
   const cards=(next[key]||[]).map(card=>{
    if(!suspended(card)||!suspendGraveyardObserver(card))return card;
    const source=card.suspendId?card:{...card,suspendId:makeId('suspend')};
    items.push(suspendTrigger(source,side,'graveyard',makeId));return source;
   });
   if(items.length)next={...next,[key]:cards};
  }
  return {state:next,items};
 }
 if(event.type!=='upkeep')return {state,items:[]};
 if(!liveSeats(state).includes(event.controller))return {state,items:[]};
 const key=zoneKey(event.controller,'Exile'),items=[];
 const cards=(state[key]||[]).map(card=>{
  if(!suspended(card))return card;
  const next=card.suspendId?card:{...card,suspendId:makeId('suspend')};
  items.push(suspendTrigger(next,event.controller,'tick',makeId));return next;
 });
 return {state:items.length?{...state,[key]:cards}:state,items};
};
