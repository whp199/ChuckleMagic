import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-combat-prevention.json';
import {fourSeatState,bear,perm,SEATS,human} from './deckd.fixture';
import {applyAiAction} from '../aiExecutor';
import {applyMutations} from '../mutations';
import {viewFor,fromView,swapAction} from '../mirror';
import {resolveScriptedItem} from '../resolution';
import {resolveCombatDamageStep,applyCombatDamageBatch} from '../combatDamage';
import {answerResolutionChoice} from '../resolutionChoices';
import {resumeRequest} from '../requests';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {toScenario,loadScenario} from '../../services/scenario';
import {effectiveStats} from '../statics';
import {progressPhase} from '../../services/gameEngine';
import {hasKeyword} from '../../services/rules';
import {cardColors} from '../colors';
const card=(name,side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,enteredAt:1,counters:{},tapped:false,...over});
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const cast=(s,side,name='Inkshield')=>{const c=card(name,side),ready={...s,priorityPlayer:side,[side+'Hand']:[...s[side+'Hand'],c],[side+'ManaPool']:{W:1,B:1,C:3,G:1}};
 return fromView(applyAiAction(viewFor(ready,side),swapAction({type:'CAST_SPELL',cardId:c.instanceId},side,'ai')).state,side);};
const shield=(s,side='ai2')=>resolve(cast(s,side));
const attacking=(side,id,defender,over={})=>bear(side,id,{enteredAt:1,tapped:true,attacking:true,attackingPlayer:defender,...over});
const combat=(over={})=>fourSeatState({activePlayer:'ai3',currentPhase:'declareBlockers',blocksDeclaredBy:{player:true,ai:true,ai2:true,ai3:true},...over});
const tokens=(s,side='ai2')=>s[side+'Battlefield'].filter(c=>c.isToken);
const choose=(s,name)=>{const i=s.pendingResolutionChoice.labels.findIndex(l=>l.startsWith(name+' —'));expect(i).toBeGreaterThanOrEqual(0);return answerResolutionChoice(s,i);};
const restore=async s=>{const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);return loaded.state;};

