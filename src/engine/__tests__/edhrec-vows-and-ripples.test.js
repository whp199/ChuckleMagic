// EDHREC cluster 111 — vows and ripples: Promise of Loyalty's "each player
// puts a vow counter on a creature they control and sacrifices the rest" with
// the kept creature locked out of attacking the caster for as long as the
// counter stays, and Ripples of Potential's proliferate followed by a choice
// of which of the chooser's own grown permanents phase out.
import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-vows-and-ripples.json';
import {fourSeatState,human} from './deckd.fixture';
import {compiledSpellEffects,soleKeepSacrifice,toMutations} from '../abilities';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {resumeRequest} from '../requests';
import {canAttackSeat,attackOptionsFor} from '../attackers';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {toScenario} from '../../services/scenario';

const ctx={tokensData:[]};
const card=(name,side='player',extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name.replace(/\W+/g,'_'),owner:side,
 enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const spellItem=(spell,controller)=>({instanceId:'stack_'+spell.instanceId,card:spell,controller,targetCardId:null,countered:false});
const names=cards=>(cards||[]).map(c=>c.name).sort();
const onField=(s,side,id)=>(s[side+'Battlefield']||[]).find(c=>c.instanceId===id);
const log=s=>s.logHistory.join('\n');

describe('Promise of Loyalty — a vow counter on one creature, the rest sacrificed, and no attacking the caster',()=>{
 it('compiles whole: the keep-sacrifice walk keeping one, the counter and the lock riding the shape',()=>{
  const spells=compiledSpellEffects(card('Promise of Loyalty'));
  expect(spells).toHaveLength(1);
  expect(spells[0].effects).toEqual([expect.objectContaining({kind:'keepSacrifice',keep:1,filter:'creature',counter:'vow',attackLock:true})]);
  expect(soleKeepSacrifice(spells[0])).toMatchObject({keep:1,counter:'vow'});
 });
 it('every seat keeps one creature with a vow counter and sacrifices the rest; the human answers through the walk, the engine seats keep their best, a lone creature is simply vowed',()=>{
  const promise=card('Promise of Loyalty','ai');
  const s=human(fourSeatState({
   playerBattlefield:[card('Grizzly Bears'),card('Serra Angel'),card('Forest')],
   aiBattlefield:[card('Llanowar Elves','ai'),card('Serra Angel','ai'),card('Jace Beleren','ai',{counters:{loyalty:3}})],
   ai2Battlefield:[card('Grizzly Bears','ai2')],
   stack:[spellItem(promise,'ai')]}),'player');
  const res=resolveScriptedItem(s,s.stack[0],ctx);
  expect(res.handled).toBe(true);
  const req=res.requests?.[0]||res.state.pendingKeepSacrifice;
  expect(req).toMatchObject({type:'keepSacrifice',keep:1,filter:'creature',sourceCardName:'Promise of Loyalty'});
  expect(req.payload?.shape).toMatchObject({counter:'vow',attackLock:true});
  const a=resumeRequest({...(res.state||s),pendingKeepSacrifice:req},req,['player_Serra_Angel'],ctx).state;
  expect(names(a.playerBattlefield)).toEqual(['Forest','Serra Angel']);
  expect(names(a.playerGraveyard)).toEqual(['Grizzly Bears']);
  expect(onField(a,'player','player_Serra_Angel').counters.vow).toBe(1);
  expect(onField(a,'player','player_Serra_Angel').counterAttackLocks).toEqual([{counterType:'vow',seat:'ai',sourceName:'Promise of Loyalty'}]);
  // The engine seat keeps its strongest; its planeswalker is no creature and stays.
  expect(names(a.aiBattlefield)).toEqual(['Jace Beleren','Serra Angel']);
  expect(names(a.aiGraveyard)).toEqual(['Llanowar Elves','Promise of Loyalty']);
  expect(onField(a,'ai','ai_Serra_Angel').counters.vow).toBe(1);
  // A seat with one creature vows it and sacrifices nothing; a seat with none is named as such.
  expect(onField(a,'ai2','ai2_Grizzly_Bears').counters.vow).toBe(1);
  expect(a.ai2Graveyard).toEqual([]);
  expect(log(a)).toMatch(/PLAYER puts a vow counter on "Serra Angel"\. PLAYER sacrifices "Grizzly Bears"\./);
  expect(log(a)).toMatch(/AI2 puts a vow counter on "Grizzly Bears"\. AI2 controls 1 creature\(s\) — nothing is sacrificed\./);
  expect(log(a)).toMatch(/AI3 controls 0 creature\(s\) — nothing is sacrificed\./);
  expect(log(a)).toMatch(/"Promise of Loyalty": "Serra Angel" can't attack AI or their planeswalkers for as long as it has a vow counter\./);
 });
 it('the vowed creature cannot attack the caster or their planeswalkers, can attack anyone else, and is free again once the counter is gone; the lock survives a scenario round trip',()=>{
  const angel=card('Serra Angel','player',{counters:{vow:1},counterAttackLocks:[{counterType:'vow',seat:'ai',sourceName:'Promise of Loyalty'}]});
  const s=human(fourSeatState({activePlayer:'player',priorityPlayer:'player',playerBattlefield:[angel],aiBattlefield:[card('Jace Beleren','ai',{counters:{loyalty:3}})]}),'player');
  expect(canAttackSeat(angel,'ai')).toBe(false);
  expect(canAttackSeat(angel,'ai2')).toBe(true);
  const options=attackOptionsFor(s,'player',angel);
  expect(options.some(o=>o.defender==='ai')).toBe(false);
  expect(options.map(o=>o.defender).sort()).toEqual(['ai2','ai3']);
  const freed=applyMutations(s,[{type:'REMOVE_COUNTER',cardId:angel.instanceId,counterType:'vow',amount:1}],'player',ctx);
  const live=onField(freed,'player',angel.instanceId);
  expect(live.counters.vow??0).toBe(0);
  expect(canAttackSeat(live,'ai')).toBe(true);
  expect(attackOptionsFor(freed,'player',live).some(o=>o.defender==='ai')).toBe(true);
  const saved=toScenario(s,{name:'vow'});
  const entry=saved.player.battlefield.find(c=>c.name==='Serra Angel');
  expect(entry.counterAttackLocks).toEqual([{counterType:'vow',seat:'ai',sourceName:'Promise of Loyalty'}]);
 });
 it('a human answer that keeps nothing is read by the policy: the strongest creature is vowed',()=>{
  const promise=card('Promise of Loyalty','ai');
  const s=human(fourSeatState({playerBattlefield:[card('Grizzly Bears'),card('Serra Angel')],aiBattlefield:[card('Llanowar Elves','ai')],stack:[spellItem(promise,'ai')]}),'player');
  const res=resolveScriptedItem(s,s.stack[0],ctx);
  const req=res.requests?.[0]||res.state.pendingKeepSacrifice;
  const a=resumeRequest({...(res.state||s),pendingKeepSacrifice:req},req,[],ctx).state;
  expect(names(a.playerBattlefield)).toEqual(['Serra Angel']);
  expect(onField(a,'player','player_Serra_Angel').counters.vow).toBe(1);
  expect(names(a.playerGraveyard)).toEqual(['Grizzly Bears']);
 });
});

describe('Ripples of Potential — proliferate, then phase out any of your own grown permanents',()=>{
 it('compiles whole: one proliferate atom carrying the phase-out flag, emitted on the mutation',()=>{
  const ripples=card('Ripples of Potential');
  const spells=compiledSpellEffects(ripples);
  expect(spells).toHaveLength(1);
  expect(spells[0].effects).toEqual([expect.objectContaining({kind:'proliferate',phaseOutProliferated:true})]);
  expect(toMutations(spells[0],{controller:'player',sourceCard:ripples,state:fourSeatState()}))
   .toEqual([{type:'PROLIFERATE',controller:'player',sourceName:'Ripples of Potential',phaseOutProliferated:true}]);
 });
 const table=()=>human(fourSeatState({
  playerBattlefield:[card('Grizzly Bears','player',{counters:{'+1/+1':2}}),card('Llanowar Elves','player',{counters:{'+1/+1':1}}),card('Sol Ring')],
  aiBattlefield:[card('Jace Beleren','ai',{counters:{loyalty:3}})],
  stack:[spellItem(card('Ripples of Potential'),'player')]}),'player');
 it('the human proliferates, then is offered exactly the own permanents that grew; the picked ones phase out and the spell is filed',()=>{
  const s=table();
  const res=resolveScriptedItem(s,s.stack[0],ctx);
  expect(res.handled).toBe(true);
  let a=res.state;
  expect(a.pendingResolutionChoice).toMatchObject({resumeKey:'proliferate',controller:'player',min:0,max:3,payload:{phaseOutProliferated:true}});
  a=resumeRequest(a,a.pendingResolutionChoice,['player_Grizzly_Bears','ai_Jace_Beleren'],ctx).state;
  expect(onField(a,'player','player_Grizzly_Bears').counters['+1/+1']).toBe(3);
  expect(onField(a,'ai','ai_Jace_Beleren').counters.loyalty).toBe(4);
  const second=a.pendingResolutionChoice;
  expect(second).toMatchObject({resumeKey:'phaseOutProliferated',kind:'cards',controller:'player',min:0,max:1,sourceCardName:'Ripples of Potential'});
  expect(second.cards.map(c=>c.name)).toEqual(['Grizzly Bears']);
  expect(canRestorePendingRequests(a)).toBe(true);
  a=resumeRequest(a,second,['player_Grizzly_Bears'],ctx).state;
  expect(a.pendingResolutionChoice).toBeFalsy();
  expect(names(a.playerBattlefield)).toEqual(['Llanowar Elves','Sol Ring']);
  expect(names(a.playerPhasedOut)).toEqual(['Grizzly Bears']);
  expect(onField({playerBattlefield:a.playerPhasedOut},'player','player_Grizzly_Bears').counters['+1/+1']).toBe(3);
  expect(names(a.playerGraveyard)).toEqual(['Ripples of Potential']);
  expect(log(a)).toMatch(/"Ripples of Potential": PLAYER chooses which of "Grizzly Bears" phase out\./);
 });
 it('choosing none leaves everything where it is; a proliferate that grew nothing of your own offers no choice',()=>{
  let s=table();
  let a=resolveScriptedItem(s,s.stack[0],ctx).state;
  a=resumeRequest(a,a.pendingResolutionChoice,['player_Grizzly_Bears','player_Llanowar_Elves'],ctx).state;
  expect(a.pendingResolutionChoice.cards.map(c=>c.name).sort()).toEqual(['Grizzly Bears','Llanowar Elves']);
  a=resumeRequest(a,a.pendingResolutionChoice,[],ctx).state;
  expect(a.pendingResolutionChoice).toBeFalsy();
  expect(names(a.playerBattlefield)).toEqual(['Grizzly Bears','Llanowar Elves','Sol Ring']);
  expect(a.playerPhasedOut||[]).toEqual([]);
  expect(log(a)).toMatch(/"Ripples of Potential": PLAYER phases nothing out\./);
  s=table();
  a=resolveScriptedItem(s,s.stack[0],ctx).state;
  a=resumeRequest(a,a.pendingResolutionChoice,['ai_Jace_Beleren'],ctx).state;
  expect(a.pendingResolutionChoice).toBeFalsy();
  expect(names(a.playerBattlefield)).toEqual(['Grizzly Bears','Llanowar Elves','Sol Ring']);
  expect(names(a.playerGraveyard)).toEqual(['Ripples of Potential']);
  expect(log(a)).toMatch(/no permanent PLAYER controls had a counter put on it — nothing phases out\./);
 });
 it('an engine seat hides its grown permanents when it cast the spell in response to another seat, and leaves them out otherwise',()=>{
  const ripples=card('Ripples of Potential','ai');
  const threat={instanceId:'stack_threat',card:card('Serra Angel','ai2'),controller:'ai2',targetCardId:null,countered:false};
  const base={aiBattlefield:[card('Grizzly Bears','ai',{counters:{'+1/+1':2}}),card('Sol Ring','ai')],playerBattlefield:[card('Jace Beleren','player',{counters:{loyalty:3}})]};
  let s=fourSeatState({...base,stack:[threat,spellItem(ripples,'ai')]});
  let a=resolveScriptedItem(s,s.stack[1],ctx).state;
  expect(a.pendingResolutionChoice).toBeFalsy();
  expect(names(a.aiBattlefield)).toEqual(['Sol Ring']);
  expect(names(a.aiPhasedOut)).toEqual(['Grizzly Bears']);
  expect(a.aiPhasedOut[0].counters['+1/+1']).toBe(3);
  expect(onField(a,'player','player_Jace_Beleren').counters.loyalty).toBe(3);
  expect(a.stack.map(i=>i.instanceId)).toEqual(['stack_threat']);
  s=fourSeatState({...base,stack:[spellItem(ripples,'ai')]});
  a=resolveScriptedItem(s,s.stack[0],ctx).state;
  expect(names(a.aiBattlefield)).toEqual(['Grizzly Bears','Sol Ring']);
  expect(a.aiPhasedOut||[]).toEqual([]);
  expect(log(a)).toMatch(/"Ripples of Potential": AI leaves "Grizzly Bears" on the battlefield\./);
 });
});
