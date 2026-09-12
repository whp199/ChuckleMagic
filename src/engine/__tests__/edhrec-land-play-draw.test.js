import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-land-play-draw.json';
import {fourSeatState,basic,human,SEATS,perm} from './deckd.fixture';
import {emitEvent} from '../events';
import {enterBattlefield,applyMutations,completeAsEntersChoice} from '../mutations';
import {enterPlayedLand} from '../landPlay';
import {resolveScriptedItem} from '../resolution';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {phaseOutPermanents} from '../phasing';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {toScenario,loadScenario} from '../../services/scenario';
const mine='Howling Mine',growth='Burgeoning';
const card=(name,side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,enteredAt:1,counters:{},tapped:false,...over});
const land=(side,id='forest')=>basic(side,id,'Forest','G');
const library=side=>Array.from({length:10},(_,i)=>land(side,'lib'+i));
const setup=(over={})=>fourSeatState(Object.fromEntries([...SEATS.map(side=>[side+'Library',library(side)]),...Object.entries(over)]));
const step=(s,side)=>emitEvent({...s,activePlayer:side,currentPhase:'draw'},{type:'drawStep',controller:side}).state;
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const change=(s,...m)=>applyMutations(s,m,s.activePlayer,{forceStackTriggers:true});
const play=(s,c)=>fromView(applyAiAction(viewFor(s,c.owner),swapAction({type:'PLAY_LAND',cardId:c.instanceId},c.owner,'ai')).state,c.owner);

