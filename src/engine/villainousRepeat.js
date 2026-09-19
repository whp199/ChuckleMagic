import {extraVillainousChoice} from './villainousReplacementShape';
import {computeStatics,hasLostAllAbilities} from './statics';
import {seatsOf,opponentsOf,apnapSort,zoneKey,seatIsHuman,isEliminated,labelFor} from './seats';
import {compileAbilities,soleVillainous,toMutations} from './abilities';
import {applyMutations} from './mutations';
import {registerResumer} from './resumers';
import {putCandidates,aiPutPick} from './handPuts';

export const extraVillainousChoices = (state,facing) => {
 const statics=computeStatics(state);
 return seatsOf(state).filter(side=>!isEliminated(state,side)&&opponentsOf(state,side).includes(facing))
  .flatMap(side=>state[zoneKey(side,'Battlefield')]||[])
  .filter(c=>!c.phasedOut&&!hasLostAllAbilities(statics,c))
  .reduce((n,c)=>n+String(c.rulesText||'').split('\n').filter(extraVillainousChoice).length,0);
};
const shapeOf=item=>compileAbilities(item?.card.originalCard).map(soleVillainous).find(Boolean);
const deferred=ctx=>({...ctx,resolvingCard:null,deferStateBasedActions:true,deferTriggerAnnouncement:true,forceStackTriggers:true});
const apply=(s,item,muts,ctx)=>applyMutations(s,muts,item.controller,deferred(ctx));
const atoms=(shape,data)=>data.option===1?shape.optB:shape.optA;
const actor=(item,data,atom)=>atom.who==='facingOpponent'?data.faces[data.index]:item.controller;
const pool=(state,item,data,atom)=>atom.kind==='discard'?state[zoneKey(actor(item,data,atom),'Hand')]||[]:putCandidates(state,actor(item,data,atom),atom);
const choiceRequest=(state,item,shape,data)=>{
 const facing=data.faces[data.index],atom=atoms(shape,data)?.[data.atomIndex];
 const who=data.stage==='option'?facing:actor(item,data,atom);
 const fields=data.stage==='option'?{kind:'options',min:1,max:1,labels:[shape.rawA,shape.rawB].map((text,i)=>
  `[${(i?shape.optB:shape.optA).some(a=>a.who==='facingOpponent')?'YOU':String(state.seats?.[item.controller]?.personaId||'ABILITY CONTROLLER').toUpperCase()}] ${text}`)}:
  {kind:'cards',cards:pool(state,item,data,atom),min:atom.kind==='discard'?Math.min(atom.amount||1,pool(state,item,data,atom).length):0,
   max:atom.kind==='discard'?Math.min(atom.amount||1,pool(state,item,data,atom).length):1,
   choiceLabel:atom.kind==='discard'?'choose cards to discard':'put a card onto the battlefield (optional)'};
 return {type:'resolutionChoice',controller:item.controller,who,audience:who,sourceCardName:item.card.originalCard.name,
  resumeKey:'villainousRepeat',remainingSeats:[],answers:[],payload:{itemId:item.instanceId,...data},...fields};
};
const cost=(state,facing,option)=>option.reduce((n,a)=>n+(a.kind==='discard'?Math.min(a.amount||1,(state[zoneKey(facing,'Hand')]||[]).length)*0.75:
 a.kind==='putFromHand'?3:a.kind==='draw'?(a.who==='facingOpponent'?-1:1)*(a.amount||1):a.kind==='life'?Math.max(0,-a.amount)*0.25:0),0);

