import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-counter-targets.json';
import {fourSeatState,SEATS,human} from './deckd.fixture';
import {applyMutations,enterBattlefield} from '../mutations';
import {compileAbilities,activatableAbilities} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {resolveScriptedItem} from '../resolution';
import {chooseZoneTriggerTarget,zoneTargetCandidates,announcedTriggerSpec} from '../zoneTargets';
import {computeStatics} from '../statics';
import {getManaProduction} from '../../services/rules';
import {turnOrdinal} from '../phases';
import {toScenario,loadScenario} from '../../services/scenario';
const RISH='Rishkar, Peema Renegade',ORAN='Oran-Rief, the Vastwood';
const card=(name,side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,counters:{},...over});
const act=(s,side,action)=>fromView(applyAiAction(viewFor(s,side),swapAction(action,side,'ai')).state,side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const count=c=>c?.counters?.['+1/+1']||0;
describe('Rishkar’s distinct targets and counter-based mana grant',()=>{
 it.each(SEATS)('%s announces two friendly creatures, places counters on resolution, then taps a recipient for green',side=>{
  let s=enterBattlefield(fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Battlefield']:[card('Grizzly Bears',side)],ai3Life:40}),card(RISH,side),side);
  expect(s.stack).toHaveLength(1);expect(s.stack[0].targetCardIds).toHaveLength(2);expect(s.stack[0].fixedTargetRefs).toHaveLength(2);expect(s[side+'Battlefield'].map(count)).toEqual([0,0]);
  s=resolve(s);expect(s[side+'Battlefield'].map(count)).toEqual([1,1]);const bear=s[side+'Battlefield'][0];
  expect(getManaProduction(bear,{staticsMap:computeStatics(s)}).options[0].bundle.G).toBe(1);s=act(s,side,{type:'TAP_CARD',cardId:bear.instanceId,addMana:'G'});expect(s[side+'ManaPool'].G).toBe(1);expect(s[side+'Battlefield'][0].tapped).toBe(true);
 });
 it.each([0,1,2])('the human can choose %s distinct targets, including another player’s creature',async n=>{
  let s=enterBattlefield(human(fourSeatState({ai3Battlefield:[card('Grizzly Bears','ai3')]}),'ai2'),card(RISH), 'ai2');
  expect(s.pendingZoneTarget.controller).toBe('ai2');const req=s.stack.at(-1),spec=announcedTriggerSpec(req);expect(spec).toMatchObject({min:0,max:2});
  const ids=[s.ai2Battlefield[0].instanceId,s.ai3Battlefield[0].instanceId].slice(0,n);s=chooseZoneTriggerTarget(s,ids);
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);s=resolve(loaded.state);
  expect([count(s.ai2Battlefield[0]),count(s.ai3Battlefield[0])]).toEqual(n===0?[0,0]:n===1?[1,0]:[1,1]);
 });
 it('cannot select the same creature twice or a third target',()=>{
  let s=enterBattlefield(human(fourSeatState({ai3Battlefield:[card('Grizzly Bears','ai3'),card('Steel Overseer','ai3')]}),'ai2'),card(RISH),'ai2');
  const ids=zoneTargetCandidates(s,announcedTriggerSpec(s.stack.at(-1)),'ai2').map(c=>c.instanceId);
  for(const selected of [[ids[0],ids[0]],ids])expect(chooseZoneTriggerTarget(s,selected)).toEqual(s);
 });
 it('resolves the surviving target when another leaves and returns as a new object',()=>{
  let s=enterBattlefield(fourSeatState({ai2Battlefield:[card('Grizzly Bears')]}),card(RISH),'ai2');const bear=s.ai2Battlefield[0];
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:bear.instanceId,to:'hand'},{type:'MOVE_CARD',cardId:bear.instanceId,to:'battlefield',controller:'ai2'}],'ai2');s=resolve(s);
  expect(count(s.ai2Battlefield.find(c=>c.name==='Grizzly Bears'))).toBe(0);expect(count(s.ai2Battlefield.find(c=>c.name===RISH))).toBe(1);
 });
 it('removing Rishkar before resolution keeps the other target’s counters but removes the mana grant',()=>{
  let s=enterBattlefield(fourSeatState({ai2Battlefield:[card('Grizzly Bears')]}),card(RISH),'ai2');
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_'+RISH,to:'hand'}],'ai2');s=resolve(s);expect(count(s.ai2Battlefield[0])).toBe(1);expect(getManaProduction(s.ai2Battlefield[0],{staticsMap:computeStatics(s)})).toBeNull();
 });
});
describe('Oran-Rief’s current color and entry-turn sweep',()=>{
 const activate=s=>act(s,s.activePlayer,{type:'ACTIVATE_ABILITY',cardId:s.activePlayer+'_'+ORAN,abilityId:activatableAbilities(s[s.activePlayer+'Battlefield'].find(c=>c.name===ORAN))[0].id});
 it.each(SEATS)('%s affects green creatures that entered this turn across every seat',side=>{
  const other=side==='ai3'?'ai2':'ai3';let s=fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Battlefield']:[card(ORAN,side),card('Grizzly Bears',side,{instanceId:side+'_old'})]});
  s=enterBattlefield(s,card('Grizzly Bears',side),side);s=enterBattlefield(s,card('Grizzly Bears',other),other);
  s=enterBattlefield(s,card('Grizzly Bears',other,{instanceId:other+'_nongreen',colors:['R']}),other);s=activate(s);expect(s[side+'Battlefield'][0].tapped).toBe(true);s=resolve(s);
  expect(s[side+'Battlefield'].map(count)).toEqual([0,0,1]);expect(s[other+'Battlefield'].map(count)).toEqual([1,0]);
 });
 it('counts later entries and resolution-time colors, including tokens; skips phased-out creatures',()=>{
  let s=fourSeatState({ai2Battlefield:[card(ORAN)]});s=activate(s);s=enterBattlefield(s,card('Grizzly Bears','ai3',{tempColors:['R']}),'ai3');
  s=applyMutations(s,[{type:'CREATE_TOKEN',controller:'ai2',amount:1,name:'Green Creature',power:1,toughness:1,subtype:'Elf',colors:['G']}],'ai2');
  s=enterBattlefield(s,card('Grizzly Bears','ai3',{instanceId:'ai3_phased'}),'ai3');s.ai3Battlefield[1].phasedOut=true;s.ai3Battlefield[0].tempColors=['R'];s=resolve(s);
  expect(count(s.ai2Battlefield.find(c=>c.isToken))).toBe(1);expect(s.ai3Battlefield.map(count)).toEqual([0,0]);
 });
 it('control changes preserve entry history; a later turn excludes earlier arrivals',()=>{
  let s=fourSeatState({ai2Battlefield:[card(ORAN)]});s=enterBattlefield(s,card('Grizzly Bears','ai3'),'ai3');const entered=s.ai3Battlefield[0].enteredTurn;
  s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'ai3_Grizzly Bears',controller:'ai2'}],'ai2');expect(s.ai2Battlefield[1].enteredTurn).toBe(entered);
  s={...s,turnNumber:s.turnNumber+1};expect(turnOrdinal(s)).not.toBe(entered);s=resolve(activate(s));expect(count(s.ai2Battlefield[1])).toBe(0);
 });
 it('entry stamps and the pending sweep survive capture and seat mirroring',async()=>{
  let s=fourSeatState({ai2Battlefield:[card(ORAN)]});s=enterBattlefield(s,card('Grizzly Bears'),'ai2');s=activate(s);
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);
  for(const side of SEATS)expect(fromView(viewFor(loaded.state,side),side)).toEqual(loaded.state);
  expect(count(resolve(loaded.state).ai2Battlefield[1])).toBe(1);
 });
 it('does not accept unknown entry restrictions',()=>{
  const c={...card(ORAN),rulesText:'{T}: Put a +1/+1 counter on each green creature that entered last summer.'};expect(compileAbilities(c)[0].effects.some(e=>e.kind==='unparsed')).toBe(true);
 });
});
