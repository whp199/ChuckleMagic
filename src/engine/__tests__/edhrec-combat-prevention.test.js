import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-combat-prevention.json';
import {fourSeatState,bear,perm,SEATS} from './deckd.fixture';
import {applyAiAction} from '../aiExecutor';
import {applyMutations} from '../mutations';
import {viewFor,fromView,swapAction} from '../mirror';
import {resolveScriptedItem} from '../resolution';
import {resolveCombatDamageStep} from '../combatDamage';
import {activatableAbilities,triggerTargetSpec} from '../abilities';
import {collectReplacements,replaceDamageAmount} from '../replacements';
import {computeStatics} from '../statics';
import {progressPhase} from '../../services/gameEngine';
import {toScenario,loadScenario} from '../../services/scenario';
const card=(name,side='ai2')=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,enteredAt:1,counters:{},tapped:false});
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const act=(s,side,action)=>fromView(applyAiAction(viewFor({...s,priorityPlayer:side},side),swapAction(action,side,'ai')).state,side);
const fog=(s,side='ai2')=>{const c=card('Fog',side);return act({...s,[side+'Hand']:[c],[side+'ManaPool']:{G:1}},side,{type:'CAST_SPELL',cardId:c.instanceId});};
const activate=(s,source,target)=>act(s,source.owner,{type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:activatableAbilities(source)[0].id,targetCardId:target?.instanceId});
const change=(s,...mutations)=>applyMutations(s,mutations,s.activePlayer,{forceStackTriggers:true});
const attacker=(side,id,defender,over={})=>bear(side,id,{enteredAt:1,attacking:true,attackingPlayer:defender,tapped:true,...over});
const combat=(over={})=>fourSeatState({activePlayer:'ai3',currentPhase:'declareBlockers',blocksDeclaredBy:{player:true,ai:true,ai2:true,ai3:true},...over});
const hit=(s,c,other=null,isCombat=true)=>replaceDamageAmount(s,{amount:3,sourceCard:c,sourceSide:c.owner,targetSide:other?.owner||'player',targetKind:other?'permanent':'player',targetCard:other,isCombat});

