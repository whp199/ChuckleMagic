import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-counter-replacements.json';
import {fourSeatState,SEATS,bear,perm} from './deckd.fixture';
import {applyMutations,enterBattlefield} from '../mutations';
import {applyAiAction} from '../aiExecutor';
import {resolveScriptedItem} from '../resolution';
import {activatableAbilities} from '../abilities';
import {viewFor,fromView,swapAction} from '../mirror';
const card=(name,side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,enteredAt:1,counters:{},tapped:false,...over});
const ozolith=side=>card('Ozolith, the Shattered Spire',side);
const put=(s,target,type='+1/+1',amount=1)=>applyMutations(s,[{type:'ADD_COUNTER',cardId:target.instanceId,counterType:type,amount}],'ai3',{forceStackTriggers:true});
const counters=(s,c,type='+1/+1')=>SEATS.flatMap(side=>s[side+'Battlefield']).find(p=>p.instanceId===c.instanceId)?.counters[type]||0;
const act=(s,side,action)=>fromView(applyAiAction(viewFor(s,side),swapAction(action,side,'ai')).state,side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};

describe('counter replacement recipient types',()=>{
 it.each(SEATS)('%s Ozolith adds one for its artifacts and creatures, regardless of who places the counters',side=>{
  const creature=bear(side),artifact=card('Sol Ring',side),land=card('Forest',side),other=SEATS.find(s=>s!==side),opponent=bear(other);
  let s=fourSeatState({[side+'Battlefield']:[ozolith(side),creature,artifact,land],[other+'Battlefield']:[opponent]});
  for(const c of [creature,artifact,land,opponent])s=put(s,c);
  expect(counters(s,creature)).toBe(2);expect(counters(s,artifact)).toBe(2);expect(counters(s,land)).toBe(1);expect(counters(s,opponent)).toBe(1);
 });
 it('an artifact creature receives one extra counter, not two, and other counter types stay unchanged',()=>{
  const c=bear('ai2','artifact',{typeLine:'Artifact Creature — Construct'}),s=fourSeatState({ai2Battlefield:[ozolith('ai2'),c]});
  expect(counters(put(s,c),c)).toBe(2);expect(counters(put(s,c,'charge',3),c,'charge')).toBe(3);expect(counters(put(s,c,'+1/+1',0),c)).toBe(0);
 });
 it('stacks additions before multiplication and applies each replacement only once',()=>{
  const c=bear('ai2'),s=fourSeatState({ai2Battlefield:[ozolith('ai2'),card('Hardened Scales'),card('Doubling Season'),c]});expect(counters(put(s,c),c)).toBe(6);
 });
 it('uses current artifact types and applies to counters placed as a permanent enters',()=>{
  const transformed=bear('ai2','artifact',{typeLine:'Land — Forest',permanentAddedTypes:['Artifact']}),s=fourSeatState({ai2Battlefield:[ozolith('ai2'),transformed]});expect(counters(put(s,transformed),transformed)).toBe(2);
  const ballista=card('Walking Ballista','ai2',{xValue:2});const entered=enterBattlefield(s,ballista,'ai2',{forceStackTriggers:true,castEntry:true});expect(counters(entered,ballista)).toBe(3);
  expect(counters(enterBattlefield(s,ballista,'ai2',{forceStackTriggers:true}),ballista)).toBe(0);
 });
 it('phased and silenced counter or token replacements do not apply',()=>{
  const c=bear('ai2'),o=ozolith('ai2'),season=card('Doubling Season'),song=perm('ai2','song','Song of the Dryads','Enchantment — Aura',{attachedTo:o.instanceId,rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.'});
  for(const field of [[{...o,phasedOut:true},c],[o,c,song]])expect(counters(put(fourSeatState({ai2Battlefield:field}),c),c)).toBe(1);
  for(const field of [[{...season,phasedOut:true}],[season,{...song,attachedTo:season.instanceId}]]){
   const done=applyMutations(fourSeatState({ai2Battlefield:field}),[{type:'CREATE_TOKEN',controller:'ai2',name:'Bear',tokenType:'Creature — Bear',power:2,toughness:2,amount:1}],'ai2');expect(done.ai2Battlefield.filter(c=>c.isToken)).toHaveLength(1);
  }
 });
 it('actually activates Ozolith, charges its mana and tap cost, then adds two counters to the target',()=>{
  const o=ozolith('ai2'),c=card('Sol Ring'),a=activatableAbilities(o).find(a=>a.activationZone!=='hand');
  const paid=act(fourSeatState({ai2Battlefield:[o,c],ai2ManaPool:{G:1,C:1}}),'ai2',{type:'ACTIVATE_ABILITY',cardId:o.instanceId,abilityId:a.id,targetCardId:c.instanceId});expect(paid.stack).toHaveLength(1);expect(paid.ai2Battlefield[0].tapped).toBe(true);expect(paid.ai2ManaPool.G).toBe(0);expect(counters(paid,c)).toBe(0);
  expect(counters(resolve(paid),c)).toBe(2);
 });
 it('rejects an opponent’s permanent, a plain land, and instant-speed activation before paying',()=>{
  const o=ozolith('ai2'),c=bear('ai3'),land=card('Forest'),a=activatableAbilities(o).find(a=>a.activationZone!=='hand'),s=fourSeatState({ai2Battlefield:[o,land],ai3Battlefield:[c],ai2ManaPool:{G:1,C:1}});
  for(const [state,target] of [[s,c],[s,land],[{...s,currentPhase:'upkeep'},o]]){const done=act(state,'ai2',{type:'ACTIVATE_ABILITY',cardId:o.instanceId,abilityId:a.id,targetCardId:target.instanceId});expect(done.stack).toEqual([]);expect(done.ai2Battlefield[0].tapped).toBe(false);expect(done.ai2ManaPool.G).toBe(1);}
 });
});
