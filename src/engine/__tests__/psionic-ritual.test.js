import bitterTriumph from './fixtures/bitter-triumph.json';
import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats,creature} from './precon-helpers';
import {compileAbilities,compiledSpellEffects,validateAdditionalCastPayment} from '../abilities';
import {getEffectTargetSpec} from '../effects';
import {replicateTapCost,replicateTapCandidates} from '../replicate';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {answerResolutionChoice} from '../resolutionChoices';
import {finishResolutionCast} from '../resolutionCast';
import {viewFor,fromView,swapAction} from '../mirror';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {captureState,loadStateCapture} from '../../services/stateCapture';
import {generateDummyActions} from '../../services/dummyAi';
import {compileGameStatePrompt} from '../../services/gemini';
import {resolutionCastCandidates} from '../resolutionCastPermission';

const ritual='Psionic Ritual';
const setup=(side='ai2')=>{
 const s=podState();s.activePlayer=side;s.priorityPlayer=side;
 s[side+'Hand']=[card(ritual,side)];s[side+'ManaPool']={U:2,C:4};
 s[side+'Battlefield']=[creature(side+'_horror1',{typeLine:'Creature — Horror',owner:side,summoningSickness:true}),
  creature(side+'_horror2',{typeLine:'Creature — Horror',owner:side})];
 for(const seat of seats){s[seat+'Graveyard']=[card('Explore',seat)];s[seat+'Library']=Array.from({length:10},(_,i)=>card('Island',seat,{instanceId:seat+'_lib'+i}));}
 return s;
};
const act=(s,side,action)=>fromView(applyAiAction(viewFor(s,side),swapAction(action,side,'ai')).state,side);
const cast=(side='ai2',count=2,initial=null)=>{
 const s=initial||setup(side),source=s[side+'Hand'][0];
 const action={type:'CAST_SPELL',cardId:source.instanceId,targetCardId:'ai3_Explore',tapIds:s[side+'Battlefield'].slice(0,count).map(c=>c.instanceId)};
 const check=validateAiAction(viewFor(s,side),swapAction(action,side,'ai'));expect(check.ok,check.reason).toBe(true);
 return act(s,side,action);
};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const answer=(s,label)=>{const index=s.pendingResolutionChoice.labels.findIndex(l=>l.includes(label));expect(index,s.pendingResolutionChoice.labels.join('\n')).toBeGreaterThanOrEqual(0);return answerResolutionChoice(s,index);};

