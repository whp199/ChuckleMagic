import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-graveyard-triggers.json';
import {fourSeatState,SEATS,bear,perm,human} from './deckd.fixture';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice} from '../resolutionChoices';
import {emitEvent} from '../events';
import {observeGraveyardArrivals} from '../graveyardArrivals';
import {runCleanupStep} from '../cleanupStep';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
const card=(name,side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,enteredAt:1,counters:{},...over});
const frog=(side='ai2',over={})=>card('The Gitrog Monster',side,over),chief=(side='ai2',n=3,over={})=>card('Bloodchief Ascension',side,{counters:{quest:n},...over});
const library=(side,names=['Forest','Swamp','Sol Ring','Mountain','Forest','Sol Ring'])=>names.map((name,i)=>card(name,side,{instanceId:side+'_library'+i}));
const state=over=>fourSeatState({...Object.fromEntries(SEATS.map(side=>[side+'Library',library(side)])),...over});
const mutate=(s,m)=>applyMutations(s,m,s.activePlayer,{forceStackTriggers:true});
const mill=(s,side='ai2',amount=1)=>mutate(s,[{type:'MILL',controller:side,amount}]);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{forceStackTriggers:true});expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const settle=s=>{for(let i=0;s.stack.length&&i<60;i++){s=resolve(s);if(s.pendingResolutionChoice)break;}return s;};
const step=(s,type,side=s.activePlayer)=>emitEvent({...s,activePlayer:side,currentPhase:type==='endStep'?'end':'upkeep'},{type,controller:side},{forceStackTriggers:true}).state;
const restore=async s=>{expect(canRestorePendingRequests(s)).toBe(true);const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);for(const side of SEATS)expect(fromView(viewFor(loaded.state,side),side)).toEqual(loaded.state);return loaded.state;};
const cast=(s,side,c,targetCardId)=>fromView(applyAiAction(viewFor({...s,activePlayer:side,priorityPlayer:side,[side+'Hand']:[c],[side+'ManaPool']:{R:1}},side),swapAction({type:'CAST_SPELL',cardId:c.instanceId,targetCardId},side,'ai')).state,side);