describe('combat prevention effects',()=>{
 it.each(SEATS)('%s casts Fog and prevents both sides of combat and all player damage',side=>{
  const blocked=attacker('ai3','blocked','ai2',{blockedBy:['ai2_blocker'],keywords:['Lifelink','Deathtouch']}),blocker=bear('ai2','blocker',{blocking:blocked.instanceId,keywords:['Lifelink']}),open=attacker('ai3','open','player',{isCommander:true,keywords:['Lifelink']});
  let s=combat({ai3Battlefield:[blocked,open],ai2Battlefield:[blocker]});s=fog(s,side);expect(s.stack).toHaveLength(1);expect(s.combatPreventionEffects).toBeUndefined();s=resolve(s);
  expect(s[side+'Graveyard'].some(c=>c.name==='Fog')).toBe(true);s=resolveCombatDamageStep(s);
  for(const seat of SEATS)expect(s[seat+'Life']).toBe(40);
  expect(s.ai3Battlefield).toHaveLength(2);expect(s.ai2Battlefield).toHaveLength(1);expect(s.combatPlayerDamageThisTurn).toEqual([]);expect(s.commanderDamage.player.ai3||0).toBe(0);
  expect(s.stack).toEqual([]);
 });
 it('countering Fog leaves combat damage unchanged',()=>{
  const c=attacker('ai3','attacker','player'),paid=fog(combat({ai3Battlefield:[c]}));
  const done=resolve({...paid,stack:paid.stack.map(i=>({...i,countered:true}))});expect(done.combatPreventionEffects).toBeUndefined();expect(resolveCombatDamageStep(done).playerLife).toBe(38);
 });
 it('prevents both first-strike and normal damage without removing attackers or blockers',()=>{
  const a=attacker('ai3','a','ai2',{keywords:['Double strike'],blockedBy:['ai2_b']}),b=bear('ai2','b',{blocking:a.instanceId});
  let s=resolve(fog(combat({ai3Battlefield:[a],ai2Battlefield:[b]})));s=resolveCombatDamageStep(s);expect(s.pendingCombatDamage).toBeTruthy();expect(s.ai3Battlefield[0].attacking).toBeTruthy();
  s=resolveCombatDamageStep(s);expect(s.combatDamageComplete).toBe(true);expect(s.ai2Battlefield).toHaveLength(1);expect(s.ai3Battlefield).toHaveLength(1);
 });
 it('does not prevent noncombat damage or life loss',()=>{
  const a=attacker('ai3','a','player'),s=resolve(fog(combat({ai3Battlefield:[a]})));
  expect(hit(s,a,null,false).amount).toBe(3);expect(hit(s,a).amount).toBe(0);
  const done=change(s,{type:'CHANGE_LIFE',target:'player',amount:-3,isDamage:true,sourceCard:a,sourceSide:'ai3'},{type:'CHANGE_LIFE',target:'ai2',amount:-4});
  expect(done.playerLife).toBe(37);expect(done.ai2Life).toBe(36);
 });
 it('expires at cleanup, including for phased-out targets, and captures the resolved effect',async()=>{
  const a=attacker('ai3','a','player'),s=resolve(fog(combat({ai3Battlefield:[a]})));
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);expect(hit(loaded.state,a).amount).toBe(0);
  expect(fromView(viewFor(s,'ai3'),'ai3').combatPreventionEffects).toEqual(s.combatPreventionEffects);
  const expired=progressPhase({...s,currentPhase:'end',stack:[]});expect(expired.combatPreventionEffects).toBeUndefined();expect(hit(expired,a).amount).toBe(3);
 });
 it('a live prohibition on prevention overrides Fog and protection, including noncombat damage',()=>{
  const a=attacker('ai3','a','player'),torment=perm('ai','torment','Everlasting Torment','Enchantment',{rulesText:"Players can't gain life.\nDamage can't be prevented."});
  const s=resolve(fog(combat({ai3Battlefield:[a],aiBattlefield:[torment],playerProtection:{player:{everything:true}}})));
  expect(hit(s,a).amount).toBe(3);expect(hit(s,a,null,false).amount).toBe(3);
  expect(hit({...s,aiBattlefield:[{...torment,phasedOut:true}]},a).amount).toBe(0);
  const song=perm('ai2','song','Song of the Dryads','Enchantment — Aura',{attachedTo:torment.instanceId,rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.'});
  expect(hit({...s,ai2Battlefield:[song]},a).amount).toBe(0);
 });
});

describe('Maze of Ith',()=>{
 it.each(SEATS)('%s untaps the target and prevents combat damage to and from only that creature',side=>{
  const source=card('Maze of Ith',side),a=attacker('ai3','a','player'),b=attacker('ai3','b','player');let s=combat({ai3Battlefield:[a,b]});s={...s,[side+'Battlefield']:[...s[side+'Battlefield'],source]};
  const paid=activate(s,source,a);expect(paid.stack).toHaveLength(1);expect(paid[side+'Battlefield'].find(c=>c.instanceId===source.instanceId).tapped).toBe(true);
  const done=resolve(paid),target=done.ai3Battlefield.find(c=>c.instanceId===a.instanceId);expect(target.tapped).toBe(false);expect(target.attacking).toBe(true);
  expect(hit(done,target).amount).toBe(0);expect(hit(done,b,target).amount).toBe(0);expect(hit(done,b).amount).toBe(3);expect(hit(done,target,b,false).amount).toBe(3);
  expect(resolveCombatDamageStep(done).playerLife).toBe(38);
 });
 it('cannot target a nonattacker, a phased-out attacker, or an opposing shrouded attacker',()=>{
  const source=card('Maze of Ith'),a=bear('ai3'),s=combat({ai2Battlefield:[source],ai3Battlefield:[a]});
  expect(triggerTargetSpec(activatableAbilities(source)[0]).legal(a,computeStatics(s))).toBe(false);
  for(const c of [a,{...a,attacking:true,phasedOut:true},{...a,attacking:true,keywords:['Shroud']}]){
   const done=activate({...s,ai3Battlefield:[c]},source,c);expect(done.stack).toEqual([]);expect(done.ai2Battlefield[0].tapped).toBe(false);
  }
 });
 it('fizzles if the target stops attacking, gains shroud, or is a different battlefield visit',()=>{
  const source=card('Maze of Ith'),a=attacker('ai3','a','player'),paid=activate(combat({ai2Battlefield:[source],ai3Battlefield:[a]}),source,a);
  for(const over of [{attacking:false},{keywords:['Shroud']},{enteredAt:2}]){
   const done=resolve({...paid,ai3Battlefield:[{...a,...over}]});expect(done.combatPreventionEffects).toBeUndefined();expect(done.ai3Battlefield[0].tapped).toBe(true);
  }
 });
 it('survives source removal and target control changes but does not follow a blink',()=>{
  const source=card('Maze of Ith'),a=attacker('ai3','a','player'),paid=activate(combat({ai2Battlefield:[source],ai3Battlefield:[a]}),source,a);
  const done=resolve(change(paid,{type:'MOVE_CARD',cardId:source.instanceId,to:'graveyard'}));expect(hit(done,a).amount).toBe(0);
  const controlled={...done,ai3Battlefield:[],aiBattlefield:[a]};expect(hit(controlled,{...a,owner:'ai'}).amount).toBe(0);
  const blinked=change(done,{type:'MOVE_CARD',cardId:a.instanceId,to:'exile'},{type:'MOVE_CARD',cardId:a.instanceId,to:'battlefield',controller:'ai3'});
  expect(hit(blinked,blinked.ai3Battlefield[0]).amount).toBe(3);
 });
 it('does not shut off Maze’s resolved shield when Maze loses its abilities or leaves the battlefield',()=>{
  const source=card('Maze of Ith'),a=attacker('ai3','a','player'),done=resolve(activate(combat({ai2Battlefield:[source],ai3Battlefield:[a]}),source,a));
  expect(collectReplacements({...done,ai2Battlefield:[]}).filter(r=>r.mode==='preventAll')).toHaveLength(1);
 });
});
