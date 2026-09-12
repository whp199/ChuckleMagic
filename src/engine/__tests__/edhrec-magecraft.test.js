import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-magecraft.json';
import {fourSeatState,SEATS,bear,perm,spellItem,human} from './deckd.fixture';
import {pushSpellToStack} from '../events';
import {applyMutations,enterBattlefield} from '../mutations';
import {applyAiAction} from '../aiExecutor';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice} from '../resolutionChoices';
import {effectiveStats} from '../statics';
import {stackCopy} from '../stackCopies';
import {progressPhase} from '../../services/gameEngine';
import {viewFor,fromView,swapAction} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
const card=(name,side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,enteredAt:1,counters:{},...over});
const v=side=>card('Veyran, Voice of Duality',side),artist=side=>card('Storm-Kiln Artist',side),mage=side=>card('Archmage Emeritus',side);
const setup=(side='ai2',field=[v(side),artist(side),mage(side)])=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Battlefield']:field,
 ...Object.fromEntries(SEATS.map(s=>[s+'Library',Array.from({length:30},(_,i)=>card('Forest',s,{instanceId:s+'_land'+i}))]))});
const cast=(s,name='Explore',side='ai2',over={})=>pushSpellToStack(s,{...spellItem(card(name,side),side),...over}).state;
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{forceStackTriggers:true});expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const drainTriggers=s=>{for(let i=0;(s.stack.at(-1)?.isTrigger||s.stack.at(-1)?.card.isTrigger)&&i<30;i++)s=resolve(s);return s;};
const power=(s,side='ai2',name='Veyran, Voice of Duality')=>effectiveStats(s,s[side+'Battlefield'].find(c=>c.name===name)).power;
const tokens=(s,side='ai2')=>s[side+'Battlefield'].filter(c=>c.isToken);
const mutate=(s,mut,side='ai2')=>applyMutations(s,mut,side,{forceStackTriggers:true});
const copy=(s,id,side='ai2')=>mutate(s,[{type:'COPY_SPELL',stackItemId:id,controller:side}],side);
const answer=(s,label)=>{const i=s.pendingResolutionChoice.labels.indexOf(label);expect(i).toBeGreaterThanOrEqual(0);return answerResolutionChoice(s,i);};

