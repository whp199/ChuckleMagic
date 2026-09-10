import {describe, it, expect} from 'vitest';
import {preconCard as card, podState, seats, creature} from './precon-helpers';
import {applyMutations, enterBattlefield} from '../mutations';
import {emitEvent} from '../events';
import {resolveScriptedItem} from '../resolution';
import {compileAbilities, fixedSpellTargetSpec} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {viewFor, fromView, swapAction} from '../mirror';
import {generateDummyActions} from '../../services/dummyAi';
import {progressPhase} from '../../services/gameEngine';
import {stackCopy} from '../stackCopies';
import {copyTargetPatch, copyTargetSlots, copyTargetCandidates} from '../copyTargets';
import {captureState, loadStateCapture} from '../../services/stateCapture';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {activeAttackGrants} from '../grantedTriggers';
import {computeStatics} from '../statics';

const triumph='Triumph of Saint Katherine', launch='Launch the Fleet';
const setup=()=>{const s=podState();for(const side of seats)s[side+'Library']=Array.from({length:10},(_,i)=>card('Island',side,{instanceId:side+'_lib_'+i}));return s;};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const kill=(s,id,side='ai2')=>applyMutations(s,[{type:'MOVE_CARD',cardId:id,to:'graveyard'}],side);
const cast=(s,side,ids)=>fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:side+'_'+launch,targetCardIds:ids},side,'ai')).state,side);

describe('Triumph of Saint Katherine graveyard pile',()=>{
 it('classifies the complete printed graveyard instruction as a stacked ability',()=>{
  const a=compileAbilities(card(triumph)).find(a=>a.graveyardPile);expect(a.effects).toEqual([{kind:'graveyardPile'}]);
 });
 it.each(seats)('%s exiles the graveyard object plus exactly six top cards and shuffles only that pile',side=>{
  let s=setup();const c=card(triumph,side);s[side+'Battlefield']=[c];const library=s[side+'Library'];
  s=kill(s,c.instanceId,side);expect(s.stack.filter(i=>i.card.graveyardPile)).toHaveLength(1);expect(s[side+'Library']).toEqual(library);
  s=resolve(s);expect(s[side+'Graveyard']).toEqual([]);expect(s[side+'Exile']).toEqual([]);
  expect(s[side+'Library'].slice(7)).toEqual(library.slice(6));
  expect(s[side+'Library'].slice(0,7).map(c=>c.instanceId).sort()).toEqual([c,...library.slice(0,6)].map(c=>c.instanceId).sort());
  expect(s[side+'Library'].some(c=>c.faceDown||c.graveyardObjectId)).toBe(false);
  expect(s.logHistory.join('\n')).not.toContain('Island');
 });
 it.each([0,1,5])('a library with %s cards pays none of the cost',n=>{
  let s=setup();s.ai2Library=s.ai2Library.slice(0,n);const c=card(triumph);s.ai2Battlefield=[c];s=kill(s,c.instanceId);
  s=resolve(s);expect(s.ai2Graveyard[0].name).toBe(triumph);expect(s.ai2Library).toHaveLength(n);expect(s.ai2Exile).toEqual([]);
 });
 it('six cards is sufficient, and the seven-card pile is not a library shuffle',()=>{
  let s=setup();s.ai2Library=s.ai2Library.slice(0,6);const c=card(triumph);s.ai2Battlefield=[c];
  s=resolve(kill(s,c.instanceId));expect(s.ai2Library).toHaveLength(7);expect(s.stack).toEqual([]);
 });
 it.each(['exile','reenter'])('moving the card away by %s before resolution invalidates the old graveyard object',kind=>{
  let s=setup();const c=card(triumph);s.ai2Battlefield=[c];s=kill(s,c.instanceId);const old=s.stack[0].instanceId;
  if(kind==='exile')s=applyMutations(s,[{type:'MOVE_CARD',cardId:c.instanceId,to:'exile'}],'ai2');
  else {s=applyMutations(s,[{type:'MOVE_CARD',cardId:c.instanceId,to:'battlefield'}],'ai2');s=kill(s,c.instanceId);s={...s,stack:s.stack.filter(i=>i.instanceId===old)};}
  const lib=s.ai2Library;s=resolve(s);expect(s.ai2Library).toEqual(lib);
 });
 it('stolen Triumph does not trigger when it goes to its owner’s graveyard',()=>{
  const s=setup();const c=card(triumph,'ai');s.ai2Battlefield=[c];const next=kill(s,c.instanceId);
  expect(next.aiGraveyard[0].name).toBe(triumph);expect(next.stack).toEqual([]);
 });
 it('a silenced Triumph has no death trigger',()=>{
  const s=setup();const c=card(triumph);s.ai2Battlefield=[c,creature('loss',{typeLine:'Enchantment — Aura',attachedTo:c.instanceId,rulesText:'Enchant creature\nEnchanted creature loses all abilities.'})];
  expect(kill(s,c.instanceId).stack).toEqual([]);
 });
 it('countering the trigger leaves the graveyard and library alone',()=>{
  const s=setup();const c=card(triumph);s.ai2Battlefield=[c];let next=kill(s,c.instanceId);
  next=applyMutations(next,[{type:'COUNTER_STACK_ITEM',stackItemId:next.stack[0].instanceId}],'ai');expect(next.stack).toEqual([]);
  expect(next.ai2Graveyard[0].name).toBe(triumph);expect(next.ai2Library).toEqual(s.ai2Library);
 });
 it('the seven-card exile is one event for Laelia, which waits until the pile returns',()=>{
  const s=setup();const c=card(triumph);s.ai2Battlefield=[c,card('Laelia, the Blade Reforged')];let next=resolve(kill(s,c.instanceId));
  expect(next.ai2Library).toHaveLength(11);expect(next.stack).toHaveLength(1);
  next=resolve(next);expect(next.ai2Battlefield.find(c=>c.name.startsWith('Laelia')).counters['+1/+1']).toBe(1);
 });
 it('a copied trigger cannot shuffle the same pile twice',()=>{
  const s=setup();const c=card(triumph);s.ai2Battlefield=[c];let next=kill(s,c.instanceId);
  next={...next,stack:[...next.stack,stackCopy(next.stack[0],'ai2','copy')]};next=resolve(next);const lib=next.ai2Library;
  next=resolve(next);expect(next.ai2Library).toEqual(lib);
 });
});

