import {describe,it,expect} from 'vitest';
import fixture from './fixtures/pod-attack-cast-triggers.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {declareAttackers} from '../attackers';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {effectiveStats} from '../statics';
import {progressPhase} from '../../services/gameEngine';
import {viewFor,fromView,swapAction} from '../mirror';
import {applyAiAction} from '../aiExecutor';
import {toScenario,loadScenario} from '../../services/scenario';
const WULF='Wulfgar of Icewind Dale',BANNER="Vanquisher's Banner";
const card=(name,side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,enteredAt:1,counters:{},summoningSickness:false,...over});
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const attack=(s,entries)=>{const r=declareAttackers(s,s.activePlayer,entries);expect(r.refused).toEqual([]);return r.state;};
const setup=(side='ai2')=>fourSeatState({activePlayer:side,priorityPlayer:side,currentPhase:'declareAttackers',[side+'Battlefield']:[card(WULF,side),card('Grizzly Bears',side),card('Steel Overseer',side)]});
const power=(s,side='ai2')=>effectiveStats(s,s[side+'Battlefield'].find(c=>c.name===WULF)).power;
describe('melee counts declared opponents',()=>{
 it.each(SEATS)('%s attacks three opponents, doubles its melee trigger and receives +6/+6',side=>{
  let s=setup(side),opponents=SEATS.filter(x=>x!==side);s=attack(s,s[side+'Battlefield'].map((c,i)=>({cardId:c.instanceId,defender:opponents[i]})));expect(s.stack).toHaveLength(2);expect(power(s,side)).toBe(4);
  s=resolve(resolve(s));expect(power(s,side)).toBe(10);expect(power(progressPhase({...s,currentPhase:'end'}),side)).toBe(4);
 });
 it('counts a player once even when several creatures attack that player',()=>{
  let s=setup();s=attack(s,s.ai2Battlefield.map(c=>({cardId:c.instanceId,defender:'ai3'})));expect(power(resolve(resolve(s)))).toBe(6);
 });
 it('a planeswalker attack triggers melee but does not count its controller as attacked',()=>{
  const walker={...fixture.cards.find(c=>c.typeLine?.includes('Planeswalker')),instanceId:'ai3_walker',owner:'ai3',loyalty:5};let s=setup();s.ai3Battlefield=[walker];s=attack(s,[{cardId:'ai2_'+WULF,defender:'ai3',walkerId:walker.instanceId}]);expect(s.stack).toHaveLength(2);expect(power(resolve(resolve(s)))).toBe(4);
 });
 it('keeps the declaration count after other attackers leave, new creatures enter attacking, or a defender leaves',()=>{
  let s=setup();s=attack(s,s.ai2Battlefield.map((c,i)=>({cardId:c.instanceId,defender:['ai3','ai','player'][i]})));
  s.ai2Battlefield=[{...s.ai2Battlefield[0],attacking:false},card('Grizzly Bears','ai2',{instanceId:'new',isToken:true,attacking:true,attackingPlayer:'ai3'})];s.seats={...s.seats,ai3:{...s.seats.ai3,eliminated:{reason:'life'}}};expect(power(resolve(resolve(s)))).toBe(10);
 });
 it('does not give the bonus to a new object that left and returned',()=>{
  let s=setup();s=attack(s,[{cardId:'ai2_'+WULF,defender:'ai3'}]);s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_'+WULF,to:'hand'},{type:'MOVE_CARD',cardId:'ai2_'+WULF,to:'battlefield',controller:'ai2'}],'ai2');expect(power(resolve(resolve(s)))).toBe(4);
 });
 it('the pending bonus survives capture and follows the original object across control changes',async()=>{
  let s=setup();s=attack(s,[{cardId:'ai2_'+WULF,defender:'ai3'}]);s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'ai2_'+WULF,controller:'ai3'}],'ai2');const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);for(const side of SEATS)expect(fromView(viewFor(loaded.state,side),side)).toEqual(loaded.state);expect(power(resolve(resolve(loaded.state)),'ai3')).toBe(6);
 });
 it('countering one doubled melee trigger leaves only one bonus',()=>{
  let s=setup();s=attack(s,[{cardId:'ai2_'+WULF,defender:'ai3'}]);s.stack.at(-1).countered=true;expect(power(resolve(resolve(s)))).toBe(5);
 });
});
describe('chosen-type cast observers cannot make phantom triggers',()=>{
 const casting=(side,name,chosenType='Elf')=>{
  const c=card(name,side),s=fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Battlefield']:[card(BANNER,side,{chosenType})],
   [side+'Hand']:[c],[side+'Library']:[card('Forest',side)],[side+'ManaPool']:{G:3,C:3}});
  return fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:c.instanceId},side,'ai')).state,side);
 };
 it.each(SEATS)('%s draws for a cast Elf, but not for Eternal Witness',side=>{
  let s=casting(side,'Elvish Mystic');expect(s.stack).toHaveLength(2);s=resolve(s);expect(s[side+'Hand']).toHaveLength(1);expect(s.stack).toHaveLength(1);
  s=casting(side,'Eternal Witness');expect(s.stack).toHaveLength(1);expect(s.stack[0].card.name).toBe('Eternal Witness');expect(s[side+'Hand']).toHaveLength(0);
 });
 it('recognizes changeling and refuses absent or merely partial type names',()=>{
  expect(casting('ai2','Realmwalker').stack).toHaveLength(2);
  expect(casting('ai2','Elvish Mystic','').stack).toHaveLength(1);expect(casting('ai2','Elvish Mystic','El').stack).toHaveLength(1);
 });
 it('a correctly triggered draw still resolves after the Banner leaves and the game resumes',async()=>{
  let s=casting('ai2','Elvish Mystic');s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_'+BANNER,to:'hand'}],'ai2');const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);s=resolve(loaded.state);expect(s.ai2Hand.map(c=>c.name)).toEqual([BANNER,'Forest']);
 });
});
