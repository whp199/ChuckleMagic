import {describe,it,expect} from 'vitest';
import fixture from './fixtures/arixmethes-counter-removal.json';
import {applyMutations,enterBattlefield} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {applyAiAction} from '../aiExecutor';
import {emitEvent} from '../events';
import {viewFor,fromView,swapAction} from '../mirror';
import {computeStatics,effectiveStats} from '../statics';
import {effectiveTypeLine} from '../replacements';
import {answerResolutionChoice} from '../resolutionChoices';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {fourSeatState,perm,human} from './deckd.fixture';
const card=(seat='ai2',over={})=>({...fixture.cards[0],owner:seat,instanceId:seat+'_arix',enteredAt:1,counters:{slumber:5},...over});
const ring=(side,id='ring')=>perm(side,id,'Sol Ring','Artifact',{manaCost:'{1}',rulesText:'{T}: Add {C}{C}.'});
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{forceStackTriggers:true});expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const counter=s=>s.ai2Battlefield.find(c=>c.instanceId==='ai2_arix')?.counters.slumber||0;
const cast=(s,c)=>fromView(applyAiAction(viewFor(s,c.owner),swapAction({type:'CAST_SPELL',cardId:c.instanceId},c.owner,'ai'),{}).state,c.owner);
const setup=c=>fourSeatState({[c.owner+'Battlefield']:[c],[c.owner+'ManaPool']:{C:5},activePlayer:c.owner,priorityPlayer:c.owner});

describe('Arixmethes optional counter removal',()=>{
 for(const side of ['player','ai','ai2','ai3'])it(side+' stacks a removal on its own cast, before that spell resolves',()=>{
  const c=card(side),spell=ring(side),s=cast({...setup(c),[side+'Hand']:[spell]},spell);
  expect(s.stack).toHaveLength(2);expect(s[side+'Battlefield'][0].counters.slumber).toBe(5);
  const removed=resolve(s);expect(removed[side+'Battlefield'][0].counters.slumber).toBe(4);expect(removed.stack[0].card.name).toBe('Sol Ring');
  expect(resolve(removed)[side+'Battlefield']).toHaveLength(2);
 });
 it('enters tapped with five counters and wakes after five actual casts',()=>{
  const c=card('ai2',{counters:{}});let s=enterBattlefield(fourSeatState({ai2ManaPool:{C:5}}),c,'ai2',{});
  expect(s.ai2Battlefield[0].tapped).toBe(true);expect(counter(s)).toBe(5);expect(effectiveTypeLine(s.ai2Battlefield[0],computeStatics(s))).toMatch(/Land/);
  for(let i=0;i<5;i++){const spell=ring('ai2','ring'+i);s=cast({...s,ai2Hand:[spell]},spell);s=resolve(resolve(s));expect(counter(s)).toBe(4-i);}
  const awake=s.ai2Battlefield[0];expect(effectiveTypeLine(awake,computeStatics(s))).toMatch(/Creature/);expect(effectiveStats(s,awake)).toMatchObject({power:12,toughness:12});
 });
 it('other players’ casts do not remove its counters',()=>{
  const c=card(),s=emitEvent(setup(c),{type:'cast',controller:'ai3',subject:ring('ai3')},{forceStackTriggers:true}).state;
  expect(s.stack).toEqual([]);expect(counter(s)).toBe(5);
 });
 it('the human can decline or accept a captured counter-removal choice',async()=>{
  const c=card(),pending=emitEvent(human(setup(c),'ai2'),{type:'cast',controller:'ai2',subject:ring('ai2')},{forceStackTriggers:true}).state;
  const parked=resolve(pending);expect(parked.pendingResolutionChoice.resumeKey).toBe('counterChange');expect(canRestorePendingRequests(parked)).toBe(true);
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(parked,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);
  expect(counter(answerResolutionChoice(loaded.state,1))).toBe(5);expect(counter(answerResolutionChoice(loaded.state,0))).toBe(4);
  expect(fromView(viewFor(parked,'ai3'),'ai3').pendingResolutionChoice).toEqual(parked.pendingResolutionChoice);
 });
 it('countering the trigger or losing the original source cannot remove counters from a new visit',()=>{
  const c=card(),pending=emitEvent(setup(c),{type:'cast',controller:'ai2',subject:ring('ai2')},{forceStackTriggers:true}).state;
  const countered=applyMutations(pending,[{type:'COUNTER_STACK_ITEM',stackItemId:pending.stack[0].instanceId}],'ai3');expect(counter(countered)).toBe(5);
  for(const patch of [{enteredAt:2},{phasedOut:true}])expect(counter(resolve({...pending,ai2Battlefield:[{...c,...patch}]}))).toBe(5);
 });
 it('an empty counter supply completes without another prompt or fallback',()=>{
  const c=card('ai2',{counters:{}}),pending=emitEvent(human(setup(c),'ai2'),{type:'cast',controller:'ai2',subject:ring('ai2')},{forceStackTriggers:true}).state;
  const done=resolve(pending);expect(done.pendingResolutionChoice).toBeUndefined();expect(done.stack).toEqual([]);expect(counter(done)).toBe(0);
 });
});