describe('graveyard arrivals from anywhere',()=>{
 it.each(SEATS)('%s Gitrog draws once for a simultaneous mill containing multiple lands',side=>{
  const s=state({[side+'Battlefield']:[frog(side)]}),pending=mill(s,side,3);expect(pending.stack).toHaveLength(1);expect(pending.stack[0].triggerContext.subjects).toHaveLength(2);
  const done=resolve(pending);expect(done[side+'Hand']).toHaveLength(1);expect(done[side+'Graveyard']).toHaveLength(3);
  expect(mill(s,SEATS.find(v=>v!==side),3).stack).toEqual([]);
  const split=mutate(s,[{type:'MILL',controller:side,amount:1},{type:'MILL',controller:side,amount:1}]);expect(split.stack).toHaveLength(2);expect(settle(split)[side+'Hand']).toHaveLength(2);
 });
 it.each(SEATS)('%s Bloodchief drains the owner of each arriving opponent card',side=>{
  const opponent=SEATS.find(v=>v!==side),s=state({[side+'Battlefield']:[chief(side)]}),pending=mill(s,opponent,3);expect(pending.stack).toHaveLength(3);
  const done=settle(pending);expect(done[opponent+'Life']).toBe(34);expect(done[side+'Life']).toBe(46);
  for(const other of SEATS.filter(v=>v!==side&&v!==opponent))expect(done[other+'Life']).toBe(40);
  expect(mill(s,side,3).stack).toEqual([]);
 });
 it('discarded lands form one batch; a later arrival of the same card is a new event',()=>{
  const cards=library('ai2').slice(0,3).map(c=>({...c,instanceId:c.instanceId+'_hand'})),s=state({ai2Battlefield:[frog()],ai3Battlefield:[chief('ai3')],ai2Hand:cards});
  const pending=mutate(s,[{type:'DISCARD_SELECTED',subjects:[{controller:'ai2',cardIds:cards.map(c=>c.instanceId)}]}]);expect(pending.stack.filter(i=>i.controller==='ai2')).toHaveLength(1);expect(pending.stack.filter(i=>i.controller==='ai3')).toHaveLength(3);
  const same=observeGraveyardArrivals(s,pending);expect(same.stack).toHaveLength(4);
  const back=mutate(mutate(settle(pending),[{type:'MOVE_CARD',cardId:cards[0].instanceId,to:'hand'}]),[{type:'MOVE_CARD',cardId:cards[0].instanceId,to:'graveyard'}]);expect(back.stack).toHaveLength(2);
 });
 it('real spells enter the graveyard on resolution or countering, while spell copies and tokens do not count',()=>{
  const s=state({ai3Battlefield:[chief('ai3')]}),bolt=card('Lightning Bolt','ai2'),paid=cast(s,'ai2',bolt,'ai');expect(paid.stack).toHaveLength(1);
  for(const castState of [paid,{...paid,stack:paid.stack.map(i=>({...i,countered:true}))}]){const pending=resolve(castState);expect(pending.stack).toHaveLength(1);expect(pending.ai2Graveyard[0].name).toBe('Lightning Bolt');expect(resolve(pending).ai2Life).toBe(38);}
  const copied={...paid,stack:paid.stack.map(i=>({...i,isCopy:true,card:{...i.card,isCopy:true}}))};expect(resolve(copied).stack).toEqual([]);
  const token=bear('ai2','token',{isToken:true});expect(mutate({...s,ai2Battlefield:[token]},[{type:'MOVE_CARD',cardId:token.instanceId,to:'graveyard'}]).stack).toEqual([]);
 });
 it('from-anywhere observers use the battlefield after a simultaneous departure',()=>{
  const s=state({ai2Battlefield:[frog(),card('Forest')],ai3Battlefield:[chief('ai3'),bear('ai3')]}),dead=mutate(s,[{type:'DESTROY_ALL',filter:{types:['permanent'],side:'all'}}]);
  expect(dead.stack).toEqual([]);expect(dead.ai2Battlefield).toEqual([]);expect(dead.ai3Battlefield).toEqual([]);
 });
 it('uses printed graveyard types and death characteristics for Teysa’s doubling',()=>{
  const teysa=perm('ai2','teysa','Teysa Karlov','Legendary Creature — Human Advisor',{power:'2',toughness:'4',rulesText:'If a creature dying causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time.'});
  const land=card('Forest','ai2',{typeLine:'Basic Land Creature — Forest',originalTypeLine:'Basic Land — Forest',power:'3',toughness:'3',originalPower:null,originalToughness:null}),s=state({ai2Battlefield:[frog(),teysa,land]});
  const dead=mutate(s,[{type:'MOVE_CARD',cardId:land.instanceId,to:'graveyard'}]);expect(dead.stack).toHaveLength(2);
  expect(mill(s).stack).toHaveLength(1);
  const copied=card('Forest','ai2',{copyOriginal:{name:'Sol Ring',typeLine:'Artifact',rulesText:'{T}: Add {C}{C}.',power:null,toughness:null}});
  expect(mutate(state({ai2Battlefield:[frog(),copied]}),[{type:'MOVE_CARD',cardId:copied.instanceId,to:'graveyard'}]).stack).toEqual([]);
 });
 it('silenced and phased observers do not trigger; countered Gitrog triggers do not draw',()=>{
  const f=frog(),song=perm('ai3','song','Song of the Dryads','Enchantment — Aura',{attachedTo:f.instanceId,rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.'});
  for(const board of [[{...f,phasedOut:true}],[f,song]])expect(mill(state({ai2Battlefield:board})).stack).toEqual([]);
  const pending=mill(state({ai2Battlefield:[f]}));expect(resolve({...pending,stack:pending.stack.map(i=>({...i,countered:true}))}).ai2Hand).toEqual([]);
 });
 it('checks Bloodchief’s quest threshold when triggering and again with last known counters on resolution',()=>{
  for(const n of [0,2])expect(mill(state({ai2Battlefield:[chief('ai2',n)]}),'ai3').stack).toEqual([]);
  const ch=chief(),pending=mill(state({ai2Battlefield:[ch]}),'ai3');
  const lowered=mutate(pending,[{type:'REMOVE_COUNTER',cardId:ch.instanceId,counterType:'quest',amount:1}]);expect(settle(lowered).ai3Life).toBe(40);
  const gone=mutate(pending,[{type:'MOVE_CARD',cardId:ch.instanceId,to:'graveyard'}]);expect(settle(gone).ai3Life).toBe(38);
  const lowerGone=mutate(lowered,[{type:'MOVE_CARD',cardId:ch.instanceId,to:'graveyard'}]);expect(settle(lowerGone).ai3Life).toBe(40);
  const blink=mutate(mutate(pending,[{type:'MOVE_CARD',cardId:ch.instanceId,to:'exile'}]),[{type:'MOVE_CARD',cardId:ch.instanceId,to:'battlefield',controller:'ai2'}]);expect(settle(blink).ai3Life).toBe(38);expect(blink.ai2Battlefield[0].counters.quest||0).toBe(0);
 });
 it.each(SEATS)('%s can restore and decline or accept its optional drain',async side=>{
  const opponent=SEATS.find(v=>v!==side),pending=resolve(mill(human(state({[side+'Battlefield']:[chief(side)]}),side),opponent));expect(pending.pendingResolutionChoice?.resumeKey).toBe('graveyardDrain');
  const saved=await restore(pending);expect(answerResolutionChoice(saved,1)[opponent+'Life']).toBe(40);const done=answerResolutionChoice(saved,0);expect(done[opponent+'Life']).toBe(38);expect(done[side+'Life']).toBe(42);
 });
 it('a life lock prevents paying the optional life-loss cost, while blocked life gain does not stop the drain',()=>{
  const protectedState=mutate(state({ai2Battlefield:[chief()]}),[{type:'GRANT_PLAYER_PROTECTION',side:'ai3',everything:true,lifeLock:true,sourceName:"Teferi's Protection"}]);
  const blocked=settle(mill(protectedState,'ai3'));expect(blocked.ai3Life).toBe(40);expect(blocked.ai2Life).toBe(40);
  const torment=perm('ai','torment','Everlasting Torment','Enchantment',{rulesText:"Players can't gain life.\nDamage can't be prevented."});
  const drained=settle(mill(state({ai2Battlefield:[chief()],aiBattlefield:[torment]}),'ai3'));expect(drained.ai3Life).toBe(38);expect(drained.ai2Life).toBe(40);
 });
 it('player protection without a life lock does not prevent the untargeted drain',()=>{
  const protectedState=mutate(state({ai2Battlefield:[chief()]}),[{type:'GRANT_PLAYER_PROTECTION',side:'ai3',everything:true}]);
  expect(settle(mill(protectedState,'ai3')).ai3Life).toBe(38);
 });
 it('Bloodchief and Mindcrank continue their actual trigger loop until that opponent leaves the game',()=>{
  const s=state({ai2Battlefield:[chief(),card('Mindcrank')],ai3Life:6,ai3Library:library('ai3',Array(12).fill('Forest'))}),done=settle(mill(s,'ai3'));
  expect(done.seats.ai3.eliminated).toBeTruthy();expect(done.ai2Life).toBe(46);expect(done.playerLife).toBe(40);expect(done.aiLife).toBe(40);expect(done.stack).toEqual([]);
 });
 it('a controlled permanent goes to its owner’s graveyard and drains that owner',()=>{
  const stolen=card('Sol Ring','ai3'),s=state({ai2Battlefield:[chief(),stolen]});
  const pending=mutate(s,[{type:'MOVE_CARD',cardId:stolen.instanceId,to:'graveyard'}]);expect(pending.ai3Graveyard).toHaveLength(1);expect(resolve(pending).ai3Life).toBe(38);
 });
 it('the end-step quest counter uses one opponent’s life lost over the whole turn, not net life change',()=>{
  const s=state({ai2Battlefield:[chief('ai2',0)]});
  const split=mutate(s,[{type:'CHANGE_LIFE',target:'ai',amount:-1},{type:'CHANGE_LIFE',target:'ai3',amount:-1}]);expect(step(split,'endStep').stack).toEqual([]);
  const lost=mutate(s,[{type:'CHANGE_LIFE',target:'ai3',amount:-3},{type:'CHANGE_LIFE',target:'ai3',amount:5}]),pending=step(lost,'endStep','player');expect(pending.stack).toHaveLength(1);expect(resolve(pending).ai2Battlefield[0].counters.quest).toBe(1);
 });
 it.each(SEATS)('%s restores the optional end-step counter choice',async side=>{
  const opponent=SEATS.find(v=>v!==side),s=human(state({[side+'Battlefield']:[chief(side,2)]}),side),lost=mutate(s,[{type:'CHANGE_LIFE',target:opponent,amount:-2}]),pending=resolve(step(lost,'endStep',opponent));
  expect(pending.pendingResolutionChoice?.resumeKey).toBe('counterChange');const saved=await restore(pending);expect(answerResolutionChoice(saved,1)[side+'Battlefield'][0].counters.quest).toBe(2);expect(answerResolutionChoice(saved,0)[side+'Battlefield'][0].counters.quest).toBe(3);
 });
 it.each(SEATS)('%s pays Gitrog’s upkeep with its own land, then resolves the resulting draw',side=>{
  const s=state({[side+'Battlefield']:[frog(side),card('Forest',side)]}),pending=step(s,'upkeep',side);expect(pending.stack).toHaveLength(1);
  const paid=resolve(pending);expect(paid[side+'Battlefield'].map(c=>c.name)).toEqual(['The Gitrog Monster']);expect(paid.stack).toHaveLength(1);expect(resolve(paid)[side+'Hand']).toHaveLength(1);
  expect(step(s,'upkeep',SEATS.find(v=>v!==side)).stack).toEqual([]);
 });
 it('the human’s upkeep land choice is saved, may be declined, and no land sacrifices Gitrog',async()=>{
  const s=human(state({ai2Battlefield:[frog(),card('Forest')]}),'ai2'),pending=resolve(step(s,'upkeep','ai2'));expect(pending.pendingResolutionChoice?.resumeKey).toBe('upkeepSacrifice');
  const saved=await restore(pending),declined=answerResolutionChoice(saved,[]);expect(declined.ai2Battlefield.map(c=>c.name)).toEqual(['Forest']);expect(declined.stack).toEqual([]);
  const paid=answerResolutionChoice(saved,[saved.ai2Battlefield[1].instanceId]);expect(paid.stack).toHaveLength(1);expect(paid.ai2Battlefield.map(c=>c.name)).toEqual(['The Gitrog Monster']);
  const noLand=resolve(step(state({ai2Battlefield:[frog()]}),'upkeep','ai2'));expect(noLand.ai2Battlefield).toEqual([]);expect(noLand.ai2Graveyard[0].name).toBe('The Gitrog Monster');
 });
 it('Gitrog cannot sacrifice a new visit or a permanent another player now controls',()=>{
  const f=frog(),pending=step(state({ai2Battlefield:[f]}),'upkeep','ai2');
  for(const mutations of [[{type:'MOVE_CARD',cardId:f.instanceId,to:'exile'},{type:'MOVE_CARD',cardId:f.instanceId,to:'battlefield',controller:'ai2'}],[{type:'GAIN_CONTROL',cardId:f.instanceId,controller:'ai3'}]]){
   const changed=mutations.reduce((s,m)=>mutate(s,[m]),pending),done=resolve(changed);expect(SEATS.flatMap(side=>done[side+'Battlefield']).some(c=>c.name===f.name)).toBe(true);
  }
 });
 it('Gitrog’s actual cleanup draw requires another discard before the turn can advance',()=>{
  const hand=[card('Forest','player'),...Array.from({length:7},(_,i)=>card('Sol Ring','player',{instanceId:'ring'+i}))],s=human(state({activePlayer:'player',priorityPlayer:'player',currentPhase:'end',playerBattlefield:[frog('player')],playerHand:hand}),'player');
  const first=runCleanupStep(s);const trigger=answerResolutionChoice(first,[hand[0].instanceId]);expect(trigger.stack).toHaveLength(1);expect(trigger.currentPhase).toBe('cleanup');
  const drawn=resolve(trigger);expect(drawn.playerHand).toHaveLength(8);const repeated=runCleanupStep(drawn);expect(repeated.pendingResolutionChoice.resumeKey).toBe('cleanupDiscard');
  const done=answerResolutionChoice(repeated,['ring0']);expect(done.currentPhase).toBe('untap');expect(done.activePlayer).not.toBe('player');expect(done.playerHand).toHaveLength(7);
 });
});
