import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-ability-copies.json';
import { fourSeatState, SEATS, perm, bear, human, abilityItem, spellItem, triggerItem } from './deckd.fixture';
import { compileAbilities, decisionServedActivated, triggerTargetSpec } from '../abilities';
import { zoneTargetCandidates } from '../zoneTargets';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { validateAiAction } from '../../services/aiValidation';
import { viewFor, fromView, swapAction } from '../mirror';
import { answerResolutionChoice } from '../resolutionChoices';
import { canRestorePendingRequests } from '../../services/captureEligibility';
import { toScenario, loadScenario } from '../../services/scenario';
const card = (name, seat) => ({ ...fixture.cards.find(c => c.name === name), instanceId: seat + '_' + name.replace(/\W/g,''), owner: seat, tapped:false, enteredAt:1 });
const activated = c => compileAbilities(c).filter(a => a.kind === 'activated');
const drawTrigger = seat => {
  const source = perm(seat,'draw','Draw source','Creature — Wizard',{power:'1',toughness:'1',rulesText:'When this creature enters, draw a card.'});
  const item=triggerItem(source,compileAbilities(source).find(a=>a.kind==='triggered'),seat,'etb');
  return {...item,card:{...item.card,deferredByResolution:true}};
};
const resolve = state => { const result=resolveScriptedItem(state,state.stack.at(-1),{forceStackTriggers:true}); expect(result.handled).toBe(true); expect(result.requests).toBeUndefined(); return result.state; };
const targetCopy = (source,index,original) => abilityItem(source,activated(source)[index],source.owner,{targetCardId:original.instanceId});
const field = (seat,source,stack) => fourSeatState({activePlayer:seat,priorityPlayer:seat,[seat+'Battlefield']:[source],[seat+'ManaPool']:{C:6},[seat+'Library']:[bear(seat,'one'),bear(seat,'two')],stack});

describe('targeted ability copies',()=>{
 it('reads all three Lithoform modes and Strionic’s narrower filter',()=>{
  expect(activated(card('Lithoform Engine','ai2'))).toHaveLength(3);
  for(const name of ['Lithoform Engine','Strionic Resonator']) for(const a of activated(card(name,'ai2'))) {
   expect(a.confidence).toBe('parsed'); expect(decisionServedActivated(a)).toBe(true);
  }
  const src=card('Strionic Resonator','ai2'), own=drawTrigger('ai2'),other=drawTrigger('ai3');
  const action=abilityItem(src,activated(src)[0],'ai2');
  const s=field('ai2',src,[own,other,action,spellItem(bear('ai2'),'ai2')]);
  expect(zoneTargetCandidates(s,triggerTargetSpec(activated(src)[0]),'ai2').map(c=>c.instanceId)).toEqual([own.instanceId]);
 });
 it.each(SEATS)('%s pays and taps the Resonator, copies its trigger, and draws twice',seat=>{
  const src=card('Strionic Resonator',seat),original=drawTrigger(seat),s=field(seat,src,[original]);
  const action={type:'ACTIVATE_ABILITY',cardId:src.instanceId,abilityId:activated(src)[0].id,targetCardId:original.instanceId};
  expect(validateAiAction(viewFor(s,seat),swapAction(action,seat,'ai')).ok).toBe(true);
  let next=fromView(applyAiAction(viewFor(s,seat),swapAction(action,seat,'ai'),{forceStackTriggers:true}).state,seat);
  expect(next[seat+'Battlefield'][0].tapped).toBe(true); expect(next[seat+'ManaPool'].C).toBe(4);
  expect(next.stack).toHaveLength(2);
  next=resolve(next);
  expect(next.stack).toHaveLength(2); expect(next.stack.at(-1)).toMatchObject({isCopy:true,controller:seat});
  for(const side of SEATS)expect(fromView(viewFor(next,side),side)).toEqual(next);
  next=resolve(resolve(next));
  expect(next[seat+'Hand']).toHaveLength(2); expect(next[seat+'Graveyard']).toEqual([]);
 });
 it('fizzles after the original leaves and cannot copy another seat’s trigger',()=>{
  const src=card('Strionic Resonator','ai2'),original=drawTrigger('ai3'),copy=targetCopy(src,0,original);
  for(const stack of [[copy],[original,copy]]){
   const next=resolve(field('ai2',src,stack));
   expect(next.stack).toHaveLength(stack.length-1);
   expect(next.logHistory.some(l=>/Fizzle.*legal stack target/.test(l))).toBe(true);
  }
 });
 it('Lithoform copies activated abilities and permanent spells, preserving X but never casting again',()=>{
  const src=card('Lithoform Engine','ai2');
  const draw=perm('ai2','draw','Draw artifact','Artifact',{rulesText:'{1}: Draw a card.'});
  const original=abilityItem(draw,activated(draw)[0],'ai2');
  let next=resolve(field('ai2',src,[original,targetCopy(src,0,original)]));
  next=resolve(resolve(next)); expect(next.ai2Hand).toHaveLength(2);
  const spell=spellItem(bear('ai2','bear'),'ai2',{xValue:4,castFrom:'graveyard',exileOnResolve:true});
  next=resolve(field('ai2',src,[spell,targetCopy(src,2,spell)]));
  expect(next.stack.at(-1)).toMatchObject({isCopy:true,xValue:4}); expect(next.stack.at(-1).castFrom).toBeUndefined();
  next=resolve(next);
  expect(next.ai2Battlefield.some(c=>c.isToken&&c.name==='Bear bear')).toBe(true);
  expect(next.stack).toEqual([spell]);
 });
 it('a human keeps or changes targets; the parked choice survives capture and rejects a forged original',async()=>{
  const seat='player',src=card('Strionic Resonator',seat);
  const source=perm(seat,'destroy','Destroy source','Creature — Wizard',{power:'1',toughness:'1',rulesText:'When this creature enters, destroy target creature.'});
  const a=compileAbilities(source).find(a=>a.kind==='triggered');
  const original=triggerItem(source,a,seat,'etb',{targetCardId:'ai_first'});
  let next=resolve(human({...field(seat,src,[original,targetCopy(src,0,original)]),aiBattlefield:[bear('ai','first'),bear('ai','second')]},seat));
  expect(next.pendingResolutionChoice.resumeKey).toBe('stackCopyChoice');
  expect(next.pendingResolutionChoice.labels[0]).toBe('Keep all original targets');
  expect(canRestorePendingRequests(next)).toBe(true);
  const forged=JSON.parse(JSON.stringify(next));forged.pendingResolutionChoice.payload.original.card.ability.effects=[{kind:'draw',amount:99}];
  expect(canRestorePendingRequests(forged)).toBe(false);
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(next,{mode:'capture'}))));
  expect(loaded.warnings).toEqual([]);next=loaded.state;
  const choice=next.pendingResolutionChoice.labels.findIndex(l=>/Bear second/.test(l));expect(choice).toBeGreaterThan(0);
  next=answerResolutionChoice(next,choice,{forceStackTriggers:true});
  expect(next.stack.at(-1).targetCardId).toBe('ai_second');expect(next.stack[0].targetCardId).toBe('ai_first');
  next=resolve(resolve(next));expect(next.aiBattlefield).toEqual([]);
 });
});
