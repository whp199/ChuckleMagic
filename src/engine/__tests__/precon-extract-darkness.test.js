import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats} from './precon-helpers';
import {compiledSpellEffects,soleMillReanimate,compiledSpellTargetSpec} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice} from '../resolutionChoices';
import {applyMutations} from '../mutations';
import {viewFor,fromView,swapAction} from '../mirror';
import {stackCopy} from '../stackCopies';
const name='Extract from Darkness';
const setup=(side='ai2')=>{const s=podState();s.activePlayer=side;s.priorityPlayer=side;s[side+'Hand']=[card(name,side)];s[side+'ManaPool']={C:3,U:1,B:1};
 for(const who of seats)s[who+'Library']=[card('Forest',who),card('Anger',who),card('Swamp',who)];return s;};
const cast=(s,side='ai2')=>fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:side+'_'+name},side,'ai')).state,side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
describe('Extract from Darkness mills before choosing a creature',()=>{
 it('claims the whole ordered effect and has no cast-time target',()=>{
  expect(soleMillReanimate(compiledSpellEffects(card(name)))).toMatchObject({amount:2});expect(compiledSpellTargetSpec(card(name))).toBeNull();
 });
 it.each(seats)('%s pays mana, mills every player, and can return a newly milled opposing creature',side=>{
  const s=setup(side),owner=seats.find(x=>x!==side);s[owner+'Library'][1]=card('Hellkite Tyrant',owner);
  const paid=cast(s,side);expect(paid.stack).toHaveLength(1);expect(paid[side+'ManaPool']).toMatchObject({C:0,U:0,B:0});for(const who of seats)expect(paid[who+'Library']).toHaveLength(3);
  const done=resolve(paid);for(const who of seats)expect(done[who+'Library'].map(c=>c.name)).toEqual(['Swamp']);
  expect(done[side+'Battlefield'][0]).toMatchObject({name:'Hellkite Tyrant',owner});expect(done[owner+'Graveyard'].map(c=>c.name)).toEqual(['Forest']);expect(done[side+'Graveyard'].filter(c=>c.name===name)).toHaveLength(1);
 });
 it('the human sees every graveyard after milling and must choose one available creature',()=>{
  let s=cast(setup('player'),'player');s.seats.player.kind='human';s=resolve(s);
  expect(s.pendingResolutionChoice.cards.map(c=>c.instanceId)).toEqual(seats.map(x=>x+'_Anger'));expect(s.pendingResolutionChoice).toMatchObject({min:1,max:1});
  expect(answerResolutionChoice(s,[])).toBe(s);expect(answerResolutionChoice(s,['ai3_Forest'])).toBe(s);
  s=answerResolutionChoice(JSON.parse(JSON.stringify(s)),['ai3_Anger']);expect(s.playerBattlefield[0]).toMatchObject({name:'Anger',owner:'ai3'});expect(s.stack).toEqual([]);
  for(const who of seats)expect(s[who+'Library'].map(c=>c.name)).toEqual(['Swamp']);
 });
 it('the pending creature choice follows a transposed seat rather than the old labels',()=>{
  let s=cast(setup('player'),'player');s.seats.player.kind='human';s=resolve(s);let local=viewFor(s,'ai3');
  expect(local.pendingResolutionChoice.controller).toBe('player');expect(local.pendingResolutionChoice.cards.some(c=>c.instanceId==='ai_Anger')).toBe(true);
  local=answerResolutionChoice(local,['ai_Anger']);s=fromView(local,'ai3');expect(s.playerBattlefield[0].owner).toBe('ai3');
 });
 it('can choose a creature that was already in a graveyard before casting',()=>{
  const s=setup();s.ai3Graveyard=[card('Triplicate Titan','ai3')];const done=resolve(cast(s));expect(done.ai2Battlefield[0].name).toBe('Triplicate Titan');
 });
 it('shroud in the graveyard does not prevent this untargeted choice',()=>{
  const s=setup();s.ai3Graveyard=[card('Triplicate Titan','ai3',{shroud:true})];const done=resolve(cast(s));expect(done.ai2Battlefield[0].name).toBe('Triplicate Titan');
 });
 it('runs the returned creature’s entry ability',()=>{
  const s=setup();s.ai3Graveyard=[card('Myr Battlesphere','ai3')];const done=resolve(cast(s));expect(done.ai2Battlefield.filter(c=>c.name.includes('Myr'))).toHaveLength(5);
 });
 it('milling a short or empty library does not cause a draw loss',()=>{
  const s=setup();for(const who of seats)s[who+'Library']=who==='player'?[card('Forest','player')]:[];
  const done=resolve(cast(s));expect(done.stack).toEqual([]);expect(done.pendingResolutionChoice).toBeUndefined();expect(done.playerGraveyard[0].name).toBe('Forest');expect(done.ai2Graveyard[0].name).toBe(name);expect(done.gameOver).not.toBe(true);
 });
 it('countering before resolution neither mills nor returns anything',()=>{
  let s=cast(setup());s=applyMutations(s,[{type:'COUNTER_STACK_ITEM',stackItemId:s.stack[0].instanceId}],'ai3');for(const who of seats){expect(s[who+'Library']).toHaveLength(3);expect(s[who+'Battlefield']).toEqual([]);}
 });
 it('each spell copy mills separately and does not become a graveyard card',()=>{
  let s=cast(setup());s.stack=[...s.stack,stackCopy(s.stack[0],'ai3','copy')];s=resolve(s);s=resolve(s);
  for(const who of seats)expect(s[who+'Library']).toEqual([]);expect(s.ai3Graveyard.filter(c=>c.name===name)).toEqual([]);expect(s.ai2Graveyard.filter(c=>c.name===name)).toHaveLength(1);expect(s.ai3Battlefield).toHaveLength(1);expect(s.ai2Battlefield).toHaveLength(1);
 });
 it('mill observers produce stack triggers while the spell completes its return',()=>{
  const s=setup();s.ai3Battlefield=[card('Zellix, Sanity Flayer','ai3')];const done=resolve(cast(s));expect(done.ai2Battlefield).toHaveLength(1);expect(done.stack.filter(i=>i.card.originalCard?.name==='Zellix, Sanity Flayer')).toHaveLength(4);
 });
});
