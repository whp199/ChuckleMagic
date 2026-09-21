// EDHREC cluster 110 — the counters leftovers: Forgotten Ancient's upkeep
// movement of any number of +1/+1 counters onto other creatures (the
// divided-damage session with counters as the currency) and Elspeth, Storm
// Slayer's "those creatures gain flying until your next turn" (a grant that
// outlives the turn and ends as its controller's next begins).
import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-counters-leftovers.json';
import {fourSeatState,SEATS,human} from './deckd.fixture';
import {compileAbilities,stackedEffectRequired,decisionServedTrigger,soleMayGateShape} from '../abilities';
import {dividedCountersShape,validDamageDivision} from '../damageDivision';
import {announcedTargetSpec,announcedTriggerSpec,announceZoneTargets,chooseZoneTriggerTarget,chooseDamageDivision,zoneTargetCandidates} from '../zoneTargets';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {hasKeyword} from '../../services/rules';
import {progressPhase} from '../../services/gameEngine';
import {STEPS,turnOrdinal,windowExpiry} from '../phases';

const ctx={forceStackTriggers:true};
const card=(name,side='player',extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name.replace(/\W+/g,'_'),owner:side,
 enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const bear=(side,id='bear',extra={})=>card('Grizzly Bears',side,{instanceId:side+'_'+id,...extra});
const counters=(s,side,id)=>s[side+'Battlefield'].find(c=>c.instanceId===id)?.counters||{};
const upkeepItem=(source,controller)=>{const ability=compileAbilities(source).find(a=>/upkeep/i.test(a.trigger||''));
 return {instanceId:'stack_ancient',card:{name:source.name+' Trigger',typeLine:'Triggered Ability',manaCost:'',cmc:0,rulesText:ability.effectText,instanceId:source.instanceId+'_trigger',isTrigger:true,originalCard:source,ability},
  controller,targetCardId:null,countered:false,isTrigger:true,triggerContext:{eventType:'upkeep',controller,sourceLastKnown:source,subject:source}};};

describe('Forgotten Ancient — move any number of +1/+1 counters onto other creatures',()=>{
 it('compiles whole: a rung-only counter division the trigger stacks for, refused by the may-gate',()=>{
  const ancient=card('Forgotten Ancient');
  const upkeep=compileAbilities(ancient).find(a=>/upkeep/i.test(a.trigger||''));
  expect(upkeep.effects).toEqual([expect.objectContaining({kind:'dividedCounters',counterType:'+1/+1',atMost:true,optional:true})]);
  expect(dividedCountersShape(upkeep)).toBeTruthy();
  expect(stackedEffectRequired(upkeep)).toBe(true);expect(decisionServedTrigger(upkeep)).toBe(true);expect(soleMayGateShape(upkeep)).toBeNull();
 });
 it('the announcement offers the other creatures, one slot per counter; no counters, no session; any number may be moved',()=>{
  const ancient=card('Forgotten Ancient','player',{counters:{'+1/+1':4}});
  const upkeep=compileAbilities(ancient).find(a=>/upkeep/i.test(a.trigger||''));
  const spec=announcedTargetSpec(upkeep,null,ancient);
  expect(spec).toMatchObject({zone:'battlefield',min:0,max:4,dividedDamage:4,dividedCounters:'+1/+1',atMost:true,excludeSelf:true});
  expect(announcedTargetSpec(upkeep,null,card('Forgotten Ancient','player'))).toBeNull();
  const s=fourSeatState({playerBattlefield:[ancient,bear('player','b1'),card('Forest','player')],aiBattlefield:[bear('ai','ab')]});
  expect(zoneTargetCandidates(s,spec,'player').map(c=>c.instanceId).sort()).toEqual(['ai_ab','player_b1']);
  expect(validDamageDivision([{targetId:'a'},{targetId:'b'}],4,[{targetId:'a',amount:1},{targetId:'b',amount:2}],{atMost:true})).toBe(true);
  expect(validDamageDivision([{targetId:'a'},{targetId:'b'}],4,[{targetId:'a',amount:1},{targetId:'b',amount:2}])).toBe(false);
 });
 it.each(SEATS.filter(s=>s!=='player'))('%s: the engine seat moves every counter onto its most valuable other creature',side=>{
  const ancient=card('Forgotten Ancient',side,{counters:{'+1/+1':3}});
  const angel=card('Serra Angel',side);
  let s=fourSeatState({[side+'Battlefield']:[ancient,bear(side,'b1'),angel],playerBattlefield:[bear('player','pb')]});
  s=announceZoneTargets({...s,stack:[upkeepItem(ancient,side)]});
  const item=s.stack[0];
  expect(item.zoneTargetAnnounced).toBe(true);
  expect(item.damageTargets.map(t=>t.targetId)).toEqual([angel.instanceId]);
  expect(item.damageAssignments).toEqual([{targetId:angel.instanceId,amount:3}]);
  const r=resolveScriptedItem(s,item,ctx);
  expect(r.handled).toBe(true);
  expect(counters(r.state,side,angel.instanceId)).toEqual({'+1/+1':3});
  expect(counters(r.state,side,ancient.instanceId)['+1/+1']??0).toBe(0);
  expect(r.state.logHistory.some(l=>/"Forgotten Ancient": moves 3 \+1\/\+1 counters onto "Serra Angel"\./.test(l))).toBe(true);
 });
 it('the human picks the creatures, then how many each gets — any number, the rest stay; picking none moves nothing',()=>{
  const ancient=card('Forgotten Ancient','player',{counters:{'+1/+1':4}});
  let s=human(fourSeatState({playerBattlefield:[ancient,bear('player','b1'),bear('player','b2')],aiBattlefield:[bear('ai','ab')]}),'player');
  s=announceZoneTargets({...s,stack:[upkeepItem(ancient,'player')]});
  expect(s.pendingZoneTarget).toMatchObject({controller:'player',stackItemId:'stack_ancient'});
  s=chooseZoneTriggerTarget(s,['player_b1','ai_ab']);
  const division=announcedTriggerSpec(s.stack[0]);
  expect(division).toMatchObject({zone:'damageDivision',amount:4,atMost:true,noun:'+1/+1 counter'});
  expect(division.targets.map(t=>t.targetId)).toEqual(['player_b1','ai_ab']);
  const refused=chooseDamageDivision(s,[{targetId:'player_b1',amount:3},{targetId:'ai_ab',amount:3}]);
  expect(refused.stack[0].damageAssignments).toBeUndefined();
  s=chooseDamageDivision(s,[{targetId:'player_b1',amount:1},{targetId:'ai_ab',amount:2}]);
  expect(s.pendingZoneTarget).toBeNull();
  expect(s.logHistory.some(l=>/\[Counter division\] "Forgotten Ancient": 1 to Grizzly Bears, 2 to Grizzly Bears\./.test(l))).toBe(true);
  const r=resolveScriptedItem(s,s.stack[0],ctx);
  expect(counters(r.state,'player','player_b1')).toEqual({'+1/+1':1});
  expect(counters(r.state,'ai','ai_ab')).toEqual({'+1/+1':2});
  expect(counters(r.state,'player',ancient.instanceId)).toEqual({'+1/+1':1});
  let none=human(fourSeatState({playerBattlefield:[card('Forgotten Ancient','player',{counters:{'+1/+1':4}}),bear('player','b1')]}),'player');
  none=announceZoneTargets({...none,stack:[upkeepItem(none.playerBattlefield[0],'player')]});
  none=chooseZoneTriggerTarget(none,[]);
  expect(none.pendingZoneTarget).toBeNull();
  const quiet=resolveScriptedItem(none,none.stack[0],ctx);
  expect(quiet.handled).toBe(true);
  expect(counters(quiet.state,'player','player_Forgotten_Ancient')).toEqual({'+1/+1':4});
  expect(quiet.state.logHistory.some(l=>/"Forgotten Ancient": no counters move\./.test(l))).toBe(true);
 });
});

describe("Elspeth, Storm Slayer — those creatures gain flying until your next turn",()=>{
 const elspeth=(side)=>card('Elspeth, Storm Slayer',side,{loyalty:5,counters:{loyalty:5}});
 const zeroItem=(source,controller)=>{const ability=compileAbilities(source).find(a=>a.kind==='loyalty'&&a.costs[0]?.amount===0);
  return {instanceId:'stack_elspeth',card:{name:source.name+' Ability',typeLine:'Activated Ability',manaCost:'',cmc:0,rulesText:ability.effectText,instanceId:source.instanceId+'_ability',isAbility:true,originalCard:source,ability},
   controller,targetCardId:null,countered:false,isAbility:true};};
 it('compiles whole: the counter sweep, then a grant that lasts until the controller\'s next turn',()=>{
  const zero=compileAbilities(elspeth('player')).find(a=>a.kind==='loyalty'&&a.costs[0]?.amount===0);
  expect(zero.effects.map(e=>e.kind)).toEqual(['counter','massGrantUntilNextTurn']);
  expect(zero.effects[1]).toMatchObject({keywords:['flying']});
  expect(zero.confidence).not.toBe('unparsed');
 });
 it.each(SEATS)('%s: every creature it controls gets a counter and flying that outlives the turn',side=>{
  const s=fourSeatState({[side+'Battlefield']:[elspeth(side),bear(side,'b1'),card('Llanowar Elves',side),card('Forest',side)]});
  if(side!=='player')s.playerBattlefield=[bear('player','pb')];
  const r=resolveScriptedItem({...s,stack:[zeroItem(elspeth(side),side)]},zeroItem(elspeth(side),side),ctx);
  expect(r.handled).toBe(true);
  const b1=r.state[side+'Battlefield'].find(c=>c.instanceId===side+'_b1'),elves=r.state[side+'Battlefield'].find(c=>c.name==='Llanowar Elves');
  expect(b1.counters).toEqual({'+1/+1':1});expect(elves.counters).toEqual({'+1/+1':1});
  expect(hasKeyword(b1,'flying')).toBe(true);expect(hasKeyword(elves,'flying')).toBe(true);
  expect(b1.nextTurnGrants).toEqual([{keyword:'flying',seat:side,expiresAtTurn:windowExpiry(s,side,'endOfNextTurn')}]);
  if(side!=='player')expect(hasKeyword(r.state.playerBattlefield[0],'flying')).toBe(false);
  expect(r.state.logHistory.some(l=>/gain flying until .*'s next turn \("Elspeth, Storm Slayer"\)\./.test(l))).toBe(true);
 });
 it('the grant survives the end of the turn and ends when its controller\'s next turn begins; a zone change ends it too',()=>{
  // ai is active; ai2's turn is next. A grant of ai's lasts through ai2's turn; a grant of ai2's ends as ai2's turn begins.
  const s=fourSeatState({activePlayer:'ai',priorityPlayer:'ai',currentPhase:STEPS[STEPS.length-1],
   aiBattlefield:[bear('ai','b1',{nextTurnGrants:[{keyword:'flying',seat:'ai',expiresAtTurn:0}]})],
   ai2Battlefield:[bear('ai2','b2',{nextTurnGrants:[{keyword:'flying',seat:'ai2',expiresAtTurn:0}]})]});
  s.aiBattlefield[0].nextTurnGrants[0].expiresAtTurn=windowExpiry(s,'ai','endOfNextTurn');
  s.ai2Battlefield[0].nextTurnGrants[0].expiresAtTurn=windowExpiry(s,'ai2','endOfNextTurn');
  expect(hasKeyword(s.aiBattlefield[0],'flying')).toBe(true);
  const wrapped=progressPhase(s);
  expect(wrapped.activePlayer).toBe('ai2');
  expect(turnOrdinal(wrapped)).toBe(turnOrdinal(s)+1);
  expect(hasKeyword(wrapped.aiBattlefield[0],'flying')).toBe(true);
  expect(hasKeyword(wrapped.ai2Battlefield[0],'flying')).toBe(false);
  expect(wrapped.ai2Battlefield[0].nextTurnGrants).toBeUndefined();
  const moved=applyMutations({...s,aiGraveyard:[],currentPhase:'main1'},[{type:'MOVE_CARD',cardId:'ai_b1',to:'graveyard'},{type:'MOVE_CARD',cardId:'ai_b1',to:'battlefield',controller:'ai'}],'ai',ctx);
  const back=moved.aiBattlefield.find(c=>c.instanceId==='ai_b1');
  expect(back.nextTurnGrants).toBeUndefined();expect(hasKeyword(back,'flying')).toBe(false);
 });
});
