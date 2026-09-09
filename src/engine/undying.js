import {hasKeywordWithStatics,normalizeCounters} from '../services/rules';
import {computeStatics} from './statics';
import {extraTriggerTimes} from './replacements';
import {isEliminated,zoneKey,labelFor} from './seats';
import {applyMutations} from './mutations';

const instances=(card,statics)=>{
 if(!hasKeywordWithStatics(card,'undying',statics))return 0;
 const rec=statics.get(card.instanceId),lost=rec?.losesAbilities;
 const granted=(card.tempKeywordGrants||[]).filter(g=>g.keyword==='undying'&&(!lost||g.timestamp>rec.abilityLossAt)).length;
 const printed=lost?0:Math.max((String(card.rulesText||'').match(/(?:^|[,;]\s*)undying(?=\s*\(|\s*[,;.]|\s*$)/gim)||[]).length,
  card.keywords?.some(k=>String(k).toLowerCase()==='undying')?1:0);
 const staticGrants=(rec?.grantedKeywords||[]).filter(k=>String(k).toLowerCase()==='undying').length;
 const legacy=!lost&&!printed&&!granted&&!staticGrants&&card.undying===true?1:0;
 return printed+granted+staticGrants+legacy;
};

// CR 702.93: read the departing object's counters and abilities, while the
// return remembers only the new card object in its owner's graveyard.
export const undyingTriggersFor=(state,event,ctx,makeId)=>{
 const source=event.subject;
 if(event.type!=='dies'||event.leftGame||source?.phasedOut||!source?.instanceId||isEliminated(state,event.controller)||
  (normalizeCounters(source)['+1/+1']||0)>0)return {state,items:[]};
 const before=ctx.beforeBattlefieldState||state,statics=computeStatics(before),count=instances(source,statics);
 if(!count)return {state,items:[]};
 const owner=source.owner||event.controller,key=zoneKey(owner,'Graveyard');
 const card=(state[key]||[]).find(c=>c.instanceId===source.instanceId),objectId=card?.graveyardObjectId||makeId('graveyard');
 const next=card?{...state,[key]:state[key].map(c=>c===card?{...c,graveyardObjectId:objectId}:c)}:state;
 const keywordReturn={kind:'undying',owner,cardId:source.instanceId,graveyardObjectId:objectId};
 const items=Array.from({length:count*(1+extraTriggerTimes(before,source,event.controller,event))},()=>({
  instanceId:makeId('trigger'),controller:event.controller,isTrigger:true,
  card:{instanceId:makeId('trigger_card'),name:`${source.name} — Undying`,typeLine:'Triggered Ability',isTrigger:true,
   originalCard:source,keywordReturn,rulesText:'Return that card to the battlefield under its owner’s control with a +1/+1 counter on it.'}
 }));
 return {state:next,items};
};

export const resolveUndying=(state,item,ctx)=>{
 const record=item.card.keywordReturn,key=zoneKey(record.owner,'Graveyard');
 const card=!isEliminated(state,record.owner)&&(state[key]||[]).find(c=>c.instanceId===record.cardId&&c.graveyardObjectId===record.graveyardObjectId);
 const next={...state,stack:state.stack.filter(i=>i.instanceId!==item.instanceId),logHistory:[...state.logHistory,
  card?`[Undying] "${card.name}" returns under ${labelFor(record.owner)}'s control with a +1/+1 counter.`:
   `[Undying] "${item.card.originalCard.name}" is no longer the same card in its owner's graveyard.`]};
 return {handled:true,state:applyMutations(next,card?[{type:'MOVE_CARD',cardId:card.instanceId,to:'battlefield',controller:record.owner,
  entryCounters:{'+1/+1':1},keywordReturn:'undying'}]:[],item.controller,ctx)};
};
