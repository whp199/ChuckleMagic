import {zoneKey,asSeat} from './seats';
import {hasSeating,turnOrdinal,extraTurnTag} from './phases';
import {rememberReads} from './rememberedReads';
const selfReference=(ref,source)=>/^this (?:creature|artifact|enchantment|permanent)$/i.test(ref)||
 [source?.name,source?.name?.split(',')[0]].some(name=>name&&name.toLowerCase()===ref.toLowerCase());
// EDHREC cluster 370 — the payoffs for cards reaching their owner's own
// graveyard: from their library (the milled or surveilled cards, `milledTurn`
// stamped this turn) — Hedge Shredder's lands onto the battlefield tapped,
// Colossal Grave-Reaver's one creature, Sidisi's Zombie — and from anywhere
// during its controller's turn (Crawling Infestation's Insect).
// EDHREC cluster 447 — and "from anywhere for the first time each turn"
// (Crawling Sensation's Insect): once each turn, whoever's turn it is.
const ARRIVAL_PAYOFF=/^Whenever one or more (land|creature) cards are put into your graveyard from (your library|anywhere)( during your turn| for the first time each turn)?, (put them onto the battlefield tapped|put one of them onto the battlefield|create an? (\d+)\/(\d+) (white|blue|black|red|green) ([A-Z][a-z]+) creature token)\.?$/i;
const ONCE_EACH_TURN=/\s+This ability triggers only once each turn\.?$/i;
const arrivalPayoff=raw=>{
 const m=ARRIVAL_PAYOFF.exec(raw.trim().replace(ONCE_EACH_TURN,''));if(!m)return null;
 const fromLibrary=/library/i.test(m[2]),during=/during/i.test(m[3]||''),firstTime=/first time/i.test(m[3]||''),cardType=m[1].toLowerCase(),body=m[4];
 if(fromLibrary===(during||firstTime))return null;
 const base={cardType,...(fromLibrary?{fromLibrary:true}:during?{ownTurn:true}:{})};
 if(/^put them onto/i.test(body))return cardType==='land'?{kind:'graveyardArrivalReturn',which:'all',tapped:true,...base}:null;
 if(/^put one of them/i.test(body))return {kind:'graveyardArrivalReturn',which:'one',...base};
 return {kind:'graveyardArrivalToken',power:Number(m[5]),toughness:Number(m[6]),color:m[7].toLowerCase(),subtype:m[8],...base};
};
export const graveyardTriggerAbility=(raw,source)=>{
 const payoff=arrivalPayoff(raw);
 // "This ability triggers only once each turn" (Crawling Infestation): the
 // stamp observeGraveyardArrivals writes, keyed by this id.
 if(payoff)return {kind:'triggered',timing:'triggered',costs:[],raw,trigger:raw.split(',')[0],effects:[payoff],confidence:'exact',
  ...(ONCE_EACH_TURN.test(raw.trim())||/ for the first time each turn,/i.test(raw)?{oncePerTurn:true,id:`graveyardArrival:${raw.trim().split(',')[0]}`}:{})};
 const draw=/^Whenever one or more (land|creature|artifact) cards are put into your graveyard from anywhere, draw a card\.?$/i.exec(raw.trim());
 const drain=/^Whenever a card is put into an opponent's graveyard from anywhere, if (.+?) has (three|\d+) or more ([\w+/-]+) counters on it, you may have that player lose (\d+) life\. If you do, you gain (\d+) life\.?$/i.exec(raw.trim());
 const effect=draw?{kind:'graveyardArrivalDraw',cardType:draw[1].toLowerCase(),amount:1}:
  drain&&selfReference(drain[1],source)?{kind:'graveyardArrivalDrain',counterType:drain[3].toLowerCase(),
    minCounters:drain[2].toLowerCase()==='three'?3:Number(drain[2]),amount:Number(drain[4]),gain:Number(drain[5])}:null;
 return effect?{kind:'triggered',timing:'triggered',costs:[],raw,trigger:raw.split(',')[0],effects:[effect],
  ...(drain?{interveningIf:{kind:'sourceCounters',counterType:effect.counterType,min:effect.minCounters}}:{}),confidence:'exact'}:null;
};
export const graveyardTriggerAbilities=rememberReads(source=>String(source?.rulesText||'').split('\n').map(raw=>graveyardTriggerAbility(raw,source)).filter(Boolean));
export const graveyardArrivalEffect=ability=>ability?.effects?.length===1&&
 ['graveyardArrivalDraw','graveyardArrivalDrain','graveyardArrivalReturn','graveyardArrivalToken'].includes(ability.effects[0].kind)?ability.effects[0]:null;
/** The own-graveyard forms (every kind but the opponent's drain). */
export const ownGraveyardArrival=shape=>!!shape&&shape.kind!=='graveyardArrivalDrain';
// EDHREC cluster 370 — the arrived cards still in their owner's graveyard,
// the same objects (a card that left and came back is a new one).
export const graveyardArrivalsLeft=(state,item)=>{
 const key=zoneKey(item.triggerContext?.subjectController,'Graveyard');
 return (item.triggerContext?.subjects||[]).map(s=>(state[key]||[]).find(c=>c.instanceId===s.instanceId&&
  (c.graveyardArrivalId??null)===(s.graveyardArrivalId??null))).filter(Boolean);
};
// The once-each-turn latch, keyed as abilityTriggers' turnKeyOf keys it (this
// leaf must not import that module: the graveyard observer sits under the
// dice and game-engine imports, whose test stubs need them loaded first).
const turnKey=state=>!state||state.turnNumber==null?null:hasSeating(state)?String(turnOrdinal(state)):`${state.turnNumber}:${state.activePlayer||''}${extraTurnTag(state)}`;
export const arrivalOnceSpent=(source,ability,state)=>!!ability?.oncePerTurn&&!!turnKey(state)&&source?.oncePerTurnFired?.[ability.id]===turnKey(state);
export const stampArrivalOnce=(state,source,side,ability)=>{
 const key=turnKey(state),fieldKey=zoneKey(asSeat(side,'ai'),'Battlefield');
 if(!key||!ability?.oncePerTurn||!(state[fieldKey]||[]).some(c=>c.instanceId===source?.instanceId))return state;
 return {...state,[fieldKey]:state[fieldKey].map(c=>c.instanceId===source.instanceId?{...c,oncePerTurnFired:{...(c.oncePerTurnFired||{}),[ability.id]:key}}:c)};
};
