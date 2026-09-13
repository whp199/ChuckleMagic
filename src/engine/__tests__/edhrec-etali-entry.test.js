import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-transform.json';
import {preconCard,podState,seats} from './precon-helpers';
import {emitEvent} from '../events';
import {resolveScriptedItem} from '../resolution';
import {compileAbilities,decisionServedTrigger,soleEachImpulse} from '../abilities';
import {finishResolutionCast} from '../resolutionCast';
import {applyAiAction} from '../aiExecutor';
import {applyMutations} from '../mutations';
import {viewFor,fromView,swapAction} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
const printed=fixture.cards[1];
const ctx={forceStackTriggers:true};
const setup=(side='ai2',human=false)=>{
 const s=podState();s.activePlayer=side;s.priorityPlayer=side;
 if(human)s.seats[side].kind='human';
 const c={...printed,instanceId:'etali',owner:side,enteredAt:1,tapped:false,counters:{}};
 s[side+'Battlefield']=[c];
 const names=['Sol Ring','Anger','Skyline Despot','Arcane Signet'];
 seats.forEach((seat,i)=>{s[seat+'Library']=[...Array.from({length:i},(_,j)=>preconCard('Forest',seat,{instanceId:seat+'_land'+j})),preconCard(names[i],seat),preconCard('Island',seat)];});
 return emitEvent(s,{type:'etb',controller:side,subject:c},ctx).state;
};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),ctx);expect(r.handled).toBe(true);return r.state;};
const cast=(s,side,id)=>fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:id},side,'ai')).state,side);
const capture=async s=>{expect(canRestorePendingRequests(s)).toBe(true);return (await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))))).state;};

describe('Etali, Primal Conqueror exiles through each first nonland and casts during resolution',()=>{
 it('admits the complete printed entry ability and refuses either half or an extra unhandled rider',()=>{
  const a=compileAbilities(printed).find(a=>a.kind==='triggered');expect(soleEachImpulse(a)).toEqual({untilNonland:true});expect(decisionServedTrigger(a)).toBe(true);
  for(const effects of [[a.effects[0]],[a.effects[1]],[...a.effects,{kind:'unparsed',raw:'Then win the game.'}]])expect(soleEachImpulse({...a,effects})).toBeNull();
 });
 it.each(seats)('%s casts the four nonlands with their original owners, leaving every revealed land in exile',side=>{
  const s=setup(side);expect(s.stack).toHaveLength(1);const done=resolve(s);
  expect(done.stack.map(i=>i.card.name)).toEqual(['Sol Ring','Anger','Skyline Despot','Arcane Signet']);
  expect(done.stack.map(i=>i.card.owner)).toEqual(seats);expect(done.stack.every(i=>i.controller===side&&i.castFrom==='exile')).toBe(true);
  seats.forEach((seat,i)=>{expect(done[seat+'Library'].map(c=>c.name)).toEqual(['Island']);expect(done[seat+'Exile']).toHaveLength(i);expect(done[seat+'Exile'].some(c=>c.castPermission)).toBe(false);});
  expect(done.spellsCastThisTurn[side].fromExile).toBe(4);expect(done.pendingResolutionCast).toBeNull();
 });
 it('lets a human cast in a chosen order and stop, retaining the other nonlands without permission',()=>{
  let s=resolve(setup('player',true));const parent=s.stack[0].instanceId;expect(s.pendingResolutionCast.cardIds).toHaveLength(4);
  s=cast(s,'player','ai3_Arcane Signet');s=cast(s,'player','player_Sol Ring');
  expect(s.stack.map(i=>i.card.name)).toEqual([s.stack[0].card.name,'Arcane Signet','Sol Ring']);expect(s.stack[0].instanceId).toBe(parent);
  expect(s.playerBattlefield.map(c=>c.name)).toEqual([printed.name]);
  s=finishResolutionCast(s);expect(s.stack.map(i=>i.card.name)).toEqual(['Arcane Signet','Sol Ring']);
  expect(s.ai2Exile.at(-1).name).toBe('Skyline Despot');expect(s.ai2Exile.at(-1).castPermission).toBeUndefined();
 });
 it('retains a partly chosen cast window through capture and all four seat views',async()=>{
  let s=resolve(setup('player',true));s=cast(s,'player','ai_Anger');const restored=await capture(s);
  expect(restored.pendingResolutionCast).toEqual(s.pendingResolutionCast);
  for(const side of seats)expect(fromView(viewFor(restored,side),side)).toEqual(restored);
  const done=finishResolutionCast(cast(restored,'player','player_Sol Ring'));
  expect(done.stack.map(i=>i.card.name)).toEqual(['Anger','Sol Ring']);
 });
 it('uses the libraries at resolution and still resolves after the entering source leaves',()=>{
  let s=setup();s=applyMutations(s,[{type:'MOVE_CARD',cardId:'etali',to:'exile'}],'ai2',ctx);
  s.playerLibrary=[preconCard('Forest','player'),preconCard('Anger','player')];
  const done=resolve(s);expect(done.stack[0].card.name).toBe('Anger');expect(done.playerLibrary).toEqual([]);expect(done.ai2Exile.some(c=>c.instanceId==='etali')).toBe(true);
 });
 it('countering the entry trigger exiles nothing',()=>{
  const s=setup(),done=resolve({...s,stack:s.stack.map(i=>({...i,countered:true}))});expect(done.stack).toEqual([]);
  for(const seat of seats){expect(done[seat+'Library']).toEqual(s[seat+'Library']);expect(done[seat+'Exile']).toEqual([]);}
 });
 it('skips departed players, consumes all-land libraries without decking, and finishes without an empty request',()=>{
  const s=setup('player',true);s.seats.ai3.eliminated={reason:'life'};
  s.playerLibrary=[];s.aiLibrary=[preconCard('Forest','ai')];s.ai2Library=[preconCard('Forest','ai2')];
  const done=resolve(s);expect(done.stack).toEqual([]);expect(done.pendingResolutionCast).toBeNull();
  expect(done.aiLibrary).toEqual([]);expect(done.aiExile).toHaveLength(1);expect(done.ai3Library).toEqual(s.ai3Library);expect(done.aiDecked).toBeFalsy();
 });
 it('does not offer revealed lands, unrelated exiled cards, or later library cards',()=>{
  const s=resolve(setup('player',true));s.playerExile.push(preconCard('Anger','player'));
  for(const id of ['ai_land0','player_Anger','player_Island'])expect(cast(s,'player',id).stack).toEqual(s.stack);
 });
 it.each(['source','controller','land','permission','missing'])('refuses restoring a broken %s in the casting request',why=>{
  const s=resolve(setup('player',true)),r=s.pendingResolutionCast;
  if(why==='source')r.sourceItemId='missing';
  if(why==='controller')r.controller='ai3';
  if(why==='land')r.cardIds.push('ai_land0');
  if(why==='permission')delete s.playerExile[0].castPermission;
  if(why==='missing')r.exiledIds.push('missing');
  expect(canRestorePendingRequests(s)).toBe(false);
 });
});
