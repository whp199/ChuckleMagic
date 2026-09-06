import { describe, it, expect } from 'vitest';
import { preconCard as card, podState, seats } from './precon-helpers';
import { compileAbilities, triggerTargetSpec } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem, legalTargetsForSpec } from '../resolution';
import { applyMutations } from '../mutations';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';
import { stampPlayerProtection } from '../playerProtection';
import { cardColors } from '../targeting';
import { eliminateSeat } from '../elimination';

const resolve = s => {const r=resolveScriptedItem(s,s.stack.at(-1),{});expect(r.handled).toBe(true);return r.state;};
const library = side => ['Forest','Anger','Swamp','Island'].map(n=>card(n,side));
const setup = (name='Zellix, Sanity Flayer',side='ai2') => {
 const s=podState();s.activePlayer=side;s.priorityPlayer=side;s[side+'Battlefield']=[card(name,side)];s[side+'ManaPool']={U:1,B:1,C:1};
 for(const seat of seats)s[seat+'Library']=library(seat);return s;
};
const action = (s,side,target) => {
 const source=s[side+'Battlefield'][0],ability=compileAbilities(source).find(a=>a.kind==='activated');
 return {type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:ability.id,targetCardId:target};
};
const activate = (s,side,target) => fromView(applyAiAction(viewFor(s,side),swapAction(action(s,side,target),side,'ai')).state,side);

describe('targeted mill activations',()=>{
 for(const name of ['Nephalia Drownyard','Zellix, Sanity Flayer']){
  it.each(seats)(`${name}: %s chooses a player, pays and taps, then mills exactly three`,side=>{
   const target=seats.find(x=>x!==side);let s=setup(name,side);
   expect(validateAiAction(viewFor(s,side),swapAction(action(s,side,target),side,'ai')).ok).toBe(true);
   s=activate(s,side,target);expect(s[side+'Battlefield'][0].tapped).toBe(true);expect(s.stack).toHaveLength(1);
   expect(s[target+'Graveyard']).toHaveLength(0);s=resolve(s);
   expect(s[target+'Graveyard'].map(c=>c.name)).toEqual(['Forest','Anger','Swamp']);
   expect(s[target+'Library'][0].name).toBe('Island');
   for(const seat of seats.filter(x=>x!==target))expect(s[seat+'Graveyard']).toHaveLength(0);
   const p=s[side+'ManaPool'];expect((p.U||0)+(p.B||0)+(p.C||0)).toBe(name==='Nephalia Drownyard'?0:2);
  });
 }
 it('allows self targeting without applying opponent-only assumptions',()=>{
  let s=setup();s=resolve(activate(s,'ai2','ai2'));expect(s.ai2Graveyard).toHaveLength(3);expect(s.stack).toHaveLength(1);
 });
 it.each(['missing','protected','departed','permanent'])('refuses %s player targets before payment',kind=>{
  let s=setup();let target='ai3';if(kind==='missing')target=null;
  if(kind==='permanent')target='ai2_Zellix, Sanity Flayer';
  if(kind==='protected')s=stampPlayerProtection(s,'ai3',{everything:true});
  if(kind==='departed')s=eliminateSeat(s,'ai3');
  const next=activate(s,'ai2',target);expect(next.ai2ManaPool).toEqual(s.ai2ManaPool);expect(next.ai2Battlefield[0].tapped).not.toBe(true);
  expect(next.stack).toHaveLength(0);
 });
 it.each(['protected','departed','countered'])('rechecks the %s target or activation at resolution',kind=>{
  let s=activate(setup(),'ai2','ai3');
  if(kind==='protected')s=stampPlayerProtection(s,'ai3',{everything:true});
  if(kind==='departed')s=eliminateSeat(s,'ai3');
  if(kind==='countered')s.stack[0].countered=true;
  s=resolve(s);expect(s.ai3Graveyard).toHaveLength(0);
 });
 it('an activation survives its source leaving, and an empty library is not a failed draw',()=>{
  let s=activate(setup(),'ai2','ai3');s.ai3Library=[];
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_Zellix, Sanity Flayer',to:'graveyard'}],'ai2');s=resolve(s);
  expect(s.ai3DeckedOut).not.toBe(true);expect(s.stack).toHaveLength(0);
 });
 it('the practice opponent supplies a legal player target for its activation',()=>{
  const s=setup('Zellix, Sanity Flayer','ai');const a=generateDummyActions(s).actions.find(a=>a.type==='ACTIVATE_ABILITY');
  expect(a?.targetCardId).toBeTruthy();expect(a.targetCardId).not.toBe('ai');expect(validateAiAction(s,a).ok).toBe(true);
 });
 it('the target picker includes every live unprotected player, including the controller',()=>{
  const s=stampPlayerProtection(setup(),'ai3',{everything:true});const source=s.ai2Battlefield[0];
  const spec=triggerTargetSpec(compileAbilities(source).find(a=>a.kind==='activated'));
  expect(legalTargetsForSpec(s,spec,source,'ai2').map(c=>c.instanceId)).toEqual(['player','ai','ai2']);
 });
});

