import { askEachSeat, ask } from './requests';
import { registerResumer } from './resumers';
import { liveSeats, opponentsOf, seatIsHuman, zoneKey, labelFor, findPermanent, isEliminated } from './seats';
import { effectiveTypeLine } from './replacements';
import { computeStatics } from './statics';
import { applyMutations } from './mutations';

export const purificationCandidates = (state, controller) => {
 const statics=computeStatics(state);
 return opponentsOf(state,controller).flatMap(side=>(state[zoneKey(side,'Battlefield')]||[])
  .filter(c=>!c.phasedOut && /\b(?:artifact|enchantment)\b/i.test(effectiveTypeLine(c,statics))));
};

const callbacks=(item,ids,ctx)=>({
 decide:(state,seat,answers)=>{
  const legal=purificationCandidates(state,item.controller);
  if(!legal.length)return ids.length;
  const taken=new Set(answers.map(a=>ids[a.answer]).filter(Boolean));
  if(!seatIsHuman(state,seat)){
   const pick=legal.filter(c=>findPermanent(state,c.instanceId)?.seat!==seat && !taken.has(c.instanceId))
    .sort((a,b)=>(b.cmc||0)-(a.cmc||0))[0];
   return pick?ids.indexOf(pick.instanceId):ids.length;
  }
  return ask({type:'chooseOne',who:seat,audience:seat,controller:item.controller,startingSeat:item.controller,
   sourceCardName:item.card.originalCard?.name||item.card.name,min:1,max:1,
   labels:[...ids.map(id=>{
    const found=findPermanent(state,id);
    return found?`${found.card.name} (${labelFor(found.seat)})${taken.has(id)?' — already chosen':''}`:'Unavailable permanent';
   }),'Choose nothing'],resumeKey:'purification',remainingSeats:[],answers:[],payload:{item,ids}});
 },
 settle:(state,answers)=>{
  const candidates=new Set(purificationCandidates(state,item.controller).map(c=>c.instanceId));
  const selected=[...new Set(answers.filter(a=>!isEliminated(state,a.seat)).map(a=>ids[a.answer]).filter(id=>candidates.has(id)))];
  const popped={...state,stack:(state.stack||[]).filter(i=>i.instanceId!==item.instanceId),
   logHistory:[...state.logHistory,...answers.map(a=>`[Choice] ${labelFor(a.seat)} chooses ${findPermanent(state,ids[a.answer])?.card.name||'nothing'} for Druid of Purification.`)]};
  return applyMutations(popped,selected.length?[{type:'DESTROY_ALL',filter:{cardIds:selected}}]:[],item.controller,ctx);
 }
});

registerResumer('purification',(request,ctx)=>callbacks(request.payload.item,request.payload.ids,ctx));
export const resolvePurification=(state,item,ctx={})=>{
 const ids=purificationCandidates(state,item.controller).map(c=>c.instanceId);
 const walk=askEachSeat(state,liveSeats(state),{...callbacks(item,ids,ctx),resumeKey:'purification',controller:item.controller,startingSeat:item.controller});
 return walk.request?{handled:true,requests:[walk.request]}:{handled:true,state:walk.state};
};