describe('Psionic Ritual casting and replicate',()=>{
 it('compiles the printed replicate cost, graveyard copy permission, and self-exile',()=>{
  const abilities=compileAbilities(card(ritual));expect(abilities.map(a=>a.kind)).toEqual(['additionalCost','spell','spell']);
  expect(getEffectTargetSpec(card(ritual))).toBeNull();
  expect(abilities[0]).toMatchObject({keyword:'replicate',costs:[{kind:'tapOther',filter:'Horror'}]});
  expect(compiledSpellEffects(card(ritual)).flatMap(a=>a.effects).map(e=>e.kind)).toEqual(['graveyardSpell','exileSelfSpell']);
 });
 it.each(seats)('%s taps two distinct Horrors, including a summoning-sick one, and announces a separate trigger',side=>{
  const s=cast(side);expect(s.stack).toHaveLength(2);expect(s.stack[0].replicateCount).toBe(2);
  expect(s.stack[1].card.copyInstruction).toMatchObject({kind:'replicate',count:2});
  expect(s[side+'Battlefield'].every(c=>c.tapped)).toBe(true);expect(s[side+'ManaPool']).toMatchObject({U:0,C:0});
  expect(s[side+'Hand']).toHaveLength(0);expect(s.spellsCastThisTurn[side].all).toBe(1);
 });
 it.each([0,1,2])('paying the cost %s times makes exactly that many copies when the trigger resolves',count=>{
  let s=cast('ai2',count);if(count)s=resolve(s);expect(s.stack).toHaveLength(count+1);
  expect(s.stack.filter(i=>i.isCopy)).toHaveLength(count);expect(s.spellsCastThisTurn.ai2.all).toBe(1);
 });
 it.each(['duplicate','tapped','phased','wrong type','opponent','missing id'])('rejects a %s tap before any payment',kind=>{
  const s=setup(),source=s.ai2Hand[0];let tapIds=s.ai2Battlefield.map(c=>c.instanceId);
  if(kind==='duplicate')tapIds=[tapIds[0],tapIds[0]];
  if(kind==='tapped')s.ai2Battlefield[1].tapped=true;
  if(kind==='phased')s.ai2Battlefield[1].phasedOut=true;
  if(kind==='wrong type')s.ai2Battlefield[1].typeLine='Creature — Bear';
  if(kind==='opponent')tapIds[1]='ai3_other';
  if(kind==='missing id')tapIds[1]=null;
  const action={type:'CAST_SPELL',cardId:source.instanceId,targetCardId:'ai3_Explore',tapIds};
  expect(validateAdditionalCastPayment(source,s,'ai2',action).ok).toBe(false);
  const done=act(s,'ai2',action);expect(done.ai2ManaPool).toEqual(s.ai2ManaPool);expect(done.ai2Hand).toEqual(s.ai2Hand);expect(done.stack).toEqual([]);
 });
 it('includes changelings and noncreature Horror permanents but excludes former Horrors',()=>{
  const s=setup();s.ai2Battlefield=[creature('changeling',{keywords:['Changeling']}),{instanceId:'kindred',typeLine:'Kindred Artifact — Horror'},
   creature('bear',{typeLine:'Creature — Bear'}),creature('former',{typeLine:'Creature — Horror'})];
  s.ai2Battlefield.push({instanceId:'aura',name:'Lignify fixture',typeLine:'Enchantment — Aura',attachedTo:'former',rulesText:'Enchant creature\nEnchanted creature is a Treefolk with base power and toughness 0/4 and loses all abilities.'});
  expect(replicateTapCandidates(s.ai2Hand[0],s,'ai2').map(c=>c.instanceId)).toEqual(['changeling','kindred']);
 });
 it('cannot use the same Horror for mana and replicate',()=>{
  const s=setup(),source=s.ai2Hand[0],tapIds=['ai2_horror1'];
  expect(validateAdditionalCastPayment(source,s,'ai2',{tapIds},{payment:{tapPlan:[{instanceId:tapIds[0]}]}}).ok).toBe(false);
 });
 it('countering replicate leaves the original and its paid costs intact',()=>{
  let s=cast();s=applyMutations(s,[{type:'COUNTER_STACK_ITEM',stackItemId:s.stack.at(-1).instanceId}],'ai');
  expect(s.stack).toHaveLength(1);expect(s.stack[0].card.name).toBe(ritual);expect(s.ai2Battlefield.every(c=>c.tapped)).toBe(true);
 });
 it('countering the original leaves replicate able to copy its last targets',()=>{
  let s=cast();s=applyMutations(s,[{type:'COUNTER_STACK_ITEM',stackItemId:s.stack[0].instanceId}],'ai');
  expect(s.ai2Graveyard.some(c=>c.name===ritual)).toBe(true);s=resolve(s);expect(s.stack).toHaveLength(2);expect(s.stack.every(i=>i.isCopy)).toBe(true);
 });
 it('asks for each copy’s targets with no optional copy gate and survives capture between choices',()=>{
  let s=cast('player');s={...s,seats:{...s.seats,player:{kind:'human'}}};s=resolve(s);
  expect(s.pendingResolutionChoice.labels.some(l=>/Do not copy/.test(l))).toBe(false);
  s=answer(s,'Target Explore (AI2)');expect(s.pendingResolutionChoice).toBeTruthy();
  expect(canRestorePendingRequests(s)).toBe(true);s=loadStateCapture(captureState(s)).state;s=answer(s,'Target Explore (AI)');
  expect(s.pendingResolutionChoice).toBeNull();expect(s.stack.slice(1).map(i=>i.targetCardId)).toEqual(['ai2_Explore','ai_Explore']);
  expect(s.stack).toHaveLength(3);
 });
 it.each(seats)('%s Practice chooses payable replicate taps and advertises them to the model',side=>{
  const state=setup(side),local=viewFor(state,side);
  const action=generateDummyActions(local).actions.find(a=>a.type==='CAST_SPELL'&&a.cardId===local.aiHand[0].instanceId);
  expect(action.tapIds).toHaveLength(2);expect(validateAiAction(local,action).ok).toBe(true);
  expect(compileGameStatePrompt(local)).toContain('REPLICATE CAST COSTS');
  expect(compileGameStatePrompt(local)).toContain('Summoning-sick Horrors may pay');
 });
 it('Practice keeps a Horror mana source available when it needs that mana to cast',()=>{
  const s=setup('ai');s.aiManaPool={U:2,C:3};s.aiBattlefield[0]={...s.aiBattlefield[0],summoningSickness:false,rulesText:'{T}: Add {C}.'};
  const action=generateDummyActions(s).actions.find(a=>a.type==='CAST_SPELL');expect(action).toBeTruthy();
  expect(action.tapIds).toEqual(['ai_horror2']);expect(validateAiAction(s,action).ok).toBe(true);
 });
 it('does not claim other replicate costs before they are implemented',()=>{
  expect(replicateTapCost({rulesText:'Replicate {U}'})).toBeNull();
 });
});

