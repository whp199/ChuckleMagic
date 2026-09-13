import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-transform.json';
import {fourSeatState,SEATS,bear,human,eliminated} from './deckd.fixture';
import {transformFace} from '../transform';
import {compileAbilities,decisionServedTrigger} from '../abilities';
import {combatPoisonShape,playerCountersOf} from '../playerCounters';
import {applyMutations} from '../mutations';
import {resolveCombatDamageStep} from '../combatDamage';
import {resolveScriptedItem} from '../resolution';
import {checkGameEnd} from '../elimination';
import {runStateBasedActions} from '../sba';
import {viewFor,fromView} from '../mirror';
import {resumeRequest} from '../requests';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
const ctx={forceStackTriggers:true};
const etali=(side='ai2',extra={})=>transformFace({...fixture.cards[1],instanceId:side+'_etali',owner:side,enteredAt:1,counters:{},...extra},1);
const setup=(side='ai2',defender='ai3',extra={})=>fourSeatState({activePlayer:side,priorityPlayer:side,currentPhase:'combatDamage',
 attackersDeclared:true,blocksDeclared:true,blockTriggersFired:true,blocksDeclaredBy:Object.fromEntries(SEATS.map(s=>[s,true])),
 [side+'Battlefield']:[{...etali(side),attacking:true,attackingPlayer:defender}],...extra});
const mutate=(s,ms)=>applyMutations(s,ms,s.activePlayer,ctx);
const damage=s=>resolveCombatDamageStep(s,{},ctx);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),ctx);expect(r.handled).toBe(true);return r.state;};
const capture=async s=>{expect(canRestorePendingRequests(s)).toBe(true);return (await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))))).state;};
const answer=(s,ids)=>resumeRequest(s,s.pendingResolutionChoice,ids,ctx).state;
const proliferate=s=>mutate(s,[{type:'PROLIFERATE',controller:s.activePlayer,sourceName:'Proliferate'}]);