const fleetSetup=(side='ai2',n=3)=>{
 const s=setup();s.activePlayer=side;s.priorityPlayer=side;s.currentPhase='main1';
 s[side+'Hand']=[card(launch,side)];s[side+'ManaPool']={W:1,C:2};
 s[side+'Battlefield']=Array.from({length:n},(_,i)=>creature(side+'_body_'+i,{owner:side,enteredAt:i+1}));return s;
};
const attack=(s,side,id)=>emitEvent({...s,currentPhase:'declareAttackers',activePlayer:side},{type:'attack',controller:side,subject:s[side+'Battlefield'].find(c=>c.instanceId===id),payload:{defender:'ai3'}}).state;

describe('Launch the Fleet and Strive',()=>{
 it('reads the cost separately from the complete grant effect',()=>{
  expect(compileAbilities(card(launch)).some(a=>a.property==='strive')).toBe(true);
  expect(fixedSpellTargetSpec(card(launch))).toMatchObject({action:'grantAttackToken',min:0,types:['creature']});
 });
 it.each(seats)('%s pays one white plus one generic for each extra target, then grants all targets',side=>{
  let s=fleetSetup(side);const ids=s[side+'Battlefield'].map(c=>c.instanceId);s=cast(s,side,ids);
  expect(s.stack.at(-1).targetCardIds).toEqual(ids);expect(s[side+'ManaPool'].C||0).toBe(0);expect(s[side+'ManaPool'].W||0).toBe(0);
  s=resolve(s);expect(s[side+'Battlefield'].every(c=>c.tempTriggeredAbilities?.[0]?.kind==='attackToken')).toBe(true);
  expect(s[side+'Graveyard'].map(c=>c.name)).toEqual([launch]);
 });
 it('zero targets still costs white and resolves without affecting creatures',()=>{
  let s=fleetSetup();s=cast(s,'ai2',[]);expect(s.ai2ManaPool.W||0).toBe(0);expect(s.ai2ManaPool.C).toBe(2);
  s=resolve(s);expect(s.ai2Battlefield.some(c=>c.tempTriggeredAbilities)).toBe(false);
 });
 it.each(['short mana','duplicate','illegal target'])('refuses %s without spending or casting',kind=>{
  let s=fleetSetup();let ids=s.ai2Battlefield.map(c=>c.instanceId);
  if(kind==='short mana')s.ai2ManaPool={W:1,C:1};if(kind==='duplicate')ids=[ids[0],ids[0]];if(kind==='illegal target')ids=['absent'];
  const next=cast(s,'ai2',ids);expect(next.stack).toEqual([]);expect(next.ai2ManaPool).toEqual(s.ai2ManaPool);expect(next.ai2Hand).toHaveLength(1);
 });
 it('applies reductions to the complete cost including Strive',()=>{
  let s=fleetSetup();s.ai2ManaPool={W:1};s.ai2Battlefield.push(creature('discount',{typeLine:'Artifact',rulesText:'Spells you cast cost {2} less to cast.'}));
  s=cast(s,'ai2',s.ai2Battlefield.slice(0,3).map(c=>c.instanceId));expect(s.stack).toHaveLength(1);expect(s.ai2ManaPool.W||0).toBe(0);
 });
 it('Practice chooses only as many friendly targets as it can afford',()=>{
  const s=fleetSetup();s.ai2ManaPool={W:1,C:1};s.aiBattlefield=[creature('opponent')];
  const action=swapAction(generateDummyActions(viewFor(s,'ai2')).actions.find(a=>a.type==='CAST_SPELL'),'ai','ai2');
  expect(action.targetCardIds).toHaveLength(2);expect(action.targetCardIds.every(id=>id.startsWith('ai2_body'))).toBe(true);
 });
 it('each declared attacker creates a separate trigger, and its token enters tapped and attacking without another attack trigger',()=>{
  let s=fleetSetup();const ids=s.ai2Battlefield.map(c=>c.instanceId);s=resolve(cast(s,'ai2',ids));
  s=attack(s,'ai2',ids[0]);expect(s.stack).toHaveLength(1);expect(s.ai2Battlefield).toHaveLength(3);
  s=resolve(s);expect(s.stack).toEqual([]);const token=s.ai2Battlefield.find(c=>c.isToken);expect(token).toMatchObject({tapped:true,attacking:true});
  expect(token.colors).toEqual(['W']);expect(Number(token.power)).toBe(1);
 });
 it('the token’s human controller chooses which opponent it attacks, and the choice survives capture',()=>{
  let s=fleetSetup('player');s.seats.player.kind='human';s=resolve(cast(s,'player',[s.playerBattlefield[0].instanceId]));
  s=resolve(attack(s,'player',s.playerBattlefield[0].instanceId));expect(s.pendingAsEntersChoice.kind).toBe('attackingDefender');
  expect(canRestorePendingRequests(s)).toBe(true);s=loadStateCapture(captureState(s)).state;
  expect(s.pendingAsEntersChoice.defenderOptions.map(o=>o.controller)).toEqual(['ai','ai2','ai3']);
 });
 it('losing one target still grants the other legal target, but blinking a target does not grant the returning object',()=>{
  let s=fleetSetup();const ids=s.ai2Battlefield.map(c=>c.instanceId);s=cast(s,'ai2',ids);
  s=kill(s,ids[0]);s=applyMutations(s,[{type:'MOVE_CARD',cardId:ids[1],to:'hand'},{type:'MOVE_CARD',cardId:ids[1],to:'battlefield'}],'ai2');s=resolve(s);
  expect(s.ai2Battlefield.find(c=>c.instanceId===ids[1]).tempTriggeredAbilities).toBeUndefined();
  expect(s.ai2Battlefield.find(c=>c.instanceId===ids[2]).tempTriggeredAbilities).toHaveLength(1);
 });
 it('a copy may retarget and uses the new target’s battlefield identity',()=>{
  let s=fleetSetup();const ids=s.ai2Battlefield.map(c=>c.instanceId);s=cast(s,'ai2',[ids[0]]);
  const copy=stackCopy(s.stack[0],'ai2','copy',copyTargetPatch(s.stack[0],[ids[1]],s));s={...s,stack:[...s.stack,copy]};
  s=resolve(s);expect(s.ai2Battlefield.find(c=>c.instanceId===ids[1]).tempTriggeredAbilities).toHaveLength(1);
 });
 it('a copied spell uses its new controller for hexproof targeting',()=>{
  let s=fleetSetup();s.aiBattlefield=[creature('hexproof',{rulesText:'Hexproof',owner:'ai'})];
  s=cast(s,'ai2',[s.ai2Battlefield[0].instanceId]);const item=s.stack[0],slot=copyTargetSlots(item)[0];
  expect(copyTargetCandidates(s,item,'ai',slot).map(c=>c.instanceId)).toContain('hexproof');
  expect(copyTargetCandidates(s,item,'ai2',slot).map(c=>c.instanceId)).not.toContain('hexproof');
 });
 it('countering the spell prevents the grants while preserving its costs',()=>{
  let s=fleetSetup();s=cast(s,'ai2',s.ai2Battlefield.map(c=>c.instanceId));s=applyMutations(s,[{type:'COUNTER_STACK_ITEM',stackItemId:s.stack[0].instanceId}],'ai');
  expect(s.ai2Battlefield.every(c=>!c.tempTriggeredAbilities)).toBe(true);expect(s.ai2ManaPool.W||0).toBe(0);
 });
 it('multiple grants stack, control changes follow the creature, and the turn boundary removes them',()=>{
  let s=fleetSetup();const id=s.ai2Battlefield[0].instanceId;s=resolve(cast(s,'ai2',[id]));
  s.ai2Hand=[card(launch,'ai2',{instanceId:'second'})];s=applyMutations(s,[{type:'GRANT_TEMP',cardIds:[id],triggeredAbilities:[{kind:'attackToken',sourceName:launch}]}],'ai2');
  s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:id,controller:'ai'}],'ai');s=attack(s,'ai',id);expect(s.stack).toHaveLength(2);expect(s.stack.every(i=>i.controller==='ai')).toBe(true);
  s.stack=[];s.currentPhase='end';s=progressPhase(s);expect(s.aiBattlefield.find(c=>c.instanceId===id).tempTriggeredAbilities).toBeUndefined();
 });
 it('ability loss suppresses an earlier grant but a later grant is active',()=>{
  let s=fleetSetup();const id=s.ai2Battlefield[0].instanceId;s=resolve(cast(s,'ai2',[id]));
  s=enterBattlefield(s,creature('loss',{typeLine:'Enchantment — Aura',attachedTo:id,rulesText:'Enchant creature\nEnchanted creature loses all abilities.'}),'ai');
  expect(activeAttackGrants(s.ai2Battlefield[0],computeStatics(s))).toEqual([]);
  s=applyMutations(s,[{type:'GRANT_TEMP',cardIds:[id],triggeredAbilities:[{kind:'attackToken',sourceName:launch}]}],'ai2');
  expect(activeAttackGrants(s.ai2Battlefield[0],computeStatics(s))).toHaveLength(1);
 });
});
