import {describe,it,expect} from 'vitest';
import {creature,podState,seats,preconCard as card} from './precon-helpers';
import {resolveCombatDamageStep} from '../combatDamage';
import {answerResolutionChoice as answer} from '../resolutionChoices';
import {defaultDamageAssignments,validDamageAssignments} from '../combatDistribution';
import {resolveCombatSide} from '../../services/combat';
import {applyMutations} from '../mutations';
import {viewFor,fromView} from '../mirror';
import {passPriority} from '../priority';
import {stampPlayerProtection} from '../playerProtection';

const setup=(extra={},side='player',defender='ai3')=>{
 const s=podState();s.activePlayer=side;s.priorityPlayer=side;s.currentPhase='declareBlockers';s.blocksDeclared=true;s.blockTriggersFired=true;
 s[side+'Battlefield']=[creature(side+'_attacker',{name:'Attacker',owner:side,attacking:true,attackingPlayer:defender,
   blockedBy:[defender+'_one',defender+'_two'],power:3,toughness:8,...extra})];
 s[defender+'Battlefield']=[creature(defender+'_one',{name:'First blocker',owner:defender,blocking:side+'_attacker',power:0,toughness:4}),
   creature(defender+'_two',{name:'Second blocker',owner:defender,blocking:side+'_attacker',power:0,toughness:4})];
 return s;
};
const human=extra=>{const s=setup(extra);s.seats.player.kind='human';return s;};
const allocation=(one,two,defenderDamage=0,side='player',defender='ai3')=>[{cardId:side+'_attacker',blockers:[
 {cardId:defender+'_one',amount:one},{cardId:defender+'_two',amount:two}],defenderDamage}];
const marks=s=>s.ai3Battlefield.map(c=>c.damageMarked||0);
const start=extra=>resolveCombatDamageStep(human(extra));

