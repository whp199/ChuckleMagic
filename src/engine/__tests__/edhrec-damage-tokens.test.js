import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-damage-tokens.json';
import {fourSeatState,SEATS,bear,perm} from './deckd.fixture';
import {resolveCombatDamageStep} from '../combatDamage';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {emitDamageEvents} from '../damageEvents';
import {viewFor,fromView} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {computeStatics,unclaimedStaticRestriction} from '../statics';
import {getManaProduction,hasKeywordWithStatics} from '../../services/rules';
const card=(name,side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,enteredAt:1,counters:{},...over});
const combat=over=>fourSeatState({activePlayer:'ai2',currentPhase:'declareBlockers',blocksDeclaredBy:{player:true,ai:true,ai2:true,ai3:true},...over});
const attack=(side='ai2',target='ai3',over={})=>bear(side,'attacker',{enteredAt:1,tapped:true,attacking:true,attackingPlayer:target,...over});
const cleaver=(host,side=host.owner)=>card('The Reaver Cleaver',side,{attachedTo:host.instanceId});
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{forceStackTriggers:true});expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const settle=s=>{for(let i=0;s.stack.length&&i<20;i++)s=resolve(s);expect(s.stack).toEqual([]);return s;};
const tokens=(s,side='ai2')=>s[side+'Battlefield'].filter(c=>c.isToken&&/Treasure/i.test(c.typeLine));
const mutate=(s,m)=>applyMutations(s,m,s.activePlayer,{forceStackTriggers:true});