describe('Psionic Ritual graveyard copies',()=>{
 it.each(seats)('%s casts a fresh copy for free and exiles both physical cards correctly',side=>{
  let s=cast(side,0);s=resolve(s);
  expect(s.stack).toHaveLength(1);expect(s.stack[0].card).toMatchObject({name:'Explore',isCopy:true});
  expect(s.stack[0].castFrom).toBe('exile');expect(s.spellsCastThisTurn[side].all).toBe(2);
  expect(s.ai3Graveyard.some(c=>c.name==='Explore')).toBe(false);expect(s.ai3Exile.some(c=>c.instanceId==='ai3_Explore')).toBe(true);
  expect(s[side+'Exile'].filter(c=>c.name===ritual)).toHaveLength(1);
  s=resolve(s);expect(s.stack).toEqual([]);expect(s[side+'Hand']).toHaveLength(1);
  expect(seats.flatMap(w=>s[w+'Exile']).filter(c=>c.isCopy)).toEqual([]);
  expect(seats.flatMap(w=>s[w+'Graveyard']).filter(c=>c.isCopy)).toEqual([]);
 });
 it('a human can decline the free copy and still exiles Ritual and its target',()=>{
  let s=cast('player',0);s={...s,seats:{...s.seats,player:{kind:'human'}}};s=resolve(s);
  expect(resolutionCastCandidates(s)).toHaveLength(1);expect(resolutionCastCandidates(s)[0].isCopy).toBe(true);
  expect(canRestorePendingRequests(s)).toBe(true);s=loadStateCapture(captureState(s)).state;s=finishResolutionCast(s);
  expect(s.stack).toEqual([]);expect(s.playerExile.map(c=>c.name)).toEqual([ritual]);expect(s.ai3Exile.map(c=>c.name)).toEqual(['Explore']);
 });
 it('a target that leaves and returns is a different graveyard object',()=>{
  let s=cast('ai2',0);s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai3_Explore',to:'hand'},{type:'MOVE_CARD',cardId:'ai3_Explore',to:'graveyard'}],'ai3');s=resolve(s);
  expect(s.pendingResolutionCast).toBeFalsy();expect(s.ai2Graveyard.some(c=>c.name===ritual)).toBe(true);expect(s.ai3Exile).toEqual([]);
 });
 it('a retargeted copy follows that graveyard visit and an unchanged copy retains the original identity',()=>{
  let s=cast('player');s={...s,seats:{...s.seats,player:{kind:'human'}}};s=resolve(s);
  s=answer(s,'Target Explore (AI2)');s=answer(s,'Keep all original');
  const original=s.stack[0],copy=s.stack[1],unchanged=s.stack[2];
  expect(copy.targetGraveyardObjectId).toBe(s.ai2Graveyard[0].graveyardObjectId);expect(unchanged.targetGraveyardObjectId).toBe(original.targetGraveyardObjectId);
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai3_Explore',to:'hand'},{type:'MOVE_CARD',cardId:'ai3_Explore',to:'graveyard'}],'ai3');s=resolve(s);
  expect(s.pendingResolutionCast).toBeFalsy();expect(s.stack).toHaveLength(2);expect(s.ai3Exile).toEqual([]);
 });
 it('all copies can resolve independently and leave no copied Ritual cards in any zone',()=>{
  let s=resolve(cast());const targets=s.stack.map(i=>i.targetCardId);expect(new Set(targets).size).toBe(3);
  for(let i=0;s.stack.length&&i<10;i++)s=resolve(s);
  expect(s.stack).toEqual([]);expect(s.ai2Hand).toHaveLength(3);expect(s.spellsCastThisTurn.ai2.all).toBe(4);
  const exiled=seats.flatMap(side=>s[side+'Exile']);expect(exiled.filter(c=>c.name===ritual)).toHaveLength(1);expect(exiled.filter(c=>c.name==='Explore')).toHaveLength(3);
  expect(exiled.some(c=>c.isCopy)).toBe(false);
 });
 it('keeping every original target allows the top copy to exile it and the remaining spells to fizzle',()=>{
  let s=cast('player');s={...s,seats:{...s.seats,player:{kind:'human'}}};s=resolve(s);
  s=answer(s,'Keep all original');s=answer(s,'Keep all original');s=resolve(s);s=finishResolutionCast(s);
  expect(s.stack).toHaveLength(2);s=resolve(resolve(s));expect(s.stack).toEqual([]);
  expect(s.playerGraveyard.some(c=>c.name===ritual)).toBe(true);expect(s.playerExile).toEqual([]);expect(s.ai3Exile.map(c=>c.name)).toEqual(['Explore']);
 });
 it.each(seats)('%s still pays the copied spell’s additional cost and can cast during another player’s turn',side=>{
  let s=cast(side,0);const enemy=side==='ai3'?'player':'ai3';s={...s,activePlayer:side==='ai'?'ai2':'ai',ai3Graveyard:[{...bitterTriumph,instanceId:'ai3_Explore',owner:'ai3',graveyardObjectId:s.ai3Graveyard[0].graveyardObjectId}],
   [enemy+'Battlefield']:[creature(enemy+'_victim',{owner:enemy})]};
  s=resolve(s);expect(s.stack.at(-1),JSON.stringify(s.logHistory)).toBeTruthy();expect(s.stack.at(-1).card.name).toBe('Bitter Triumph');expect(s[side+'Life']).toBe(37);expect(s[side+'ManaPool']).toMatchObject({U:0,C:0});
  expect(s.stack.at(-1).castFrom).toBe('exile');expect(s.stack.at(-1).card.isCopy).toBe(true);s=resolve(s);
  expect(s[enemy+'Battlefield'].some(c=>c.instanceId===enemy+'_victim')).toBe(false);expect(s[side+'Life']).toBe(37);
 });
 it('countering the freely cast copy leaves the original card exiled and no phantom in a graveyard',()=>{
  let s=resolve(cast('ai2',0));s=applyMutations(s,[{type:'COUNTER_STACK_ITEM',stackItemId:s.stack.at(-1).instanceId}],'ai3');
  expect(s.stack).toEqual([]);expect(s.ai3Exile.map(c=>c.name)).toEqual(['Explore']);
  expect(seats.flatMap(w=>s[w+'Graveyard']).some(c=>c.isCopy)).toBe(false);
 });
 it('a vanished graveyard target fizzles Ritual into the graveyard',()=>{
  let s=cast('ai2',0);s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai3_Explore',to:'hand'}],'ai3');s=resolve(s);
  expect(s.pendingResolutionCast).toBeFalsy();expect(s.ai2Graveyard.some(c=>c.name===ritual)).toBe(true);expect(s.ai2Exile).toEqual([]);
 });
});


