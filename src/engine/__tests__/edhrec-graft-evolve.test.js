import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-graft-evolve.json';
import {applyMutations,enterBattlefield} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice} from '../resolutionChoices';
import {activatableAbilities} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {getManaProduction,hasKeywordWithStatics} from '../../services/rules';
import {computeStatics} from '../statics';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {loadScenario,toScenario} from '../../services/scenario';
import {fourSeatState,bear,basic,perm,human} from './deckd.fixture';
const frog='Plaxcaster Frogling',sage='Gyre Sage';
const card=(name,owner='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner,instanceId:owner+'_'+name,enteredAt:1,counters:{},summoningSickness:false,...over});
const source=(name,seat='ai2',over={})=>card(name,seat,{counters:name===frog?{'+1/+1':3}:{},...over});
const enter=(s,c,seat=c.owner)=>enterBattlefield(s,c,seat,{forceStackTriggers:true});
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{forceStackTriggers:true});expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const mutate=(s,muts)=>applyMutations(s,muts,s.activePlayer,{forceStackTriggers:true});
const live=(s,c)=>s[c.owner+'Battlefield'].find(x=>x.instanceId===c.instanceId);
const count=(s,c)=>live(s,c)?.counters?.['+1/+1']||0;
const growth=perm('ai2','growth','Branching Evolution','Enchantment',{rulesText:'If one or more +1/+1 counters would be put on a creature you control, twice that many +1/+1 counters are put on it instead.'});

