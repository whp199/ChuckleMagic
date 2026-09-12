import {describe,it,expect} from 'vitest';
import fixture from './fixtures/pod-scute-swarm.json';
import {fourSeatState,SEATS,bear,basic} from './deckd.fixture';
import {applyMutations,applyCloneOnto} from '../mutations';
import {emitEvent} from '../events';
import {resolveScriptedItem} from '../resolution';
import {compileAbilities} from '../abilities';
import {cardColors} from '../colors';
import {toScenario,loadScenario} from '../../services/scenario';
import {viewFor,fromView} from '../mirror';
const card=(name='Scute Swarm',side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name,owner:side,enteredAt:1,counters:{},...over});
const lands=(side,n)=>Array.from({length:n},(_,i)=>basic(side,'land'+i,'Forest','G'));
const setup=(side='ai2',n=5,over={})=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Battlefield']:[card('Scute Swarm',side),...lands(side,n)],...over});
const landfall=s=>emitEvent(s,{type:'landfall',controller:s.activePlayer,subject:lands(s.activePlayer,1)[0]}).state;
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{forceStackTriggers:true});expect(r.handled).toBe(true);return r.state;};
const tokens=(s,side=s.activePlayer)=>s[side+'Battlefield'].filter(c=>c.isToken);
const mutate=(s,m)=>applyMutations(s,m,s.activePlayer,{forceStackTriggers:true});
describe('Scute Swarm in a real response window',()=>{
 it.each(SEATS)('%s has a separately counterable trigger that makes an Insect before six lands and a real copy at six',side=>{
  for(const n of [5,6]){const pending=landfall(setup(side,n));expect(pending.stack).toHaveLength(1);expect(tokens(pending)).toEqual([]);const done=resolve(pending),token=tokens(done)[0];expect(token.owner).toBe(side);expect(Number(token.power)).toBe(1);expect(Number(token.toughness)).toBe(1);expect(cardColors(token)).toContain('green');expect(token.cmc).toBe(n===6?3:0);expect(token.name).toBe(n===6?'Scute Swarm':'Insect Token');expect(resolve({...pending,stack:pending.stack.map(i=>({...i,countered:true}))})[side+'Battlefield']).toEqual(pending[side+'Battlefield']);}
 });
 it('uses the land count at resolution, excluding phased lands and other players’ lands',()=>{
  const pending=landfall(setup('ai2',6));expect(tokens(resolve({...pending,ai2Battlefield:pending.ai2Battlefield.slice(0,-1)}))[0].name).toBe('Insect Token');
  const five=landfall(setup());expect(tokens(resolve({...five,ai2Battlefield:[...five.ai2Battlefield,basic('ai2','sixth','Forest','G')]}))[0].name).toBe('Scute Swarm');
  const phased=setup('ai2',6,{ai3Battlefield:lands('ai3',10)});phased.ai2Battlefield.at(-1).phasedOut=true;expect(tokens(resolve(landfall(phased)))[0].name).toBe('Insect Token');
 });
 it('copies current copiable values without counters or temporary pumps',()=>{
  const pending=landfall(setup('ai2',6));pending.ai2Battlefield[0]={...pending.ai2Battlefield[0],counters:{'+1/+1':3},tempPower:4,tempToughness:4};const token=tokens(resolve(pending))[0];expect(Number(token.power)).toBe(1);expect(Object.values(token.counters||{}).reduce((n,v)=>n+v,0)).toBe(0);
  const copied={...pending,ai2Battlefield:pending.ai2Battlefield.map((c,i)=>i?c:applyCloneOnto(c,bear('ai2','copied'),{}))};expect(tokens(resolve(copied))[0].name).toBe('Bear copied');
 });
 it('uses last-known values after removal and does not copy a later incarnation',()=>{
  const pending=landfall(setup('ai2',6)),source=pending.ai2Battlefield[0];const removed=mutate(pending,[{type:'MOVE_CARD',cardId:source.instanceId,to:'graveyard'}]);
  const next={...removed,ai2Battlefield:[...removed.ai2Battlefield,{...bear('ai2','returned'),instanceId:source.instanceId,enteredAt:99}]};expect(tokens(resolve(next))[0].name).toBe('Scute Swarm');
 });
 it('token copies trigger once each on subsequent landfall and double through replacements',()=>{
  let s=resolve(landfall(setup('ai2',6)));expect(tokens(s)).toHaveLength(1);s=landfall(s);expect(s.stack).toHaveLength(2);s=resolve(resolve(s));expect(tokens(s)).toHaveLength(3);
  const doubled=setup('ai2',6);doubled.ai2Battlefield.push(card('Doubling Season'));expect(tokens(resolve(landfall(doubled)))).toHaveLength(2);
 });
 it('keeps pending copy triggers through capture and every seat view',async()=>{
  const pending=landfall(setup('ai2',6)),loaded=(await loadScenario(JSON.parse(JSON.stringify(toScenario(pending,{mode:'capture'}))))).state;
  for(const side of SEATS)expect(fromView(viewFor(loaded,side),side)).toEqual(loaded);expect(tokens(resolve(loaded))[0].name).toBe('Scute Swarm');
 });
 it('does not create upkeep/end-step triggers, observe an opponent’s land, or claim an unknown replacement rider',()=>{
  const s=setup('ai2',6);for(const type of ['upkeep','endStep'])expect(emitEvent(s,{type,controller:'ai2'}).state.stack).toEqual([]);
  expect(emitEvent(s,{type:'landfall',controller:'ai3'}).state.stack).toEqual([]);
  expect(compileAbilities(card()).some(a=>a.effects?.[0]?.kind==='landThresholdTokenCopy')).toBe(true);
  for(const replacement of ['another creature instead.','this creature instead with three time counters.'])expect(compileAbilities(card('Scute Swarm','ai2',{rulesText:card().rulesText.replace('this creature instead.',replacement)})).some(a=>a.effects?.[0]?.kind==='landThresholdTokenCopy')).toBe(false);
 });
});
