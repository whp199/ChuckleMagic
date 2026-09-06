import { applyMutations } from './mutations';
import { findPermanent, opponentsOf, seatIsHuman, zoneKey } from './seats';
import { registerResumer } from './resumers';

const chooseExiled = (state, item, cardId, ctx) => applyMutations({
  ...state, stack:(state.stack || []).filter(i=>i.instanceId!==item.instanceId)
}, cardId ? [{type:'GRANT_EXILED_CAST',cardId,controller:item.controller,includeLands:true,
  duration:'endOfNextTurn',sourceName:item.card.originalCard.name}] : [],
item.controller,{...ctx,resolvingCard:item.card});

registerResumer('tectonicExile',(request,ctx)=>({
  decide:()=>null,
  settle:(state,answers)=>chooseExiled(state,request.payload.item,
    request.payload.ids[answers.at(-1)?.answer],ctx)
}));

export const resolveTectonicGiant = (state,item,ctx={}) => {
  const controller=item.controller;
  if (item.chosenModes?.[0] === 0) {
    const snapshot=item.triggerContext?.sourceLastKnown || item.card.originalCard;
    const source=findPermanent(state,snapshot.instanceId);
    return {handled:true,state:applyMutations({...state,stack:state.stack.filter(i=>i.instanceId!==item.instanceId)},
      opponentsOf(state,controller).map(target=>({type:'CHANGE_LIFE',target,amount:-3,isDamage:true,
        sourceCard:source?.card||snapshot,sourceSide:source?.seat||snapshot.controller||controller})),controller,ctx)};
  }
  if (item.chosenModes?.[0] !== 1) return {handled:false};
  const cards=(state[zoneKey(controller,'Library')] || []).slice(0,2);
  const next=applyMutations(state,[{type:'EXILE_TOP',from:controller,amount:2}],controller,{...ctx,deferStateBasedActions:true});
  if (!cards.length) return {handled:true,state:chooseExiled(next,item,null,ctx)};
  if (!seatIsHuman(state,controller)) {
    const pick=[...cards].sort((a,b)=>(b.cmc||0)-(a.cmc||0))[0];
    return {handled:true,state:chooseExiled(next,item,pick.instanceId,ctx)};
  }
  return {handled:true,state:next,requests:[{type:'chooseOne',who:controller,audience:controller,controller,
    sourceCardName:item.card.originalCard.name,min:1,max:1,labels:cards.map(c=>c.name),
    resumeKey:'tectonicExile',remainingSeats:[],answers:[],payload:{item,ids:cards.map(c=>c.instanceId)}}]};
};
