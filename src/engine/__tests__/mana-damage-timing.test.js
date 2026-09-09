import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats,creature} from './precon-helpers';
import {compileAbilities,manuallyActivatedAbilities,manaAbilityChoices,manaAbilityRiderMutations} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {viewFor,fromView,swapAction} from '../mirror';
import {applyMutations,enterBattlefield,applyTapPlanSacrifices} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {computeStatics} from '../statics';
import {solveManaPayment,parseManaCost} from '../../services/rules';
import {activeBorrowedAbilities} from '../borrowedAbilities';
import {captureState,loadStateCapture} from '../../services/stateCapture';

const talismans=['Talisman of Indulgence','Talisman of Dominance','Talisman of Hierarchy','Talisman of Progress'];
const activate=(state,side,source,ability,color)=>{
 const local=viewFor({...state,activePlayer:side,priorityPlayer:side},side);
 const manual=manuallyActivatedAbilities(source,'battlefield',computeStatics(state)).some(a=>a.id===ability.id);
 const action=swapAction(manual ? {type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:ability.id,manaColors:color}
  : {type:'TAP_CARD',cardId:source.instanceId,addMana:color},side,'ai');
 expect(validateAiAction(local,action).ok).toBe(true);
 return fromView(applyAiAction(local,action).state,side);
};
const setup=(side='ai2',name=talismans[0])=>{
 const source=card(name,side);const state=podState();state[side+'Battlefield']=[source];
 return {state,source,ability:compileAbilities(source)[1]};
};
const borrowed=(side='ai2')=>{
 let state=podState();const donor=side==='ai3'?'ai':'ai3';
 state[donor+'Battlefield']=[card(talismans[0],donor)];
 state[side+'Battlefield']=[creature(side+'_horror',{owner:side,typeLine:'Creature — Horror',enteredAt:1})];
 state=enterBattlefield(state,card('Grell Philosopher',side),side);
 state=resolveScriptedItem(state,state.stack.at(-1),{}).state;
 const source=state[side+'Battlefield'][0];
 return {state,source,ability:activeBorrowedAbilities(source,computeStatics(state))[1]};
};
const reflection=side=>({instanceId:side+'_reflection',name:'Mana Reflection',owner:side,typeLine:'Enchantment',
 rulesText:'If you tap a permanent for mana, it produces twice as much of that mana instead.'});

