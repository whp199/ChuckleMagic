import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-copy-exceptions.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {emitEvent} from '../events';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {tokenCopySpec} from '../tokens';
import {computeStatics} from '../statics';
import {hasKeywordWithStatics} from '../../services/rules';
import {clearCleanupEffects} from '../../services/gameEngine';
import {toScenario,loadScenario} from '../../services/scenario';
const card=(name,side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,enteredAt:1,counters:{},...over});
const host=(side='ai2',over={})=>card('Lathril, Blade of the Elves',side,over);
const helm=(h,side='ai2',over={})=>card('Helm of the Host',side,{attachedTo:h.instanceId,...over});
const begin=(s,side=s.activePlayer)=>emitEvent({...s,currentPhase:'beginCombat',activePlayer:side},{type:'beginCombat',controller:side}).state;
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const tokens=(s,side='ai2')=>s[side+'Battlefield'].filter(c=>c.isToken);
const has=(s,c,k)=>hasKeywordWithStatics(c,k,computeStatics(s));
const copyCast=(s,side,target)=>{
 const spell=card("Irenicus's Vile Duplication",side),ready={...s,currentPhase:'main1',activePlayer:side,priorityPlayer:side,[side+'Hand']:[spell],[side+'ManaPool']:{U:1,C:3}};
 return fromView(applyAiAction(viewFor(ready,side),swapAction({type:'CAST_SPELL',cardId:spell.instanceId,targetCardId:target.instanceId},side,'ai')).state,side);
};
const kill=(s,c)=>applyMutations(s,[{type:'MOVE_CARD',cardId:c.instanceId,to:'graveyard'}],s.activePlayer,{forceStackTriggers:true});
describe('nonlegendary token-copy exceptions',()=>{
 it.each(SEATS)('%s Helm uses the stack and creates a nonlegendary copy with permanent, noncopiable haste',side=>{
  const h=host(side,{counters:{'+1/+1':3},tapped:true}),equipment=helm(h,side),pending=begin(fourSeatState({[side+'Battlefield']:[h,equipment]}),side);
  expect(tokens(pending,side)).toEqual([]);expect(pending.stack).toHaveLength(1);
  const done=resolve(pending),token=tokens(done,side)[0];expect(token).toBeTruthy();expect(token.typeLine).not.toMatch(/legendary/i);expect(has(done,token,'haste')).toBe(true);
  expect(Number(token.power)).toBe(Number(h.power));expect(token.tapped).toBe(false);expect(token.counters?.['+1/+1']||0).toBe(0);
  const cleaned=clearCleanupEffects(done);expect(has(cleaned,tokens(cleaned,side)[0],'haste')).toBe(true);
  const copied=tokenCopySpec(token,{controller:side});expect(copied.rulesText).not.toMatch(/haste/i);expect(copied.keywords.map(k=>k.toLowerCase())).not.toContain('haste');expect(copied.typeLine).not.toMatch(/legendary/i);
 });
 it.each(SEATS)('%s pays for Duplication and creates a flying, nonlegendary copy',side=>{
  const h=host(side),paid=copyCast(fourSeatState({[side+'Battlefield']:[h]}),side,h);expect(paid.stack).toHaveLength(1);expect(paid[side+'ManaPool'].U).toBe(0);
  const done=resolve(paid),token=tokens(done,side)[0];expect(token).toBeTruthy();expect(token.typeLine).not.toMatch(/legendary/i);expect(has(done,token,'flying')).toBe(true);expect(has(done,token,'haste')).toBe(false);
  const copied=tokenCopySpec(token,{controller:side});expect(copied.rulesText).toMatch(/Flying/);expect(copied.typeLine).not.toMatch(/legendary/i);
 });
 it('Duplication adds flying to a nonlegendary creature too and token doublers preserve the exceptions',()=>{
  const h=card('Grizzly Bears'),done=resolve(copyCast(fourSeatState({ai2Battlefield:[h,card('Doubling Season')]}),'ai2',h));
  expect(tokens(done)).toHaveLength(2);for(const token of tokens(done)){expect(has(done,token,'flying')).toBe(true);expect(token.typeLine).not.toMatch(/legendary/i);}
 });
 it('Duplication cannot target an opposing creature and fizzles when its target changes control',()=>{
  const h=host('ai3');expect(copyCast(fourSeatState({ai3Battlefield:[h]}),'ai2',h).stack).toEqual([]);
  const own=host(),paid=copyCast(fourSeatState({ai2Battlefield:[own]}),'ai2',own),moved=applyMutations(paid,[{type:'GAIN_CONTROL',cardId:own.instanceId,controller:'ai3'}],'ai2');
  expect(tokens(resolve(moved))).toEqual([]);
 });
 it('a removed target and a countered spell produce no token',()=>{
  const h=host(),paid=copyCast(fourSeatState({ai2Battlefield:[h]}),'ai2',h);expect(tokens(resolve(kill(paid,h)))).toEqual([]);
  expect(tokens(resolve({...paid,stack:paid.stack.map(i=>({...i,countered:true}))}))).toEqual([]);
 });
 it('Helm follows its current equipped creature at resolution',()=>{
  const h=host(),other=card('Grizzly Bears'),equipment=helm(h),pending=begin(fourSeatState({activePlayer:'ai2',ai2Battlefield:[h,other,equipment]}));
  const moved={...pending,ai2Battlefield:pending.ai2Battlefield.map(c=>c.instanceId===equipment.instanceId?{...c,attachedTo:other.instanceId}:c)};
  expect(tokens(resolve(moved))[0].name).toBe('Grizzly Bears');
 });
 it('a pending Helm trigger remembers a departed Equipment and host across capture',async()=>{
  const h=host(),equipment=helm(h);let pending=begin(fourSeatState({activePlayer:'ai2',ai2Battlefield:[h,equipment]}));pending=kill(kill(pending,equipment),h);
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(pending,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);
  for(const side of SEATS)expect(fromView(viewFor(loaded.state,side),side)).toEqual(loaded.state);
  expect(tokens(resolve(loaded.state))[0].name).toBe(h.name);
 });
 it('Helm’s controller gets the copy of an opposing equipped creature without targeting it',()=>{
  const h=host('ai3',{shroud:true}),equipment=helm(h),done=resolve(begin(fourSeatState({activePlayer:'ai2',ai2Battlefield:[equipment],ai3Battlefield:[h]})));
  expect(tokens(done)).toHaveLength(1);expect(tokens(done,'ai3')).toEqual([]);
 });
 it('unattached Helm resolves harmlessly; a phased Helm and another seat’s combat do not trigger',()=>{
  const equipment=card('Helm of the Host'),s=fourSeatState({activePlayer:'ai2',ai2Battlefield:[equipment]});expect(tokens(resolve(begin(s)))).toEqual([]);
  expect(begin(s,'ai3').stack).toEqual([]);expect(begin({...s,ai2Battlefield:[{...equipment,phasedOut:true}]}).stack).toEqual([]);
 });
 it('Helm token doubling grants haste to every copy without the legend rule',()=>{
  const h=host(),s=resolve(begin(fourSeatState({activePlayer:'ai2',ai2Battlefield:[h,helm(h),card('Doubling Season')]})));
  expect(tokens(s)).toHaveLength(2);for(const token of tokens(s))expect(has(s,token,'haste')).toBe(true);
 });
});