describe('magecraft and spell-copy events',()=>{
 it.each(SEATS)('%s actually casts a spell, pays mana, and receives two triggers per magecraft permanent',side=>{
  const c=card('Explore',side),s={...setup(side),[side+'Hand']:[c],[side+'ManaPool']:{G:2}};
  const action=swapAction({type:'CAST_SPELL',cardId:c.instanceId},side,'ai');
  const pending=fromView(applyAiAction(viewFor(s,side),action).state,side);
  expect(pending.stack).toHaveLength(7);expect(pending[side+'ManaPool'].G).toBe(0);expect(power(pending,side)).toBe(2);
  const done=drainTriggers(pending);expect(done.stack).toHaveLength(1);expect(tokens(done,side)).toHaveLength(2);expect(done[side+'Hand']).toHaveLength(2);expect(power(done,side)).toBe(4);
  expect(resolve(done)[side+'Hand']).toHaveLength(3);
 });
 it.each(SEATS)('%s copying an opponent’s spell triggers only the copier’s magecraft without increasing cast counts',side=>{
  const other=SEATS.find(s=>s!==side),s=setup(side),original=spellItem(card('Explore',other),other);s.stack=[original];s[other+'Battlefield']=[mage(other)];
  const count=structuredClone(s.spellsCastThisTurn),pending=copy(s,original.instanceId,side);
  expect(pending.stack).toHaveLength(8);expect(pending.spellsCastThisTurn).toEqual(count);expect(pending.stack.filter(i=>i.isTrigger).every(i=>i.controller===side)).toBe(true);
  const done=drainTriggers(pending);expect(tokens(done,side)).toHaveLength(2);expect(power(done,side)).toBe(4);expect(done[other+'Hand']).toHaveLength(0);
 });
 it('copies trigger magecraft but not prowess or other cast-only triggers; artifact and creature spells do not trigger magecraft',()=>{
  const p=card('Harmonic Prodigy'),s=setup('ai2',[mage('ai2'),p]);
  expect(cast(s,'Sol Ring').stack).toHaveLength(2);expect(pushSpellToStack(s,spellItem(bear('ai2'),'ai2')).state.stack).toHaveLength(1);
  const original=spellItem(card('Explore'),'ai2'),done=pushSpellToStack(s,stackCopy(original,'ai2','copy')).state;
  expect(done.stack).toHaveLength(3);expect(done.stack.filter(i=>i.isTrigger).every(i=>i.card.originalCard.name==='Archmage Emeritus')).toBe(true);
  expect(power(drainTriggers(done),'ai2','Harmonic Prodigy')).toBe(1);
 });
 it('Veyran doubles prowess for instants and sorceries, and Prodigy adds only one more Veyran trigger',()=>{
  const s=setup('ai2',[v('ai2'),card('Harmonic Prodigy')]),pending=cast(s);expect(pending.stack).toHaveLength(6);
  const done=drainTriggers(pending);expect(power(done)).toBe(5);expect(power(done,'ai2','Harmonic Prodigy')).toBe(3);
  const artifact=cast(s,'Sol Ring');expect(artifact.stack).toHaveLength(2);expect(power(drainTriggers(artifact),'ai2','Harmonic Prodigy')).toBe(2);
 });
 it('multiple Veyrans add one extra trigger each, while phased or silenced sources contribute none',()=>{
  const a=v('ai2'),b={...a,instanceId:'second',name:'Copy of Veyran'},s=setup('ai2',[a,b,mage('ai2')]);expect(cast(s).stack).toHaveLength(10);
  const song=perm('ai2','song','Song of the Dryads','Enchantment — Aura',{attachedTo:a.instanceId,rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.'});
  for(const field of [[{...a,phasedOut:true},mage('ai2')],[a,mage('ai2'),song]])expect(cast(setup('ai2',field)).stack).toHaveLength(2);
 });
 it('additional triggers survive source removal and capture, while a blinked source cannot receive an old pump',async()=>{
  let s=cast(setup());s=mutate(s,[{type:'MOVE_CARD',cardId:v('ai2').instanceId,to:'hand'}]);
  const saved=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(saved.warnings).toEqual([]);
  for(const side of SEATS)expect(fromView(viewFor(saved.state,side),side).stack).toEqual(saved.state.stack);
  const done=drainTriggers(saved.state);expect(tokens(done)).toHaveLength(2);expect(done.ai2Hand.filter(c=>c.name==='Forest')).toHaveLength(2);
  const pending=cast(setup('ai2',[v('ai2')])),blinked={...pending,ai2Battlefield:[{...v('ai2'),enteredAt:2}]};expect(power(drainTriggers(blinked))).toBe(2);
 });
 it('Veyran does not double entry triggers, a spell’s Storm trigger, or copied abilities',()=>{
  const s=setup('ai2',[v('ai2')]);expect(enterBattlefield(s,card('Elvish Visionary'),'ai2',{forceStackTriggers:true}).stack).toHaveLength(1);
  const pending=cast(s,'Grapeshot','ai2',{targetCardId:'ai3'});expect(pending.stack.filter(i=>i.card.copyInstruction?.kind==='storm')).toHaveLength(1);
  const ability={instanceId:'ability',controller:'ai2',isTrigger:true,card:{...card('Explore'),isTrigger:true,typeLine:'Triggered Ability'}};
  expect(pushSpellToStack(s,stackCopy(ability,'ai2','abilitycopy')).state.stack).toHaveLength(1);
 });
 it('each Storm copy raises magecraft, puts all triggers above all copies, and never adds more Storm triggers',()=>{
  let s=setup();s.spellsCastThisTurn={player:{all:2},ai:{all:0},ai2:{all:0},ai3:{all:0}};
  s=drainTriggers(cast(s,'Brain Freeze','ai2',{targetCardId:'ai3'}));
  // drainTriggers resolves both initial magecraft and Storm, then the new magecraft.
  expect(s.stack).toHaveLength(3);expect(s.stack.filter(i=>i.isCopy)).toHaveLength(2);expect(tokens(s)).toHaveLength(6);expect(s.ai2Hand).toHaveLength(6);expect(power(s)).toBe(8);expect(s.spellsCastThisTurn.ai2.all).toBe(1);
 });
 it('a saved human Storm choice does not replay the first copy’s magecraft, and all copies remain below the triggers',async()=>{
  let s=human(setup('player',[mage('player')]),'player');s.spellsCastThisTurn={player:{all:2},ai:{all:0},ai2:{all:0},ai3:{all:0}};
  s=resolve(cast(s,'Brain Freeze','player',{targetCardId:'ai'}));expect(s.playerHand).toHaveLength(1);s=resolve(s);s=answer(s,'Keep all original targets');
  expect(s.pendingResolutionChoice).toBeTruthy();expect(s.stack.filter(i=>i.triggerContext?.eventType==='spellCopied')).toHaveLength(1);
  const saved=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(saved.warnings).toEqual([]);s=answer(saved.state,'Target AI3 (AI3)');
  expect(s.stack.map(i=>!!i.isTrigger)).toEqual([false,false,false,true,true]);
  expect(s.pendingResolutionChoice?.resumeKey).toBe('triggerOrder');
  const ordering=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(ordering.warnings).toEqual([]);s=ordering.state;
  s=answerResolutionChoice(s,[s.pendingResolutionChoice.cards[0].instanceId]);expect(s.pendingResolutionChoice).toBeFalsy();s=drainTriggers(s);expect(s.playerHand).toHaveLength(3);
 });
 it('countering one magecraft trigger removes exactly its effect, and pumps expire at cleanup',()=>{
  let s=cast(setup('ai2',[v('ai2')]));s=mutate(s,[{type:'COUNTER_STACK_ITEM',stackItemId:s.stack.at(-1).instanceId}]);s=drainTriggers(s);expect(power(s)).toBe(3);
  expect(power(progressPhase({...resolve(s),currentPhase:'end'}))).toBe(2);
 });
 it('token replacement applies independently to each Artist trigger, and two copy mutations keep every trigger above the copies',()=>{
  const s=setup('ai2',[v('ai2'),artist('ai2'),card('Doubling Season')]),original=spellItem(card('Explore'),'ai2');s.stack=[original];
  const pending=mutate(s,[{type:'COPY_SPELL',stackItemId:original.instanceId},{type:'COPY_SPELL',stackItemId:original.instanceId}]);
  expect(pending.stack.slice(0,3).every(i=>!i.isTrigger)).toBe(true);expect(pending.stack.slice(3).every(i=>i.isTrigger)).toBe(true);
  expect(tokens(drainTriggers(pending))).toHaveLength(8);
 });
 it('copying a permanent spell creates no magecraft; casting a copy from exile still counts as a cast',()=>{
  const s=setup(),original=spellItem(card('Sol Ring'),'ai3');s.stack=[original];expect(copy(s,original.instanceId).stack).toHaveLength(2);
  const spell=stackCopy(spellItem(card('Explore'),'ai2'),'ai2','castcopy');
  const done=pushSpellToStack(setup(),{...spell,castFrom:'exile'}).state;expect(done.spellsCastThisTurn.ai2.all).toBe(1);expect(done.stack.filter(i=>i.isTrigger)).toHaveLength(6);expect(done.stack.some(i=>i.triggerContext?.eventType==='spellCopied')).toBe(false);
 });
});