describe('Etali’s poison trigger and player counters',()=>{
 it('admits the back-face trigger without admitting unrelated damage events or riders',()=>{
  const a=compileAbilities(etali()).find(a=>a.kind==='triggered');expect(combatPoisonShape(a)).toBe(true);expect(decisionServedTrigger(a)).toBe(true);
  expect(combatPoisonShape({...a,trigger:'Whenever this creature attacks'})).toBe(false);
  expect(combatPoisonShape({...a,effects:[...a.effects,{kind:'draw',amount:1}]})).toBe(false);
 });
 it.each(SEATS)('%s deals ordinary damage first, then poison resolves separately and eliminates the correct defender',side=>{
  const defender=SEATS.find(s=>s!==side),pending=damage(setup(side,defender));expect(pending[defender+'Life']).toBe(29);
  expect(playerCountersOf(pending,defender)).toEqual({});expect(pending.stack).toHaveLength(1);
  const done=resolve(pending);expect(playerCountersOf(done,defender).poison).toBe(11);expect(done.seats[defender].eliminated.reason).toBe('poison');
  for(const seat of SEATS.filter(s=>s!==defender))expect(playerCountersOf(done,seat)).toEqual({});
 });
 it('countering the trigger prevents poison while retaining the combat damage',()=>{
  const pending=damage(setup()),done=resolve({...pending,stack:pending.stack.map(i=>({...i,countered:true}))});expect(done.ai3Life).toBe(29);expect(playerCountersOf(done,'ai3')).toEqual({});
 });
 it('uses the damage actually dealt and preserves the amount after the source leaves',()=>{
  const s=setup();s.ai2Battlefield[0]={...s.ai2Battlefield[0],power:3,toughness:3};const pending=damage(s);
  const removed=mutate(pending,[{type:'MOVE_CARD',cardId:'ai2_etali',to:'exile'}]);const done=resolve(removed);expect(playerCountersOf(done,'ai3').poison).toBe(3);expect(done.ai3Life).toBe(37);
 });
 it('prevention and zero-power combat do not give poison or create a poison trigger',()=>{
  for(const extra of [{playerProtection:{ai3:{everything:true}}},{ai2Battlefield:[{...etali(),power:0,attacking:true,attackingPlayer:'ai3'}]}]){
   const done=damage(setup('ai2','ai3',extra));expect(done.stack).toEqual([]);expect(playerCountersOf(done,'ai3')).toEqual({});
  }
 });
 it('does not trigger from noncombat damage, but a life lock does not stop the poison trigger',()=>{
  const s=setup(),burn=mutate(s,[{type:'CHANGE_LIFE',target:'ai3',amount:-3,isDamage:true,sourceCard:s.ai2Battlefield[0]}]);expect(burn.stack).toEqual([]);
  const done=resolve(damage({...s,playerProtection:{ai3:{lifeLocked:true}}}));expect(done.ai3Life).toBe(40);expect(playerCountersOf(done,'ai3').poison).toBe(11);
 });
 it('ends a duel at ten poison and sweeps simultaneous pod losses together',()=>{
  const s=setup();s.turnOrder=['player','ai'];s.seats={player:{kind:'human'},ai:{kind:'ai'}};s.playerBattlefield=[];s.ai2Battlefield=[];
  const done=mutate(s,[{type:'ADD_PLAYER_COUNTER',target:'ai',counterType:'poison',amount:10}]);expect(checkGameEnd(done)).toMatchObject({over:true,winner:'player',reason:'poison'});
  const pod=mutate(fourSeatState(),[{type:'ADD_PLAYER_COUNTER',target:'ai',counterType:'poison',amount:10},{type:'ADD_PLAYER_COUNTER',target:'ai3',counterType:'poison',amount:10}]);
  expect(pod.seats.ai.eliminated.sweep).toBe(pod.seats.ai3.eliminated.sweep);
 });
 it('captures counters and a pending trigger and preserves every seat view',async()=>{
  const s=damage(setup('ai2','ai3',{playerCounters:{player:{poison:1,experience:3},ai3:{poison:2}}}));
  const saved=await capture(s);expect(saved.playerCounters).toEqual(s.playerCounters);
  for(const side of SEATS){expect(fromView(viewFor(saved,side),side)).toEqual(saved);expect(viewFor(saved,side).playerCounters?.ai).toEqual(saved.playerCounters?.[side]);}
  expect(resolve(saved).seats.ai3.eliminated.reason).toBe('poison');
 });
 it('recognizes a loaded poisoned player as losing and ignores departed or nonexistent recipients',()=>{
  const s=fourSeatState({playerCounters:{ai3:{poison:10}}});expect(runStateBasedActions(s).seats.ai3.eliminated.reason).toBe('poison');
  const gone=eliminated(fourSeatState(),'ai3');for(const target of ['ai3','ai7'])expect(mutate(gone,[{type:'ADD_PLAYER_COUNTER',target,counterType:'poison',amount:2}]).playerCounters).toBeUndefined();
 });
 it('proliferates selected players and permanents, all existing kinds once, with no targets or new kinds',async()=>{
  const body=bear('player','growing',{counters:{'+1/+1':1,charge:2}});let s=proliferate(human(fourSeatState({activePlayer:'player',playerBattlefield:[body],playerCounters:{player:{experience:2},ai2:{poison:8,energy:4}}}),'player'));
  expect(s.pendingResolutionChoice.cards.map(c=>c.instanceId)).toEqual([body.instanceId,'player_player_counters','ai2_player_counters']);
  s=await capture(s);s=answer(s,[body.instanceId,'ai2_player_counters']);
  expect(s.playerBattlefield[0].counters).toEqual({'+1/+1':2,charge:3});expect(playerCountersOf(s,'ai2')).toEqual({poison:9,energy:5});expect(playerCountersOf(s,'player')).toEqual({experience:2});
 });
 it('can decline proliferate and offers no phased-out permanents or players without counters',()=>{
  const s=proliferate(human(fourSeatState({activePlayer:'player',aiBattlefield:[bear('ai','hidden',{phasedOut:true,counters:{'+1/+1':2}})],playerCounters:{ai2:{poison:3}}}),'player'));
  expect(s.pendingResolutionChoice.cards.map(c=>c.instanceId)).toEqual(['ai2_player_counters']);expect(answer(s,[]).playerCounters).toEqual(s.playerCounters);
 });
 it.each(SEATS)('%s Practice proliferates opponents’ poison, avoids its own poison, and increases its own beneficial counters',side=>{
  const other=SEATS.find(s=>s!==side);let s=fourSeatState({activePlayer:side,playerCounters:{[side]:{poison:2,experience:3},[other]:{poison:5}}});
  let done=proliferate(s);expect(playerCountersOf(done,side)).toEqual({poison:2,experience:3});expect(playerCountersOf(done,other).poison).toBe(6);
  s={...s,playerCounters:{[side]:{energy:2}}};done=proliferate(s);expect(playerCountersOf(done,side).energy).toBe(3);
 });
 it('pauses later instructions and consecutive proliferations until each human choice is answered',async()=>{
  const body=bear('player','body'),base=human(fourSeatState({activePlayer:'player',playerLibrary:[body],playerCounters:{ai3:{poison:8}}}),'player');
  let s=mutate(base,[{type:'PROLIFERATE',controller:'player'},{type:'PROLIFERATE',controller:'player'},{type:'DRAW_CARDS',controller:'player',amount:1}]);
  const first=s.pendingResolutionChoice.payload.index;expect(s.playerHand).toEqual([]);s=await capture(s);
  s=answer(s,['ai3_player_counters']);expect(playerCountersOf(s,'ai3').poison).toBe(9);expect(s.playerHand).toEqual([]);expect(s.pendingResolutionChoice.payload.index).not.toBe(first);
  s=await capture(s);s=answer(s,['ai3_player_counters']);expect(playerCountersOf(s,'ai3').poison).toBe(10);expect(s.playerHand.map(c=>c.instanceId)).toEqual([body.instanceId]);expect(s.seats.ai3.eliminated.reason).toBe('poison');
 });
 it('waits until a resolving spell finishes before applying a poison loss, for both human and Practice choices',()=>{
  for(const isHuman of [true,false]){
   let s=fourSeatState({activePlayer:'player',playerCounters:{ai3:{poison:9}}});if(isHuman)s=human(s,'player');
   s=mutate(s,[{type:'PROLIFERATE',controller:'player'},{type:'CHANGE_LIFE',target:'ai3',amount:2}]);
   if(isHuman)s=answer(s,['ai3_player_counters']);expect(s.ai3Life).toBe(42);expect(s.seats.ai3.eliminated.reason).toBe('poison');
  }
 });
 it('proliferates a protected player without targeting and does not apply permanent counter multipliers',()=>{
  const doubler={instanceId:'doubler',name:'Doubling Season',typeLine:'Enchantment',owner:'player',rulesText:'If an effect would put one or more counters on a permanent you control, it puts twice that many of those counters on that permanent instead.'};
  let s=human(fourSeatState({activePlayer:'player',playerBattlefield:[doubler],playerCounters:{player:{poison:3}},playerProtection:{player:{everything:true,lifeLocked:true}}}),'player');
  s=answer(proliferate(s),['player_player_counters']);expect(playerCountersOf(s,'player').poison).toBe(4);expect(s.playerLife).toBe(40);
 });
 it('rejects stale or forged proliferate choices and saved candidate lists',()=>{
  const s=proliferate(human(fourSeatState({activePlayer:'player',playerCounters:{ai3:{poison:3}}}),'player'));
  for(const ids of [['ai_player_counters'],['ai3_player_counters','ai3_player_counters']])expect(answer(s,ids).pendingResolutionChoice).toBeTruthy();
  const bad=structuredClone(s);bad.pendingResolutionChoice.cards.push({instanceId:'ai_player_counters',name:'AI',isPlayerTarget:true});expect(canRestorePendingRequests(bad)).toBe(false);
 });

});
