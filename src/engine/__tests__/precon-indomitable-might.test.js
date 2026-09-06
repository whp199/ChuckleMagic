// The creature stays blocked and still receives its blockers' damage.
// https://magic.wizards.com/en/news/feature/adventures-forgotten-realms-release-notes-2021-07-09
import {describe,it,expect,vi} from 'vitest';
import {preconCard as card,creature,podState,seats} from './precon-helpers';
import {computeStatics,ownsStaticGrant,effectiveStats} from '../statics';
import {resolveCombatDamageStep} from '../combatDamage';
import {answerResolutionChoice as answer} from '../resolutionChoices';
import {applyMutations} from '../mutations';
import {viewFor,fromView} from '../mirror';
import {blockPairError} from '../../services/combat';
import {resolveCombatDamage} from '../../services/combatResolve';
import {stampPlayerProtection} from '../playerProtection';
import {loadScenario,toScenario} from '../../services/scenario';
vi.mock('../../services/scryfall',()=>({fetchCardDetails:async name=>card(name)}));
const name='Indomitable Might';
const setup=(side='ai2',defender='ai3')=>{
 const s=podState();s.activePlayer=side;s.priorityPlayer=side;s.currentPhase='declareBlockers';s.blocksDeclared=true;s.blockTriggersFired=true;
 s[side+'Battlefield']=[creature(side+'_attacker',{owner:side,attacking:true,attackingPlayer:defender,blockedBy:[defender+'_blocker']}),card(name,side,{attachedTo:side+'_attacker'})];
 s[defender+'Battlefield']=[creature(defender+'_blocker',{owner:defender,blocking:side+'_attacker',power:2,toughness:10})];return s;
};
const human=()=>{const s=setup('player');s.seats.player.kind='human';return s;};
const move=(s,id,to='graveyard')=>applyMutations(s,[{type:'MOVE_CARD',cardId:id,to}],s.activePlayer);
describe('Indomitable Might combat assignment',()=>{
 it('owns the printed assignment permission and preserves the ordinary +3/+3 Aura bonus',()=>{
  expect(ownsStaticGrant({...card(name),rulesText:"Enchanted creature's controller may have it assign its combat damage as though it weren't blocked."})).toBe(true);
  const s=setup();expect(effectiveStats(s,s.ai2Battlefield[0])).toMatchObject({power:6,toughness:6});
  expect(blockPairError(s.ai2Battlefield[0],s.ai3Battlefield[0],computeStatics(s))).toBeNull();
 });
 it.each(seats)('%s may assign full damage to the attacked player while its blocker still hits back',side=>{
  const defender=seats.find(w=>w!==side),s=setup(side,defender),next=resolveCombatDamageStep(s);
  expect(next[defender+'Life']).toBe(34);expect(next[side+'Battlefield'][0].damageMarked).toBe(2);
  expect(next[defender+'Battlefield'][0].damageMarked||0).toBe(0);expect(next[side+'Battlefield'][0].blockedBy).toEqual([defender+'_blocker']);
 });
 it.each([0,1])('the human chooses assignment option %s before any damage occurs',choice=>{
  const s=human(),request=resolveCombatDamageStep(s);expect(request.pendingResolutionChoice).toMatchObject({controller:'player',kind:'options'});
  expect(request.ai3Life).toBe(40);expect(request.playerBattlefield[0].damageMarked).toBeUndefined();expect(answer(request,2)).toBe(request);
  const next=answer(JSON.parse(JSON.stringify(request)),choice);expect(next.ai3Life).toBe(choice===0?34:40);
  expect(next.ai3Battlefield[0].damageMarked||0).toBe(choice===0?0:6);expect(next.playerBattlefield[0].damageMarked).toBe(2);expect(next.pendingResolutionChoice).toBeFalsy();
 });
 it('the controller of the creature chooses even when another player controls the Aura',()=>{
  const s=human();s.ai2Battlefield=[s.playerBattlefield.pop()];s.ai2Battlefield[0].owner='ai2';
  expect(resolveCombatDamageStep(s).pendingResolutionChoice.controller).toBe('player');
 });
 it('the human choice survives a seat transposition',()=>{
  const request=viewFor(resolveCombatDamageStep(human()),'player');expect(request.pendingResolutionChoice.controller).toBe('ai');
  const next=fromView(answer(request,0),'player');expect(next.ai3Life).toBe(34);expect(next.playerBattlefield[0].damageMarked).toBe(2);
 });
 it('the creature stays blocked and does not trigger its unblocked ability',()=>{
  const s=human();s.blockTriggersFired=false;s.playerBattlefield[0].rulesText="Whenever this creature attacks and isn't blocked, defending player loses 5 life.";
  const request=resolveCombatDamageStep(s);expect(request.stack).toEqual([]);expect(request.pendingResolutionChoice).toBeTruthy();
  expect(answer(request,0).ai3Life).toBe(34);
 });
 it('a creature whose blocker left can still use the permission',()=>{
  const s=human();s.ai3Battlefield=[];expect(answer(resolveCombatDamageStep(s),0).ai3Life).toBe(34);
  expect(answer(resolveCombatDamageStep(s),1).ai3Life).toBe(40);
 });
 it('the choice is unnecessary when nobody blocked the creature',()=>{
  const s=human();s.playerBattlefield[0].blockedBy=[];s.ai3Battlefield[0].blocking=null;
  const next=resolveCombatDamageStep(s);expect(next.pendingResolutionChoice).toBeFalsy();expect(next.ai3Life).toBe(34);
 });
 it('damage prevention still prevents damage assigned through blockers',()=>{
  const s=stampPlayerProtection(human(),'ai3',{everything:true});const next=answer(resolveCombatDamageStep(s),0);
  expect(next.ai3Life).toBe(40);expect(next.playerBattlefield[0].damageMarked).toBe(2);
 });
 it('lifelink, commander damage, and combat-damage observers see the actual player hit',()=>{
  const s=setup();s.ai2Battlefield[0].isCommander=true;s.ai2Battlefield[0].keywords=['Lifelink'];
  const next=resolveCombatDamageStep(s);expect(next.ai2Life).toBe(46);expect(next.combatPlayerDamageThisTurn[0]).toMatchObject({sourceId:'ai2_attacker',defender:'ai3',amount:6});
  expect(Object.values(next.commanderDamage.ai3)).toContain(6);
 });
 it('a planeswalker attack assigns to that planeswalker instead of its controller',()=>{
  const s=setup();s.ai2Battlefield[0].attackingWalkerId='ai3_Daretti, Scrap Savant';
  s.ai3Battlefield.push(card('Daretti, Scrap Savant','ai3',{counters:{loyalty:10}}));
  const next=resolveCombatDamageStep(s);expect(next.ai3Life).toBe(40);expect(next.ai3Battlefield.find(c=>c.name==='Daretti, Scrap Savant').counters.loyalty).toBe(4);expect(next.combatPlayerDamageThisTurn).toEqual([]);
 });
 it('double strike asks again in the regular damage step and allows a different answer',()=>{
  const s=human();s.playerBattlefield[0].keywords=['Double strike'];
  const first=answer(resolveCombatDamageStep(s),0);expect(first.ai3Life).toBe(34);expect(first.pendingCombatDamage.step).toBe('normal');expect(first.playerBattlefield[0].damageMarked||0).toBe(0);
  const regular=resolveCombatDamageStep(first);expect(regular.pendingResolutionChoice).toBeTruthy();
  const next=answer(regular,1);expect(next.ai3Life).toBe(34);expect(next.ai3Battlefield[0].damageMarked).toBe(6);expect(next.playerBattlefield[0].damageMarked).toBe(2);
 });
 it('a first striker does not get a second assignment choice in the normal step',()=>{
  const s=human();s.playerBattlefield[0].keywords=['First strike'];const first=answer(resolveCombatDamageStep(s),0);
  const next=resolveCombatDamageStep(first);expect(next.pendingResolutionChoice).toBeFalsy();expect(next.ai3Life).toBe(34);expect(next.playerBattlefield[0].damageMarked).toBe(2);
 });
 it('a normal attacker waits until after the blocker’s first-strike damage before choosing',()=>{
  const s=human();s.ai3Battlefield[0].keywords=['First strike'];const first=resolveCombatDamageStep(s);
  expect(first.pendingResolutionChoice).toBeFalsy();expect(first.playerBattlefield[0].damageMarked).toBe(2);expect(first.ai3Life).toBe(40);
  expect(answer(resolveCombatDamageStep(first),0).ai3Life).toBe(34);
 });
 it('a creature killed by a first-strike blocker never reaches the assignment choice',()=>{
  const s=human();s.ai3Battlefield[0].keywords=['First strike'];s.ai3Battlefield[0].power=6;
  const first=resolveCombatDamageStep(s);expect(first.pendingResolutionChoice).toBeFalsy();expect(first.playerBattlefield).toEqual([]);expect(resolveCombatDamageStep(first).ai3Life).toBe(40);
 });
 it('removing the Aura between damage steps removes the permission before the second choice',()=>{
  const s=human();s.playerBattlefield[0].keywords=['Double strike'];let first=answer(resolveCombatDamageStep(s),0);
  first=move(first,'player_'+name);const next=resolveCombatDamageStep(first);expect(next.pendingResolutionChoice).toBeFalsy();expect(next.ai3Life).toBe(34);expect(next.ai3Battlefield[0].damageMarked).toBe(3);
 });
 it('each enchanted attacker gets its own choice before the simultaneous damage batch',()=>{
  const s=human(),second=creature('player_second',{owner:'player',attacking:true,attackingPlayer:'ai',blockedBy:['ai_blocker']});
  s.playerBattlefield.push(second,card(name,'player',{instanceId:'player_aura2',attachedTo:second.instanceId}));s.aiBattlefield=[creature('ai_blocker',{owner:'ai',blocking:second.instanceId,power:1,toughness:10})];
  const first=resolveCombatDamageStep(s),secondChoice=answer(first,0);expect(secondChoice.ai3Life).toBe(40);expect(secondChoice.pendingResolutionChoice.sourceCardName).toBe('player_second');
  const done=answer(JSON.parse(JSON.stringify(secondChoice)),1);expect(done.ai3Life).toBe(34);expect(done.aiLife).toBe(40);expect(done.aiBattlefield[0].damageMarked).toBe(6);
 });
 it('a phased-out Aura grants no assignment permission',()=>{
  const s=human();s.playerBattlefield[1].phasedOut=true;expect(resolveCombatDamageStep(s).pendingResolutionChoice).toBeFalsy();
 });
 it('a static permission from the Aura persists when its creature loses abilities',()=>{
  const s=human();s.playerBattlefield.push({instanceId:'lignify',typeLine:'Enchantment — Aura',rulesText:'Enchant creature\nEnchanted creature is a Treefolk with base power and toughness 0/4 and loses all abilities.',attachedTo:'player_attacker'});
  expect(answer(resolveCombatDamageStep(s),0).ai3Life).toBe(37);
 });
 it('the same permission on a creature’s own text is removed when that creature loses abilities',()=>{
  const s=human();s.playerBattlefield=s.playerBattlefield.slice(0,1);s.playerBattlefield[0].rulesText="You may have this creature assign its combat damage as though it weren't blocked.";
  expect(resolveCombatDamageStep(s).pendingResolutionChoice).toBeTruthy();
  s.playerBattlefield=[...s.playerBattlefield,{instanceId:'lignify',typeLine:'Enchantment — Aura',rulesText:'Enchant creature\nEnchanted creature is a Treefolk with base power and toughness 0/4 and loses all abilities.',attachedTo:'player_attacker'}];
  expect(resolveCombatDamageStep(s).pendingResolutionChoice).toBeFalsy();
 });
 it('the low-level resolver refuses a supplied bypass for a creature without the permission',()=>{
  const s=setup();s.ai2Battlefield=s.ai2Battlefield.slice(0,1);const next=resolveCombatDamage(s,{assignAsUnblocked:['ai2_attacker']}).steps[0].state;
  expect(next.ai3Life).toBe(40);
 });
 it('scenario reload preserves declared blocks, correct opposing identities, and the assignment choice',async()=>{
  const {state:s}=await loadScenario({name:'declared-blocks',phase:'declareBlockers',activePlayer:'player',
   seats:seats.map(id=>({id,kind:id==='player'?'human':'ai'})),blocksDeclared:true,blockTriggersFired:true,blocksDeclaredBy:{ai3:true},
   player:{battlefield:[{name:'Opportunistic Dragon',attacking:'ai3',blockedBy:[{name:'Steel Hellkite',seat:'ai3',index:0}]},{name,attachedToName:'Opportunistic Dragon'}]},
   ai:{battlefield:['Steel Hellkite']},ai2:{},ai3:{battlefield:['Steel Hellkite']}});
  const next=(await loadScenario(toScenario(s))).state;
  expect(next).toMatchObject({blocksDeclared:true,blockTriggersFired:true,blocksDeclaredBy:{ai3:true}});
  expect(next.playerBattlefield[0].blockedBy).toEqual([next.ai3Battlefield[0].instanceId]);expect(next.ai3Battlefield[0].blocking).toBe(next.playerBattlefield[0].instanceId);
  expect(resolveCombatDamageStep(next).pendingResolutionChoice).toBeTruthy();
 });
 it('a scenario retains blocked status after every blocker has left',async()=>{
  const {state:s}=await loadScenario({name:'departed-blocker',phase:'declareBlockers',blocksDeclared:true,blockTriggersFired:true,
   player:{battlefield:[{name:'Opportunistic Dragon',attacking:'ai',wasBlocked:true}]},ai:{}});
  const next=(await loadScenario(toScenario(s))).state;expect(next.playerBattlefield[0].blockedBy.length).toBeGreaterThan(0);
  expect(resolveCombatDamageStep(next).aiLife).toBe(40);
 });
});
