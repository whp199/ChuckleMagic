// EDHREC cluster 108 — the counters family: The Earth Crystal's distribution
// decided by the target count, Midnight Clock's twelfth hour, Innkeeper's
// Talent's ward for countered permanents and its putter-keyed doubling at
// level 3, and Terrasymbiosis's once-a-turn draw for counters you put.
import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-counters.json';
import {fourSeatState,SEATS,human} from './deckd.fixture';
import {compileAbilities,triggerTargetSpec,distributeCountersShape} from '../abilities';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {aiSingleTargetFor} from '../sequencedTargets';
import {computeStatics} from '../statics';
import {wardCost} from '../targeting';
import {matchTriggeredAbilities} from '../abilityTriggers';
import {playerCountersOf} from '../playerCounters';

const ctx={forceStackTriggers:true};
const card=(name,side='player',extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name.replace(/\W+/g,'_'),owner:side,
 enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const bear=(side,id='bear',extra={})=>card('Grizzly Bears',side,{instanceId:side+'_'+id,...extra});
const elf=(side,id='elf',extra={})=>card('Llanowar Elves',side,{instanceId:side+'_'+id,...extra});
const abilityItem=(source,ability,controller,extra={})=>({instanceId:'stack_'+source.instanceId,card:{name:source.name+' Ability',typeLine:'Activated Ability',manaCost:'',cmc:0,
  rulesText:ability.effectText||ability.raw,instanceId:source.instanceId+'_ability',isAbility:true,originalCard:source,ability},
  controller,targetCardId:null,countered:false,isAbility:true,...extra});
const counters=(s,side,id)=>s[side+'Battlefield'].find(c=>c.instanceId===id)?.counters||{};
const top=s=>s.stack[s.stack.length-1];

describe('The Earth Crystal — the target count decides the split',()=>{
 const crystal=card('The Earth Crystal','player');
 const ability=compileAbilities(crystal).find(a=>a.kind==='activated');
 it('compiles whole: a distribution of two among one or two of the controller\'s creatures, served by the rung',()=>{
  expect(compileAbilities(crystal).filter(a=>a.kind==='activated').some(a=>a.confidence==='unparsed')).toBe(false);
  expect(distributeCountersShape(ability)).toMatchObject({counterType:'+1/+1',amount:2,min:1,max:2});
  expect(triggerTargetSpec(ability)).toMatchObject({zone:'battlefield',min:1,max:2,ownSideOnly:true});
 });
 // The Crystal's own second line doubles every +1/+1 counter put on its
 // controller's creatures, so each placed counter lands as two.
 it('two targets get one counter each (doubled by the Crystal itself); one target gets both; a target that left is skipped; none left fizzles',()=>{
  const s=fourSeatState({playerBattlefield:[crystal,bear('player','b1'),bear('player','b2')],aiBattlefield:[bear('ai','ab')]});
  const two=resolveScriptedItem({...s,stack:[abilityItem(crystal,ability,'player',{targetCardIds:['player_b1','player_b2']})]},abilityItem(crystal,ability,'player',{targetCardIds:['player_b1','player_b2']}),ctx);
  expect(two.handled).toBe(true);
  expect(counters(two.state,'player','player_b1')).toEqual({'+1/+1':2});expect(counters(two.state,'player','player_b2')).toEqual({'+1/+1':2});
  expect(two.state.logHistory.some(l=>/"The Earth Crystal": 1 \+1\/\+1 counter on "Grizzly Bears", 1 \+1\/\+1 counter on "Grizzly Bears"\./.test(l))).toBe(true);
  const one=resolveScriptedItem({...s,stack:[abilityItem(crystal,ability,'player',{targetCardIds:['player_b1']})]},abilityItem(crystal,ability,'player',{targetCardIds:['player_b1']}),ctx);
  expect(counters(one.state,'player','player_b1')).toEqual({'+1/+1':4});
  const gone=resolveScriptedItem({...s,playerBattlefield:[crystal,bear('player','b1')],stack:[abilityItem(crystal,ability,'player',{targetCardIds:['player_b1','player_b2']})]},abilityItem(crystal,ability,'player',{targetCardIds:['player_b1','player_b2']}),ctx);
  expect(counters(gone.state,'player','player_b1')).toEqual({'+1/+1':2});
  const none=resolveScriptedItem({...s,playerBattlefield:[crystal],stack:[abilityItem(crystal,ability,'player',{targetCardIds:['player_b1']})]},abilityItem(crystal,ability,'player',{targetCardIds:['player_b1']}),ctx);
  expect(none.state.logHistory.some(l=>/\[Fizzle\]/.test(l))).toBe(true);
 });
 it('the engine seat aims both counters at its most valuable creature; the validator and the executor carry the list',()=>{
  const mine=card('The Earth Crystal','ai');
  const angel=card('Serra Angel','ai');
  const s=fourSeatState({aiBattlefield:[mine,bear('ai','ab'),angel,card('Forest','ai',{instanceId:'ai_f1'})],aiManaPool:{W:0,U:0,B:0,R:0,G:6,C:0}});
  const abl=compileAbilities(mine).find(a=>a.kind==='activated');
  expect(aiSingleTargetFor(s,'ai',abl,mine)).toEqual({targetCardIds:[angel.instanceId],targetCardId:angel.instanceId});
  const action={type:'ACTIVATE_ABILITY',cardId:mine.instanceId,abilityId:abl.id,targetCardIds:['ai_ab',angel.instanceId]};
  expect(validateAiAction(s,action).ok).toBe(true);
  expect(validateAiAction(s,{...action,targetCardIds:['ai_ab','ai_ab']}).ok).toBe(false);
  expect(validateAiAction(s,{...action,targetCardIds:[]}).ok).toBe(false);
  expect(validateAiAction(s,{...action,targetCardIds:['ai_ab','ai_f1']}).ok).toBe(false);
  const applied=applyAiAction(s,action,{});
  const item=top(applied.state||applied);
  expect(item?.targetCardIds).toEqual(['ai_ab',angel.instanceId]);
 });
});

describe('Midnight Clock — the twelfth hour',()=>{
 const clock=(side,n)=>card('Midnight Clock',side,{counters:{hour:n}});
 it('compiles whole: the ordinal trigger, the zone shuffle, the draw and the exile',()=>{
  const twelfth=compileAbilities(clock('player',0)).find(a=>/twelfth/i.test(a.trigger||''));
  expect(twelfth.effects.map(e=>e.kind)).toEqual(['shuffleZonesIntoLibrary','draw','exileSelfPermanent']);
  expect(twelfth.confidence).not.toBe('unparsed');
 });
 it.each(SEATS)('%s: the eleventh counter is quiet; the twelfth shuffles hand and graveyard away, draws seven and exiles the Clock',side=>{
  const c=clock(side,10);
  let s=fourSeatState({[side+'Battlefield']:[c],[side+'Hand']:[bear(side,'h1'),bear(side,'h2')],[side+'Graveyard']:[elf(side,'g1')],
   [side+'Library']:Array.from({length:4},(_,i)=>card('Forest',side,{instanceId:side+'_lib'+i}))});
  s=applyMutations(s,[{type:'ADD_COUNTER',cardId:c.instanceId,counterType:'hour',amount:1}],side,ctx);
  expect(s.stack).toEqual([]);
  s=applyMutations(s,[{type:'ADD_COUNTER',cardId:c.instanceId,counterType:'hour',amount:1}],side,ctx);
  expect(s.stack).toHaveLength(1);
  expect(matchTriggeredAbilities(c,'countersPlaced',{controller:side,subjectController:side,subject:c,counterType:'hour',amount:1,total:12,state:s})).toHaveLength(1);
  const r=resolveScriptedItem(s,top(s),ctx);
  expect(r.handled).toBe(true);
  s=r.state;
  expect(s[side+'Hand']).toHaveLength(7);
  expect(s[side+'Graveyard']).toEqual([]);
  expect(s[side+'Library']).toHaveLength(0);
  expect(s[side+'Battlefield']).toEqual([]);
  expect(s[side+'Exile'].map(x=>x.name)).toEqual(['Midnight Clock']);
 });
});

describe("Innkeeper's Talent — ward for the countered, doubling at level 3",()=>{
 const talent=(side,level)=>card("Innkeeper's Talent",side,{classLevel:level});
 it('level 2: a creature with a counter has ward {1}; without one, none; at level 1, none',()=>{
  const s=fourSeatState({playerBattlefield:[talent('player',2),bear('player','b1',{counters:{'+1/+1':1}}),bear('player','b2')]});
  const statics=computeStatics(s);
  expect(wardCost(s.playerBattlefield[1],statics)).toBe(1);
  expect(wardCost(s.playerBattlefield[2],statics)).toBe(0);
  const level1=fourSeatState({playerBattlefield:[talent('player',1),bear('player','b1',{counters:{'+1/+1':1}})]});
  expect(wardCost(level1.playerBattlefield[1],computeStatics(level1))).toBe(0);
 });
 it('level 3 doubles the counters ITS CONTROLLER puts — on its own creature, on an opponent\'s, and on a player — and not counters another seat puts',()=>{
  const s=fourSeatState({playerBattlefield:[talent('player',3),bear('player','b1')],aiBattlefield:[bear('ai','ab')]});
  const own=applyMutations(s,[{type:'ADD_COUNTER',cardId:'player_b1',counterType:'+1/+1',amount:1}],'player',ctx);
  expect(counters(own,'player','player_b1')).toEqual({'+1/+1':2});
  const theirs=applyMutations(s,[{type:'ADD_COUNTER',cardId:'ai_ab',counterType:'stun',amount:1}],'player',ctx);
  expect(counters(theirs,'ai','ai_ab')).toEqual({stun:2});
  const byAi=applyMutations(s,[{type:'ADD_COUNTER',cardId:'player_b1',counterType:'+1/+1',amount:1}],'ai',ctx);
  expect(counters(byAi,'player','player_b1')).toEqual({'+1/+1':1});
  const poison=applyMutations(s,[{type:'ADD_PLAYER_COUNTER',target:'ai',counterType:'poison',amount:1}],'player',ctx);
  expect(playerCountersOf(poison,'ai').poison).toBe(2);
  const level2=applyMutations({...s,playerBattlefield:[talent('player',2),bear('player','b1')]},[{type:'ADD_COUNTER',cardId:'player_b1',counterType:'+1/+1',amount:1}],'player',ctx);
  expect(counters(level2,'player','player_b1')).toEqual({'+1/+1':1});
 });
});

describe('Terrasymbiosis — draw that many, once a turn',()=>{
 it('compiles whole: an optional draw of the counters placed, once each turn',()=>{
  const t=compileAbilities(card('Terrasymbiosis')).find(a=>a.kind==='triggered');
  expect(t.effects).toEqual([expect.objectContaining({kind:'draw',amount:'thatMany',optional:true})]);
  expect(t.oncePerTurn).toBe(true);
 });
 it.each(SEATS.filter(s=>s!=='player'))('%s puts two counters on its creature: the trigger stacks, the seat draws two, and a second placement this turn is quiet',side=>{
  const terra=card('Terrasymbiosis',side);
  let s=fourSeatState({[side+'Battlefield']:[terra,bear(side,'b1')],[side+'Library']:Array.from({length:5},(_,i)=>card('Forest',side,{instanceId:side+'_lib'+i}))});
  s=applyMutations(s,[{type:'ADD_COUNTER',cardId:side+'_b1',counterType:'+1/+1',amount:2}],side,ctx);
  expect(s.stack).toHaveLength(1);
  const r=resolveScriptedItem(s,top(s),ctx);
  expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();
  s=r.state;
  expect(s[side+'Hand']).toHaveLength(2);
  expect(s.logHistory.some(l=>/\[May\] "Terrasymbiosis": .* takes it/.test(l))).toBe(true);
  s=applyMutations(s,[{type:'ADD_COUNTER',cardId:side+'_b1',counterType:'+1/+1',amount:1}],side,ctx);
  expect(s.stack).toEqual([]);
 });
 it('the human is asked as a may carrying the number; counters an opponent puts on its creature, or it puts on an opponent\'s, trigger nothing',()=>{
  const terra=card('Terrasymbiosis','player');
  let s=human(fourSeatState({playerBattlefield:[terra,bear('player','b1')],aiBattlefield:[bear('ai','ab')],playerLibrary:Array.from({length:5},(_,i)=>card('Forest','player',{instanceId:'player_lib'+i}))}),'player');
  const stacked=applyMutations(s,[{type:'ADD_COUNTER',cardId:'player_b1',counterType:'+1/+1',amount:3}],'player',ctx);
  expect(stacked.stack).toHaveLength(1);
  const r=resolveScriptedItem(stacked,top(stacked),ctx);
  expect(r.requests[0]).toMatchObject({type:'mayGate',sourceCardName:'Terrasymbiosis',eventFacts:expect.objectContaining({amount:3,eventAmount:3}),mayEffects:[expect.objectContaining({kind:'draw',amount:'thatMany'})]});
  expect(applyMutations(s,[{type:'ADD_COUNTER',cardId:'player_b1',counterType:'+1/+1',amount:1}],'ai',ctx).stack).toEqual([]);
  expect(applyMutations(s,[{type:'ADD_COUNTER',cardId:'ai_ab',counterType:'+1/+1',amount:1}],'player',ctx).stack).toEqual([]);
 });
});