// Complete every repeat for one opponent before the next opponent begins.
// Prefix instructions (Eggman's draw) run once, before the first choice.
const advance=(state,item,shape,data,ctx)=>{
 let next=state,d={...data};
 while(d.index<d.faces.length){
  const facing=d.faces[d.index];
  if(isEliminated(next,facing)){d={...d,index:d.index+1,stage:'option',remaining:null};continue;}
  if(d.remaining==null)d.remaining=1+extraVillainousChoices(next,facing);
  if(d.stage==='option'){
   if(seatIsHuman(next,facing))return {...next,pendingResolutionChoice:choiceRequest(next,item,shape,d)};
   d={...d,stage:'atoms',option:cost(next,facing,shape.optB)<cost(next,facing,shape.optA)?1:0,atomIndex:0};
  }
  const choices=atoms(shape,d);
  while(d.atomIndex<choices.length){
   const atom=choices[d.atomIndex],who=actor(item,d,atom),cards=['discard','putFromHand'].includes(atom.kind)?pool(next,item,d,atom):[];
   if(cards.length&&seatIsHuman(next,who))return {...next,pendingResolutionChoice:choiceRequest(next,item,shape,d)};
   const mutation=atom.kind==='discard'?{type:'DISCARD',controller:who,amount:atom.amount||1}:
    atom.kind==='draw'?{type:'DRAW_CARDS',controller:who,amount:atom.amount||1}:
    atom.kind==='life'?{type:'CHANGE_LIFE',target:who,amount:atom.amount}:
    cards.length?{type:'MOVE_CARD',cardId:aiPutPick(cards).instanceId,from:'hand',to:'battlefield',controller:who,...(atom.tapped?{tapped:true}:{})}:null;
   if(mutation)next=apply(next,item,[mutation],ctx);
   d={...d,atomIndex:d.atomIndex+1};
  }
  next={...next,logHistory:[...next.logHistory,`[Trigger] "${item.card.originalCard.name}": ${labelFor(facing)} faces the villainous choice and takes "${d.option?shape.rawB:shape.rawA}".`]};
  d={...d,stage:'option',option:null,atomIndex:0,remaining:d.remaining-1};
  if(!d.remaining)d={...d,index:d.index+1,remaining:null};
 }
 return applyMutations({...next,stack:next.stack.filter(i=>i.instanceId!==item.instanceId)},[],item.controller,{...ctx,resolvingCard:item.card});
};
export const resolveRepeatedVillainous=(state,item,shape,faces,ctx={})=>{
 const pre=toMutations({effects:shape.pre},{controller:item.controller,sourceCard:item.card.originalCard,state});
 const next=apply(state,item,pre,ctx);
 return {handled:true,state:advance(next,item,shape,{faces:apnapSort(state,faces),index:0,stage:'option',remaining:null,option:null,atomIndex:0},ctx)};
};
registerResumer('villainousRepeat',(req,ctx)=>({decide:()=>null,settle:(state,answers)=>{
 const {itemId,...data}=req.payload,item=state.stack.find(i=>i.instanceId===itemId),shape=shapeOf(item),answer=answers.at(-1)?.answer;
 if(!item||!shape)return state;
 if(data.stage==='option')return advance(state,item,shape,{...data,stage:'atoms',option:answer,atomIndex:0},ctx);
 const atom=atoms(shape,data)[data.atomIndex],who=actor(item,data,atom),ids=answer||[];
 const muts=atom.kind==='discard'?[{type:'DISCARD_SELECTED',subjects:[{controller:who,cardIds:ids}]}]:
  ids.map(cardId=>({type:'MOVE_CARD',cardId,from:'hand',to:'battlefield',controller:who,...(atom.tapped?{tapped:true}:{})}));
 return advance(apply(state,item,muts,ctx),item,shape,{...data,atomIndex:data.atomIndex+1},ctx);
}}));
export const validVillainousRepeatRequest=(state,req)=>{
 const {itemId,...data}=req?.payload||{},item=state.stack?.find(i=>i.instanceId===itemId),shape=shapeOf(item);
 if(!shape||!Array.isArray(data.faces)||!data.faces.length||new Set(data.faces).size!==data.faces.length||
  data.faces.some(side=>!seatsOf(state).includes(side)||side===item.controller)||
  !Number.isInteger(data.index)||data.index<0||data.index>=data.faces.length||
  !Number.isInteger(data.remaining)||data.remaining<1||!['option','atoms'].includes(data.stage))return false;
 if(data.stage==='atoms'&&(![0,1].includes(data.option)||!Number.isInteger(data.atomIndex)||!['discard','putFromHand'].includes(atoms(shape,data)?.[data.atomIndex]?.kind)))return false;
 return seatIsHuman(state,req.who)&&JSON.stringify(req)===JSON.stringify(choiceRequest(state,item,shape,data));
};
