import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-storm.json';
import {compiledSpellEffects,compiledSpellTargetSpec} from '../abilities';
import {pushSpellToStack} from '../events';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice} from '../resolutionChoices';
import {stackCopy} from '../stackCopies';
import {copyTargetSlots} from '../copyTargets';
import {zoneTargetCandidates} from '../zoneTargets';
import {viewFor,fromView} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {fourSeatState,human,basic,bear,spellItem,perm} from './deckd.fixture';
const card=(name,owner='ai2')=>({...fixture.cards.find(c=>c.name===name),owner,instanceId:owner+'_'+name});
const setup=(count=2,seat='ai2')=>{
 const s=fourSeatState({activePlayer:seat,priorityPlayer:seat,entryOrdinal:10,spellsCastThisTurn:{player:{all:count},ai:{all:0},ai2:{all:0},ai3:{all:0}}});
 for(const side of s.turnOrder)s[side+'Library']=Array.from({length:20},(_,i)=>basic(side,'land'+i,'Forest','G'));return s;
};
const cast=(s,name='Brain Freeze',seat='ai2',target='ai3')=>pushSpellToStack(s,{...spellItem(card(name,seat),seat),targetCardId:target}).state;
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{forceStackTriggers:true});expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const counter=(s,id)=>applyMutations(s,[{type:'COUNTER_STACK_ITEM',stackItemId:id}],'ai2');
const answer=(s,label)=>{const index=s.pendingResolutionChoice.labels.findIndex(l=>l===label);expect(index).toBeGreaterThanOrEqual(0);return answerResolutionChoice(s,index);};

