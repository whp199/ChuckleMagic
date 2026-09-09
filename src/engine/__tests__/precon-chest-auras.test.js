import {describe,it,expect} from 'vitest';
import {preconCard as card,creature,podState,seats} from './precon-helpers';
import {canEnchant,enchantControllerRestriction,attachAuraOnResolve,sweepOrphanedAuras} from '../auras';
import {computeStatics,hasLostAllAbilities} from '../statics';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {viewFor,fromView,swapAction} from '../mirror';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {runStateBasedActions} from '../sba';
import {copyTargetSlots,copyTargetCandidates,copyTargetPatch} from '../copyTargets';
import {stackCopy} from '../stackCopies';
import {tokenCopySpec} from '../tokens';
import {pushSpellToStack} from '../events';

const name="Dead Man's Chest";
const nextSeat=side=>seats[(seats.indexOf(side)+1)%seats.length];
const setup=(side='ai')=>{
 const state=podState();state.activePlayer=side;state.priorityPlayer=side;
 state[side+'Hand']=[card(name,side)];state[side+'ManaPool']={C:1,B:1};
 // The host's owner is deliberately a different player from its controller.
 for(const seat of seats)state[seat+'Battlefield']=[creature(seat+'_host',{owner:nextSeat(seat)})];
 return state;
};
const action=(side,target=nextSeat(side)+'_host')=>({type:'CAST_SPELL',cardId:side+'_'+name,targetCardId:target});
const cast=(state,side='ai',target,ctx={})=>fromView(applyAiAction(viewFor(state,side),swapAction(action(side,target),side,'ai'),ctx).state,side);
const validate=(state,side='ai',target)=>validateAiAction(viewFor(state,side),swapAction(action(side,target),side,'ai'));
const resolve=state=>{const result=resolveScriptedItem(state,state.stack.at(-1));expect(result.handled).toBe(true);return result.state;};
const chest=(state,side)=>state[side+'Battlefield'].find(c=>c.name===name);
const take=(state,id,controller)=>applyMutations(state,[{type:'GAIN_CONTROL',cardId:id,controller}],controller);

