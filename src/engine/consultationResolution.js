import {compiledSpellEffects} from './abilities';
import {consultationShape} from './consultationShape';
import {applyMutations} from './mutations';
import {registerResumer} from './resumers';
import {zoneKey,seatIsHuman,labelFor} from './seats';
import {cardNameChoicesForCard,cardHasName,normalizeCardName,validCardNameAnswer} from './cardNames';

export const consultationForItem = item => consultationShape(compiledSpellEffects(item?.card));
const library = (s,item) => s[zoneKey(item.controller,'Library')] || [];
const namesOf = c => c.layout==='split' ? String(c.name).split(' // ') : [String(c.name).split(' // ')[0]];
const finish = (state,item,ctx,message) => applyMutations({...state,stack:state.stack.filter(i=>i.instanceId!==item.instanceId),
 logHistory:[...state.logHistory,`[Exile until] "${item.card.name}": ${message}.`]},[],item.controller,{...ctx,resolvingCard:item.card});
const move = (state,item,card,from,to,ctx) => applyMutations(state,[{type:'MOVE_CARD',cardId:card.instanceId,from,to,controller:item.controller}],
 item.controller,{...ctx,deferStateBasedActions:true,resolvingCard:null});
const request = (item,payload,fields) => ({type:'resolutionChoice',controller:item.controller,who:item.controller,audience:item.controller,
 sourceCardName:item.card.name,resumeKey:'consultation',remainingSeats:[],answers:[],payload:{itemId:item.instanceId,...payload},...fields});
const nameRequest = (state,item) => request(item,{stage:'name'},{kind:'cardName',nonland:false,
 // Names are suggestions, sorted without revealing library order. The existing
 // name picker can also verify any other printed card name through Scryfall.
 names:[...new Set(['Forest',...library(state,item).flatMap(c=>cardNameChoicesForCard(c))])].sort()});
const pactRequest = (item,data,card) => request(item,{...data,stage:'pact',cardId:card.instanceId},{kind:'options',min:1,max:1,
 choiceNote:`${card.name} was exiled. Put it into your hand or continue exiling.`,labels:[`Put ${card.name} into your hand`,'Continue exiling']});

const named = (state,item,name,ctx) => {
 let next=state; const shape=consultationForItem(item);
 for(const c of library(next,item).slice(0,shape.skip))next=move(next,item,c,'library','exile',ctx);
 const remaining=library(next,item),index=remaining.findIndex(c=>cardHasName(c,name));
 const revealed=remaining.slice(0,index<0?remaining.length:index+1),picked=index<0?null:remaining[index];
 // The revealed card enters the hand; the other revealed cards are exiled.
 if(picked)next=move(next,item,picked,'library','hand',ctx);
 for(const c of revealed)if(c!==picked)next=move(next,item,c,'library','exile',ctx);
 return finish(next,item,ctx,`${labelFor(item.controller)} named "${name}" and ${picked?`reveals and puts "${picked.name}" into their hand`:'finds no card with that name'}`);
};

const pact = (state,item,data,ctx) => {
 let next=state,seen=[...(data.seen || [])],exiledIds=[...(data.exiledIds || [])];
 // Iteration rather than recursion: an arbitrary valid deck may contain
 // hundreds of cards. Stop even when a replacement prevents a zone change.
 while(library(next,item).length){
  const card=library(next,item)[0],duplicate=namesOf(card).some(name=>seen.includes(normalizeCardName(name)));
  next=move(next,item,card,'library','exile',ctx);
  if(library(next,item).some(c=>c.instanceId===card.instanceId))return finish(next,item,ctx,'the next card could not be exiled');
  exiledIds.push(card.instanceId);
  if(duplicate)return finish(next,item,ctx,`a second card named "${card.name}" was exiled; no card is put into hand`);
  seen=[...new Set([...seen,...namesOf(card).map(normalizeCardName)])];
  const exiled=next[zoneKey(item.controller,'Exile')]?.find(c=>c.instanceId===card.instanceId);
  if(!exiled)continue;
  if(seatIsHuman(next,item.controller))return {...next,pendingResolutionChoice:pactRequest(item,{seen,exiledIds},exiled)};
  if(!/\bland\b/i.test(card.typeLine))return finish(move(next,item,exiled,'exile','hand',ctx),item,ctx,`${labelFor(item.controller)} puts "${card.name}" into their hand`);
 }
 return finish(next,item,ctx,'the library is empty');
};

export const resolveConsultation = (state,item,ctx={}) => {
 const shape=consultationForItem(item);
 if(shape.mode==='pact')return {handled:true,state:pact(state,item,{},ctx)};
 if(seatIsHuman(state,item.controller))return {handled:true,state:{...state,pendingResolutionChoice:nameRequest(state,item)}};
 // Choose without using the position past the six-card exile as foreknowledge.
 const pick=[...library(state,item)].sort((a,b)=>(Number(b.cmc)||0)-(Number(a.cmc)||0)||a.name.localeCompare(b.name))[0];
 return {handled:true,state:named(state,item,namesOf(pick||{name:'Forest'})[0],ctx)};
};

registerResumer('consultation',(req,ctx)=>({decide:()=>null,settle:(state,answers)=>{
 const data=req.payload,item=state.stack.find(i=>i.instanceId===data.itemId),shape=consultationForItem(item),answer=answers.at(-1)?.answer;
 if(!shape)return state;
 if(data.stage==='name')return validCardNameAnswer(req,answer)?named(state,item,answer.name,ctx):state;
 const card=state[zoneKey(item.controller,'Exile')]?.find(c=>c.instanceId===data.cardId);
 if(answer===0&&card)return finish(move(state,item,card,'exile','hand',ctx),item,ctx,`${labelFor(item.controller)} puts "${card.name}" into their hand`);
 return pact(state,item,data,ctx);
}}));

export const validConsultationRequest = (state,req) => {
 const data=req?.payload,item=state.stack?.find(i=>i.instanceId===data?.itemId),shape=consultationForItem(item);
 if(!shape||!seatIsHuman(state,item.controller))return false;
 let expected;
 if(shape.mode==='named'&&data.stage==='name')expected=nameRequest(state,item);
 if(shape.mode==='pact'&&data.stage==='pact'){
  if(!Array.isArray(data.seen)||!Array.isArray(data.exiledIds)||!data.exiledIds.length||new Set(data.exiledIds).size!==data.exiledIds.length||data.cardId!==data.exiledIds.at(-1))return false;
  const cards=data.exiledIds.map(id=>state[zoneKey(item.controller,'Exile')]?.find(c=>c.instanceId===id));
  if(cards.some(c=>!c))return false;
  const seen=cards.flatMap(namesOf).map(normalizeCardName);
  if(new Set(seen).size!==seen.length||JSON.stringify(data.seen)!==JSON.stringify(seen))return false;
  expected=pactRequest(item,{seen,exiledIds:data.exiledIds},cards.at(-1));
 }
 return !!expected&&JSON.stringify(req)===JSON.stringify(expected);
};