describe('free combat damage distribution',()=>{
 it.each([[1,2],[2,1],[0,3],[3,0]])('human assigns %i and %i without needing lethal on either blocker', (one,two)=>{
  const s=start();expect(s.pendingResolutionChoice).toMatchObject({kind:'damage',resumeKey:'combatDistribution'});
  expect(passPriority(s).action).toBe('NONE');expect(marks(s)).toEqual([0,0]);
  const done=answer(JSON.parse(JSON.stringify(s)),allocation(one,two));
  expect(marks(done)).toEqual([one,two]);expect(done.ai3Graveyard).toEqual([]);expect(done.ai3Life).toBe(40);expect(done.combatDamageComplete).toBe(true);
 });
 it.each(seats)('%s’s explicit distribution reaches its correct defending seat',side=>{
  const defender=seats.find(w=>w!==side),s=setup({},side,defender);
  const done=resolveCombatDamageStep(s,{damageAssignments:allocation(1,2,0,side,defender)});
  expect(done[defender+'Battlefield'].map(c=>c.damageMarked)).toEqual([1,2]);
 });
 it('a pending distribution and its answer round-trip through another seat view',()=>{
  const s=start();expect(fromView(viewFor(s,'ai3'),'ai3')).toEqual(s);
  const viewed=viewFor(s,'ai3'),picked=defaultDamageAssignments(viewed.pendingResolutionChoice.assignments);
  const done=fromView(answer(viewed,picked),'ai3');expect(marks(done)).toEqual([3,0]);
 });
 it('gathers every human attacker’s distribution before dealing damage across different defending seats',()=>{
  const s=human();s.ai2Battlefield=s.ai3Battlefield.map(c=>({...c,instanceId:c.instanceId.replace('ai3','ai2'),owner:'ai2',blocking:'player_second'}));
  s.playerBattlefield.push({...s.playerBattlefield[0],instanceId:'player_second',attackingPlayer:'ai2',blockedBy:['ai2_one','ai2_two']});
  const waiting=resolveCombatDamageStep(s);expect(waiting.pendingResolutionChoice.assignments).toHaveLength(2);
  const second={...allocation(2,1,0,'player','ai2')[0],cardId:'player_second'};
  expect(answer(waiting,allocation(1,2))).toBe(waiting);
  const done=answer(waiting,[...allocation(1,2),second]);expect(marks(done)).toEqual([1,2]);expect(done.ai2Battlefield.map(c=>c.damageMarked)).toEqual([2,1]);
 });
 it.each([
  allocation(-1,4),allocation(1.5,1.5),allocation(2,2),allocation(1,1),allocation(1,1,1),
  [{...allocation(1,2)[0],blockers:[{cardId:'ai3_one',amount:1},{cardId:'ai3_one',amount:2}]}],
  [{...allocation(1,2)[0],blockers:[{cardId:'ai3_one',amount:1},{cardId:'player_attacker',amount:2}]}],
  [],[...allocation(1,2),...allocation(1,2)],null
 ])('rejects malformed or illegal amounts without applying damage: %j',bad=>{
  const s=start();expect(answer(s,bad)).toBe(s);expect(s.combatDamageComplete).not.toBe(true);
 });
 it('a single nontrample blocker requires no choice and receives all damage',()=>{
  const s=human();s.playerBattlefield[0].blockedBy=['ai3_one'];const done=resolveCombatDamageStep(s);
  expect(done.pendingResolutionChoice).toBeFalsy();expect(marks(done)).toEqual([3,0]);
 });
 it.each(['no blockers','zero power','no damage this step'])('does not ask for %s',reason=>{
  const s=human();
  if(reason==='no blockers')s.ai3Battlefield=[];
  if(reason==='zero power')s.playerBattlefield[0].power=0;
  if(reason==='no damage this step')s.ai3Battlefield=s.ai3Battlefield.map(c=>({...c,keywords:['First strike']}));
  expect(resolveCombatDamageStep(s).pendingResolutionChoice).toBeFalsy();
 });
 it.each([true,false])('a trampler may choose whether to damage the defender (%s)',through=>{
  const s=start({power:10,keywords:['Trample']});const choice=through?allocation(4,4,2):allocation(0,10);
  const done=answer(s,choice);expect(done.ai3Life).toBe(through?38:40);expect(done.ai3Graveyard).toHaveLength(through?2:1);
 });
 it('allows a single-blocked trampler to assign extra damage to its blocker',()=>{
  const s=human({power:6,keywords:['Trample']});s.playerBattlefield[0].blockedBy=['ai3_one'];
  const waiting=resolveCombatDamageStep(s);expect(waiting.pendingResolutionChoice.kind).toBe('damage');
  const done=answer(waiting,[{cardId:'player_attacker',blockers:[{cardId:'ai3_one',amount:6}],defenderDamage:0}]);expect(done.ai3Life).toBe(40);
 });
 it('requires lethal on every blocker before any trample damage',()=>{
  const s=start({power:10,keywords:['Trample']});expect(answer(s,allocation(3,4,3))).toBe(s);
 });
 it('deathtouch makes one assigned damage lethal even through indestructible',()=>{
  const s=human({power:3,keywords:['Deathtouch','Trample']});s.ai3Battlefield=s.ai3Battlefield.map(c=>({...c,indestructible:true}));
  const waiting=resolveCombatDamageStep(s);expect(waiting.pendingResolutionChoice.assignments[0].blockers.map(b=>b.lethal)).toEqual([1,1]);
  const done=answer(waiting,allocation(1,1,1));expect(done.ai3Battlefield).toHaveLength(2);expect(done.ai3Life).toBe(39);
 });
 it('marked damage reduces the trample requirement, including zero when already lethal',()=>{
  const s=human({power:5,keywords:['Deathtouch','Trample']});s.ai3Battlefield=[{...s.ai3Battlefield[0],indestructible:true,damageMarked:4},s.ai3Battlefield[1]];
  const waiting=resolveCombatDamageStep(s);expect(waiting.pendingResolutionChoice.assignments[0].blockers.map(b=>b.lethal)).toEqual([0,1]);
  const done=answer(waiting,allocation(0,1,4));expect(done.ai3Life).toBe(36);
 });
 it('damage protection does not change how much must be assigned for trample',()=>{
  const s=human({power:10,colors:['R'],keywords:['Trample']});s.ai3Battlefield=s.ai3Battlefield.map(c=>({...c,rulesText:'Protection from red'}));
  const waiting=resolveCombatDamageStep(s);const done=answer(waiting,allocation(4,4,2));expect(marks(done)).toEqual([0,0]);expect(done.ai3Life).toBe(38);
 });
 it('assigned damage still uses damage replacements, lifelink, and commander damage',()=>{
  const s=human({power:10,keywords:['Trample','Lifelink'],isCommander:true});
  const done=answer(resolveCombatDamageStep(s),allocation(4,4,2));expect(done.playerLife).toBe(50);expect(done.ai3Life).toBe(38);
  expect(done.commanderDamage.ai3.player_attacker).toBe(2);
  const protectedState=stampPlayerProtection(human({power:10,keywords:['Trample']}),'ai3',{everything:true});
  expect(answer(resolveCombatDamageStep(protectedState),allocation(4,4,2)).ai3Life).toBe(40);
 });
 it('the second damage step gets a fresh choice using current power and marked damage',()=>{
  let s=answer(start({keywords:['Double strike']}),allocation(1,2));expect(s.combatDamageComplete).toBe(false);expect(marks(s)).toEqual([1,2]);
  s=applyMutations(s,[{type:'GRANT_TEMP',cardIds:['player_attacker'],tempPower:1}],'player');s=resolveCombatDamageStep(s);
  expect(s.pendingResolutionChoice.assignments[0].power).toBe(4);expect(s.pendingResolutionChoice.assignments[0].blockers.map(b=>b.lethal)).toEqual([3,2]);
  s=answer(s,allocation(2,2));expect(s.ai3Graveyard).toHaveLength(1);expect(s.ai3Battlefield[0].damageMarked).toBe(3);expect(s.combatDamageComplete).toBe(true);
 });
 it('normal assignment after declining Indomitable Might’s bypass opens the distribution choice',()=>{
  const s=human();s.playerBattlefield.push(card('Indomitable Might','player',{attachedTo:'player_attacker'}));
  const first=resolveCombatDamageStep(s);expect(first.pendingResolutionChoice.resumeKey).toBe('combatAssignment');
  const split=answer(first,1);expect(split.pendingResolutionChoice.resumeKey).toBe('combatDistribution');
  const done=answer(split,allocation(3,3));expect(marks(done)).toEqual([3,3]);expect(done.ai3Life).toBe(40);
  const bypass=answer(resolveCombatDamageStep(s),0);expect(bypass.pendingResolutionChoice).toBeFalsy();expect(bypass.ai3Life).toBe(34);
 });
 it('a planeswalker is the destination for explicitly assigned trample damage',()=>{
  const s=human({power:10,keywords:['Trample'],attackingWalkerId:'ai3_Daretti, Scrap Savant'});s.ai3Battlefield.push(card('Daretti, Scrap Savant','ai3',{counters:{loyalty:5}}));
  const waiting=resolveCombatDamageStep(s);expect(waiting.pendingResolutionChoice.assignments[0].defenderName).toBe('Daretti, Scrap Savant');
  const done=answer(waiting,allocation(4,4,2));expect(done.ai3Life).toBe(40);expect(done.ai3Battlefield[0].counters.loyalty).toBe(3);
 });
 it('the low-level engine validates explicit distributions and preserves its legacy default',()=>{
  const s=setup(),args={attackers:s.playerBattlefield,defenders:s.ai3Battlefield};
  const split=resolveCombatSide({...args,damageAssignments:allocation(1,2)});expect(split.marked.filter(m=>m.instanceId.startsWith('ai3')).map(m=>m.total)).toEqual([1,2]);
  expect(resolveCombatSide({...args,damageAssignments:allocation(-1,4)})).toEqual(resolveCombatSide(args));
  expect(validDamageAssignments(start().pendingResolutionChoice.assignments,defaultDamageAssignments(start().pendingResolutionChoice.assignments))).toBe(true);
 });
});
