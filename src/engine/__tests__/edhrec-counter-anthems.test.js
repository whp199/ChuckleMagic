import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-counter-anthems.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {applyMutations,completeAsEntersChoice,seedEnterCounters} from '../mutations';
import {effectiveStats,staticClauseServed} from '../statics';
import {viewFor,fromView} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
const name='Banner of Kinship';
const card=(n,side='ai2',extra={})=>({...fixture.cards.find(c=>c.name===n),instanceId:side+'_'+n,owner:side,counters:{},tapped:false,summoningSickness:false,...extra});
const setup=(side='ai2')=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Hand']:[card(name,side)],[side+'Battlefield']:[card('Elvish Mystic',side),card('Grizzly Bears',side),card('Mirror Entity',side)],ai3Battlefield:[card('Elvish Mystic','ai3')]});
const enter=s=>applyMutations({...s,seats:{...s.seats,[s.activePlayer]:{...s.seats[s.activePlayer],kind:'human'}}},[{type:'MOVE_CARD',cardId:s.activePlayer+'_'+name,to:'battlefield',controller:s.activePlayer}],s.activePlayer);
const banner=(s,side=s.activePlayer)=>s[side+'Battlefield'].find(c=>c.name===name);
const stats=(s,n='Elvish Mystic',side=s.activePlayer)=>effectiveStats(s,s[side+'Battlefield'].find(c=>c.name===n));
describe('chosen-type entry counters and source-counter anthems',()=>{
 it.each(SEATS)('%s chooses a type before counting, including changeling, then applies the scaled anthem',side=>{
  const s0=setup(side);if(side==='ai3')s0.ai3Battlefield=[card('Elvish Mystic',side),card('Grizzly Bears',side),card('Mirror Entity',side)];
  let s=enter(s0);expect(s.pendingAsEntersChoice.kind).toBe('creatureType');s=completeAsEntersChoice(s,'Elf');
  expect(banner(s).counters.fellowship).toBe(2);expect(stats(s).power).toBe(3);expect(stats(s,'Mirror Entity').power).toBe(3);expect(stats(s,'Grizzly Bears').power).toBe(2);
  if(side!=='ai3')expect(stats(s,'Elvish Mystic','ai3').power).toBe(1);
 });
 it('the AI chooses its type before counters and leaves no unfinished choice',()=>{
  const s=setup();const done=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_'+name,to:'battlefield',controller:'ai2'}],'ai2');
  expect(done.pendingAsEntersChoice).toBeFalsy();expect(banner(done).chosenType).toBe('Elf');expect(banner(done).counters.fellowship).toBe(2);
 });
 it('does not invent a counter for an empty chosen tribe and doubles the actual entry count',()=>{
  expect(seedEnterCounters(card(name)).counters).toEqual({});let s=completeAsEntersChoice(enter(setup()),'Dragon');expect(banner(s).counters.fellowship).toBe(1); // changeling
  const none={...setup(),ai2Battlefield:[]};s=completeAsEntersChoice(enter(none),'Elf');expect(banner(s).counters.fellowship).toBe(0);
  const doubled=setup();doubled.ai2Battlefield.push(card('Doubling Season'));s=completeAsEntersChoice(enter(doubled),'Elf');expect(banner(s).counters.fellowship).toBe(4);expect(stats(s).power).toBe(5);
 });
 it('scales continuously from current fellowship counters, not the number of matching creatures still present',()=>{
  let s=completeAsEntersChoice(enter(setup()),'Elf');s=applyMutations(s,[{type:'ADD_COUNTER',cardId:banner(s).instanceId,counterType:'fellowship',amount:2}],'ai2');expect(stats(s).power).toBe(5);
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_Mirror Entity',to:'exile'}],'ai2');expect(stats(s).power).toBe(5);
  s=applyMutations(s,[{type:'REMOVE_COUNTER',cardId:banner(s).instanceId,counterType:'fellowship',amount:3}],'ai2');expect(stats(s).power).toBe(2);
 });
 it('ignores phased and noncreature objects during entry, and switches the buff with current control or source ability loss',()=>{
  const initial=setup();initial.ai2Battlefield[2].phasedOut=true;initial.ai2Battlefield.push(card('Elvish Mystic','ai2',{instanceId:'kindred',typeLine:'Kindred Enchantment — Elf'}));
  let s=completeAsEntersChoice(enter(initial),'Elf');expect(banner(s).counters.fellowship).toBe(1);
  s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:banner(s).instanceId,controller:'ai3'}],'ai3');expect(stats(s).power).toBe(1);expect(stats(s,'Elvish Mystic','ai3').power).toBe(2);
  s.aiBattlefield=[card('Song of the Dryads','ai',{attachedTo:'ai2_'+name})];expect(stats(s,'Elvish Mystic','ai3').power).toBe(1);
 });
 it('preserves the ordinary +1/+1-counter lord and does not read unrelated counter types',()=>{
  const s=setup();s.ai2Battlefield.push(card('Joraga Warcaller','ai2',{counters:{'+1/+1':3,fellowship:8}}));expect(stats(s).power).toBe(4);expect(stats(s,'Grizzly Bears').power).toBe(2);
  expect(staticClauseServed(card(name),card(name).rulesText.split('\n')[1])).toBe(true);
 });
 it('captures the type choice before entry counters and preserves the final anthem in every view',async()=>{
  let s=setup('player');s.seats.player.kind='human';s=enter(s);expect(canRestorePendingRequests(s)).toBe(true);
  const restored=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(restored.warnings).toEqual([]);s=completeAsEntersChoice(restored.state,'Bear');expect(banner(s).counters.fellowship).toBe(2);expect(stats(s,'Grizzly Bears').power).toBe(4);
  for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);
 });
});
