import {hasKeywordWithStatics,normalizeCounters} from '../services/rules';
import {computeStatics} from './statics';
import {extraTriggerTimes} from './replacements';
import {isEliminated,zoneKey,labelFor} from './seats';
import {applyMutations} from './mutations';

// The two keywords that return a creature that died: undying (CR 702.93), if it
// had no +1/+1 counter on it and with one, and persist (CR 702.79), its mirror
// image in -1/-1 counters.
export const RETURN_KEYWORDS={undying:{word:'Undying',counter:'+1/+1'},persist:{word:'Persist',counter:'-1/-1'}};

const instances=(card,keyword,statics)=>{
 if(!hasKeywordWithStatics(card,keyword,statics))return 0;
 const rec=statics.get(card.instanceId),lost=rec?.losesAbilities;
 const granted=(card.tempKeywordGrants||[]).filter(g=>g.keyword===keyword&&(!lost||g.timestamp>rec.abilityLossAt)).length;
 const printed=lost?0:Math.max((String(card.rulesText||'').match(new RegExp(`(?:^|[,;]\\s*)${keyword}(?=\\s*\\(|\\s*[,;.]|\\s*$)`,'gim'))||[]).length,
  card.keywords?.some(k=>String(k).toLowerCase()===keyword)?1:0);
 const staticGrants=(rec?.grantedKeywords||[]).filter(k=>String(k).toLowerCase()===keyword).length;
 const legacy=!lost&&!printed&&!granted&&!staticGrants&&card[keyword]===true?1:0;
 return printed+granted+staticGrants+legacy;
};

// Both read the departing object's counters and abilities, while the
// return remembers only the new card object in its owner's graveyard.
export const undyingTriggersFor=(state,event,ctx,makeId)=>{
 const source=event.subject;
 if(event.type!=='dies'||event.leftGame||source?.phasedOut||!source?.instanceId||isEliminated(state,event.controller))return {state,items:[]};
 const before=ctx.beforeBattlefieldState||state,statics=computeStatics(before),counters=normalizeCounters(source);
 const returning=Object.keys(RETURN_KEYWORDS).filter(k=>!((counters[RETURN_KEYWORDS[k].counter]||0)>0))
  .map(kind=>({kind,count:instances(source,kind,statics)})).filter(r=>r.count);
 if(!returning.length)return {state,items:[]};
 const owner=source.owner||event.controller,key=zoneKey(owner,'Graveyard');
 const card=(state[key]||[]).find(c=>c.instanceId===source.instanceId),objectId=card?.graveyardObjectId||makeId('graveyard');
 const next=card?{...state,[key]:state[key].map(c=>c===card?{...c,graveyardObjectId:objectId}:c)}:state;
 const items=returning.flatMap(({kind,count})=>Array.from({length:count*(1+extraTriggerTimes(before,source,event.controller,event))},()=>({
  instanceId:makeId('trigger'),controller:event.controller,isTrigger:true,
  card:{instanceId:makeId('trigger_card'),name:`${source.name} — ${RETURN_KEYWORDS[kind].word}`,typeLine:'Triggered Ability',isTrigger:true,
   originalCard:source,keywordReturn:{kind,owner,cardId:source.instanceId,graveyardObjectId:objectId},
   rulesText:`Return that card to the battlefield under its owner’s control with a ${RETURN_KEYWORDS[kind].counter} counter on it.`}
 })));
 return {state:next,items};
};

export const resolveUndying=(state,item,ctx)=>{
 const record=item.card.keywordReturn,{word,counter}=RETURN_KEYWORDS[record.kind],key=zoneKey(record.owner,'Graveyard');
 const card=!isEliminated(state,record.owner)&&(state[key]||[]).find(c=>c.instanceId===record.cardId&&c.graveyardObjectId===record.graveyardObjectId);
 const next={...state,stack:state.stack.filter(i=>i.instanceId!==item.instanceId),logHistory:[...state.logHistory,
  card?`[${word}] "${card.name}" returns under ${labelFor(record.owner)}'s control with a ${counter} counter.`:
   `[${word}] "${item.card.originalCard.name}" is no longer the same card in its owner's graveyard.`]};
 return {handled:true,state:applyMutations(next,card?[{type:'MOVE_CARD',cardId:card.instanceId,to:'battlefield',controller:record.owner,
  entryCounters:{[counter]:1},keywordReturn:record.kind}]:[],item.controller,ctx)};
};
