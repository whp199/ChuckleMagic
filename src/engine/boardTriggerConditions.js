import {creatureTypeNames} from './creatureTypeEffects';
import {allOf,findPermanent,opponentsOf,zoneKey} from './seats';
import {computeStatics} from './statics';
import {effectiveTypeLine} from './replacements';
import {spellManaValue} from './delayedMana';

const conditions=[
 [/^if you control four or more creatures,\s*(.+)$/i,'fourCreatures'],
 [/^if an opponent lost 2 or more life this turn,\s*(.+)$/i,'opponentLostTwoLife'],
 [/^if you control no Snakes,\s*(.+)$/i,'noSnakes'],
 [/^if this (?:artifact|permanent) is untapped,\s*(.+)$/i,'sourceUntapped'],
 [/^if an opponent controls more lands than you,\s*(.+)$/i,'opponentMoreLands'],
 [/^if you control seven or more lands with different names,\s*(.+)$/i,'sevenLandNames'],
 [/^if you control the artifact with the greatest mana value or tied for the greatest mana value,\s*(.+)$/i,'greatestArtifact'],
 [/^if it doesn['’]t have the same name as another creature you control or a creature card in your graveyard,\s*(.+)$/i,'uniqueCreatureName']
];
export const boardTriggerCondition=text=>{
 for(const [re,kind] of conditions){const match=re.exec(text);if(match)return {kind,effect:match[1]};}
 return null;
};
export const sourceForCondition=ctx=>{
 const source=ctx.sourceCard,found=findPermanent(ctx.state,source?.instanceId)?.card;
 const current=found&&!ctx.sourceLastKnown&&(found.enteredAt??null)===(source?.enteredAt??null)?found:null;
 return current||ctx.sourceLastKnown||allOf(ctx.state,'PhasedOut').find(c=>c.instanceId===source?.instanceId&&(c.enteredAt??null)===(source?.enteredAt??null))||source;
};
export const boardTriggerConditionHolds=(kind,ctx)=>{
 const {state,controller}=ctx;if(!state||!controller)return false;
 if(kind==='opponentLostTwoLife')return opponentsOf(state,controller).some(side=>(state.lifeLostThisTurn?.[side]||0)>=2);
 if(kind==='sourceUntapped'){
  const snapshot=sourceForCondition(ctx);
  return !!snapshot&&!snapshot.tapped;
 }
 const statics=computeStatics(state),isType=(c,type)=>!c.phasedOut&&new RegExp(`\\b${type}\\b`,'i').test(effectiveTypeLine(c,statics));
 const own=state[zoneKey(controller,'Battlefield')]||[],lands=side=>(state[zoneKey(side,'Battlefield')]||[]).filter(c=>isType(c,'land'));
 if(kind==='fourCreatures')return own.filter(c=>isType(c,'creature')).length>=4;
 if(kind==='opponentMoreLands')return opponentsOf(state,controller).some(side=>lands(side).length>lands(controller).length);
 if(kind==='noSnakes')return !own.some(c=>!c.phasedOut&&creatureTypeNames(c,statics).includes('Snake'));
 if(kind==='sevenLandNames')return new Set(lands(controller).map(c=>c.name)).size>=7;
 if(kind==='greatestArtifact'){
  const artifacts=allOf(state,'Battlefield').filter(c=>isType(c,'artifact'));
  const value=c=>spellManaValue({...c,xValue:0}),greatest=Math.max(...artifacts.map(value));
  return own.some(c=>isType(c,'artifact')&&value(c)===greatest);
 }
 if(kind==='uniqueCreatureName'){
  const before=ctx.subject,found=findPermanent(state,before?.instanceId)?.card;
  const current=found&&!ctx.subjectLastKnown&&!found.phasedOut&&(found.enteredAt??null)===(before?.enteredAt??null)?found:null;
  const subject=current||ctx.subjectLastKnown||before;if(!subject?.name)return false;
  return !own.some(c=>c!==current&&isType(c,'creature')&&c.name===subject.name)&&
   !(state[zoneKey(controller,'Graveyard')]||[]).some(c=>/\bcreature\b/i.test(c.typeLine||'')&&c.name===subject.name);
 }
 return false;
};