describe('Zellix mill events',()=>{
 it.each(seats)('observes %s milling multiple creatures as one counterable trigger',miller=>{
  let s=setup();s[miller+'Library']=['Anger','Phyrexian Rager','Forest'].map(n=>card(n,miller));
  s=applyMutations(s,[{type:'MILL',controller:miller,amount:3}],'ai2');
  expect(s.stack).toHaveLength(1);expect(s.ai2Battlefield).toHaveLength(1);expect(s.stack[0].controller).toBe('ai2');
  expect(fromView(viewFor(s,'ai3'),'ai3')).toEqual(s);s=resolve(s);
  const token=s.ai2Battlefield.find(c=>c.isToken);
  expect(token).toMatchObject({power:1,toughness:1,typeLine:'Token Creature — Horror',color:'black'});
  expect([...cardColors(token)]).toEqual(['black']);
 });
 it('two separate mills give two triggers; a noncreature-only mill gives none',()=>{
  let s=setup();s.ai3Library=['Anger','Phyrexian Rager','Forest'].map(n=>card(n,'ai3'));
  s=applyMutations(s,[{type:'MILL',controller:'ai3',amount:1},{type:'MILL',controller:'ai3',amount:1},{type:'MILL',controller:'ai3',amount:1}],'ai2');expect(s.stack).toHaveLength(2);
 });
 it('orders multiple observers across a multiplayer mill in APNAP order',()=>{
  let s=setup();s.playerBattlefield=[card('Zellix, Sanity Flayer','player')];
  s=applyMutations(s,seats.map(side=>({type:'MILL',controller:side,amount:3})),'ai2');
  expect(s.stack.map(i=>i.controller)).toEqual(['ai2','ai2','ai2','ai2','player','player','player','player']);
 });
 it('a stacked trigger survives Zellix leaving, and can be countered independently',()=>{
  let s=setup();s.ai3Library=['Anger','Phyrexian Rager'].map(n=>card(n,'ai3'));
  s=applyMutations(s,[{type:'MILL',controller:'ai3',amount:1},{type:'MILL',controller:'ai3',amount:1},
   {type:'MOVE_CARD',cardId:'ai2_Zellix, Sanity Flayer',to:'graveyard'}],'ai2');
  s.stack.at(-1).countered=true;s=resolve(s);expect(s.ai2Battlefield).toHaveLength(0);s=resolve(s);expect(s.ai2Battlefield).toHaveLength(1);
 });
 it('milling Zellix itself into the graveyard does not give it an active trigger',()=>{
  const s=podState();s.ai3Library=[card('Zellix, Sanity Flayer','ai3')];
  expect(applyMutations(s,[{type:'MILL',controller:'ai3',amount:1}],'ai2').stack).toHaveLength(0);
 });
});