describe('Aura enchant restrictions follow current control',()=>{
 it('retains the unrestricted three-argument API and never infers control from ownership',()=>{
  const aura=card(name,'ai'),host=creature('host',{owner:'player'});
  expect(enchantControllerRestriction(aura)).toBe('opponent');
  expect(canEnchant(aura,host)).toBe(false);
  expect(canEnchant(aura,host,null,{auraController:'ai',hostController:'ai'})).toBe(false);
  expect(canEnchant(aura,host,null,{auraController:'ai',hostController:'player'})).toBe(true);
  expect(canEnchant({...aura,rulesText:'Enchant creature'},host)).toBe(true);
  const own={...aura,rulesText:'Enchant creature you control'};
  expect(enchantControllerRestriction(own)).toBe('own');
  expect(canEnchant(own,host,null,{auraController:'ai',hostController:'ai'})).toBe(true);
  expect(canEnchant(own,host,null,{auraController:'ai',hostController:'player'})).toBe(false);
 });
 it.each(seats)('%s may enchant every opponent’s creature, regardless of its owner',side=>{
  const state=setup(side),aura=state[side+'Hand'][0];
  for(const hostSide of seats){
   const host=state[hostSide+'Battlefield'][0];
   expect(canEnchant(aura,host,computeStatics(state),{state,auraController:side})).toBe(hostSide!==side);
   expect(validate(state,side,host.instanceId).ok).toBe(hostSide!==side);
  }
 });
 it.each(seats)('%s casts, pays once, and attaches on the opponent’s current battlefield',side=>{
  const paid=cast(setup(side),side);
  expect(paid.stack).toHaveLength(1);expect(paid[side+'Hand']).toEqual([]);expect(paid[side+'ManaPool']).toMatchObject({C:0,B:0});
  const done=resolve(paid);
  expect(chest(done,side)).toMatchObject({attachedTo:nextSeat(side)+'_host',owner:side});
  expect(done[side+'Graveyard']).toEqual([]);expect(done.stack).toEqual([]);
  expect(fromView(viewFor(JSON.parse(JSON.stringify(done)),nextSeat(side)),nextSeat(side))).toEqual(done);
 });
 it.each(['own','phased','missing','noncreature','shroud','protection'])('rejects an illegal %s cast before spending the card or mana',reason=>{
  const state=setup(),hostSide=nextSeat('ai'),host=state[hostSide+'Battlefield'][0];let target=host.instanceId;
  if(reason==='own')target='ai_host';
  if(reason==='phased')host.phasedOut=true;
  if(reason==='missing')target='missing';
  if(reason==='noncreature')host.typeLine='Artifact';
  if(reason==='shroud')host.shroud=true;
  if(reason==='protection')host.rulesText='Protection from black';
  expect(validate(state,'ai',target).ok).toBe(false);
  for(const ctx of [{},{sandboxMode:true}]){
   const done=cast(state,'ai',target,ctx);
   expect(done.stack).toEqual([]);expect(done.aiManaPool).toEqual(state.aiManaPool);expect(done.aiHand).toEqual(state.aiHand);
  }
 });
 it('revalidates a previously legal cast after the chosen creature changes control',()=>{
  const state=setup();expect(validate(state).ok).toBe(true);
  const moved=take(state,'ai2_host','ai'),done=cast(moved);
  expect(done.stack).toEqual([]);expect(done.aiManaPool).toEqual(moved.aiManaPool);expect(done.aiHand).toEqual(moved.aiHand);
 });
 it.each(seats)('%s fizzles before entering if the target changes to the caster’s control',side=>{
  const paid=cast(setup(side),side),moved=take(paid,nextSeat(side)+'_host',side),done=resolve(moved);
  expect(chest(done,side)).toBeUndefined();expect(done[side+'Graveyard'].map(c=>c.name)).toEqual([name]);
  expect(done.logHistory.some(line=>line.includes(name)&&line.includes('enters the Battlefield'))).toBe(false);
  expect(done.stack).toEqual([]);expect(done[side+'ManaPool']).toEqual(paid[side+'ManaPool']);
 });
 it('a stolen Aura spell still goes to its owner when its target becomes illegal',()=>{
  const state=setup();state.aiHand[0].owner='ai3';
  const done=resolve(take(cast(state),'ai2_host','ai'));
  expect(done.aiGraveyard).toEqual([]);expect(done.ai3Graveyard[0]).toMatchObject({name,owner:'ai3'});
 });
 it.each(['missing','phased','shroud','noncreature','protection','unannounced'])('an Aura with a now-%s target never enters',reason=>{
  const paid=cast(setup());
  if(reason==='missing')paid.ai2Battlefield=[];
  if(reason==='phased')paid.ai2Battlefield[0].phasedOut=true;
  if(reason==='shroud')paid.ai2Battlefield[0].shroud=true;
  if(reason==='noncreature')paid.ai2Battlefield[0].typeLine='Land';
  if(reason==='protection')paid.ai2Battlefield[0].rulesText='Protection from black';
  if(reason==='unannounced')delete paid.stack[0].targetCardId;
  const done=resolve(paid);expect(chest(done,'ai')).toBeUndefined();expect(done.aiGraveyard[0].name).toBe(name);
  expect(done.logHistory.some(line=>line.includes(name)&&line.includes('enters the Battlefield'))).toBe(false);
 });
 it('invalid attachment clears stale permanent and player attachment stamps',()=>{
  const state=setup(),aura={...state.aiHand[0],attachedTo:'old',attachedToPlayer:'player',attachedToName:'Old'};
  const result=attachAuraOnResolve(aura,{controller:'ai',targetCardId:'ai_host'},state);
  expect(result.attachRefused).toBe('illegal host');
  for(const field of ['attachedTo','attachedToPlayer','attachedToName'])expect(result[field]).toBeUndefined();
 });
});

