import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-look-choices.json';
import {fourSeatState,SEATS,human} from './deckd.fixture';
import {applyMutations,enterBattlefield} from '../mutations';
import {enterPlayedLand} from '../landPlay';
import {resolveScriptedItem} from '../resolution';
import {applyAiAction} from '../aiExecutor';
import {answerResolutionChoice} from '../resolutionChoices';
import {viewFor,fromView,swapAction} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {compileAbilities,decisionServedTrigger,compiledSpellEffects,activatableAbilities} from '../abilities';
import {preconCard} from './precon-helpers';
const card=(name,side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,counters:{},...over});
const setup=(side='ai2',over={})=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'ManaPool']:{U:1,B:1,C:2},
 [side+'Library']:['Forest','Island','Swamp','Sol Ring','Grizzly Bears'].map(n=>card(n,side)),...over});
const names=cards=>cards.map(c=>c.name);
const cast=(s,name)=>fromView(applyAiAction(viewFor({...s,[s.activePlayer+'Hand']:[card(name,s.activePlayer)]},s.activePlayer),swapAction({type:'CAST_SPELL',cardId:s.activePlayer+'_'+name},s.activePlayer,'ai')).state,s.activePlayer);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const choose=(s,names)=>answerResolutionChoice(s,names.map(n=>s.pendingResolutionChoice.cards.find(c=>c.name===n).instanceId));
const save=async s=>{expect(canRestorePendingRequests(s)).toBe(true);const r=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(r.warnings).toEqual([]);return r.state;};
describe('scry and surveil choices and instruction order',()=>{
 it.each(SEATS)('%s pays for Doom Whisperer before its surveil ability resolves',side=>{
  const source=card('Doom Whisperer',side),s=setup(side,{[side+'Battlefield']:[source]});
  const action={type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:activatableAbilities(source)[0].id};
  const paid=fromView(applyAiAction(viewFor(s,side),swapAction(action,side,'ai')).state,side);
  expect(paid[side+'Life']).toBe(38);expect(paid[side+'Graveyard']).toEqual([]);expect(paid.stack).toHaveLength(1);
  const done=resolve(paid);expect(names(done[side+'Graveyard'])).toEqual(['Forest','Island']);expect(done[side+'Life']).toBe(38);
 });
 it.each(SEATS)('%s resolves paid Preordain using only its own library',side=>{
  const s=resolve(cast(setup(side),'Preordain'));expect(s[side+'ManaPool'].U).toBe(0);expect(names(s[side+'Hand'])).toEqual(['Forest']);
  expect(names(s[side+'Library'])).toEqual(['Island','Swamp','Sol Ring','Grizzly Bears']);expect(names(s[side+'Graveyard'])).toEqual(['Preordain']);
  for(const other of SEATS.filter(o=>o!==side))expect(s[other+'Hand']).toEqual([]);
 });
 it('Preordain waits for the complete top order, captures it, then draws the chosen top card',async()=>{
  let s=resolve(cast(human(setup('player'),'player'),'Preordain'));expect(s.playerHand).toEqual([]);expect(s.playerGraveyard).toEqual([]);
  expect(s.pendingResolutionChoice).toMatchObject({resumeKey:'lookOrder',max:2,payload:{stage:'choose'}});s=await save(s);s=choose(s,[]);
  expect(s.pendingResolutionChoice.orderCards).toBe(true);s=await save(s);for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);
  expect(answerResolutionChoice(s,['player_Forest'])).toBe(s);s=choose(s,['Island','Forest']);expect(names(s.playerHand)).toEqual(['Island']);
  expect(names(s.playerLibrary)).toEqual(['Forest','Swamp','Sol Ring','Grizzly Bears']);expect(names(s.playerGraveyard)).toEqual(['Preordain']);
 });
 it('orders both bottomed cards before drawing and refuses altered capture card identities',async()=>{
  let s=resolve(cast(human(setup('player'),'player'),'Preordain'));s=choose(s,['Forest','Island']);expect(s.pendingResolutionChoice.payload.stage).toBe('moved');
  expect(canRestorePendingRequests({...s,playerLibrary:[...s.playerLibrary].reverse()})).toBe(false);s=await save(s);s=choose(s,['Island','Forest']);
  expect(names(s.playerHand)).toEqual(['Swamp']);expect(names(s.playerLibrary)).toEqual(['Sol Ring','Grizzly Bears','Island','Forest']);
 });
 it.each([['Opt',1],['Read the Bones',2]])('%s postpones draw and later life changes until after scry', (name,draws)=>{
  let s=resolve(cast(human(setup('player'),'player'),name));expect(s.playerHand).toEqual([]);expect(s.playerLife).toBe(40);
  s=choose(s,['Forest']);expect(names(s.playerHand)).toEqual(draws===1?['Island']:['Island','Swamp']);expect(s.playerLife).toBe(name==='Read the Bones'?38:40);
  expect(names(s.playerGraveyard)).toEqual([name]);
 });
 it('Serum Visions draws before opening its scry choice',()=>{
  let s=resolve(cast(human(setup('player'),'player'),'Serum Visions'));expect(names(s.playerHand)).toEqual(['Forest']);expect(names(s.pendingResolutionChoice.cards)).toEqual(['Island','Swamp']);
  s=choose(s,['Island']);expect(names(s.playerLibrary)).toEqual(['Swamp','Sol Ring','Grizzly Bears','Island']);expect(s.playerHand).toHaveLength(1);
 });
 it('Consider can keep or bin the card before its draw; surveilling is not milling',()=>{
  for(const bin of [false,true]){let s=resolve(cast(human(setup('player'),'player'),'Consider'));s=choose(s,bin?['Forest']:[]);
   expect(names(s.playerHand)).toEqual([bin?'Island':'Forest']);expect(names(s.playerGraveyard)).toEqual(bin?['Forest','Consider']:['Consider']);
   if(bin)expect(s.playerGraveyard[0].milledTurn).toBeDefined();expect(s.logHistory.some(l=>/mills/.test(l))).toBe(false);
  }
 });
 it('surveil moves a group together, preserves graveyard order and emits one Gitrog trigger for two lands',async()=>{
  let s=human(setup('player',{playerBattlefield:[card('The Gitrog Monster','player')]}),'player');
  s=applyMutations(s,[{type:'LOOK_TOP',mode:'surveil',amount:2,sourceName:'Doom Whisperer'}],'player');s=choose(s,['Forest','Island']);s=await save(s);s=choose(s,['Island','Forest']);
  expect(names(s.playerGraveyard)).toEqual(['Island','Forest']);expect(s.stack).toHaveLength(1);expect(s.stack[0].card.originalCard.name).toBe('The Gitrog Monster');
  expect(s.playerHand).toEqual([]);s=resolve(s);expect(names(s.playerHand)).toEqual(['Swamp']);
 });
 it('surveil can keep and reorder every examined card',()=>{
  let s=applyMutations(human(setup('player'),'player'),[{type:'LOOK_TOP',mode:'surveil',amount:2}],'player');s=choose(s,[]);s=choose(s,['Island','Forest']);
  expect(names(s.playerLibrary)).toEqual(['Island','Forest','Swamp','Sol Ring','Grizzly Bears']);expect(s.playerGraveyard).toEqual([]);
 });
 it('empty and undersized libraries finish without phantom choices or premature spell disposal',()=>{
  for(const n of [0,1]){let s=setup('player');s.playerLibrary=s.playerLibrary.slice(0,n);s=resolve(cast(human(s,'player'),'Preordain'));
   if(n)s=choose(s,[]);expect(s.pendingResolutionChoice).toBeFalsy();expect(s.playerHand).toHaveLength(n);if(n)expect(s.playerGraveyard.some(c=>c.name==='Preordain')).toBe(true);else expect(s.seats.player.eliminated).toBeTruthy();
  }
 });
 it('a draw reveal followed by scry retains all later instructions through both parked choices',async()=>{
  const drawn=preconCard('Sister Repentia','player');let s=human(setup('player',{playerLibrary:[drawn,...setup('player').playerLibrary]}),'player');
  s=applyMutations(s,[{type:'DRAW_CARDS',amount:1},{type:'LOOK_TOP',mode:'scry',amount:2},{type:'CHANGE_LIFE',target:'player',amount:-2}],'player');
  expect(s.pendingResolutionChoice.resumeKey).toBe('firstDrawReveal');s=answerResolutionChoice(s,1);expect(s.pendingResolutionChoice.resumeKey).toBe('lookOrder');expect(s.playerLife).toBe(40);
  s=await save(s);s=choose(s,['Forest']);expect(s.playerLife).toBe(38);expect(names(s.playerHand)).toEqual(['Sister Repentia']);expect(names(s.playerLibrary)[0]).toBe('Island');
 });
 it('scry followed by a draw reveal waits to dispose of the spell until the draw finishes',async()=>{
  const drawn=preconCard('Sister Repentia','player');let s=human(setup('player',{playerLibrary:[drawn,...setup('player').playerLibrary]}),'player');s=resolve(cast(s,'Opt'));
  s=choose(s,[]);expect(s.pendingResolutionChoice.resumeKey).toBe('firstDrawReveal');expect(s.playerGraveyard).toEqual([]);s=await save(s);s=answerResolutionChoice(s,1);
  expect(names(s.playerHand)).toEqual(['Sister Repentia']);expect(names(s.playerGraveyard)).toEqual(['Opt']);
 });
 it('two consecutive looks resume once each and preserve a final draw',()=>{
  let s=applyMutations(human(setup('player'),'player'),[{type:'LOOK_TOP',amount:1,mode:'scry'},{type:'LOOK_TOP',amount:1,mode:'surveil'},{type:'DRAW_CARDS',amount:1}],'player');
  s=choose(s,['Forest']);expect(s.playerHand).toEqual([]);expect(s.pendingResolutionChoice.payload.mode).toBe('surveil');s=choose(s,['Island']);
  expect(names(s.playerHand)).toEqual(['Swamp']);expect(names(s.playerGraveyard)).toEqual(['Island']);expect(names(s.playerLibrary)).toEqual(['Sol Ring','Grizzly Bears','Forest']);
 });
 it('copies cease and flashback exiles after the final look choice',()=>{
  for(const copy of [false,true]){let s=cast(human(setup('player'),'player'),'Opt');if(copy)s.stack[0].card.isCopy=true;
   s=resolveScriptedItem(s,s.stack[0],{exileOnResolve:true}).state;s=choose(s,[]);expect(s.playerGraveyard).toEqual([]);expect(s.playerExile).toHaveLength(copy?0:1);expect(s.playerHand).toHaveLength(1);
  }
 });
});
describe('scry and surveil land triggers',()=>{
 const lands=fixture.cards.filter(c=>/\bLand\b/.test(c.typeLine)&&/When this land enters, (scry|surveil) 1/.test(c.rulesText));
 it.each(lands.map(c=>c.name))('%s enters tapped, then its actual ability resolves',name=>{
  const s=enterBattlefield(setup(),card(name),'ai2',{}, {tapped:true});expect(s.ai2Battlefield[0].tapped).toBe(true);expect(s.ai2Library).toHaveLength(5);
  expect(s.stack).toHaveLength(1);expect(s.pendingResolutionChoice).toBeFalsy();expect(s.pendingLandRequests?.length||0).toBe(0);
  const done=resolve(s);expect(done.stack).toEqual([]);const surveil=/surveil/.test(card(name).rulesText);expect(done.ai2Graveyard).toHaveLength(surveil?1:0);
 });
 it('countering a trigger prevents the look; source removal does not',()=>{
  let s=enterBattlefield(human(setup('player'),'player'),card('Temple of Mystery','player'),'player');s.stack[0].countered=true;s=resolve(s);expect(s.pendingResolutionChoice).toBeFalsy();
  s=enterBattlefield(human(setup('player'),'player'),card('Underground Mortuary','player'),'player');s=applyMutations(s,[{type:'MOVE_CARD',cardId:'player_Underground Mortuary',to:'hand'}],'player');s=resolve(s);expect(s.pendingResolutionChoice.payload.mode).toBe('surveil');s=choose(s,['Forest']);expect(names(s.playerGraveyard)).toEqual(['Forest']);
 });
 it('Greenwarden creates independent looks and landfall still waits on the stack',()=>{
  let s=enterPlayedLand(setup('ai2',{ai2Battlefield:[card('Ancient Greenwarden'),card('Tatyova, Benthic Druid')]}),card('Underground Mortuary'),'ai2',false);
  expect(s.stack).toHaveLength(4);expect(s.ai2Hand).toEqual([]);expect(s.ai2Life).toBe(40);while(s.stack.length)s=resolve(s);expect(s.ai2Graveyard).toHaveLength(2);expect(s.ai2Hand).toHaveLength(2);expect(s.ai2Life).toBe(42);
 });
 it('coverage accepts the complete look and refuses an unknown rider',()=>{
  for(const name of ['Opt','Preordain','Consider','Read the Bones','Serum Visions'])expect(compiledSpellEffects(card(name)).length).toBeGreaterThan(0);
  const bad=compileAbilities({...card('Temple of Mystery'),rulesText:'When this land enters, scry 1 and choose a dimension.'}).find(a=>a.kind==='triggered');expect(decisionServedTrigger(bad)).toBe(false);
 });
});
