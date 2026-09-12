import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-power-statics.json';
import powerFixture from './fixtures/edhrec-power-effects.json';
import {applyMutations,enterBattlefield} from '../mutations';
import {emitEvent} from '../events';
import {computeStatics,effectiveStats} from '../statics';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice} from '../resolutionChoices';
import {blockPairError} from '../../services/combat';
import {viewFor,fromView} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {fourSeatState,bear,basic,perm,human} from './deckd.fixture';
const ascension='Beastmaster Ascension',champion='Champion of Lambholt',delney='Delney, Streetwise Lookout',krenko='Krenko, Tin Street Kingpin';
const card=(name,owner='ai2',over={})=>({...fixture.cards.concat(powerFixture.cards).find(c=>c.name===name),owner,instanceId:owner+'_'+name,enteredAt:1,counters:{},...over});
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{forceStackTriggers:true});expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const mutate=(s,m)=>applyMutations(s,m,s.activePlayer,{forceStackTriggers:true});
const enter=(s,c)=>enterBattlefield(s,c,c.owner,{forceStackTriggers:true});
const attack=(s,c)=>emitEvent(s,{type:'attack',controller:c.owner,subject:c},{forceStackTriggers:true}).state;
const setup=(c,over={})=>fourSeatState({[c.owner+'Battlefield']:[c],ai2Library:Array.from({length:8},(_,i)=>basic('ai2','library'+i,'Forest','G')),...over});
const stats=(s,c)=>effectiveStats(s,s[c.owner+'Battlefield'].find(x=>x.instanceId===c.instanceId));
const pair=(s,attacker,blocker)=>blockPairError(attacker,blocker,computeStatics(s));
const song=target=>perm(target.owner,'song','Song of the Dryads','Enchantment — Aura',{attachedTo:target.instanceId,rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.'});

describe('power restrictions, counter anthems and trigger doubling',()=>{
 for(const seat of ['player','ai','ai2','ai3'])it(seat+' reaches seven quest counters through seven attack events',()=>{
  const c=card(ascension,seat),creatures=Array.from({length:7},(_,i)=>bear(seat,'bear'+i));let s=setup(c,{[seat+'Battlefield']:[c,...creatures]});
  for(const b of creatures)s=attack(s,b);expect(s.stack).toHaveLength(7);expect(stats(s,creatures[0]).power).toBe(2);
  for(let i=0;i<6;i++)s=resolve(s);expect(stats(s,creatures[0]).power).toBe(2);s=resolve(s);expect(stats(s,creatures[0]).power).toBe(7);
  expect(s[seat+'Battlefield'][0].counters.quest).toBe(7);
 });
 it('the counter anthem turns off below seven, follows control and ignores phased or silenced sources',()=>{
  const c=card(ascension,'ai2',{counters:{quest:7}}),b=bear('ai2'),opp=bear('ai3'),s=setup(c,{ai2Battlefield:[c,b],ai3Battlefield:[opp]});
  expect(stats(s,b).power).toBe(7);expect(stats(s,opp).power).toBe(2);
  expect(stats(mutate(s,[{type:'REMOVE_COUNTER',cardId:c.instanceId,counterType:'quest',amount:1}]),b).power).toBe(2);
  const stolen=mutate(s,[{type:'GAIN_CONTROL',cardId:c.instanceId,controller:'ai3'}]);expect(stats(stolen,b).power).toBe(2);expect(stats(stolen,opp).power).toBe(7);
  for(const field of [[{...c,phasedOut:true},b],[c,b,song(c)]])expect(stats({...s,ai2Battlefield:field},b).power).toBe(2);
 });
 it('a human chooses the seventh counter after capture/restore or leaves the anthem inactive',async()=>{
  const c=card(ascension,'ai2',{counters:{quest:6}}),b=bear('ai2'),pending=resolve(attack(human(setup(c,{ai2Battlefield:[c,b]}),'ai2'),b));
  expect(pending.pendingResolutionChoice.resumeKey).toBe('counterChange');expect(canRestorePendingRequests(pending)).toBe(true);
  const restored=await loadScenario(JSON.parse(JSON.stringify(toScenario(pending,{mode:'capture'}))));expect(restored.warnings).toEqual([]);
  expect(stats(answerResolutionChoice(restored.state,0),b).power).toBe(7);expect(stats(answerResolutionChoice(restored.state,1),b).power).toBe(2);
  expect(fromView(viewFor(pending,'ai3'),'ai3').pendingResolutionChoice).toEqual(pending.pendingResolutionChoice);
 });
 it('optional counters cannot affect a source that left and returned',()=>{
  const c=card(ascension),b=bear('ai2'),pending=attack(setup(c,{ai2Battlefield:[c,b]}),b),changed=mutate(pending,[{type:'MOVE_CARD',cardId:c.instanceId,to:'exile'},{type:'MOVE_CARD',cardId:c.instanceId,to:'battlefield',controller:'ai2'}]);
  expect(resolve(changed).ai2Battlefield.find(x=>x.instanceId===c.instanceId).counters.quest||0).toBe(0);
 });
 it('Champion grows for other own creatures and its restriction applies without attacking',()=>{
  const c=card(champion),b=bear('ai2'),small=bear('ai3','small',{power:'1'}),equal=bear('ai3','equal'),s=setup(c,{ai3Battlefield:[small,equal]});
  const done=resolve(enter(s,b));expect(stats(done,c).power).toBe(2);expect(pair(done,b,small)).toMatch(/power is less than 2/);expect(pair(done,b,equal)).toBeNull();
  expect(enter(setup(c),bear('ai3')).stack).toEqual([]);
 });
 it('Champion restrictions update after counters, equipment-like pumps, control changes and removal',()=>{
  const c=card(champion),b=bear('ai2'),blocker=bear('ai3'),s=setup(c,{ai2Battlefield:[c,b],ai3Battlefield:[blocker]});
  expect(pair(s,b,blocker)).toBeNull();const pumped=mutate(s,[{type:'GRANT_TEMP',cardIds:[c.instanceId],tempPower:2,tempToughness:0}]);expect(pair(pumped,b,blocker)).toBeTruthy();
  expect(pair(mutate(pumped,[{type:'MOVE_CARD',cardId:c.instanceId,to:'graveyard'}]),b,blocker)).toBeNull();
  expect(pair(mutate(pumped,[{type:'GAIN_CONTROL',cardId:c.instanceId,controller:'ai3'}]),b,blocker)).toBeNull();
  expect(pair({...pumped,ai2Battlefield:[...pumped.ai2Battlefield,song(c)]},b,blocker)).toBeNull();
 });
 it('multiple Champions use the strongest restriction and anthems affect the blocker too',()=>{
  const c=card(champion,'ai2',{counters:{'+1/+1':3}}),weak=card(champion,'ai2',{instanceId:'weak'}),b=bear('ai2'),blocker=bear('ai3'),s=setup(c,{ai2Battlefield:[c,weak,b],ai3Battlefield:[blocker]});
  expect(pair(s,b,blocker)).toBeTruthy();const pumped=mutate(s,[{type:'GRANT_TEMP',cardIds:[blocker.instanceId],tempPower:2,tempToughness:0}]);expect(pair(pumped,b,pumped.ai3Battlefield[0])).toBeNull();
 });
 it('Delney checks both power thresholds, includes itself, and grants no restriction to opposing attackers',()=>{
  const c=card(delney),b=bear('ai2'),large=bear('ai3','large',{power:'3'}),equal=bear('ai3','equal'),s=setup(c,{ai2Battlefield:[c,b],ai3Battlefield:[large,equal]});
  expect(pair(s,b,large)).toBeTruthy();expect(pair(s,c,large)).toBeTruthy();expect(pair(s,b,equal)).toBeNull();expect(pair(s,equal,c)).toBeNull();
  const pumped=mutate(s,[{type:'GRANT_TEMP',cardIds:[b.instanceId],tempPower:1,tempToughness:0}]);expect(pair(pumped,pumped.ai2Battlefield[1],large)).toBeNull();
  expect(pair({...s,ai2Battlefield:[c,b,song(c)]},b,large)).toBeNull();
 });
 it('Delney stacks two entry triggers, retaining the second after a response raises power',()=>{
  const c=card(delney),listener=bear('ai2','draw',{rulesText:'When this creature enters, draw a card.'}),pending=enterBattlefield(setup(c),listener,listener.owner,{});expect(pending.stack).toHaveLength(2);expect(pending.ai2Hand).toEqual([]);
  const pumped=mutate(pending,[{type:'GRANT_TEMP',cardIds:[listener.instanceId],tempPower:3,tempToughness:0}]);expect(resolve(resolve(pumped)).ai2Hand).toHaveLength(2);
 });
 it('Delney reads actual power and creature type, refusing enchantment and three-power listeners',()=>{
  const c=card(delney),listener=bear('ai2','draw',{rulesText:'When this permanent enters, draw a card.'});
  for(const over of [{power:'3'},{rulesText:listener.rulesText+'\nThis creature enters with a +1/+1 counter on it.'},{typeLine:'Enchantment'}])expect(enter(setup(c),{...listener,...over}).stack).toHaveLength(1);
  const anthem=perm('ai2','anthem','Anthem','Enchantment',{rulesText:'Creatures you control get +1/+1.'});expect(enter(setup(c,{ai2Battlefield:[c,anthem]}),listener).stack).toHaveLength(1);
  expect(enter(setup(c),{...listener,owner:'ai3',instanceId:'ai3_draw'}).stack).toHaveLength(1);
 });
 it('Delney is additive with another copy and other trigger doublers',()=>{
  const c=card(delney),second=card(delney,'ai2',{instanceId:'second',typeLine:'Creature — Human Scout'}),listener=bear('ai2','draw',{rulesText:'When this creature enters, draw a card.'});
  const pan=perm('ai2','pan','Panharmonicon','Artifact',{rulesText:'If an artifact or creature entering the battlefield causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time.'});
  expect(enter(setup(c,{ai2Battlefield:[c,second,pan]}),listener).stack).toHaveLength(4);
 });
 it('Delney doubles Krenko at the triggering moment; both counters and token batches then resolve',()=>{
  const c=card(delney),k=card(krenko),pending=attack(setup(c,{ai2Battlefield:[c,k]}),k);expect(pending.stack).toHaveLength(2);
  const done=resolve(resolve(pending));expect(stats(done,k).power).toBe(3);expect(done.ai2Battlefield.filter(c=>c.isToken)).toHaveLength(5);
 });
 it('Delney doubles Champion’s growth even when the second counter takes it above two power',()=>{
  const c=card(delney),ch=card(champion),pending=enter(setup(c,{ai2Battlefield:[c,ch]}),bear('ai2'));expect(pending.stack).toHaveLength(2);expect(stats(resolve(resolve(pending)),ch).power).toBe(3);
 });
 it('a silenced or phased Delney adds no triggers',()=>{
  const c=card(delney),listener=bear('ai2','draw',{rulesText:'When this creature enters, draw a card.'});
  for(const field of [[{...c,phasedOut:true}],[c,song(c)]])expect(enter(setup(c,{ai2Battlefield:field}),listener).stack).toHaveLength(1);
 });
 it('simultaneous deaths use the battlefield before departure for Delney and the dying creature',()=>{
  const c=card(delney),listener=bear('ai2','solemn',{name:'Solemn Simulacrum',rulesText:'When this creature dies, you may draw a card.'}),s=setup(c,{ai2Battlefield:[c,listener]});
  const pending=mutate(s,[{type:'DESTROY_ALL',filter:{type:'creature'}}]);expect(pending.stack).toHaveLength(2);expect(resolve(resolve(pending)).ai2Hand).toHaveLength(2);
 });
 it('an entry replacement is never doubled by Delney',()=>{
  const c=card(delney),listener=bear('ai2','counter',{rulesText:'This creature enters with a +1/+1 counter on it.',power:'0',toughness:'1'}),done=enter(setup(c),listener);
  expect(done.stack).toEqual([]);expect(done.ai2Battlefield.find(x=>x.instanceId===listener.instanceId).counters['+1/+1']).toBe(1);
 });
});
