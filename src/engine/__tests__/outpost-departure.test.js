import {describe,it,expect} from 'vitest';
import {podState,preconCard as card,seats} from './precon-helpers';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {emitEvent} from '../events';
import {chooseZoneTriggerTarget,zoneTargetCandidates,announcedTriggerSpec} from '../zoneTargets';
import {passPriority} from '../priority';
import {viewFor,fromView} from '../mirror';
import {loadScenario,toScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {copyTargetPatch} from '../copyTargets';

const setup=(side='player',mode='Dragons',human=false)=>{
 const s=podState();s.seats[side].kind=human?'human':'ai';s[side+'Battlefield']=[card('Outpost Siege',side,{chosenMode:mode,enteredAt:1}),card('Anger',side,{enteredAt:2})];
 s[side+'Library']=[card('Mountain',side)];return s;
};
const move=(s,side='player',to='graveyard')=>applyMutations(s,[{type:'MOVE_CARD',cardId:side+'_Anger',to}],side);
const resolve=s=>{const result=resolveScriptedItem(s,s.stack.at(-1));expect(result.handled).toBe(true);return result.state;};

describe('Outpost Siege departure triggers from actual movement',()=>{
 it.each(seats)('%s resolves the Dragons trigger after a controlled creature dies',side=>{
  const next=move(setup(side),side);expect(next.stack).toHaveLength(1);
  expect(next.stack[0].zoneTargetAnnounced).toBe(true);const id=next.stack[0].targetCardId,done=resolve(next);
  expect(done[id+'Life']).toBe(39);expect(done.stack).toEqual([]);
 });
 it.each(seats)('%s Khans mode never creates a Dragons departure trigger',side=>{
  const s=move(setup(side,'Khans'),side);expect(s.stack).toEqual([]);
  expect(s.logHistory.some(line=>line.includes('Outpost Siege')&&line.includes('trigger'))).toBe(false);
 });
 it.each(['graveyard','exile','hand','library'])('Dragons observes a creature leaving for %s exactly once',zone=>{
  expect(move(setup(),'player',zone).stack.filter(i=>i.card.originalCard?.name==='Outpost Siege')).toHaveLength(1);
 });
 it.each(['Khans','Dragons',null])('only Khans triggers on upkeep when the chosen mode is %s',mode=>{
  const s=setup('player',mode),next=emitEvent(s,{type:'upkeep',controller:'player'}).state;
  expect(next.stack.filter(i=>i.card.originalCard?.name==='Outpost Siege')).toHaveLength(mode==='Khans'?1:0);
 });
 it('does not trigger for an opposing creature or a controlled noncreature',()=>{
  const s=setup();s.aiBattlefield=[card('Anger','ai')];s.playerBattlefield.push(card('Sol Ring','player'));
  expect(move(s,'ai').stack).toEqual([]);expect(applyMutations(s,[{type:'MOVE_CARD',cardId:'player_Sol Ring',to:'graveyard'}],'player').stack).toEqual([]);
 });
 it('a human announces the damage target before any player can respond',()=>{
  let s=move(setup('player','Dragons',true));expect(s.pendingZoneTarget?.controller).toBe('player');expect(passPriority(s).action).toBe('NONE');
  expect(zoneTargetCandidates(s,announcedTriggerSpec(s.stack[0]),'player').filter(c=>c.isPlayerTarget)).toHaveLength(4);
  s=chooseZoneTriggerTarget(s,'ai3');expect(s.pendingZoneTarget).toBeNull();expect(s.ai3Life).toBe(40);
  expect(resolve(s).ai3Life).toBe(39);
 });
 it.each(['gone','blinked','hexproof','phased'])('does not repick when the announced creature has %s',reason=>{
  const s=setup('player','Dragons',true);s.ai3Battlefield=[card('Steel Hellkite','ai3',{enteredAt:7})];
  let next=chooseZoneTriggerTarget(move(s),'ai3_Steel Hellkite');
  next.ai3Battlefield=reason==='gone'?[]:next.ai3Battlefield.map(c=>({...c,...(reason==='blinked'?{enteredAt:8}:{[reason==='phased'?'phasedOut':'hexproof']:true})}));
  next=resolve(next);expect(next.stack).toEqual([]);expect(next.ai3Life).toBe(40);expect(next.ai3Battlefield[0]?.damageMarked||0).toBe(0);
 });
 it('an announced trigger survives its source leaving and retains its source color',()=>{
  const s=setup('player','Dragons',true);s.ai3Battlefield=[card('Steel Hellkite','ai3',{enteredAt:7,tempProtection:['red']})];
  let next=move(s);expect(chooseZoneTriggerTarget(next,'ai3_Steel Hellkite')).toBe(next);
  next=chooseZoneTriggerTarget(next,'ai3');next=applyMutations(next,[{type:'MOVE_CARD',cardId:'player_Outpost Siege',to:'exile'}],'player');
  expect(resolve(next).ai3Life).toBe(39);
 });
 it('a copied announced trigger updates only its new target identity',()=>{
  const s=setup('player','Dragons',true);s.ai3Battlefield=[card('Steel Hellkite','ai3',{enteredAt:7})];
  const next=chooseZoneTriggerTarget(move(s),'ai3');next.stack[0]={...next.stack[0],...copyTargetPatch(next.stack[0],['ai3_Steel Hellkite'],next)};
  expect(resolve(next).ai3Battlefield[0].damageMarked).toBe(1);
 });
 it('a target choice round trips through capture and every seat view',async()=>{
  const s=move(setup('player','Dragons',true));expect(canRestorePendingRequests(s)).toBe(true);
  for(const side of seats)expect(fromView(viewFor(s,side),side)).toEqual(s);
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);
  expect(resolve(chooseZoneTriggerTarget(loaded.state,'ai2')).ai2Life).toBe(39);
 });
});
