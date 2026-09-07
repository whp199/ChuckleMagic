import {opponentsOf,zoneKey,labelFor} from './seats';
import {normalizeStep} from './phases';
import {effectiveTypeLine} from './replacements';
import {computeStatics} from './statics';

// Entering attacking is a choice, not targeting or declaring an attacker.
// Attack taxes, goad, summoning sickness, and targeting protection do not apply.
export const attackingDefenders = (state,controller) => {
 if(state.activePlayer!==controller || !['beginCombat','declareAttackers','declareBlockers','combatDamage','endCombat'].includes(normalizeStep(state.currentPhase)))return [];
 const statics=computeStatics(state);
 return opponentsOf(state,controller).flatMap(side=>[
  {controller:side,cardId:null,name:labelFor(side)},
  ...(state[zoneKey(side,'Battlefield')]||[]).filter(c=>!c.phasedOut && /\bplaneswalker\b/i.test(effectiveTypeLine(c,statics)))
   .map(c=>({controller:side,cardId:c.instanceId,name:c.name,enteredAt:c.enteredAt??null}))
 ]);
};
export const attackingAnswer = (answers,index) => answers?.find(a=>a.cardId===index)?.defender;
export const validAttackingDefender = (state,controller,defender) => !!defender && attackingDefenders(state,controller).some(d=>
 d.controller===defender.controller && d.cardId===defender.cardId && (d.enteredAt??null)===(defender.enteredAt??null));
export const defaultAttackingDefender = (state,controller) => attackingDefenders(state,controller).filter(d=>!d.cardId)
 .sort((a,b)=>(state[zoneKey(a.controller,'Life')]??40)-(state[zoneKey(b.controller,'Life')]??40))[0];
export const withAttackingDefender = (state,card,controller,defender) => {
 const type=effectiveTypeLine(card,computeStatics(state));
 if(!/\bcreature\b/i.test(type)||/\bbattle\b/i.test(type)||!validAttackingDefender(state,controller,defender))return card;
 return {...card,attacking:true,attackingPlayer:defender.controller,
  ...(defender.cardId?{attackingWalkerId:defender.cardId}:{}),blockedBy:[]};
};
