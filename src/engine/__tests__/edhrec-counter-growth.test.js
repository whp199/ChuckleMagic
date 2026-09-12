import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-counter-growth.json';
import {compileAbilities,toMutations,activatableAbilities} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {applyMutations,enterBattlefield} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {viewFor,fromView,swapAction} from '../mirror';
import {getManaProduction} from '../../services/rules';
import {fourSeatState,bear,basic,perm,abilityItem} from './deckd.fixture';
const card=(name,owner='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner,instanceId:owner+'_'+name,enteredAt:1,counters:{},summoningSickness:false,...over});
const ability=c=>compileAbilities(c).find(a=>a.kind==='activated' && !a.isManaAbility && /adapt|double/i.test(a.raw));
const activate=(s,c)=>fromView(applyAiAction(viewFor(s,c.owner),swapAction({type:'ACTIVATE_ABILITY',cardId:c.instanceId,abilityId:ability(c).id},c.owner,'ai'),{}).state,c.owner);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{forceStackTriggers:true});expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const mutate=(s,muts)=>applyMutations(s,muts,s.activePlayer,{forceStackTriggers:true});
const count=(s,c)=>s[c.owner+'Battlefield'].find(x=>x.instanceId===c.instanceId)?.counters?.['+1/+1']||0;
const bill='Bristly Bill, Spine Sower',hydra='Mossborn Hydra',druid='Incubation Druid',witness='Evolution Witness';

