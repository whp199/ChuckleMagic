import {describe,it,expect} from 'vitest';
import fixture from './fixtures/pod-counter-sweeps.json';
import {fourSeatState,SEATS,spellItem,human} from './deckd.fixture';
import {compiledSpellEffects,compileAbilities,toMutations} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {resolveScriptedItem} from '../resolution';
import {toScenario,loadScenario} from '../../services/scenario';
import {chooseZoneTriggerTarget} from '../zoneTargets';
import {answerResolutionChoice} from '../resolutionChoices';
const NAME='Decree of Savagery';
const card=(name,side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,counters:{},...over});
const act=(s,side,action)=>fromView(applyAiAction(viewFor(s,side),swapAction(action,side,'ai')).state,side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const casting=(side,field=[])=>{const c=card(NAME,side);return act(fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Hand']:[c],[side+'ManaPool']:{G:2,C:7},[side+'Battlefield']:field}),side,{type:'CAST_SPELL',cardId:c.instanceId});};
describe('counter sweeps with empty and derived battlefields',()=>{
 it.each(SEATS)('%s pays for Decree and resolves an empty sweep without a fallback',side=>{
  let s=casting(side,[card('Forest',side),card('Sol Ring',side)]);expect(s.stack).toHaveLength(1);expect(s[side+'ManaPool'].C).toBe(0);expect(s[side+'ManaPool'].G).toBe(0);
  s=resolve(s);expect(s.stack).toHaveLength(0);expect(s[side+'Graveyard'].map(c=>c.name)).toEqual([NAME]);expect(s[side+'Battlefield'].every(c=>!c.counters['+1/+1'])).toBe(true);
 });
 it.each(SEATS)('%s puts all four counters on each current creature, including tokens and opponents’ stolen creatures',side=>{
  const other=side==='ai3'?'ai2':'ai3',field=[card('Grizzly Bears',side),card('Grizzly Bears',side,{instanceId:side+'_token',isToken:true}),
   card('Steel Overseer',side,{owner:other}),card('Grizzly Bears',side,{instanceId:side+'_phased',phasedOut:true}),card('Forest',side)];
  let s=casting(side,field);s[other+'Battlefield']=[card('Grizzly Bears',other)];s=resolve(s);
  expect(s[side+'Battlefield'].map(c=>c.counters['+1/+1']||0)).toEqual([4,4,4,0,0]);expect(s[other+'Battlefield'][0].counters).toEqual({});
 });
 it('reads transformed types and passes each placement through counter replacements',()=>{
  const bear=card('Grizzly Bears'),song=card('Song of the Dryads','ai3',{attachedTo:bear.instanceId});
  let s=casting('ai2',[bear,card('Steel Overseer'),card('Hardened Scales')]);s.ai3Battlefield=[song];s=resolve(s);
  expect(s.ai2Battlefield[0].counters).toEqual({});expect(s.ai2Battlefield[1].counters['+1/+1']).toBe(5);expect(s.ai2Battlefield[2].counters).toEqual({});
 });
 it('includes a land while it is a creature and ignores it after animation ends',()=>{
  const land=card('Forest','ai2',{originalTypeLine:'Basic Land — Forest',typeLine:'Basic Land Creature — Forest Elemental',power:'3',toughness:'3'});
  expect(resolve(casting('ai2',[land])).ai2Battlefield[0].counters['+1/+1']).toBe(4);
  const s=casting('ai2',[land]);s.ai2Battlefield=[{...land,typeLine:land.originalTypeLine}];expect(resolve(s).ai2Battlefield[0].counters).toEqual({});
 });
 it('saves an empty sweep on the stack and resolves a spell copy without creating a physical card',async()=>{
  let s=casting('ai2');const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);s=loaded.state;
  const copy={...s.stack[0],instanceId:'copy',card:{...s.stack[0].card,instanceId:'copy_card',isCopy:true}};s.stack.push(copy);
  s=resolve(s);expect(s.ai2Graveyard).toHaveLength(0);expect(s.stack).toHaveLength(1);s=resolve(s);expect(s.ai2Graveyard.map(c=>c.name)).toEqual([NAME]);
 });
 it('an unknown sweep qualifier remains unsupported, while a known empty tribal sweep resolves',()=>{
  const c={...card(NAME),rulesText:'Put four +1/+1 counters on each mysterious creature you control.'};expect(compiledSpellEffects(c)).toEqual([]);
  const good={...card(NAME),rulesText:'Put four +1/+1 counters on each Elf creature you control.'};
  const s=fourSeatState({stack:[spellItem(good,'ai2')]});expect(resolve(s).ai2Graveyard.map(c=>c.name)).toEqual([NAME]);
 });
 it('tribal sweeps recognize changeling, and unknown qualifiers cannot create a fake successful mutation',()=>{
  const source={...card('Steel Overseer'),rulesText:'{T}: Put a +1/+1 counter on each Elf creature you control.'},ability=compileAbilities(source)[0];
  const changeling=card('Grizzly Bears','ai2',{rulesText:'Changeling',keywords:['Changeling']});
  const s=fourSeatState({ai2Battlefield:[source,changeling]});expect(toMutations(ability,{state:s,sourceCard:source,controller:'ai2'})).toMatchObject([{type:'ADD_COUNTER',cardId:changeling.instanceId}]);
  expect(toMutations({effects:[{kind:'counter',amount:1,counterType:'+1/+1',target:'each mysterious creature you control'}]},{state:s,sourceCard:source,controller:'ai2'})).toEqual([]);
 });
 it.each(SEATS)('%s announces a beneficial cycling target before priority, then resolves counters before drawing',side=>{
  const c=card(NAME,side),other=side==='ai3'?'ai2':'ai3';let s=fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Hand']:[c],
   [side+'Battlefield']:[card('Grizzly Bears',side)],[other+'Battlefield']:[card('Steel Overseer',other)],[side+'ManaPool']:{G:2,C:4},[side+'Library']:[card('Forest',side)]});
  s=act(s,side,{type:'CYCLE_CARD',cardId:c.instanceId});expect(s.stack).toHaveLength(2);expect(s.stack.at(-1)).toMatchObject({zoneTargetAnnounced:true,targetCardId:side+'_Grizzly Bears'});
  expect(s[side+'ManaPool'].C).toBe(0);s=resolve(s);expect(s[side+'Battlefield'][0].counters['+1/+1']).toBe(4);expect(s[side+'Hand']).toHaveLength(0);
  s=resolve(s);expect(s[side+'Hand'].map(c=>c.name)).toEqual(['Forest']);expect(s[other+'Battlefield'][0].counters).toEqual({});
 });
 it.each([true,false])('the human chooses a target before responding, then can %s the saved optional counter placement',async accept=>{
  const c=card(NAME),target=card('Grizzly Bears');let s=human(fourSeatState({activePlayer:'ai2',priorityPlayer:'ai2',ai2Hand:[c],ai2Battlefield:[target],ai2ManaPool:{G:2,C:4},ai2Library:[card('Forest')]}),'ai2');
  s=act(s,'ai2',{type:'CYCLE_CARD',cardId:c.instanceId});expect(s.pendingZoneTarget?.controller).toBe('ai2');expect(s.ai2Battlefield[0].counters).toEqual({});
  s=chooseZoneTriggerTarget(s,target.instanceId);s=resolve(s);expect(s.pendingResolutionChoice?.resumeKey).toBe('cycleCounters');expect(s.stack).toHaveLength(2);
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);s=answerResolutionChoice(loaded.state,accept?0:1);
  expect(s.ai2Battlefield[0].counters['+1/+1']||0).toBe(accept?4:0);expect(s.stack).toHaveLength(1);s=resolve(s);expect(s.ai2Hand.map(c=>c.name)).toEqual(['Forest']);
 });
 it('an illegal cycling target fizzles only the triggered counters; cycling still draws',()=>{
  const c=card(NAME);let s=fourSeatState({activePlayer:'ai2',priorityPlayer:'ai2',ai2Hand:[c],ai2Battlefield:[card('Grizzly Bears')],ai2ManaPool:{G:2,C:4},ai2Library:[card('Forest')]});
  s=act(s,'ai2',{type:'CYCLE_CARD',cardId:c.instanceId});s.ai2Battlefield=[];s=resolve(s);expect(s.stack).toHaveLength(1);s=resolve(s);expect(s.ai2Hand).toHaveLength(1);
 });
});