describe('Graft and Evolve',()=>{
 for(const seat of ['player','ai','ai2','ai3'])it(seat+' evolves from its own larger creature and produces mana',()=>{
  const c=source(sage,seat),b=bear(seat),s=enter(fourSeatState({[seat+'Battlefield']:[c]}),b);
  expect(s.stack).toHaveLength(1);expect(count(s,c)).toBe(0);
  const done=resolve(s);expect(count(done,c)).toBe(1);expect(getManaProduction(live(done,c)).options[0].bundle.G).toBe(1);
 });
 it('Graft seeds counters exactly once with and without reminder text and respects replacements',()=>{
  for(const rulesText of [card(frog).rulesText,'Graft 3']){
   const c=card(frog,'ai2',{rulesText}),done=enter(fourSeatState({ai2Battlefield:[growth]}),c);
   expect(count(done,c)).toBe(6);expect(done.stack).toEqual([]);
  }
 });
 it('Graft moves one counter to an entering token through replacement effects',()=>{
  const c=source(frog),b=bear('ai2','token',{isToken:true}),s=enter(fourSeatState({ai2Battlefield:[c,growth]}),b);
  expect(s.stack).toHaveLength(1);const done=resolve(s);expect(count(done,c)).toBe(2);expect(count(done,b)).toBe(2);
 });
 it('Graft does not target and lets a human help an opposing creature with hexproof',async()=>{
  const c=source(frog,'player'),b=bear('ai3','hex',{rulesText:'Hexproof',keywords:['Hexproof']});
  const parked=resolve(enter(human(fourSeatState({playerBattlefield:[c]}),'player'),b));
  expect(parked.pendingResolutionChoice.resumeKey).toBe('graft');expect(canRestorePendingRequests(parked)).toBe(true);
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(parked,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);
  const done=answerResolutionChoice(loaded.state,0);expect(count(done,c)).toBe(2);expect(count(done,b)).toBe(1);
  expect(done.pendingResolutionChoice).toBeFalsy();expect(done.stack).toEqual([]);
  const mirrored=fromView(viewFor(parked,'ai3'),'ai3');expect(mirrored.pendingResolutionChoice).toEqual(parked.pendingResolutionChoice);
 });
 it('Graft can be declined and the AI declines an opposing recipient',()=>{
  const c=source(frog,'player'),b=bear('ai3'),entered=enter(fourSeatState({playerBattlefield:[c]}),b);
  expect(count(resolve(entered),c)).toBe(3);
  const declined=answerResolutionChoice(resolve(human(entered,'player')),1);expect(count(declined,c)).toBe(3);expect(count(declined,b)).toBe(0);
 });
 it('Graft transfers its last counter before its zero-toughness source dies',()=>{
  const c=source(frog,'ai2',{counters:{'+1/+1':1}}),b=bear('ai2'),done=resolve(enter(fourSeatState({ai2Battlefield:[c]}),b));
  expect(live(done,c)).toBeUndefined();expect(done.ai2Graveyard[0].name).toBe(frog);expect(count(done,b)).toBe(1);
 });
 for(const which of ['source','recipient'])it('Graft refuses a new battlefield visit for its '+which,()=>{
  const c=source(frog),b=bear('ai2','recipient',{enteredAt:1}),s=enter(fourSeatState({ai2Battlefield:[c]}),b);
  const old=which==='source'?c:b,changed={...s,ai2Battlefield:s.ai2Battlefield.map(x=>x.instanceId===old.instanceId?{...x,enteredAt:99}:x)};
  const done=resolve(changed);expect(count(done,c)).toBe(3);expect(count(done,b)).toBe(0);
 });
 it('Graft checks for a counter when triggering and again at resolution',()=>{
  const c=source(frog,'ai2',{power:'1',toughness:'1',counters:{}}),b=bear('ai2');
  expect(enter(fourSeatState({ai2Battlefield:[c]}),b).stack).toEqual([]);
  const positive={...c,counters:{'+1/+1':1}},s=enter(fourSeatState({ai2Battlefield:[positive]}),b);
  const done=resolve(mutate(s,[{type:'REMOVE_COUNTER',cardId:c.instanceId,amount:1}]));expect(count(done,b)).toBe(0);
 });
 it('Evolve checks power or toughness, excludes equals, opponents and noncreatures',()=>{
  const c=source(sage),s=fourSeatState({ai2Battlefield:[c]});
  expect(enter(s,bear('ai2','tall',{power:'0',toughness:'3'})).stack).toHaveLength(1);
  for(const b of [bear('ai2','equal',{power:'1',toughness:'2'}),bear('ai3'),basic('ai2','forest','Forest','G')])expect(enter(s,b).stack).toEqual([]);
 });
 it('Evolve rechecks current stats and multiple triggers can stop qualifying',()=>{
  const c=source(sage),s=enter(enter(fourSeatState({ai2Battlefield:[c]}),bear('ai2','one')),bear('ai2','two'));
  expect(s.stack).toHaveLength(2);const done=resolve(resolve(s));expect(count(done,c)).toBe(1);
  const changed=mutate(enter(fourSeatState({ai2Battlefield:[c]}),bear('ai2')),[{type:'GRANT_TEMP',cardIds:[c.instanceId],tempPower:2,tempToughness:2}]);
  expect(count(resolve(changed),c)).toBe(0);
 });
 it('Evolve remembers the entering creature’s stats immediately before departure',()=>{
  const c=source(sage),b=bear('ai2','visitor'),s=enter(fourSeatState({ai2Battlefield:[c]}),b);
  const changed=mutate(s,[{type:'GRANT_TEMP',cardIds:[b.instanceId],tempPower:0,tempToughness:4},{type:'ADD_COUNTER',cardId:c.instanceId,amount:2},{type:'MOVE_CARD',cardId:b.instanceId,to:'graveyard'}]);
  expect(changed.stack[0].triggerContext.subjectLastKnown.lastKnownToughness).toBe(6);
  expect(count(resolve(changed),c)).toBe(3);
 });
 it('Evolve does not grow a returning source or a phased-out source',()=>{
  const c=source(sage),s=enter(fourSeatState({ai2Battlefield:[c]}),bear('ai2'));
  for(const patch of [{enteredAt:99},{phasedOut:true}]){
   const done=resolve({...s,ai2Battlefield:s.ai2Battlefield.map(x=>x.instanceId===c.instanceId?{...x,...patch}:x)});expect(count(done,c)).toBe(0);
  }
 });
 it('Plaxcaster requires a +1/+1 counter before payment and again before granting shroud',()=>{
  const c=source(frog),b=bear('ai2','target',{counters:{charge:1}}),s=fourSeatState({ai2Battlefield:[c,b],ai2ManaPool:{C:2}});
  const activate=state=>fromView(applyAiAction(viewFor(state,'ai2'),swapAction({type:'ACTIVATE_ABILITY',cardId:c.instanceId,abilityId:activatableAbilities(c)[0].id,targetCardId:b.instanceId},'ai2','ai'),{}).state,'ai2');
  const refused=activate(s);expect(refused.stack).toEqual([]);expect(refused.ai2ManaPool.C).toBe(2);
  const paid=activate({...s,ai2Battlefield:[c,{...b,counters:{'+1/+1':1}}]});expect(paid.stack).toHaveLength(1);expect(paid.ai2ManaPool.C).toBe(0);
  const done=resolve(paid);expect(hasKeywordWithStatics(live(done,b),'shroud',computeStatics(done))).toBe(true);
  const removed=resolve(mutate(paid,[{type:'REMOVE_COUNTER',cardId:b.instanceId,amount:1}]));expect(hasKeywordWithStatics(live(removed,b),'shroud',computeStatics(removed))).toBe(false);
 });
});
