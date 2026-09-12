import {describe,it,expect} from 'vitest';
import {preconCard} from './precon-helpers';
import {fourSeatState,bear,human,perm} from './deckd.fixture';
import {enterBattlefield,applyMutations} from '../mutations';
import {emitEvent} from '../events';
import {resolveScriptedItem} from '../resolution';
import {chooseZoneTriggerTarget,zoneTargetCandidates,announcedTriggerSpec} from '../zoneTargets';
import {goadersOf} from '../goad';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
const card=seat=>({...preconCard('Vengeful Ancestor',seat),enteredAt:1});
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{});expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const mutate=(s,m)=>applyMutations(s,m,s.activePlayer,{forceStackTriggers:true});
const trigger=(s,c,type)=>emitEvent(s,{type,controller:c.owner,subject:c}).state;
const target=(seat='ai3',over={})=>bear(seat,'target',{enteredAt:1,...over});
const setup=(c,b)=>fourSeatState({[c.owner+'Battlefield']:[c],[b.owner+'Battlefield']:[b]});

describe('Vengeful Ancestor announces and resolves its goad target',()=>{
 for(const seat of ['player','ai','ai2','ai3'])it(seat+' automatically selects a legal opponent on entry',()=>{
  const c=card(seat),b=target(seat==='ai3'?'ai2':'ai3'),pending=enterBattlefield(fourSeatState({[b.owner+'Battlefield']:[b]}),c,seat,{});
  expect(pending.stack).toHaveLength(1);expect(pending.stack[0]).toMatchObject({targetCardId:b.instanceId,zoneTargetAnnounced:true,targetEnteredAt:1});
  const done=resolve(pending);expect(goadersOf(done,done[b.owner+'Battlefield'][0])).toEqual([seat]);
 });
 it('attacking announces a fresh target before anyone can respond',()=>{
  const c=card('ai2'),b=target(),pending=trigger(setup(c,b),c,'attack');expect(pending.stack[0].targetCardId).toBe(b.instanceId);
  const done=resolve(pending);expect(goadersOf(done,done.ai3Battlefield[0])).toEqual(['ai2']);
 });
 it('the human chooses among all legal creatures and can restore the pending announcement',async()=>{
  const c=card('player'),b=target(),hidden=target('ai',{keywords:['Shroud']}),s=human({...setup(c,b),aiBattlefield:[hidden]},'player'),pending=trigger(s,c,'etb');
  expect(pending.pendingZoneTarget).toBeTruthy();expect(canRestorePendingRequests(pending)).toBe(true);
  const candidates=zoneTargetCandidates(pending,announcedTriggerSpec(pending.stack[0]),'player');expect(candidates.map(c=>c.instanceId)).toContain(c.instanceId);expect(candidates.map(c=>c.instanceId)).not.toContain(hidden.instanceId);
  const restored=await loadScenario(JSON.parse(JSON.stringify(toScenario(pending,{mode:'capture'}))));expect(restored.warnings).toEqual([]);
  const chosen=chooseZoneTriggerTarget(restored.state,b.instanceId);expect(chosen.pendingZoneTarget).toBeNull();const done=resolve(chosen);expect(goadersOf(done,done.ai3Battlefield[0])).toEqual(['player']);
 });
 it('source removal does not stop goad, while blink or shroud invalidates the announced target',()=>{
  const c=card('ai2'),b=target(),pending=trigger(setup(c,b),c,'attack');
  const left=resolve(mutate(pending,[{type:'MOVE_CARD',cardId:c.instanceId,to:'graveyard'}]));expect(goadersOf(left,left.ai3Battlefield[0])).toEqual(['ai2']);
  for(const changes of [[{type:'MOVE_CARD',cardId:b.instanceId,to:'exile'},{type:'MOVE_CARD',cardId:b.instanceId,to:'battlefield',controller:'ai3'}],[{type:'GRANT_TEMP',cardIds:[b.instanceId],flags:['shroud']}]] ){
   const done=resolve(mutate(pending,changes));expect(goadersOf(done,done.ai3Battlefield[0])).toEqual([]);
  }
 });
 it('turning the target into a land or countering the trigger prevents goad',()=>{
  const c=card('ai2'),b=target(),pending=trigger(setup(c,b),c,'attack'),aura=perm('ai3','song','Song of the Dryads','Enchantment — Aura',{attachedTo:b.instanceId,rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.'});
  const changed=resolve({...pending,ai3Battlefield:[b,aura]});expect(goadersOf(changed,changed.ai3Battlefield[0])).toEqual([]);
  const countered=resolve({...pending,stack:pending.stack.map(i=>({...i,countered:true}))});expect(goadersOf(countered,countered.ai3Battlefield[0])).toEqual([]);
 });
 it('the source is a legal required target if every opposing creature has shroud',()=>{
  const c=card('ai2'),b=target('ai3',{keywords:['Shroud']}),pending=trigger(setup(c,b),c,'etb');expect(pending.stack[0].targetCardId).toBe(c.instanceId);
  const done=resolve(pending);expect(goadersOf(done,done.ai2Battlefield[0])).toEqual(['ai2']);
 });
});
