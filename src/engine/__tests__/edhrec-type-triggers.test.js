import {effectiveStats} from '../statics';
import {progressPhase} from '../../services/gameEngine';
import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-type-triggers.json';
import {fourSeatState,SEATS,bear,perm} from './deckd.fixture';
import {emitEvent} from '../events';
import {enterBattlefield,applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {extraTriggerTimes} from '../replacements';
import {viewFor,fromView} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {hasKeyword} from '../../services/rules';
const card=(name,side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,enteredAt:1,counters:{},...over});
const snake=(side='ai2',over={})=>bear(side,'snake',{typeLine:'Creature — Snake',...over});
const ophi=side=>card('Ophiomancer',side),prodigy=side=>card('Harmonic Prodigy',side);
const upkeep=(s,side)=>emitEvent({...s,activePlayer:side,currentPhase:'upkeep'},{type:'upkeep',controller:side},{forceStackTriggers:true}).state;
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{forceStackTriggers:true});expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const settle=s=>{for(let i=0;s.stack.length&&i<10;i++)s=resolve(s);expect(s.stack).toEqual([]);return s;};
const tokens=(s,side='ai2')=>s[side+'Battlefield'].filter(c=>c.isToken);
const mutate=(s,m)=>applyMutations(s,m,'ai2',{forceStackTriggers:true});