describe('Howling Mine draw-step observer',()=>{
 it.each(SEATS)('draws only for %s on that player’s draw step, after a response window',side=>{
  const s=step(setup({ai2Battlefield:[card(mine)]}),side);expect(s.stack).toHaveLength(1);expect(s.stack[0].controller).toBe('ai2');
  expect(s[side+'Hand']).toEqual([]);const done=resolve(s);
  for(const seat of SEATS)expect(done[seat+'Hand']).toHaveLength(seat===side?1:0);
 });
 it('does not trigger while tapped, phased out, or without abilities',()=>{
  const c=card(mine);expect(step(setup({ai2Battlefield:[{...c,tapped:true}]}),'ai3').stack).toEqual([]);
  expect(step(phaseOutPermanents(setup({ai2Battlefield:[c]}),[c.instanceId]).state,'ai3').stack).toEqual([]);
  const song=perm('ai3','song','Song of the Dryads','Enchantment — Aura',{attachedTo:c.instanceId,rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.'});
  expect(step(setup({ai2Battlefield:[c],ai3Battlefield:[song]}),'ai3').stack).toEqual([]);
 });
 it('rechecks its tapped state, with last known information after removal and blinking',()=>{
  const c=card(mine),s=step(setup({ai2Battlefield:[c]}),'ai3');
  const tapped=change(s,{type:'TAP_UNTAP_CARD',cardId:c.instanceId,tapped:true});expect(resolve(tapped).ai3Hand).toEqual([]);
  expect(resolve(change(s,{type:'MOVE_CARD',cardId:c.instanceId,to:'graveyard'})).ai3Hand).toHaveLength(1);
  const departed=change(tapped,{type:'MOVE_CARD',cardId:c.instanceId,to:'exile'});
  expect(resolve(departed).ai3Hand).toEqual([]);
  expect(resolve(change(departed,{type:'MOVE_CARD',cardId:c.instanceId,to:'battlefield',controller:'ai2'})).ai3Hand).toEqual([]);
  expect(resolve(phaseOutPermanents(tapped,[c.instanceId]).state).ai3Hand).toEqual([]);
 });
 it('keeps independent triggers for multiple Mines and obeys counters and draw replacements',()=>{
  const s=step(setup({ai2Battlefield:[card(mine),card(mine,'ai2',{instanceId:'second'})]}),'ai3');expect(s.stack).toHaveLength(2);
  expect(resolve(resolve(s)).ai3Hand).toHaveLength(2);
  expect(resolve({...s,stack:[{...s.stack[0],countered:true}]}).ai3Hand).toEqual([]);
  const archive=perm('ai3','archive',"Alhammarret's Archive",'Legendary Artifact',{rulesText:'If you would draw a card except the first one you draw in each of your draw steps, draw two cards instead.'});
  const doubled=step(setup({ai3Battlefield:[archive],ai2Battlefield:[card(mine)],drawsThisTurn:{ai3:1}}),'ai3');
  expect(resolve(doubled).ai3Hand).toHaveLength(2);
 });
});

describe('Burgeoning land-play observer',()=>{
 it.each(SEATS)('%s plays a land through the actual action; each opponent can put one without consuming a land play',side=>{
  let s=setup({activePlayer:side,priorityPlayer:side});
  for(const seat of SEATS){s[seat+'Battlefield']=[card(growth,seat)];s[seat+'Hand']=[land(seat)];}
  s=play(s,land(side));expect(s.stack).toHaveLength(3);expect(s.landsPlayedThisTurn).toBe(1);
  expect(s[side+'Battlefield']).toHaveLength(2);
  for(let i=0;i<3;i++)s=resolve(s);
  for(const seat of SEATS){expect(s[seat+'Battlefield']).toHaveLength(2);expect(s[seat+'Hand']).toEqual([]);}
  expect(s.stack).toEqual([]);expect(s.landsPlayedThisTurn).toBe(1);
 });
 it('putting or returning a land onto the battlefield does not count as playing it',()=>{
  const c=card(growth),s=setup({ai2Battlefield:[c],ai2Hand:[land('ai2')],ai3Graveyard:[land('ai3')]});
  expect(enterBattlefield(s,land('ai3','effect'),'ai3').stack).toEqual([]);
  expect(change(s,{type:'MOVE_CARD',cardId:'ai3_forest',to:'battlefield',controller:'ai3'}).stack).toEqual([]);
 });
 it('supports legal plays from graveyard and library top, and ignores phased or silenced listeners',()=>{
  for(const zone of ['Graveyard','Library']){
   const rulesText=zone==='Graveyard'?'You may play lands from your graveyard.':'You may play lands from the top of your library.';
   const source=perm('ai3','permission','Land permission','Artifact',{rulesText});
   const s=setup({activePlayer:'ai3',priorityPlayer:'ai3',ai3Battlefield:[source],['ai3'+zone]:[land('ai3')],ai2Battlefield:[card(growth)],ai2Hand:[land('ai2')]});
   expect(play(s,land('ai3')).stack).toHaveLength(1);
  }
  const c=card(growth),s=setup({activePlayer:'ai3',priorityPlayer:'ai3',ai3Hand:[land('ai3')],ai2Battlefield:[c]});
  expect(play(phaseOutPermanents(s,[c.instanceId]).state,land('ai3')).stack).toEqual([]);
 });
 it('offers the human an optional land selection, and survives source removal',()=>{
  const c=card(growth,'player'),s=enterPlayedLand(human(setup({playerBattlefield:[c],playerHand:[land('player')]}),'player'),land('ai3'),'ai3',false);
  const pending=change(s,{type:'MOVE_CARD',cardId:c.instanceId,to:'graveyard'}),r=resolveScriptedItem(pending,pending.stack[0]);
  expect(r.handled).toBe(true);expect(r.requests).toMatchObject([{type:'cardPick',zone:'playerHand',count:1,min:0,action:'putToBattlefield'}]);
  const none=resolve({...s,playerHand:[]});expect(none.stack).toEqual([]);
 });
 it('waits for an as-enters choice and preserves the land-play event in a capture',async()=>{
  const cavern=card('Cavern of Souls','player');
  const s=enterPlayedLand(human(setup({ai3Battlefield:[card(growth,'ai3')],ai3Hand:[land('ai3')]}),'player'),cavern,'player',false);
  expect(s.pendingAsEntersChoice).toBeTruthy();expect(s.stack).toEqual([]);expect(canRestorePendingRequests(s)).toBe(true);
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);
  const entered=completeAsEntersChoice(loaded.state,'Elf');expect(entered.playerBattlefield[0].chosenType).toBe('Elf');expect(entered.stack).toHaveLength(1);
  expect(resolve(entered).ai3Battlefield).toHaveLength(2);
  expect(fromView(viewFor(s,'ai3'),'ai3').pendingAsEntersChoice).toEqual(s.pendingAsEntersChoice);
 });
});
