import { applyMutations } from './mutations';
import { opponentsOf, seatIsHuman, zoneKey, labelFor } from './seats';
import { registerResumer } from './resumers';
import { reboundsOnResolution } from './rebound';

const value = cards => cards.reduce((n,c)=>n+1+(Number(c.cmc)||0),0);
const splitPolicy = cards => {
  const piles=[[],[]];
  for (const card of [...cards].sort((a,b)=>value([b])-value([a])))
    piles[value(piles[0])<=value(piles[1])?0:1].push(card);
  return piles[0].map(c=>c.instanceId);
};
const park = (state,item,cards,stage,who,props,payload={}) => ({...state,pendingResolutionChoice:{
  type:'resolutionChoice',sourceCardName:item.card.name,who,audience:who,controller:item.controller,
  resumeKey:'revealPiles',answers:[],remainingSeats:[],...props,payload:{item,cards,stage,...payload}
}});
const finish = (state,item,cards,pile1Ids,choice,ctx) => {
  const first=new Set(pile1Ids),inLibrary=new Set((state[zoneKey(item.controller,'Library')]||[]).map(c=>c.instanceId));
  return applyMutations({...state,stack:state.stack.filter(i=>i.instanceId!==item.instanceId)},
    cards.filter(c=>inLibrary.has(c.instanceId)).map(c=>({type:'MOVE_CARD',cardId:c.instanceId,
      to:first.has(c.instanceId)===(choice===0)?'hand':'graveyard'})),item.controller,
    {...ctx,resolvingCard:item.card,exileOnResolve:item.exileOnResolve,rebound:reboundsOnResolution(item)});
};
const choosePile = (state,item,cards,pile1Ids,ctx) => {
  const piles=[cards.filter(c=>pile1Ids.includes(c.instanceId)),cards.filter(c=>!pile1Ids.includes(c.instanceId))];
  const next={...state,logHistory:[...state.logHistory,...piles.map((pile,i)=>`[Pile ${i+1}] ${pile.map(c=>c.name).join(', ') || '(empty)'}`)]};
  if (!seatIsHuman(next,item.controller)) return finish(next,item,cards,pile1Ids,value(piles[0])>=value(piles[1])?0:1,ctx);
  return park(next,item,cards,'choosePile',item.controller,{kind:'options',choiceLabel:'pile',
    labels:piles.map((pile,i)=>`Pile ${i+1} (${pile.length}): ${pile.map(c=>c.name).join(', ') || 'Empty pile'}`)},{pile1Ids});
};
const askSplit = (state,item,cards,opponent,ctx) => {
  const next={...state,logHistory:[...state.logHistory,`[Choice] ${labelFor(item.controller)} chooses ${labelFor(opponent)} to separate the revealed cards.`]};
  if (!seatIsHuman(next,opponent)) return choosePile(next,item,cards,splitPolicy(cards),ctx);
  return park(next,item,cards,'split',opponent,{kind:'cards',cards,min:0,max:cards.length,
    prompt:'Choose cards for pile 1; the rest form pile 2'});
};

registerResumer('revealPiles',(req,ctx)=>({decide:()=>null,settle:(state,answers)=>{
  const {item,cards,stage,among:opponents,pile1Ids}=req.payload,answer=answers.at(-1)?.answer;
  if (stage==='opponent') {
    const chosen=opponents[answer],live=opponentsOf(state,item.controller);
    if (!live.includes(chosen)) return askOpponent(state,item,cards,ctx);
    return askSplit(state,item,cards,chosen,ctx);
  }
  if (stage==='split') return choosePile(state,item,cards,Array.isArray(answer)?answer:splitPolicy(cards),ctx);
  return finish(state,item,cards,pile1Ids,answer,ctx);
}}));

const askOpponent = (state,item,cards,ctx) => {
  const opponents=opponentsOf(state,item.controller);
  if (!opponents.length || !cards.length) return finish(state,item,cards,[],1,ctx);
  if (seatIsHuman(state,item.controller) && opponents.length>1)
    return park(state,item,cards,'opponent',item.controller,{kind:'options',choiceLabel:'opponent',labels:opponents.map(labelFor)},{among:opponents});
  return askSplit(state,item,cards,opponents[0],ctx);
};
export const resolveRevealPiles = (state,item,amount,ctx={}) => {
  const cards=(state[zoneKey(item.controller,'Library')]||[]).slice(0,amount);
  const next={...state,logHistory:[...state.logHistory,`[Reveal] ${labelFor(item.controller)} reveals ${cards.map(c=>c.name).join(', ') || 'no cards'} with "${item.card.name}".`]};
  return {handled:true,state:askOpponent(next,item,cards,ctx)};
};