describe('combat damage creates artifact tokens',()=>{
 it.each(SEATS)('%s Gnawbone triggers separately for each creature and mints actual damage worth of usable Treasures',side=>{
  const defender=SEATS.find(v=>v!==side),a=attack(side,defender),b=attack(side,defender,{instanceId:side+'_other',power:'3'}),s=combat({activePlayer:side,[side+'Battlefield']:[card('Old Gnawbone',side),a,b]});
  const pending=resolveCombatDamageStep(s);expect(pending.stack).toHaveLength(2);expect(pending[defender+'Life']).toBe(35);expect(tokens(pending,side)).toEqual([]);
  const done=settle(pending);expect(tokens(done,side)).toHaveLength(5);expect(getManaProduction(tokens(done,side)[0],{staticsMap:computeStatics(done),allowTokenSelfSac:true})).toBeTruthy();
 });
 it('Gnawbone includes itself, ignores opposing creatures, and does not trigger from noncombat damage',()=>{
  const g=card('Old Gnawbone','ai2',{attacking:true,attackingPlayer:'ai3',tapped:true});expect(tokens(settle(resolveCombatDamageStep(combat({ai2Battlefield:[g]}))))).toHaveLength(7);
  const s=combat({activePlayer:'ai3',ai2Battlefield:[card('Old Gnawbone')],ai3Battlefield:[attack('ai3','player')]});expect(resolveCombatDamageStep(s).stack).toEqual([]);
  const g2=card('Old Gnawbone'),burn=mutate(combat({ai2Battlefield:[g2]}),[{type:'CHANGE_LIFE',target:'ai3',amount:-3,isDamage:true,sourceCard:g2,sourceSide:'ai2'}]);expect(burn.stack).toEqual([]);
 });
 it('uses damage after prevention, doubles created tokens, and keeps first strike separate',()=>{
  const a=attack(),g=card('Old Gnawbone'),prevented=mutate(combat({ai2Battlefield:[g,a]}),[{type:'PREVENT_COMBAT_DAMAGE',scope:'all'}]);expect(tokens(settle(resolveCombatDamageStep(prevented)))).toHaveLength(0);
  const twice=resolveCombatDamageStep(combat({ai2Battlefield:[g,a,card('Doubling Season')]}));expect(tokens(settle(twice))).toHaveLength(4);
  const ds=attack('ai2','ai3',{keywords:['Double strike']}),first=settle(resolveCombatDamageStep(combat({ai2Battlefield:[g,ds]})));expect(tokens(first)).toHaveLength(2);expect(tokens(settle(resolveCombatDamageStep(first)))).toHaveLength(4);
 });
 it.each(SEATS)('%s equipped creature receives Cleaver’s trigger even when another player controls the Equipment',side=>{
  const defender=SEATS.find(v=>v!==side),host=attack(side,defender),equip=cleaver(host,defender),s=combat({activePlayer:side,[side+'Battlefield']:[host],[defender+'Battlefield']:[equip]});
  expect(hasKeywordWithStatics(host,'trample',computeStatics(s))).toBe(true);const pending=resolveCombatDamageStep(s);expect(pending.stack).toHaveLength(1);expect(pending.stack[0].controller).toBe(side);expect(pending.stack[0].card.originalCard.instanceId).toBe(host.instanceId);
  expect(tokens(settle(pending),side)).toHaveLength(3);expect(tokens(settle(pending),defender)).toEqual([]);
 });
 it('the grant survives removal of the Equipment or creature after damage and restores its source and controller',async()=>{
  const host=attack(),equip=cleaver(host),pending=resolveCombatDamageStep(combat({ai2Battlefield:[host,equip]}));expect(pending.stack).toHaveLength(1);
  const removed=mutate(pending,[{type:'MOVE_CARD',cardId:equip.instanceId,to:'graveyard'},{type:'MOVE_CARD',cardId:host.instanceId,to:'graveyard'}]);expect(canRestorePendingRequests(removed)).toBe(true);
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(removed,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);for(const side of SEATS)expect(fromView(viewFor(loaded.state,side),side)).toEqual(loaded.state);expect(tokens(settle(loaded.state))).toHaveLength(3);
 });
 it('Gnawbone and Cleaver stack independent triggers and a countered trigger creates nothing',()=>{
  const host=attack(),pending=resolveCombatDamageStep(combat({ai2Battlefield:[host,cleaver(host),card('Old Gnawbone')]}));expect(pending.stack).toHaveLength(2);expect(tokens(settle(pending))).toHaveLength(6);
  expect(tokens(settle({...pending,stack:pending.stack.map(i=>({...i,countered:true}))}))).toEqual([]);
 });
 it('Cleaver observes combat damage to a planeswalker, but not creatures or noncombat hits',()=>{
  const host=attack(),equip=cleaver(host),walker=perm('ai3','walker','Planeswalker','Planeswalker — Jace',{counters:{loyalty:5}}),s=combat({ai2Battlefield:[host,equip],ai3Battlefield:[walker]});
  const hit={source:host,sourceSide:'ai2',target:walker,targetSide:'ai3',targetKind:'permanent',amount:4,step:'normal'};
  const pending=emitDamageEvents(s,[hit],{beforeBattlefieldState:s,forceStackTriggers:true});expect(pending.stack).toHaveLength(1);expect(tokens(settle(pending))).toHaveLength(4);
  expect(emitDamageEvents(s,[{...hit,step:null}],{beforeBattlefieldState:s}).stack).toEqual([]);expect(emitDamageEvents(s,[{...hit,target:bear('ai3')}],{beforeBattlefieldState:s}).stack).toEqual([]);
 });
 it('actual combat removes loyalty and Cleaver still counts a planeswalker that dies',()=>{
  const walker=perm('ai3','walker','Planeswalker','Planeswalker — Jace',{enteredAt:1,counters:{loyalty:2}}),host=attack('ai2','ai3',{attackingWalkerId:walker.instanceId,attackingWalkerEnteredAt:1}),s=combat({ai2Battlefield:[host,cleaver(host),card('Old Gnawbone')],ai3Battlefield:[walker]});
  const pending=resolveCombatDamageStep(s);expect(pending.ai3Life).toBe(40);expect(pending.ai3Graveyard.some(c=>c.instanceId===walker.instanceId)).toBe(true);expect(pending.stack).toHaveLength(1);expect(tokens(settle(pending))).toHaveLength(3);
 });
 it('Gnawbone sees a connecting creature when it dies in the same combat damage step',()=>{
  const blocker=bear('ai3','blocker',{blocking:true,power:'8',toughness:'8'}),g=card('Old Gnawbone','ai2',{attacking:true,tapped:true,attackingPlayer:'ai3',blockedBy:[blocker.instanceId]}),a=attack();
  const pending=resolveCombatDamageStep(combat({ai2Battlefield:[g,a],ai3Battlefield:[blocker]}));expect(pending.ai2Graveyard.some(c=>c.name==='Old Gnawbone')).toBe(true);expect(pending.stack).toHaveLength(1);expect(tokens(settle(pending))).toHaveLength(2);
 });
 it('blocked trample damage counts only the part reaching the player',()=>{
  const blocker=bear('ai3','blocker',{blocking:true}),host=attack('ai2','ai3',{power:'4',blockedBy:[blocker.instanceId]}),s=combat({ai2Battlefield:[host,cleaver(host)],ai3Battlefield:[blocker]});
  const pending=resolveCombatDamageStep(s);expect(pending.ai3Life).toBe(37);expect(pending.stack).toHaveLength(1);expect(tokens(settle(pending))).toHaveLength(3);
 });
 it('claims the completed quoted grant without claiming unrelated unreadable quotes',()=>{
  const equipment=card('The Reaver Cleaver');expect(unclaimedStaticRestriction(equipment)).toBeFalsy();
  expect(unclaimedStaticRestriction({...equipment,rulesText:equipment.rulesText.replace('create that many Treasure tokens','perform an unsupported action')})).toBeTruthy();
 });
 it('the grant belongs to the creature for trigger doubling and checks both the Equipment and recipient for ability loss',()=>{
  const host=attack('ai2','ai3',{typeLine:'Creature — Dragon'}),equip=cleaver(host,'ai3'),throne=card('Roaming Throne','ai2',{chosenType:'Dragon'}),s=combat({ai2Battlefield:[host,throne],ai3Battlefield:[equip]});
  const pending=resolveCombatDamageStep(s);expect(pending.stack).toHaveLength(2);expect(tokens(settle(pending))).toHaveLength(6);
  for(const target of [host,equip]){
   const song=perm('player','song','Song of the Dryads','Enchantment — Aura',{attachedTo:target.instanceId,rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.'});
   const changed={...s,playerBattlefield:[song]};expect(emitDamageEvents(changed,[{source:host,sourceSide:'ai2',targetKind:'player',targetSide:'ai3',amount:3,step:'normal'}],{beforeBattlefieldState:changed}).stack).toEqual([]);
  }
 });
});
