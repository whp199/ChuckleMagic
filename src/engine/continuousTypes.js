import {everyCreatureTypeSource,creatureLandGrants} from './continuousTypeShape';
import {effectiveTypeLine} from './replacements';
import {temporaryTypeLine} from './temporaryCharacteristics';
import {effectTimestamp} from './effectTimestamps';

export const controlledCreatureTypeGrants=(field=[],statics)=>field.filter(source=>
 !source.phasedOut&&!statics?.get(source.instanceId)?.losesAbilitiesInLayerFour&&everyCreatureTypeSource(source)
).map(source=>({timestamp:effectTimestamp(source),allCreatureTypes:true}));

// Cost determination/payment sees the proposed spell on the stack (601.2),
// including a spell cast from another player's cards. Off-zone ownership
// grants still apply there; a copied spell additionally uses its controller.
export const creatureSpellTypeLine=(card,{battlefield=[],staticsMap}={})=>{
 const line=effectiveTypeLine(card,staticsMap);
 return /\bcreature\b/i.test(line)?temporaryTypeLine(card,line,-1,-1,controlledCreatureTypeGrants(battlefield,staticsMap)):line;
};

// Entry replacements use the incoming controller's battlefield. An owner's
// off-zone grant stops applying on entry, so discard that prior-zone record.
export const enteringCreatureTypeLine=(card,field,statics)=>{
 const line=effectiveTypeLine(card);
 const lands=(field||[]).filter(source=>!source.phasedOut&&!statics?.get(source.instanceId)?.losesAbilitiesInLayerFour)
  .flatMap(source=>creatureLandGrants(source).filter(grant=>!grant.nontoken||!card.isToken).map(grant=>({...grant,timestamp:effectTimestamp(source)})));
 return /\bcreature\b/i.test(line)?temporaryTypeLine(card,line,-1,-1,[...lands,...controlledCreatureTypeGrants(field,statics)]):line;
};
