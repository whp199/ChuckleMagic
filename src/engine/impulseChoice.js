import { opponentImpulseChoice } from './abilities';
import { applyMutations } from './mutations';
import { seatIsHuman, zoneKey } from './seats';
import { registerResumer } from './resumers';
import { reboundsOnResolution } from './rebound';

const finishChoice = (state, item, cardId, ctx) => applyMutations({
  ...state, stack:(state.stack || []).filter(i=>i.instanceId!==item.instanceId)
}, cardId ? [{type:'GRANT_EXILED_CAST',cardId,controller:item.controller,includeLands:true,
  anyColor:true,duration:'endOfNextTurn',sourceName:item.card.name}] : [], item.controller,
{...ctx,resolvingCard:item.card,exileOnResolve:item.exileOnResolve,rebound:reboundsOnResolution(item)});

registerResumer('opponentImpulseChoice', (request,ctx)=>({
  decide:()=>null,
  settle:(state,answers)=>finishChoice(state,request.payload.item,
    request.payload.ids[answers.at(-1)?.answer],ctx)
}));

// A chosen, still-legal player target arrives from the modal resolution rung.
// Exile is public and precedes the choice; only the chosen card gets permission.
export const resolveOpponentImpulseChoice = (state,item,modal,live,targetsByMode,ctx={}) => {
  if (live.length !== 1) return {handled:false};
  const shape=opponentImpulseChoice(modal.modes[live[0]]);
  if (!shape) return {handled:false};
  const controller=item.controller,from=targetsByMode[live[0]];
  const cards=(state[zoneKey(from,'Library')]||[]).slice(0,shape.amount);
  const next=applyMutations(state,[{type:'EXILE_TOP',from,amount:shape.amount}],controller,{...ctx,deferStateBasedActions:true});
  if (!cards.length) return {handled:true,state:finishChoice(next,item,null,ctx)};
  if (!seatIsHuman(state,controller)) {
    const pick=[...cards].sort((a,b)=>(b.cmc||0)-(a.cmc||0))[0];
    return {handled:true,state:finishChoice(next,item,pick.instanceId,ctx)};
  }
  return {handled:true,state:next,requests:[{type:'chooseOne',who:controller,audience:controller,controller,
    sourceCardName:item.card.name,min:1,max:1,labels:cards.map(c=>c.name),
    resumeKey:'opponentImpulseChoice',remainingSeats:[],answers:[],payload:{item,ids:cards.map(c=>c.instanceId)}}]};
};
