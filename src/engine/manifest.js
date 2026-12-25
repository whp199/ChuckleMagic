// EDHREC cluster 210 — manifest dread (CR 701.62a): look at the top two cards
// of your library, manifest one of them (face down as a 2/2, engine/faceDown.js)
// and put the other into your graveyard. "Manifest dread twice" repeats the
// whole action. The looked-at cards are kept by id while a human decides, so a
// saved request never looks again at a different top two; only the
// controller is shown them.
import {applyMutations} from './mutations';
import {registerResumer} from './resumers';
import {seatIsHuman,zoneKey,labelFor} from './seats';
import {spellManaValue} from './delayedMana';

const topTwo=(state,seat)=>(state[zoneKey(seat,'Library')]||[]).slice(0,2);

// The engine seat's pick: a creature card it can later turn face up for its
// mana cost (the largest), else the card it would least miss in the graveyard.
export const manifestDreadPick=cards=>{
 const creatures=cards.filter(c=>/\bcreature\b/i.test(c.typeLine||''));
 const pool=creatures.length?creatures:cards;
 return [...pool].sort((a,b)=>spellManaValue({...b,xValue:0})-spellManaValue({...a,xValue:0}))[0]||null;
};

const settleOne=(state,item,ids,chosenId,ctx)=>{
 const library=state[zoneKey(item.controller,'Library')]||[];
 const available=ids.filter(id=>library.some(c=>c.instanceId===id));
 const chosen=available.includes(chosenId)?chosenId:available[0];
 const mutations=available.map(cardId=>cardId===chosen
  ?{type:'MOVE_CARD',cardId,to:'battlefield',controller:item.controller,manifest:'manifest'}
  :{type:'MOVE_CARD',cardId,to:'graveyard',controller:item.controller});
 const logged={...state,logHistory:[...(state.logHistory||[]),`[Manifest dread] ${labelFor(item.controller)} manifests one of the top ${available.length} cards of their library${available.length>1?' and puts the other into their graveyard':''}.`]};
 // What this wakes waits until the instruction is done (CR 603.3b): a draw in
 // between would take the other card, or change the next two.
 return applyMutations(logged,mutations,item.controller,{...ctx,resolvingCard:item.card,forceStackTriggers:true});
};

const step=(state,item,remaining,ctx)=>{
 const cards=topTwo(state,item.controller);
 if(!cards.length||remaining<=0)return {...state,stack:(state.stack||[]).filter(i=>i.instanceId!==item.instanceId)};
 const ids=cards.map(c=>c.instanceId);
 if(!seatIsHuman(state,item.controller)){
  const next=settleOne(state,item,ids,manifestDreadPick(cards)?.instanceId,ctx);
  return step(next,item,remaining-1,ctx);
 }
 return {...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'cards',cards,min:1,max:1,
  controller:item.controller,who:item.controller,audience:item.controller,sourceCardName:item.card.originalCard?.name||item.card.name,
  choiceLabel:'manifest one card',prompt:cards.length>1
   ?'Choose a card to manifest: it enters face down as a 2/2 creature. The other goes to your graveyard.'
   :'Your library has one card: it is manifested face down as a 2/2 creature.',
  resumeKey:'manifestDread',remainingSeats:[],answers:[],payload:{item,ids,remaining,stage:`manifestDread:${remaining}`}}};
};

registerResumer('manifestDread',(request,ctx)=>({decide:()=>null,
 settle:(state,answers)=>{
  const {item,ids,remaining}=request.payload;
  const next=settleOne(state,item,ids,answers.at(-1)?.answer?.[0],ctx);
  return step(next,item,remaining-1,ctx);
 }}));

export const resolveManifestDread=(state,item,shape,ctx={})=>({handled:true,state:step(state,item,Math.max(1,shape?.times||1),ctx)});