describe('Aura attachment state-based actions',()=>{
 it.each(seats)('%s loses the Aura when it gains control of the enchanted creature',side=>{
  const attached=resolve(cast(setup(side),side)),done=take(attached,nextSeat(side)+'_host',side);
  expect(chest(done,side)).toBeUndefined();expect(done[side+'Graveyard'].map(c=>c.name)).toEqual([name]);
  expect(done.stack).toEqual([]); // A control change is not the enchanted creature dying.
 });
 it('a stolen Aura uses its controller’s opponents and is binned into its owner’s graveyard',()=>{
  const attached=resolve(cast(setup()));
  const stolen=take(attached,'ai_'+name,'player');expect(chest(stolen,'player')).toBeTruthy();
  expect(canEnchant(chest(stolen,'player'),stolen.ai2Battlefield[0],computeStatics(stolen),{state:stolen})).toBe(true);
  const done=take(stolen,'ai_'+name,'ai2');expect(chest(done,'ai2')).toBeUndefined();
  expect(done.aiGraveyard[0].name).toBe(name);expect(done.ai2Graveyard).toEqual([]);
 });
 it('moving the host between opponents preserves the attachment',()=>{
  const done=take(resolve(cast(setup())),'ai2_host','ai3');
  expect(chest(done,'ai').attachedTo).toBe('ai2_host');expect(done.aiGraveyard).toEqual([]);
 });
 it('host hexproof and shroud do not invalidate an existing attachment',()=>{
  const attached=resolve(cast(setup()));attached.ai2Battlefield[0]={...attached.ai2Battlefield[0],hexproof:true,shroud:true};
  expect(chest(runStateBasedActions(attached),'ai')).toBeTruthy();
 });
 it('a host losing all abilities remains a legal creature; losing the creature type removes Chest',()=>{
  const attached=resolve(cast(setup()));
  const transform={instanceId:'lignify',owner:'player',name:'Lignify',typeLine:'Enchantment — Aura',attachedTo:'ai2_host',
   rulesText:'Enchant creature\nEnchanted creature is a Treefolk with base power and toughness 0/4 and loses all other abilities.'};
  attached.playerBattlefield.push(transform);
  expect(hasLostAllAbilities(computeStatics(attached),attached.ai2Battlefield[0])).toBe(true);
  expect(chest(runStateBasedActions(attached),'ai')).toBeTruthy();
  const land={...transform,name:'Song of the Dryads',rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.'};
  const changed={...attached,playerBattlefield:[attached.playerBattlefield[0],land]};
  const done=runStateBasedActions(changed);expect(chest(done,'ai')).toBeUndefined();expect(done.aiGraveyard[0].name).toBe(name);
 });
 it('protection from black removes an attached Chest without a death trigger',()=>{
  const attached=resolve(cast(setup()));attached.ai2Battlefield[0].rulesText='Protection from black';
  const done=runStateBasedActions(attached);expect(chest(done,'ai')).toBeUndefined();expect(done.stack).toEqual([]);
 });
 it('an indirectly phased Aura stays attached while both objects are phased out',()=>{
  const attached=resolve(cast(setup()));attached.ai2Battlefield[0].phasedOut=true;chest(attached,'ai').phasedOut=true;
  expect(sweepOrphanedAuras(attached)).toBe(attached);
 });
});

describe('Aura copies and explicitly attached token entry',()=>{
 it('the human copy-retarget prompt contains only current legal opponents’ hosts',()=>{
  const state=setup('player');state.seats.player.kind='human';
  state.playerBattlefield.push({instanceId:'reflections',name:'Reflections of Littjara',owner:'player',typeLine:'Enchantment',chosenType:'Enchantment',
   rulesText:'As Reflections of Littjara enters, choose a card type.\nWhenever you cast a spell of the chosen type, copy that spell. You may choose new targets for the copy.'});
  state.ai3Battlefield[0].phasedOut=true;
  const ready=pushSpellToStack(state,{instanceId:'original',card:state.playerHand[0],controller:'player',targetCardId:'ai_host'}).state;
  const result=resolveScriptedItem(ready,ready.stack.at(-1));
  expect(result.copyRetarget.candidateIds).toEqual(['ai_host','ai2_host']);
  const invalid=resolveScriptedItem(ready,{...ready.stack.at(-1),copyNewTargetId:'player_host'}).state;
  expect(invalid.stack.at(-1).targetCardId).toBe('ai_host');
  const valid=resolveScriptedItem(ready,{...ready.stack.at(-1),copyNewTargetId:'ai2_host'}).state;
  expect(valid.stack.at(-1).targetCardId).toBe('ai2_host');
 });
 it.each(seats)('%s chooses copied-Aura targets using the copier’s control',side=>{
  const state=cast(setup(side),side),original=state.stack[0],copier=nextSeat(side),slot=copyTargetSlots(original)[0];
  const ids=copyTargetCandidates(state,original,copier,slot).map(c=>c.instanceId);
  expect(ids).toEqual(seats.filter(seat=>seat!==copier).map(seat=>seat+'_host'));
  state[side+'Battlefield'][0].phasedOut=true;
  expect(copyTargetCandidates(state,original,copier,slot).some(c=>c.instanceId===side+'_host')).toBe(false);
 });
 it('a copied Aura retaining its now-illegal original target fizzles without making a token',()=>{
  const state=cast(setup()),copy=stackCopy(state.stack[0],'ai2','copy');state.stack.push(copy);
  const done=resolve(state);expect(chest(done,'ai2')).toBeUndefined();expect(done.ai2Graveyard).toEqual([]);
  expect(done.stack).toHaveLength(1);expect(done.stack[0].instanceId).toBe(state.stack[0].instanceId);
 });
 it.each(['own','phased','shroud','noncreature'])('a direct copy mutation cannot announce an illegal %s new host',reason=>{
  const state=cast(setup());let target='player_host';
  if(reason==='own')target='ai3_host';
  if(reason==='phased')state.playerBattlefield[0].phasedOut=true;
  if(reason==='shroud')state.playerBattlefield[0].shroud=true;
  if(reason==='noncreature')state.playerBattlefield[0].typeLine='Artifact';
  const done=applyMutations(state,[{type:'COPY_SPELL',controller:'ai3',stackItemId:state.stack[0].instanceId,newTargetId:target}],'ai3');
  expect(done.stack.at(-1).targetCardId).toBe('ai2_host');
 });
 it('a valid retargeted copied Aura enters as a token, then ceases when its controller takes the host',()=>{
  const state=cast(setup()),original=state.stack[0],copy=stackCopy(original,'ai2','copy',copyTargetPatch(original,['ai_host'],state));
  state.stack.push(copy);const attached=resolve(state),token=chest(attached,'ai2');
  expect(token).toMatchObject({isToken:true,owner:'ai2',attachedTo:'ai_host'});
  const done=take(attached,'ai_host','ai2');expect(chest(done,'ai2')).toBeUndefined();expect(done.ai2Graveyard).toEqual([]);
 });
 it.each(['own','missing','phased','protection'])('refuses explicit %s token hosts before token entry',reason=>{
  const state=setup();let attachedTo='ai2_host';
  if(reason==='own')attachedTo='ai_host';
  if(reason==='missing')attachedTo='missing';
  if(reason==='phased')state.ai2Battlefield[0].phasedOut=true;
  if(reason==='protection')state.ai2Battlefield[0].rulesText='Protection from black';
  const done=applyMutations(state,[{type:'CREATE_TOKEN',controller:'ai',...tokenCopySpec(state.aiHand[0]),attachedTo}],'ai');
  expect(chest(done,'ai')).toBeUndefined();expect(done.aiGraveyard).toEqual([]);expect(done.stack).toEqual([]);
  expect(done.logHistory.some(line=>line.includes('creates')&&line.includes(name))).toBe(false);
 });
 it('explicit noncast attachment allows an opponent host with shroud because it does not target',()=>{
  const state=setup();state.ai2Battlefield[0].shroud=true;
  const done=applyMutations(state,[{type:'CREATE_TOKEN',controller:'ai',...tokenCopySpec(state.aiHand[0]),attachedTo:'ai2_host'}],'ai');
  expect(chest(done,'ai')).toMatchObject({isToken:true,attachedTo:'ai2_host'});
 });
});
