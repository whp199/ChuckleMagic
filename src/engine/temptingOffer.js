// EDHREC cluster 112 — the tempting offer (Tempt with Discovery): "Search your
// library for a land card and put it onto the battlefield. Each opponent may
// search their library for a land card and put it onto the battlefield. For
// each opponent who searches a library this way, search your library for a
// land card and put it onto the battlefield. Then each player who searched a
// library this way shuffles."
//
// Every search here is the search rung's own machinery: a seat the engine
// answers for searches by policy (SEARCH_LIBRARY_POLICY, the same picks it
// makes inline), a human searches through the table's library-search request.
// An engine opponent accepts when it has a land to take and is not already
// ahead of the caster on lands — an extra land each is a fair trade for the
// seat behind and a gift to the caster from the seat ahead.
//
// A HUMAN CASTER's searches — the offer and one per accepting opponent — are
// one request for that many lands, asked after the engine opponents have
// answered: the printed order has the caster's first land land before they
// decide, and the policy above would answer the same either way. A HUMAN
// OPPONENT's may is an optional search of their own library; the caster's
// extra land rides the request as an after-search atom that lands only if
// they searched (declining is not searching; a search that finds nothing is).
import {applyMutations} from './mutations';
import {policySearchMutation} from './searchPolicy';
import {finishSearchSpell} from './libraryEntry';
import {matchesSearchFilter} from './abilities';
import {computeStatics} from './statics';
import {opponentsOf,seatIsHuman,zoneKey,labelFor,isEliminated} from './seats';

const isLand=c=>/\bland\b/i.test(c?.typeLine||'');
const landsOnField=(state,seat)=>(state[zoneKey(seat,'Battlefield')]||[]).filter(c=>!c.phasedOut&&isLand(c)).length;
const hasLegalCard=(state,seat,filter)=>{const map=computeStatics(state);return (state[zoneKey(seat,'Library')]||[]).some(c=>matchesSearchFilter(c,filter,map));};

/** An engine seat's answer to the offer. */
export const acceptsTemptingOffer=(state,seat,caster,filter)=>hasLegalCard(state,seat,filter)&&landsOnField(state,seat)<=landsOnField(state,caster);

const searchRequest=({sourceName,controller,ctx,spec,count,preMutations,afterSearchEffects=[],optional=false})=>({
 type:'search',who:'player',sourceCardName:sourceName,cardFilter:spec.filter,afterSearchEffects,
 spellController:controller,exileOnResolve:ctx.exileOnResolve,rebound:ctx.rebound,lifeCost:0,preMutations,optional,reveal:false,
 slotConfig:[{id:spec.destination,label:'Battlefield',count,tapped:false}]});

export const resolveTemptingOffer=({state,card,controller,ctx,popStack,shape})=>{
 const sourceName=card.originalCard?.name||card.name;
 const spec={filter:shape.filter,destination:shape.destination||'battlefield',amount:1,tapped:false};
 const opponents=opponentsOf(state,controller).filter(s=>!isEliminated(state,s));
 const human=opponents.find(s=>seatIsHuman(state,s))||null;
 const engineOpponents=opponents.filter(s=>s!==human);
 const accepting=engineOpponents.filter(s=>acceptsTemptingOffer(state,s,controller,shape.filter));
 const answers=engineOpponents.map(s=>`${labelFor(s)} ${accepting.includes(s)?'accepts the offer':'declines the offer'}`);
 const log=message=>({type:'LOG_MESSAGE',message:`[Spell] "${sourceName}": ${message}`});
 const casterSearches=n=>Array.from({length:n},()=>policySearchMutation(controller,spec,sourceName));
 const opponentSearches=accepting.map(s=>policySearchMutation(s,spec,sourceName));
 const plural=(n,word)=>`${n} ${word}${n===1?'':'s'}`;
 if(seatIsHuman(state,controller)){
  const total=1+accepting.length;
  const line=`${answers.length?`${answers.join('; ')}. `:''}${labelFor(controller)} searches for ${plural(total,'land card')} (the offer${accepting.length?` and one for each of the ${plural(accepting.length,'opponent')} who accepted`:''}).`;
  return {handled:true,requests:[searchRequest({sourceName,controller,ctx,spec,count:total,preMutations:[log(line),...opponentSearches]})]};
 }
 const inline=[log(`${labelFor(controller)} searches for a land card (the offer)${answers.length?`; ${answers.join('; ')}`:''}.`),
  ...casterSearches(1),...opponentSearches,...casterSearches(accepting.length)];
 if(human){
  return {handled:true,requests:[searchRequest({sourceName,controller,ctx,spec,count:1,preMutations:inline,optional:true,
   afterSearchEffects:[{kind:'searchPolicy',seat:controller,spec,sourceName,onlyIfSearched:true}]})]};
 }
 const searched=applyMutations(popStack(state),inline,controller,{...ctx});
 return {handled:true,state:finishSearchSpell(searched,card,controller,[],ctx)};
};