describe('mana abilities with self-damage',()=>{
 it.each(talismans)('%s has two immediate mana abilities and no stack activation',name=>{
  const source=card(name);const abilities=compileAbilities(source);
  expect(abilities.map(a=>a.kind)).toEqual(['mana','mana']);
  expect(abilities[1].effects).toMatchObject([{kind:'mana'},{kind:'damage',amount:1,target:'you'}]);
  expect(manuallyActivatedAbilities(source)).toEqual([]);
 });
 it.each(seats)('%s produces colored mana immediately and deals damage exactly once',side=>{
  const {state,source,ability}=setup(side);
  const done=activate(state,side,source,ability,'B');
  expect(done[side+'ManaPool']).toMatchObject({B:1});expect(done[side+'Life']).toBe(39);
  expect(done[side+'Battlefield'][0].tapped).toBe(true);expect(done.stack).toEqual([]);
  for(const other of seats.filter(s=>s!==side))expect(done[other+'Life']).toBe(40);
 });
 it.each(seats)('%s can borrow the painful ability and resolve it without priority',side=>{
  const {state,source,ability}=borrowed(side);
  expect(manuallyActivatedAbilities(source,'battlefield',computeStatics(state))).toContainEqual(ability);
  const done=activate(state,side,source,ability,'R');
  expect(done[side+'ManaPool']).toMatchObject({R:1});expect(done[side+'Life']).toBe(39);
  expect(done[side+'Battlefield'][0].tapped).toBe(true);expect(done.stack).toEqual([]);
 });
 it.each([setup,borrowed])('multiplies the mana, preserving one damage (%#)',make=>{
  const {state:initial,source,ability}=make();const state={...initial,ai2Battlefield:[...initial.ai2Battlefield,reflection('ai2')]};
  const choices=manaAbilityChoices(ability,{source,state,side:'ai2'});
  expect(choices.map(c=>c.mana[c.key])).toEqual([2,2]);
  const done=activate(state,'ai2',source,ability,'B');
  expect(done.ai2ManaPool.B).toBe(2);expect(done.ai2Life).toBe(39);expect(done.stack).toEqual([]);
 });
 it('makes colorless mana without damaging its controller',()=>{
  const {state,source}=setup();const done=activate(state,'ai2',source,compileAbilities(source)[0],'C');
  expect(done.ai2ManaPool.C).toBe(1);expect(done.ai2Life).toBe(40);expect(done.stack).toEqual([]);
 });
 it('applies the rider through the shared damage replacement path',()=>{
  const {state,source,ability}=borrowed();source.lifelink=true;
  const mutations=manaAbilityRiderMutations(ability,source,'ai2',state);
  expect(mutations).toMatchObject([{type:'CHANGE_LIFE',target:'ai2',amount:-1,isDamage:true,sourceSide:'ai2',sourceCard:{instanceId:source.instanceId}}]);
  const done=activate(state,'ai2',source,ability,'R');
  expect(done.ai2Life).toBe(40);expect(done.stack).toEqual([]);
 });
 it('uses last known source information after a mana ability sacrifices its source',()=>{
  const {state,source}=setup();source.typeLine='Artifact Creature — Horror';source.lifelink=true;
  source.power='2';source.toughness='2';source.rulesText='{T}, Sacrifice this creature: Add {B}. This creature deals 1 damage to you.';
  const ability=compileAbilities(source)[0];const done=activate(state,'ai2',source,ability,'B');
  expect(done.ai2ManaPool.B).toBe(1);expect(done.ai2Life).toBe(40);expect(done.ai2Battlefield).toEqual([]);
  expect(done.ai2Graveyard.map(c=>c.instanceId)).toEqual([source.instanceId]);expect(done.stack).toEqual([]);
 });
 it('does not let a summoning-sick Horror activate its borrowed tap cost',()=>{
  const {state,source,ability}=borrowed('ai');source.summoningSickness=true;state.activePlayer='ai';state.priorityPlayer='ai';
  const done=applyAiAction(state,{type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:ability.id,manaColors:'R'}).state;
  expect(done.aiLife).toBe(40);expect(done.aiManaPool).toEqual({});expect(done.aiBattlefield[0].tapped).not.toBe(true);
 });
 it('prevents the damage without preventing the mana',()=>{
  const {state:initial,source,ability}=borrowed();
  const state={...initial,ai2Battlefield:[...initial.ai2Battlefield,{instanceId:'ai2_gisela',name:'Gisela fixture',typeLine:'Creature — Angel',power:'5',toughness:'5',
   rulesText:'If a source would deal damage to you or a permanent you control, prevent half that damage, rounded up.'}]};
  const done=activate(state,'ai2',source,ability,'R');expect(done.ai2Life).toBe(40);expect(done.ai2ManaPool.R).toBe(1);
 });
 it('preserves an existing spell and priority while producing mana, including after capture',()=>{
  const {state:initial,source,ability}=borrowed();
  const state={...initial,stack:[{instanceId:'spell',controller:'ai3',card:card('Island','ai3')}]};
  const done=activate(state,'ai2',source,ability,'B');
  expect(done.stack).toEqual(state.stack);expect(done.priorityPlayer).toBe('ai2');
  const loaded=loadStateCapture(captureState(done)).state;
  expect(loaded.ai2Life).toBe(39);expect(loaded.ai2ManaPool.B).toBe(1);expect(loaded.stack).toEqual(done.stack);
 });
 it('rejects a color the borrowed ability cannot produce without paying its cost',()=>{
  const {state,source,ability}=borrowed('ai');state.activePlayer='ai';state.priorityPlayer='ai';
  const done=applyAiAction(state,{type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:ability.id,manaColors:'G'}).state;
  expect(done.aiLife).toBe(40);expect(done.aiManaPool).toEqual({});expect(done.aiBattlefield[0].tapped).not.toBe(true);
 });
 it('retains the automatic payment rider without duplicating damage',()=>{
  const {state,source}=setup();const payment=solveManaPayment(parseManaCost('{R}'),{},[source]);
  expect(payment.ok).toBe(true);expect(payment.tapPlan[0].pain).toBe(1);
  const done=applyTapPlanSacrifices(state,payment.tapPlan,'ai2');expect(done.ai2Life).toBe(39);expect(done.stack).toEqual([]);
 });
 it.each(['{T}: Add {R}. This artifact deals 1 damage to any target.',
  '{T}: Add {R}. Draw a card.','{T}: Add {R}. Mill a card.'])('keeps targeted or library effects on the stack: %s',rulesText=>{
  const a=compileAbilities(card(talismans[0],'ai2',{rulesText}))[0];expect(a.kind).toBe('activated');
 });
 it('keeps loyalty mana abilities on the stack',()=>{
  const a=compileAbilities({name:'Loyalty fixture',instanceId:'pw',typeLine:'Planeswalker',rulesText:'+1: Add {R}.'})[0];
  expect(a.kind).toBe('loyalty');
 });
 it('the shared immediate rider has no effect for a stack ability',()=>{
  const {state,source,ability}=setup();expect(manaAbilityRiderMutations({...ability,kind:'activated'},source,'ai2',state)).toEqual([]);
  expect(applyMutations(state,manaAbilityRiderMutations(ability,source,'ai2',state),'ai2').ai2Life).toBe(39);
 });
});