describe('Inkshield prevention payoff',()=>{
 it.each(SEATS)('%s prevents only damage to itself and creates the printed tokens for the amount prevented',side=>{
  const attackerSide=SEATS.find(s=>s!==side),other=SEATS.find(s=>s!==side&&s!==attackerSide);
  const a=attacking(attackerSide,'a',side,{power:4,keywords:['Lifelink']}),b=attacking(attackerSide,'b',other);
  const s=shield(combat({activePlayer:attackerSide,[attackerSide+'Battlefield']:[a,b]}),side);expect(tokens(s,side)).toEqual([]);
  const done=resolveCombatDamageStep(s);expect(done[side+'Life']).toBe(40);expect(done[other+'Life']).toBe(38);expect(done[attackerSide+'Life']).toBe(40);
  expect(tokens(done,side)).toHaveLength(4);for(const t of tokens(done,side)){expect(Number(t.power)).toBe(2);expect(Number(t.toughness)).toBe(1);expect(t.typeLine).toMatch(/Inkling/);expect(hasKeyword(t,'flying')).toBe(true);expect([...cardColors(t)].sort()).toEqual(['black','white']);}
 });
 it('does not prevent damage to its creatures or planeswalkers',()=>{
  const a=attacking('ai3','a','ai2',{blockedBy:['ai2_blocker']}),b=bear('ai2','blocker',{blocking:a.instanceId}),walker=perm('ai2','walker','Walker','Planeswalker',{loyalty:5,counters:{loyalty:5}}),c=attacking('ai3','c','ai2',{attackingWalkerId:walker.instanceId});
  const done=resolveCombatDamageStep(shield(combat({ai2Battlefield:[b,walker],ai3Battlefield:[a,c]})));
  expect(tokens(done)).toEqual([]);expect(done.ai2Battlefield.some(c=>c.instanceId===b.instanceId)).toBe(false);expect(done.ai3Battlefield.some(c=>c.instanceId===a.instanceId)).toBe(false);expect(done.ai2Life).toBe(40);
  expect(done.ai2Battlefield.find(c=>c.instanceId===walker.instanceId).counters.loyalty).toBe(3);
 });
 it('creates tokens for both steps of a double-strike attack',()=>{
  const a=attacking('ai3','a','ai2',{keywords:['Double strike']});let s=resolveCombatDamageStep(shield(combat({ai3Battlefield:[a]})));
  expect(tokens(s)).toHaveLength(2);expect(s.pendingCombatDamage).toBeTruthy();s=resolveCombatDamageStep(s);expect(tokens(s)).toHaveLength(4);expect(s.ai2Life).toBe(40);
 });
 it('multiple Inkshields cannot each prevent the same damage',()=>{
  const a=attacking('ai3','a','ai2');let s=shield(combat({ai3Battlefield:[a]}));s=shield(s);
  expect(s.combatPreventionEffects).toHaveLength(2);expect(tokens(resolveCombatDamageStep(s))).toHaveLength(2);
 });
 it('countered Inkshield creates no prevention or tokens',()=>{
  const paid=cast(combat({ai3Battlefield:[attacking('ai3','a','ai2')]}),'ai2');const s=resolve({...paid,stack:paid.stack.map(i=>({...i,countered:true}))});
  const done=resolveCombatDamageStep(s);expect(tokens(done)).toEqual([]);expect(done.ai2Life).toBe(38);
 });
 it('draws no payoff from noncombat damage, life loss, or damage that cannot be prevented',()=>{
  const a=attacking('ai3','a','ai2'),torment=perm('ai','torment','Everlasting Torment','Enchantment',{rulesText:"Damage can't be prevented."});
  const s=shield(combat({ai3Battlefield:[a],aiBattlefield:[torment]}));const done=resolveCombatDamageStep(s);expect(done.ai2Life).toBe(38);expect(tokens(done)).toEqual([]);
  const noncombat=applyMutations(shield(combat()),[{type:'CHANGE_LIFE',target:'ai2',amount:-3,isDamage:true},{type:'CHANGE_LIFE',target:'ai2',amount:-2}],'ai3');expect(noncombat.ai2Life).toBe(35);expect(tokens(noncombat)).toEqual([]);
 });
 it('uses the ordinary token replacement layer and expires at cleanup',()=>{
  const a=attacking('ai3','a','ai2'),s=shield(combat({ai3Battlefield:[a],ai2Battlefield:[card('Parallel Lives')]}));expect(tokens(resolveCombatDamageStep(s))).toHaveLength(4);
  expect(progressPhase({...s,currentPhase:'end'}).combatPreventionEffects).toBeUndefined();
 });
 it('lets a human choose Fog or Inkshield first, before any damage, across a capture',async()=>{
  const a=attacking('ai3','a','player');let s=shield(combat({ai3Battlefield:[a]}),'player');s=resolve(cast(s,'player','Fog'));s=human(s,'player');
  const pending=resolveCombatDamageStep(s);expect(pending.pendingResolutionChoice.resumeKey).toBe('combatPreventionOrder');expect(pending.playerLife).toBe(40);expect(pending.combatDamageComplete).toBeFalsy();expect(tokens(pending,'player')).toEqual([]);expect(canRestorePendingRequests(pending)).toBe(true);
  const loaded=await restore(pending);expect(tokens(choose(loaded,'Fog'),'player')).toEqual([]);expect(tokens(choose(loaded,'Inkshield'),'player')).toHaveLength(2);
  expect(fromView(viewFor(pending,'ai3'),'ai3').pendingResolutionChoice).toEqual(pending.pendingResolutionChoice);
  expect(tokens(fromView(choose(viewFor(pending,'ai3'),'Inkshield'),'ai3'),'player')).toHaveLength(2);
 });
 it('lets a human apply a multiplier before Inkshield or prevent the original damage first',()=>{
  const a=attacking('ai3','a','player'),gisela=card('Gisela, Blade of Goldnight','ai3');const pending=resolveCombatDamageStep(human(shield(combat({ai3Battlefield:[a,gisela]}),'player'),'player'));
  expect(tokens(choose(pending,'Inkshield'),'player')).toHaveLength(2);
  expect(tokens(choose(pending,'Gisela, Blade of Goldnight'),'player')).toHaveLength(4);
 });
 it('lets AI choose the full prevention payoff after damage multipliers and before another shield',()=>{
  const a=attacking('ai3','a','ai2'),gisela=card('Gisela, Blade of Goldnight','ai3');let s=shield(combat({ai3Battlefield:[a,gisela]}));s=resolve(cast(s,'ai2','Fog'));
  const done=resolveCombatDamageStep(s);expect(tokens(done)).toHaveLength(4);expect(done.ai2Life).toBe(40);
 });
 it('a player’s protection does not also protect that player’s creatures',()=>{
  const a=attacking('ai3','a','ai2',{blockedBy:['ai2_b']}),b=bear('ai2','b',{blocking:a.instanceId});
  const s=combat({ai3Battlefield:[a],ai2Battlefield:[b],playerProtection:{ai2:{everything:true}}});
  const done=resolveCombatDamageStep(s);expect(done.ai2Battlefield).toEqual([]);expect(done.ai3Battlefield).toEqual([]);expect(done.ai2Life).toBe(40);
 });
 it('holds lethal creatures until token-entry replacements finish, then recomputes state actions',async()=>{
  const elf=card('Llanowar Elves','player',{blocking:'ai3_blocked'}),lord=card('Elvish Archdruid','player'),esix=card('Esix, Fractal Bloom','player');
  const a=attacking('ai3','blocked','player',{blockedBy:[elf.instanceId]}),b=attacking('ai3','unblocked','player');
  const s=human(shield(combat({playerBattlefield:[elf,lord,esix],ai3Battlefield:[a,b]}),'player'),'player');
  // Exercise a prepared payoff batch on its controller's turn (for example,
  // after redirected combat damage). Esix applies only during that turn.
  const marked={...s,activePlayer:'player',combatDamageComplete:true,playerBattlefield:s.playerBattlefield.map(c=>c.instanceId===elf.instanceId?{...c,damageMarked:2}:c),ai3Battlefield:s.ai3Battlefield.map(c=>c.instanceId===a.instanceId?{...c,damageMarked:2}:c)};
  const pending=applyCombatDamageBatch({state:marked,beforeBattlefieldState:s,damageHits:[],playerDamageByAttacker:[],unblockedAttackers:[],batches:[],casualties:[],preventionRewards:[{controller:'player',source:'Inkshield',amount:2,token:s.combatPreventionEffects[0].rewardToken}]});expect(pending.pendingCardPick.resumeKey).toBe('tokenCreationReplacement');expect(pending.playerBattlefield.some(c=>c.instanceId===elf.instanceId)).toBe(true);expect(pending.ai3Battlefield.some(c=>c.instanceId===a.instanceId)).toBe(true);
  expect(canRestorePendingRequests(pending)).toBe(true);const loaded=await restore(pending);
  const done=resumeRequest(loaded,loaded.pendingCardPick,lord.instanceId).state;
  expect(done.pendingCardPick).toBeNull();expect(tokens(done,'player')).toHaveLength(2);const survivor=done.playerBattlefield.find(c=>c.instanceId===elf.instanceId);expect(survivor).toBeTruthy();expect(effectiveStats(done,survivor).toughness).toBe(4);
  expect(done.ai3Battlefield.some(c=>c.instanceId===a.instanceId)).toBe(false);expect(done.combatDamageComplete).toBe(true);
  expect(done.logHistory.some(l=>l.includes('Llanowar Elves')&&l.includes('dies'))).toBe(false);
 });
});
