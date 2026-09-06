import { describe, it, expect } from 'vitest';
import { preconCard as card, podState, seats } from './precon-helpers';
import { emitEvent } from '../events';
import { resolveScriptedItem } from '../resolution';
import { applyMutations, beginPhaseTriggers } from '../mutations';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { effectiveStats } from '../statics';
import { stampPlayerProtection } from '../playerProtection';
import { eliminateSeat } from '../elimination';

const resolve = s => {const r=resolveScriptedItem(s,s.stack.at(-1),{});expect(r.handled).toBe(true);return r.state;};
const setup = (side='ai2') => {
 const s=podState();s.activePlayer=side;s.priorityPlayer=side;s[side+'Battlefield']=[card('Consuming Aberration',side)];
 for(const seat of seats){s[seat+'Graveyard']=[card('Mountain',seat)];s[seat+'Library']=['Anger','Sol Ring','Forest','Swamp'].map(n=>card(n,seat));}
 s[side+'Hand']=[card('Explore',side)];s[side+'ManaPool']={G:2};return s;
};
const cast = (s,side='ai2') => fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:side+'_Explore'},side,'ai')).state,side);

describe('Consuming Aberration',()=>{
 it.each(seats)('%s casts a spell, then each opponent reveals through the first land',side=>{
  let s=setup(side);expect(effectiveStats(s,s[side+'Battlefield'][0])).toEqual({power:3,toughness:3});
  s=cast(s,side);expect(s.stack).toHaveLength(2);expect(s.stack.at(-1).card.originalCard.name).toBe('Consuming Aberration');
  expect(s[side+'Graveyard']).toHaveLength(1);s=resolve(s);
  for(const seat of seats){
   expect(s[seat+'Graveyard']).toHaveLength(seat===side?1:4);
   expect(s[seat+'Library'].map(c=>c.name)).toEqual(seat===side?['Anger','Sol Ring','Forest','Swamp']:['Swamp']);
  }
  expect(effectiveStats(s,s[side+'Battlefield'][0])).toEqual({power:12,toughness:12});
  expect(s.stack).toHaveLength(1);expect(s.stack[0].card.name).toBe('Explore');
  expect(fromView(viewFor(s,'ai3'),'ai3')).toEqual(s);
 });
 it('a first-card land, landless library, and empty library each stop correctly',()=>{
  let s=setup();s.playerLibrary=[card('Forest','player'),card('Swamp','player')];
  s.aiLibrary=[card('Anger','ai'),card('Sol Ring','ai')];s.ai3Library=[];s=resolve(cast(s));
  expect(s.playerLibrary.map(c=>c.name)).toEqual(['Swamp']);expect(s.aiLibrary).toHaveLength(0);expect(s.aiGraveyard).toHaveLength(3);
  expect(s.ai3Graveyard).toHaveLength(1);expect(s.ai3DeckedOut).not.toBe(true);
 });
 it('does not target opponents, so player protection does not prevent the reveal',()=>{
  let s=stampPlayerProtection(setup(),'ai3',{everything:true});s=resolve(cast(s));expect(s.ai3Graveyard).toHaveLength(4);
 });
 it('an opponent casting a spell does not trigger it',()=>{
  const s=setup();expect(emitEvent(s,{type:'cast',controller:'ai3',subject:card('Explore','ai3')}).state.stack).toHaveLength(0);
 });
 it('countering the cast spell does not counter its independent reveal trigger',()=>{
  let s=cast(setup());s.stack[0].countered=true;s=resolve(s);expect(s.ai3Graveyard).toHaveLength(4);s=resolve(s);
  expect(s.ai2Hand).toHaveLength(0);expect(s.ai2Graveyard.at(-1).name).toBe('Explore');
 });
 it('countering the reveal trigger changes no opponent libraries',()=>{
  let s=cast(setup());s.stack.at(-1).countered=true;s=resolve(s);expect(s.ai3Library).toHaveLength(4);
 });
 it('the trigger survives its source leaving and uses library order at resolution',()=>{
  let s=cast(setup());s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_Consuming Aberration',to:'graveyard'}],'ai2');
  s.ai3Library=[card('Island','ai3'),...s.ai3Library];s=resolve(s);
  expect(s.ai3Graveyard.at(-1).name).toBe('Island');expect(s.ai3Library).toHaveLength(4);expect(s.playerGraveyard).toHaveLength(4);
 });
 it('leaving opponents are absent from resolution and from its characteristic count',()=>{
  let s=cast(setup());s=eliminateSeat(s,'ai3');s=resolve(s);expect(s.ai3Graveyard).toHaveLength(0);
  expect(effectiveStats(s,s.ai2Battlefield[0])).toEqual({power:8,toughness:8});
 });
 it('putting revealed cards into a graveyard does not trigger Zellix',()=>{
  let s=setup();s.ai2Battlefield.push(card('Zellix, Sanity Flayer'));s=resolve(cast(s));
  expect(s.stack).toHaveLength(1);expect(s.stack[0].card.name).toBe('Explore');expect(s.ai2Battlefield.filter(c=>c.isToken)).toHaveLength(0);
 });
 it('Captain N’ghathrod can return a creature put into an opponent’s graveyard this way',()=>{
  let s=setup();s.ai2Battlefield.push(card("Captain N'ghathrod"));s=resolve(resolve(cast(s)));
  s=beginPhaseTriggers({...s,currentPhase:'end'});expect(s.stack.at(-1).card.originalCard.name).toBe("Captain N'ghathrod");
  s=resolve(s);expect(s.ai2Battlefield.some(c=>c.name==='Anger'&&c.owner!=='ai2')).toBe(true);
 });
 it('a card leaving a graveyard loses its library-to-graveyard eligibility',()=>{
  let s=resolve(cast(setup()));expect(s.ai3Graveyard.find(c=>c.name==='Anger').milledTurn).toBeDefined();
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai3_Anger',to:'hand'},{type:'MOVE_CARD',cardId:'ai3_Anger',to:'graveyard'}],'ai3');
  expect(s.ai3Graveyard.find(c=>c.name==='Anger').milledTurn).toBeUndefined();
 });
 it('emptying all opposing graveyards makes its toughness zero and sends it to the graveyard',()=>{
  const s=setup();const done=applyMutations(s,seats.filter(side=>side!=='ai2').map(side=>({type:'MOVE_CARD',cardId:side+'_Mountain',to:'exile'})),'ai2');
  expect(done.ai2Battlefield).toHaveLength(0);expect(done.ai2Graveyard.at(-1).name).toBe('Consuming Aberration');
 });
});