describe('creature-type trigger conditions and additional triggers',()=>{
 it.each(SEATS)('%s Ophiomancer triggers on every seat’s upkeep when it has no Snake',owner=>{
  for(const side of SEATS){const triggered=upkeep(fourSeatState({[owner+'Battlefield']:[ophi(owner)]}),side);expect(triggered.stack).toHaveLength(1);
   const done=resolve(triggered);expect(tokens(done,owner)).toHaveLength(1);const t=tokens(done,owner)[0];expect(Number(t.power)).toBe(1);expect(Number(t.toughness)).toBe(1);expect(t.typeLine).toMatch(/Snake/);expect(hasKeyword(t,'deathtouch')).toBe(true);}
 });
 it('counts any Snake permanent or changeling it controls, including noncreature Kindred permanents',()=>{
  for(const s of [snake(),snake('ai2',{typeLine:'Kindred Enchantment — Snake'}),card('Changeling Outcast')]){
   const state=fourSeatState({ai2Battlefield:[ophi('ai2'),s]});for(const side of SEATS)expect(upkeep(state,side).stack).toEqual([]);
  }
 });
 it('ignores opposing or phased Snakes and rereads current granted creature types',()=>{
  expect(upkeep(fourSeatState({ai2Battlefield:[ophi('ai2')],ai3Battlefield:[snake('ai3')]}),'ai3').stack).toHaveLength(1);
  expect(upkeep(fourSeatState({ai2Battlefield:[ophi('ai2'),snake('ai2',{phasedOut:true})]}),'ai3').stack).toHaveLength(1);
  const throne=card('Roaming Throne','ai2',{chosenType:'Snake'});expect(upkeep(fourSeatState({ai2Battlefield:[ophi('ai2'),throne]}),'ai3').stack).toEqual([]);
 });
 it('checks the Snake condition again at resolution and survives its source leaving',async()=>{
  const o=ophi('ai2'),triggered=upkeep(fourSeatState({ai2Battlefield:[o]}),'ai3');
  const blocked=enterBattlefield(triggered,snake(),'ai2',{forceStackTriggers:true});expect(tokens(resolve(blocked))).toHaveLength(0);
  const left=mutate(triggered,[{type:'MOVE_CARD',cardId:o.instanceId,to:'graveyard'}]);const captured=await loadScenario(JSON.parse(JSON.stringify(toScenario(left,{mode:'capture'}))));expect(captured.warnings).toEqual([]);
  expect(tokens(resolve(captured.state))).toHaveLength(1);
 });
 it('a Snake removed after the upkeep began does not retroactively trigger Ophiomancer',()=>{
  const sn=snake(),s=upkeep(fourSeatState({ai2Battlefield:[ophi('ai2'),sn]}),'ai3');const done=mutate(s,[{type:'MOVE_CARD',cardId:sn.instanceId,to:'graveyard'}]);expect(done.stack).toEqual([]);expect(tokens(done)).toEqual([]);
 });
 it('Harmonic Prodigy gives Ophiomancer two separate triggers but normally only one Snake',()=>{
  const triggered=upkeep(fourSeatState({ai2Battlefield:[ophi('ai2'),prodigy('ai2')]}),'ai3');expect(triggered.stack).toHaveLength(2);
  const first=resolve(triggered);expect(tokens(first)).toHaveLength(1);expect(first.stack).toHaveLength(1);expect(tokens(resolve(first))).toHaveLength(1);
  const departed=mutate(first,[{type:'MOVE_CARD',cardId:tokens(first)[0].instanceId,to:'graveyard'}]);expect(tokens(resolve(departed))).toHaveLength(1);
  expect(fromView(viewFor(triggered,'ai3'),'ai3').stack).toEqual(triggered.stack);
 });
 it('multiple Ophiomancers and token doublers still recheck each queued trigger',()=>{
  const s=fourSeatState({ai2Battlefield:[ophi('ai2'),ophi('ai2')].map((c,i)=>({...c,instanceId:c.instanceId+i}))});
  const triggered=upkeep({...s,ai2Battlefield:[...s.ai2Battlefield,card('Parallel Lives')]},'ai');expect(triggered.stack).toHaveLength(2);expect(tokens(settle(triggered))).toHaveLength(2);
 });
 it.each(SEATS)('%s Harmonic doubles actual Shaman entry triggers only for its controller',side=>{
  const other=SEATS.find(s=>s!==side),p=prodigy(side),vision=card('Elvish Visionary',side);
  const s=fourSeatState({[side+'Battlefield']:[p],[side+'Library']:[bear(side,'draw1'),bear(side,'draw2')]});
  const entered=enterBattlefield(s,vision,side);expect(entered.stack).toHaveLength(2);expect(settle(entered)[side+'Hand']).toHaveLength(2);
  const opposite=enterBattlefield(s,card('Elvish Visionary',other),other,{forceStackTriggers:true});expect(opposite.stack).toHaveLength(1);
 });
 it('doubles a Wizard once even when it is also a Shaman, and treats its own Wizard and Shaman types differently',()=>{
  const p=prodigy('ai2'),s=fourSeatState({ai2Battlefield:[p]}),wizard=perm('ai2','wizard','Test wizard','Kindred Enchantment — Wizard');
  expect(extraTriggerTimes(s,wizard,'ai2')).toBe(1);expect(extraTriggerTimes(s,{...wizard,typeLine:'Creature — Wizard Shaman'},'ai2')).toBe(1);
  expect(extraTriggerTimes(s,p,'ai2')).toBe(0);const shaman={...p,typeLine:'Creature — Human Shaman Wizard'};expect(extraTriggerTimes({...s,ai2Battlefield:[shaman]},shaman,'ai2')).toBe(1);
  expect(extraTriggerTimes(s,card('Changeling Outcast'),'ai2')).toBe(1);
 });
 it('Harmonic stacks additively with another copy and Panharmonicon',()=>{
  const p=prodigy('ai2'),v=card('Elvish Visionary'),s=fourSeatState({ai2Battlefield:[p,{...p,instanceId:'second-prodigy'},card('Panharmonicon')],ai2Library:Array.from({length:4},(_,i)=>bear('ai2','draw'+i))});
  const entered=enterBattlefield(s,v,'ai2',{forceStackTriggers:true});expect(entered.stack).toHaveLength(4);expect(settle(entered).ai2Hand).toHaveLength(4);
 });
 it('a phased or silenced Prodigy gives no extra trigger; already created triggers survive its removal',()=>{
  const p=prodigy('ai2'),o=ophi('ai2'),song=perm('ai2','song','Song of the Dryads','Enchantment — Aura',{attachedTo:p.instanceId,rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.'});
  for(const field of [[{...p,phasedOut:true},o],[p,o,song]])expect(upkeep(fourSeatState({ai2Battlefield:field}),'ai3').stack).toHaveLength(1);
  const triggered=upkeep(fourSeatState({ai2Battlefield:[p,o]}),'ai3'),left=mutate(triggered,[{type:'MOVE_CARD',cardId:p.instanceId,to:'graveyard'}]);expect(left.stack).toHaveLength(2);
  expect(tokens(settle(left))).toHaveLength(1);
 });
 it('prowess is a separate cast trigger, excludes creature spells and opponents, and expires at cleanup',()=>{
  const p=prodigy('ai2'),ring=card('Sol Ring'),s=fourSeatState({ai2Battlefield:[p]});
  const cast=(state,subject,controller='ai2')=>emitEvent(state,{type:'cast',controller,subject}).state;
  expect(cast(s,bear('ai2')).stack).toEqual([]);expect(cast(s,card('Sol Ring','ai3'),'ai3').stack).toEqual([]);
  const triggered=cast(s,ring);expect(triggered.stack).toHaveLength(1);expect(effectiveStats(triggered,p).power).toBe(1);
  const done=resolve(triggered);expect(effectiveStats(done,done.ai2Battlefield[0]).power).toBe(2);
  expect(effectiveStats(progressPhase({...done,currentPhase:'end'}),p).power).toBe(1);
  const blinked={...triggered,ai2Battlefield:[{...p,enteredAt:2}]};expect(effectiveStats(resolve(blinked),blinked.ai2Battlefield[0]).power).toBe(1);
 });
 it('another Prodigy doubles prowess, and becoming a Shaman lets a Prodigy double its own prowess',()=>{
  const p=prodigy('ai2'),other={...p,instanceId:'other-prodigy'},ring=card('Sol Ring');
  const cast=s=>emitEvent(s,{type:'cast',controller:'ai2',subject:ring}).state;
  const two=cast(fourSeatState({ai2Battlefield:[p,other]}));expect(two.stack).toHaveLength(4);const done=settle(two);expect(done.ai2Battlefield.map(c=>effectiveStats(done,c).power)).toEqual([3,3]);
  const shaman={...p,typeLine:'Creature — Human Wizard Shaman'},self=cast(fourSeatState({ai2Battlefield:[shaman]}));expect(self.stack).toHaveLength(2);const grown=settle(self);expect(effectiveStats(grown,grown.ai2Battlefield[0]).power).toBe(3);
 });

});
