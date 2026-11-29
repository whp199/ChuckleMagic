import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats} from './precon-helpers';
import {applyAiAction} from '../aiExecutor';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {emitEvent} from '../events';
import {viewFor,fromView,swapAction} from '../mirror';
import {stampPlayerProtection} from '../playerProtection';
const setup=side=>{
 const s=podState();s.activePlayer=side;s[side+'Battlefield']=['Pontiff of Blight','Anger','Spellskite'].map(n=>card(n,side));
 s[side+'Hand']=[card('Sol Ring',side)];s[side+'ManaPool']={C:1,B:4};return s;
};
const cast=(s,side)=>fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:side+'_Sol Ring'},side,'ai')).state,side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{});expect(r.handled).toBe(true);return r.state;};
describe('Pontiff of Blight extort',()=>{
 it.each(seats)('%s stacks one extort per creature and pays separately to drain all opponents',side=>{
  let s=cast(setup(side),side);expect(s.stack).toHaveLength(4);expect(s.stack.slice(1).every(i=>i.card.ability.keyword==='extort')).toBe(true);
  expect(s[side+'Life']).toBe(40);for(let i=0;i<3;i++)s=resolve(s);
  expect(s.stack[0].card.name).toBe('Sol Ring');expect(s[side+'Life']).toBe(49);
  for(const other of seats.filter(x=>x!==side))expect(s[other+'Life']).toBe(37);
  // Play report 2026-11-29 — Sol Ring's {1} is paid with the floating {C},
  // not a black (it used to leave C:1 B:3), so one black is left over.
  expect([s[side+'ManaPool'].B,s[side+'ManaPool'].C]).toEqual([1,0]);expect(resolve(s)[side+'Battlefield'].some(c=>c.name==='Sol Ring')).toBe(true);
 });
 it('has two instances on each Pontiff when another Pontiff grants it extort',()=>{
  const s=setup('ai');s.aiBattlefield=[card('Pontiff of Blight','ai'),card('Pontiff of Blight','ai',{instanceId:'second'}),card('Anger','ai')];
  expect(cast(s,'ai').stack.filter(i=>i.card.ability?.keyword==='extort')).toHaveLength(6);
 });
 it('does not grant itself a second instance, grant artifacts extort, or trigger for another player’s spell',()=>{
  const s=setup('ai');s.aiBattlefield=[card('Pontiff of Blight','ai'),card('Sol Ring','ai')];
  expect(emitEvent(s,{type:'cast',controller:'ai',subject:card('Anger','ai')}).state.stack).toHaveLength(1);
  expect(emitEvent(s,{type:'cast',controller:'ai3',subject:card('Anger','ai3')}).state.stack).toEqual([]);
 });
 it('skips phased or silenced granters',()=>{
  const s=setup('ai');s.aiBattlefield[0].phasedOut=true;expect(cast(s,'ai').stack).toHaveLength(1);
  delete s.aiBattlefield[0].phasedOut;s.aiBattlefield.push(card('Darksteel Mutation','ai',{attachedTo:'ai_Pontiff of Blight'}));
  expect(cast(s,'ai').stack).toHaveLength(1);
 });
 it('a triggered instance survives source removal and can be paid with white',()=>{
  let s=setup('ai');s.aiBattlefield=s.aiBattlefield.slice(0,1);s.aiManaPool={C:1,W:2};s=cast(s,'ai');
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai_Pontiff of Blight',to:'graveyard'}],'ai3');
  const done=resolve(s);expect(done.aiLife).toBe(43);expect(done.aiManaPool.W).toBe(1);
 });
 it('gains only the life actually lost and does not target protected players',()=>{
  let s=setup('ai');s.aiBattlefield=s.aiBattlefield.slice(0,1);
  s=stampPlayerProtection(s,'ai3',{lifeLock:true,everything:true});
  const done=resolve(cast(s,'ai'));expect(done.ai3Life).toBe(40);expect(done.aiLife).toBe(42);expect(done.playerLife).toBe(39);
 });
 it('countering an extort trigger or being unable to pay leaves life unchanged',()=>{
  const s=setup('ai');s.aiBattlefield=s.aiBattlefield.slice(0,1);s.aiManaPool={C:1};
  const unpaid=resolve(cast(s,'ai'));expect(unpaid.aiLife).toBe(40);
  const paid=cast({...s,aiManaPool:{C:1,B:2}},'ai');paid.stack.at(-1).countered=true;
  const countered=resolve(paid);expect(countered.aiLife).toBe(40);expect(countered.aiManaPool.B).toBe(2);
 });
 it('asks the human for a separate payment on each instance',()=>{
  const s=setup('player');s.seats.player.kind='human';const paid=cast(s,'player');
  const result=resolveScriptedItem(paid,paid.stack.at(-1),{});expect(result.requests[0]).toMatchObject({type:'payGate',manaCost:'{W/B}'});
 });
});
