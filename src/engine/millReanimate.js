// Mill-then-reanimate: Extract from Darkness's "Each player mills two cards.
// Then you put a creature card from a graveyard onto the battlefield under
// your control" — one pick across every graveyard — and, EDHREC cluster 112,
// Breach the Multiverse's per-player form: "For each player, choose a
// creature or planeswalker card in that player's graveyard. Put those cards
// onto the battlefield under your control. Then each creature you control
// becomes a Phyrexian in addition to its other types." The human is asked one
// graveyard at a time (a parked choice per graveyard that holds a candidate),
// an engine seat takes the biggest mana value from each; the type is added
// for good on the stamp effectiveTypeLine reads (ADD_PERMANENT_TYPES).
import {applyMutations} from './mutations';
import {registerResumer} from './resumers';
import {liveSeats,seatIsHuman,zoneKey,labelFor,apnapOrder} from './seats';

const typeRe=types=>new RegExp(`\\b(?:${(types||['creature']).join('|')})\\b`,'i');
const candidatesOf=(state,side,types)=>(state[zoneKey(side,'Graveyard')]||[]).filter(c=>typeRe(types).test(c.typeLine||''));
const best=cards=>[...cards].sort((a,b)=>(b.cmc||0)-(a.cmc||0))[0];
const ownerOf=(state,id)=>liveSeats(state).find(side=>(state[zoneKey(side,'Graveyard')]||[]).some(c=>c.instanceId===id));

const finish=(state,item,ids,ctx,shape={})=>{
 const wanted=new Set((Array.isArray(ids)?ids:[ids]).filter(Boolean));
 const taken=liveSeats(state).flatMap(side=>(state[zoneKey(side,'Graveyard')]||[]).filter(c=>wanted.has(c.instanceId)&&typeRe(shape.types).test(c.typeLine||'')).map(c=>({card:c,side})));
 const popped={...state,stack:state.stack.filter(i=>i.instanceId!==item.instanceId)};
 const muts=taken.map(({card})=>({type:'MOVE_CARD',cardId:card.instanceId,to:'battlefield',controller:item.controller}));
 if(shape.perPlayer){
  const line=taken.length
   ? `${labelFor(item.controller)} takes ${taken.map(({card,side})=>`"${card.name}" from ${labelFor(side)}'s graveyard`).join(', ')} under their control.`
   : `no ${(shape.types||['creature']).join(' or ')} card to take from any graveyard.`;
  muts.unshift({type:'LOG_MESSAGE',message:`[Spell] "${item.card.name}": ${line}`});
  if(shape.addTypes?.length)muts.push({type:'ADD_PERMANENT_TYPES',controller:item.controller,types:shape.addTypes,scope:'creatures',sourceName:item.card.name});
 }
 return applyMutations(popped,muts,item.controller,{...ctx,resolvingCard:item.card});
};

// The next graveyard with something to take, parked as a one-card choice; null when none is left.
const parkNextGraveyard=(state,item,shape,remaining,picks)=>{
 for(let i=0;i<remaining.length;i++){
  const side=remaining[i];
  const cards=candidatesOf(state,side,shape.types);
  if(!cards.length)continue;
  return {...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'cards',cards:cards.map(c=>({...c,targetZoneLabel:`${labelFor(side)}'s graveyard`})),min:1,max:1,
   controller:item.controller,who:item.controller,audience:item.controller,sourceCardName:item.card.name,
   choiceLabel:`card from ${labelFor(side)}'s graveyard to put onto the battlefield under your control`,
   resumeKey:'millReanimate',remainingSeats:[],answers:[],payload:{item,shape,side,remaining:remaining.slice(i+1),picks}}};
 }
 return null;
};

registerResumer('millReanimate',(request,ctx)=>({decide:()=>null,
 settle:(state,answers)=>{
  const id=answers.at(-1)?.answer?.[0],data=request.payload;
  if(!id||!(request.cards||[]).some(c=>c.instanceId===id))return {...state,pendingResolutionChoice:request};
  if(!data.shape?.perPlayer)return finish(state,data.item,id,ctx,data.shape||{});
  // The pick must still be in the graveyard it was offered from.
  if(ownerOf(state,id)!==data.side)return {...state,pendingResolutionChoice:request};
  const picks=[...(data.picks||[]),id];
  return parkNextGraveyard(state,data.item,data.shape,data.remaining||[],picks)||finish(state,data.item,picks,ctx,data.shape);
 }}));

export const resolveMillReanimate=(state,item,shape,ctx={})=>{
 const milled=applyMutations(state,liveSeats(state).map(controller=>({type:'MILL',controller,amount:shape.amount})),item.controller,
  {...ctx,resolvingCard:null,deferStateBasedActions:true});
 if(shape.perPlayer){
  const seats=apnapOrder(milled).filter(side=>liveSeats(milled).includes(side));
  if(!seatIsHuman(milled,item.controller)){
   const picks=seats.map(side=>best(candidatesOf(milled,side,shape.types))).filter(Boolean).map(c=>c.instanceId);
   return {handled:true,state:finish(milled,item,picks,ctx,shape)};
  }
  return {handled:true,state:parkNextGraveyard(milled,item,shape,seats,[])||finish(milled,item,[],ctx,shape)};
 }
 const cards=liveSeats(milled).flatMap(side=>(milled[zoneKey(side,'Graveyard')]||[])
  .filter(c=>/\bcreature\b/i.test(c.typeLine||'')).map(c=>({...c,targetZoneLabel:`${labelFor(side)}'s graveyard`})));
 if(!cards.length)return {handled:true,state:finish(milled,item,null,ctx)};
 if(!seatIsHuman(milled,item.controller)){
  return {handled:true,state:finish(milled,item,best(cards).instanceId,ctx)};
 }
 return {handled:true,state:{...milled,pendingResolutionChoice:{type:'resolutionChoice',kind:'cards',cards,min:1,max:1,
  controller:item.controller,who:item.controller,audience:item.controller,sourceCardName:item.card.name,choiceLabel:'return a creature under your control',
  resumeKey:'millReanimate',remainingSeats:[],answers:[],payload:{item}}}};
};