describe('Storm and announced damage spell targets',()=>{
 for(const name of ['Flusterstorm','Grapeshot','Brain Freeze'])it(name+' separates its spell effect from its cast trigger',()=>{
  expect(compiledSpellEffects(card(name))).toHaveLength(1);expect(compiledSpellTargetSpec(card(name))).toBeTruthy();
 });
 for(const seat of ['player','ai','ai2','ai3'])it(seat+' gets the fixed prior-spell count and copies without casting them',()=>{
  let s=cast(setup(2,seat),'Brain Freeze',seat);expect(s.stack).toHaveLength(2);expect(s.stack[1].card.copyInstruction).toMatchObject({kind:'storm',count:2});
  const counts=structuredClone(s.spellsCastThisTurn);s=resolve(s);expect(s.stack).toHaveLength(3);expect(s.stack.filter(i=>i.isCopy)).toHaveLength(2);expect(s.spellsCastThisTurn).toEqual(counts);
  for(const viewer of s.turnOrder)expect(fromView(viewFor(s,viewer),viewer)).toEqual(s);
  let cards=0;while(s.stack.length)s=resolve(s);for(const side of s.turnOrder)cards+=s[side+'Graveyard'].filter(c=>c.name==='Forest').length;
  expect(cards).toBe(9);expect(s[seat+'Graveyard'].filter(c=>c.name==='Brain Freeze')).toHaveLength(1);
 });
 it('counts cast creature spells and countered spells from every seat, but not later responses',()=>{
  let s=setup(0);for(const side of ['player','ai','ai3']){s=pushSpellToStack(s,spellItem(bear(side),side)).state;s=counter(s,s.stack.at(-1).instanceId);}
  s=cast(s);const storm=s.stack.at(-1);expect(storm.card.copyInstruction.count).toBe(3);
  s=pushSpellToStack(s,spellItem(bear('ai','response'),'ai')).state;s=counter(s,s.stack.at(-1).instanceId);s=resolve(s);expect(s.stack.filter(i=>i.isCopy)).toHaveLength(3);
 });
 it('countering the original leaves Storm able to copy its last known spell',()=>{
  let s=cast(setup());s=counter(s,s.stack[0].instanceId);expect(s.stack).toHaveLength(1);s=resolve(s);expect(s.stack).toHaveLength(2);expect(s.stack.every(i=>i.isCopy&&!i.countered)).toBe(true);
 });
 it('countering Storm leaves the original spell but creates no copies',()=>{
  let s=cast(setup());s=counter(s,s.stack.at(-1).instanceId);expect(s.stack).toHaveLength(1);s=resolve(s);expect(s.ai3Graveyard).toHaveLength(3);expect(s.stack).toEqual([]);
 });
 it('Storm still triggers with no prior spells, then makes no copies',()=>{
  let s=cast(setup(0));expect(s.stack).toHaveLength(2);expect(s.stack.at(-1).card.copyInstruction.count).toBe(0);s=resolve(s);expect(s.stack).toHaveLength(1);
 });
 it('a copy placed on the stack causes neither a cast nor another Storm trigger',()=>{
  const original=spellItem(card('Brain Freeze'),'ai2'),s=pushSpellToStack(setup(3),stackCopy(original,'ai3','copy')).state;
  expect(s.stack).toHaveLength(1);expect(s.spellsCastThisTurn.player.all).toBe(3);expect(s.spellsCastThisTurn.ai3.all).toBe(0);
 });
 it('a human chooses different copy targets and restores the second choice without replaying the first',async()=>{
  let s=resolve(cast(human(setup(2,'player'),'player'),'Brain Freeze','player','ai'));
  expect(s.pendingResolutionChoice.choiceNote).toMatch(/Storm: 2 copies remaining/);s=answer(s,'Target AI2 (AI2)');
  expect(s.stack.filter(i=>i.isCopy)).toHaveLength(1);expect(canRestorePendingRequests(s)).toBe(true);
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);s=loaded.state;
  s=answer(s,'Target AI3 (AI3)');expect(s.stack.map(i=>i.targetCardId)).toEqual(['ai','ai2','ai3']);
  while(s.stack.length)s=resolve(s);for(const side of ['ai','ai2','ai3'])expect(s[side+'Graveyard']).toHaveLength(3);
 });
 it('Grapeshot preserves its announced player target instead of opening a new choice at resolution',()=>{
  let s=cast(human(setup(0,'player'),'player'),'Grapeshot','player','ai3');s=resolve(resolve(s));expect(s.ai3Life).toBe(39);expect(s.aiLife).toBe(40);
 });
 it('Grapeshot and its copy remember a creature object and fizzle if it leaves and returns',()=>{
  let state=setup(1);const target=bear('ai3','target',{enteredAt:1});state.ai3Battlefield=[target];let s=cast(state,'Grapeshot','ai2',target.instanceId);
  expect(copyTargetSlots(s.stack[0])[0].spec.zone).toBe('damageTargets');s=resolve(s);
  s.stack=s.stack.map(i=>({...i,targetCardId:target.instanceId,targetEnteredAt:1}));
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:target.instanceId,to:'hand'},{type:'MOVE_CARD',cardId:target.instanceId,to:'battlefield',controller:'ai3'}],'ai3');
  while(s.stack.length)s=resolve(s);expect(s.ai3Battlefield[0].damageMarked||0).toBe(0);expect(s.logHistory.filter(l=>l.includes('no legal damage target'))).toHaveLength(2);
 });
 it('Flusterstorm cannot target a creature spell or a triggered ability',()=>{
  const s=setup(),spell=card('Flusterstorm');s.stack=[spellItem(bear('ai3'),'ai3'),{instanceId:'trigger',controller:'ai3',card:{isTrigger:true,typeLine:'Triggered Ability'}},
   spellItem(perm('ai3','instant','Target Instant','Instant',{manaCost:'{U}',rulesText:'Draw a card.'}),'ai3')];
  expect(zoneTargetCandidates(s,compiledSpellTargetSpec(spell),'ai2').map(c=>c.name)).toEqual(['Target Instant']);
 });
 it('Flusterstorm and its copies ask for the one-mana tax independently',()=>{
  let s=setup(2),target=spellItem(perm('ai3','instant','Target Instant','Instant',{manaCost:'{U}',rulesText:'Draw a card.'}),'ai3');s.stack=[target];s.ai3ManaPool={C:2};
  s=cast(s,'Flusterstorm','ai2',target.instanceId);s=resolve(s);s.stack=s.stack.map(i=>i.card.name==='Flusterstorm'?{...i,targetCardId:target.instanceId}:i);
  s=resolve(s);expect(s.ai3ManaPool.C||0).toBe(1);s=resolve(s);expect(s.ai3ManaPool.C||0).toBe(0);s=resolve(s);expect(s.stack).toEqual([]);expect(s.ai3Hand).toEqual([]);
 });
});
