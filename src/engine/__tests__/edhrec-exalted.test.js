import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-exalted.json';
import {fourSeatState,SEATS,bear,perm} from './deckd.fixture';
import {declareAttackers} from '../attackers';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {effectiveStats} from '../statics';
import {progressPhase} from '../../services/gameEngine';
import {viewFor,fromView} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
const card=(name,side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,enteredAt:1,counters:{},summoningSickness:false,...over});
const noble=side=>card('Noble Hierarch',side),ignoble=side=>card('Ignoble Hierarch',side);
const setup=(side='ai2',field=[noble(side),bear(side,'attacker',{enteredAt:1})],over={})=>fourSeatState({activePlayer:side,priorityPlayer:side,currentPhase:'declareAttackers',[side+'Battlefield']:field,...over});
const attack=(s,side,ids)=>{const res=declareAttackers(s,side,ids.map((id,i)=>({cardId:id,defender:SEATS.filter(s=>s!==side)[i%3]})));expect(res.refused).toEqual([]);return res.state;};
const resolve=s=>{const res=resolveScriptedItem(s,s.stack.at(-1));expect(res.handled).toBe(true);expect(res.requests).toBeUndefined();return res.state;};
const power=(s,id)=>{const c=SEATS.flatMap(side=>s[side+'Battlefield']).find(c=>c.instanceId===id);return effectiveStats(s,c).power;};
const mutate=(s,m)=>applyMutations(s,m,s.activePlayer,{forceStackTriggers:true});

describe('exalted observes the declared attacker',()=>{
 it.each(SEATS)('%s buffs its sole attacker after a response window',side=>{
  const id=side+'_attacker',s=attack(setup(side),side,[id]);expect(s.stack).toHaveLength(1);expect(power(s,id)).toBe(2);
  const done=resolve(s);expect(power(done,id)).toBe(3);expect(power(done,side+'_Noble Hierarch')).toBe(0);
  expect(power(progressPhase({...done,currentPhase:'end'}),id)).toBe(2);
 });
 it('does not trigger when two creatures attack, even at different defenders',()=>{
  const n=noble('ai2'),a=bear('ai2','a'),b=bear('ai2','b');expect(attack(setup('ai2',[n,a,b]),'ai2',[a.instanceId,b.instanceId]).stack).toEqual([]);
 });
 it('works when the Hierarch itself is the sole attacker, and multiple exalted abilities add',()=>{
  const n=noble('ai2'),i=ignoble('ai2'),s=attack(setup('ai2',[n,i]),'ai2',[n.instanceId]);expect(s.stack).toHaveLength(2);expect(power(resolve(resolve(s)),n.instanceId)).toBe(2);
 });
 it('ignores an opposing, phased, or silenced source',()=>{
  const n=noble('ai2'),a=bear('ai2','attacker'),song=perm('ai2','song','Song of the Dryads','Enchantment — Aura',{attachedTo:n.instanceId,rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.'});
  for(const field of [[{...n,phasedOut:true},a],[n,a,song],[a]]){
   const s=attack(setup('ai2',field,{ai3Battlefield:[noble('ai3')]}),'ai2',[a.instanceId]);expect(s.stack).toEqual([]);
  }
 });
 it('the attack count is fixed when declared, but the same creature can be untapped or removed from combat before resolution',()=>{
  const a=bear('ai2','attacker',{enteredAt:1}),s=attack(setup('ai2',[noble('ai2'),a]),'ai2',[a.instanceId]);
  const changed={...s,ai2Battlefield:[...s.ai2Battlefield.map(c=>c.instanceId===a.instanceId?{...c,tapped:false,attacking:false}:c),bear('ai2','new',{attacking:true,isToken:true})]};expect(power(resolve(changed),a.instanceId)).toBe(3);
 });
 it('an old trigger does not buff an attacker that left and returned',()=>{
  const a=bear('ai2','attacker',{enteredAt:1}),s=attack(setup('ai2',[noble('ai2'),a]),'ai2',[a.instanceId]);
  const blinked={...s,ai2Battlefield:s.ai2Battlefield.map(c=>c.instanceId===a.instanceId?{...c,enteredAt:2,attacking:false}:c)};expect(power(resolve(blinked),a.instanceId)).toBe(2);
 });
 it('survives source removal and capture, following the original attacker after control changes',async()=>{
  const n=noble('ai2'),a=bear('ai2','attacker',{enteredAt:1}),s=attack(setup('ai2',[n,a]),'ai2',[a.instanceId]);
  const moved=mutate(s,[{type:'MOVE_CARD',cardId:n.instanceId,to:'graveyard'},{type:'GAIN_CONTROL',cardId:a.instanceId,controller:'ai3'}]);
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(moved,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);expect(fromView(viewFor(loaded.state,'ai3'),'ai3').stack).toEqual(loaded.state.stack);
  const done=resolve(loaded.state);expect(power(done,a.instanceId)).toBe(3);expect(done.ai3Battlefield.some(c=>c.instanceId===a.instanceId)).toBe(true);
 });
 it('Harmonic Prodigy adds a trigger for Ignoble Hierarch, but not Noble Hierarch',()=>{
  const a=bear('ai2','attacker',{enteredAt:1}),s=attack(setup('ai2',[noble('ai2'),ignoble('ai2'),card('Harmonic Prodigy'),a]),'ai2',[a.instanceId]);
  expect(s.stack).toHaveLength(3);expect(power(resolve(resolve(resolve(s))),a.instanceId)).toBe(5);
 });
 it('countering an exalted trigger gives no bonus',()=>{
  const s=attack(setup(),'ai2',['ai2_attacker']);expect(power(resolve({...s,stack:s.stack.map(i=>({...i,countered:true}))}),'ai2_attacker')).toBe(2);
 });
});