describe('replicate choice persistence guards',()=>{
 it.each(['missing source','wrong controller','negative remainder','too many copies','wrong keyword'])('blocks a %s replicate continuation',kind=>{
  let s=cast('player');s={...s,seats:{...s.seats,player:{kind:'human'}}};s=resolve(s);
  const p=s.pendingResolutionChoice.payload;
  if(kind==='missing source')s.stack=[];
  if(kind==='wrong controller')p.controller='ai2';
  if(kind==='negative remainder')p.remainingCopies=-1;
  if(kind==='too many copies')p.remainingCopies=3;
  if(kind==='wrong keyword')p.original.card.rulesText='Draw a card.';
  expect(canRestorePendingRequests(s)).toBe(false);
 });
 it.each(['missing source','missing copy','wrong permission','wrong finish'])('blocks a %s free-copy continuation',kind=>{
  let s=cast('player',0);s={...s,seats:{...s.seats,player:{kind:'human'}}};s=resolve(s);
  if(kind==='missing source')s.stack=[];
  if(kind==='missing copy')s.playerExile=[];
  if(kind==='wrong permission')s.playerExile[0].castPermission.by='ai2';
  if(kind==='wrong finish')s.pendingResolutionCast.finishZone='Graveyard';
  expect(canRestorePendingRequests(s)).toBe(false);
 });
});