describe('counter doubling and Adapt',()=>{
 for(const seat of ['player','ai','ai2','ai3'])it(seat+' pays for Adapt and resolves three counters',()=>{
  const source=card(druid,seat),s=fourSeatState({activePlayer:seat,priorityPlayer:seat,[seat+'Battlefield']:[source],[seat+'ManaPool']:{G:5}});
  const paid=activate(s,source);expect(paid.stack).toHaveLength(1);expect(paid[seat+'ManaPool'].G).toBe(0);expect(count(paid,source)).toBe(0);
  expect(count(resolve(paid),source)).toBe(3);
 });
 it('Adapt is payable with counters present and checks them again at resolution',()=>{
  const source=card(druid,'ai2',{counters:{'+1/+1':1}}),paid=activate(fourSeatState({ai2Battlefield:[source],ai2ManaPool:{G:5}}),source);
  expect(paid.stack).toHaveLength(1);expect(count(resolve(paid),source)).toBe(1);
  const removed=mutate(paid,[{type:'REMOVE_COUNTER',cardId:source.instanceId,amount:1}]);expect(count(resolve(removed),source)).toBe(3);
 });
 it('a counter added in response prevents Adapt from adding more',()=>{
  const source=card(druid),paid=activate(fourSeatState({ai2Battlefield:[source],ai2ManaPool:{G:5}}),source);
  const response=mutate(paid,[{type:'ADD_COUNTER',cardId:source.instanceId,amount:1}]);expect(count(resolve(response),source)).toBe(1);
 });
 for(const replacement of ['gone','new visit','phased'])it('Adapt does not affect its source when '+replacement,()=>{
  const source=card(druid),paid=activate(fourSeatState({ai2Battlefield:[source],ai2ManaPool:{G:5}}),source);
  const s={...paid,ai2Battlefield:replacement==='gone'?[]:[{...source,...(replacement==='new visit'?{enteredAt:2}:{phasedOut:true})}]};
  const done=resolve(s);expect(count(done,source)).toBe(0);
 });
 it('Mossborn Hydra enters with a counter, then each landfall doubles its live amount',()=>{
  const source=card(hydra),s=enterBattlefield(fourSeatState(),source,'ai2',{forceStackTriggers:true});expect(count(s,source)).toBe(1);
  const first=enterBattlefield(s,basic('ai2','land1','Forest','G'),'ai2',{});expect(first.stack).toHaveLength(1);expect(count(first,source)).toBe(1);const two=resolve(first);expect(count(two,source)).toBe(2);
  const second=enterBattlefield(two,basic('ai2','land2','Forest','G'),'ai2',{forceStackTriggers:true});expect(count(resolve(second),source)).toBe(4);
 });
 it('Bristly Bill doubles only current own creatures, excluding phased cards and changed types',()=>{
  const source=card(bill),one=bear('ai2','one',{counters:{'+1/+1':2}}),phased=bear('ai2','phased',{phasedOut:true,counters:{'+1/+1':3}}),changed=bear('ai2','changed',{counters:{'+1/+1':4}});
  const song=perm('ai2','song','Song of the Dryads','Enchantment — Aura',{attachedTo:changed.instanceId,rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.'});
  const opposing=bear('ai3','opponent',{counters:{'+1/+1':5}}),s=fourSeatState({ai2Battlefield:[source,one,phased,changed,song],ai3Battlefield:[opposing],ai2ManaPool:{G:5}});
  const done=resolve(activate(s,source));expect(count(done,one)).toBe(4);expect(count(done,phased)).toBe(3);expect(count(done,changed)).toBe(4);expect(count(done,opposing)).toBe(5);expect(count(done,source)).toBe(0);
 });
 it('Bristly Bill still doubles the remaining creatures after leaving, using their current counters',()=>{
  const source=card(bill),one=bear('ai2','one',{counters:{'+1/+1':2}}),paid=activate(fourSeatState({ai2Battlefield:[source,one],ai2ManaPool:{G:5}}),source);
  const response=mutate(paid,[{type:'MOVE_CARD',cardId:source.instanceId,to:'graveyard'},{type:'ADD_COUNTER',cardId:one.instanceId,amount:1}]);expect(count(resolve(response),one)).toBe(6);
 });
 it('doubling adds counters through replacement effects instead of overwriting the total',()=>{
  const source=card(bill),one=bear('ai2','one',{counters:{'+1/+1':2}}),replacement=perm('ai2','evolution','Branching Evolution','Enchantment',{rulesText:'If one or more +1/+1 counters would be put on a creature you control, twice that many +1/+1 counters are put on it instead.'});
  expect(count(resolve(activate(fourSeatState({ai2Battlefield:[source,one,replacement],ai2ManaPool:{G:5}}),source)),one)).toBe(6);
 });
 it('doubling an empty board is a handled no-op',()=>{
  const source=card(bill),item=abilityItem(source,ability(source),'ai2');expect(resolve(fourSeatState({stack:[item]})).stack).toEqual([]);
 });
 it('Evolution Witness gets one return trigger for the Adapt placement and returns a permanent',()=>{
  const source=card(witness),target=basic('ai2','forest','Forest','G'),paid=activate(fourSeatState({ai2Battlefield:[source],ai2Graveyard:[target],ai2ManaPool:{G:2}}),source);
  const placed=resolve(paid);expect(count(placed,source)).toBe(2);expect(placed.stack).toHaveLength(1);
  const done=resolve(placed);expect(done.ai2Hand.map(c=>c.name)).toEqual(['Forest']);expect(done.ai2Graveyard).toEqual([]);
 });
 it('Incubation Druid produces three mana after Adapt',()=>{
  const source=card(druid),s=fourSeatState({ai2Battlefield:[source,basic('ai2','forest','Forest','G')],ai2ManaPool:{G:5}}),done=resolve(activate(s,source));
  expect(getManaProduction(done.ai2Battlefield[0],{battlefield:done.ai2Battlefield}).options[0].bundle.G).toBe(3);
  expect(activatableAbilities(source).map(a=>a.effectText)).toEqual(['Adapt 3.']);
 });
 it('Evolution Witness observes entry counters and proliferating through a doubling replacement',()=>{
  const source=card(witness,'ai2',{rulesText:card(witness).rulesText+'\nThis creature enters with a +1/+1 counter on it.'});
  const replacement=perm('ai2','evolution','Branching Evolution','Enchantment',{rulesText:'If one or more +1/+1 counters would be put on a creature you control, twice that many +1/+1 counters are put on it instead.'});
  const entered=enterBattlefield(fourSeatState({ai2Battlefield:[replacement],ai2Graveyard:[basic('ai2','forest','Forest','G')]}),source,'ai2',{forceStackTriggers:true});
  expect(count(entered,source)).toBe(2);expect(entered.stack).toHaveLength(1);
  const s={...entered,stack:[]},grown=mutate(s,[{type:'PROLIFERATE_PICKED',cardIds:[source.instanceId]}]);
  expect(count(grown,source)).toBe(4);expect(grown.stack).toHaveLength(1);
 });
 it('Evolution Witness ignores other counter types, removed counters and other creatures',()=>{
  const source=card(witness,'ai2',{counters:{'+1/+1':2}}),other=bear('ai2'),s=fourSeatState({ai2Battlefield:[source,other]});
  for(const mut of [{type:'ADD_COUNTER',cardId:source.instanceId,counterType:'charge',amount:1},{type:'REMOVE_COUNTER',cardId:source.instanceId,amount:1},{type:'ADD_COUNTER',cardId:other.instanceId,amount:1}])expect(mutate(s,[mut]).stack).toEqual([]);
 });
 it('unrecognized counter scopes and Adapt amounts stay unserved',()=>{
  for(const text of ['Double the number of +1/+1 counters on each creature with flying.','Adapt X.']){
   const source={...card(druid),rulesText:'{G}: '+text};expect(toMutations(ability(source),{sourceCard:source,controller:'ai2',state:fourSeatState()})).toEqual([]);
  }
 });
});
