import {describe,it,expect} from 'vitest';
import {preconCard as card,creature,podState,seats} from './precon-helpers';
import {compileAbilities} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {runStateBasedActions} from '../sba';
import {resolveCombatDamageStep} from '../combatDamage';
import {viewFor,fromView,swapAction} from '../mirror';
import {stripUntilEndOfTurn} from '../temporary';
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{});expect(r.handled).toBe(true);return r.state;};
const setup=side=>{
 const s=podState();s.activePlayer=side;s.priorityPlayer=side;
 s[side+'Battlefield']=[card('Fiend of the Shadows',side),card('Dire Fleet Daredevil',side)];return s;
};
const activate=(s,side)=>{
 const source=s[side+'Battlefield'][0],a=compileAbilities(source).find(a=>a.effects?.[0]?.kind==='regenerateSelf');
 return fromView(applyAiAction(viewFor(s,side),swapAction({type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:a.id,costChoices:{0:[side+'_Dire Fleet Daredevil']}},side,'ai')).state,side);
};
const spell=(s,rulesText,targetCardId=null)=>{
 const c={instanceId:'removal',name:'Removal',typeLine:'Sorcery',rulesText,owner:'ai3'};
 return resolve({...s,stack:[{instanceId:'spell',card:c,controller:'ai3',targetCardId}]});
};
describe('Fiend of the Shadows regeneration',()=>{
 it.each(seats)('%s sacrifices a Human as a cost, then creates a shield that replaces destruction',side=>{
  let s=activate(setup(side),side);expect(s[side+'Graveyard'][0].name).toBe('Dire Fleet Daredevil');expect(s[side+'Battlefield'][0].regenerationShields).toBeUndefined();
  s=resolve(s);expect(s[side+'Battlefield'][0].regenerationShields).toBe(1);
  s=spell(s,'Destroy target creature.',side+'_Fiend of the Shadows');
  expect(s[side+'Battlefield'][0]).toMatchObject({regenerationShields:0,tapped:true,damageMarked:0});expect(s[side+'Graveyard'].some(c=>c.name==='Fiend of the Shadows')).toBe(false);
 });
 it('keeps a paid sacrifice when the regeneration ability is countered',()=>{
  const s=activate(setup('ai'),'ai');s.stack[0].countered=true;const done=resolve(s);
  expect(done.aiGraveyard.map(c=>c.name)).toEqual(['Dire Fleet Daredevil']);expect(done.aiBattlefield[0].regenerationShields).toBeUndefined();
 });
 it('regenerates once from lethal noncombat damage, then dies to a second hit',()=>{
  let s=resolve(activate(setup('ai'),'ai'));s.aiBattlefield[0].attacking='ai3';
  s=applyMutations(s,[{type:'DAMAGE_CREATURE',cardId:'ai_Fiend of the Shadows',amount:4}],'ai3');
  expect(s.aiBattlefield[0]).toMatchObject({attacking:false,damageMarked:0,tapped:true,regenerationShields:0});
  s=applyMutations(s,[{type:'DAMAGE_CREATURE',cardId:'ai_Fiend of the Shadows',amount:4}],'ai3');expect(s.aiBattlefield).toEqual([]);
 });
 it('regenerates from a board wipe but not from a sacrifice, exile, or zero toughness',()=>{
  const shielded=resolve(activate(setup('ai'),'ai'));
  expect(spell(shielded,'Destroy all creatures.').aiBattlefield).toHaveLength(1);
  for(const to of ['graveyard','exile'])expect(applyMutations(shielded,[{type:'MOVE_CARD',cardId:'ai_Fiend of the Shadows',to}],'ai').aiBattlefield).toEqual([]);
  const shrunk={...shielded,aiBattlefield:shielded.aiBattlefield.map(c=>({...c,tempToughness:-3}))};expect(runStateBasedActions(shrunk).aiBattlefield).toEqual([]);
 });
 it.each(['Destroy target creature. It can\'t be regenerated.','Destroy all creatures. They can\'t be regenerated.'])('honors the prohibition on %s',text=>{
  expect(spell(resolve(activate(setup('ai'),'ai')),text,'ai_Fiend of the Shadows').aiBattlefield).toEqual([]);
 });
 it('does not consume a shield when indestructible prevents destruction, and expires unused shields',()=>{
  const s=resolve(activate(setup('ai'),'ai'));s.aiBattlefield[0].indestructible=true;
  const done=spell(s,'Destroy all creatures.');expect(done.aiBattlefield[0].regenerationShields).toBe(1);
  expect(stripUntilEndOfTurn(done.aiBattlefield[0]).regenerationShields).toBeUndefined();
 });
 it('replaces lethal marked-damage state actions without a death event',()=>{
  const s=resolve(activate(setup('ai'),'ai'));s.aiBattlefield[0].damageMarked=3;s.ai3Battlefield=[card('Black Market','ai3')];
  const done=runStateBasedActions(s);expect(done.aiBattlefield[0].regenerationShields).toBe(0);expect(done.stack).toEqual([]);
 });
 it('a regenerated blocker leaves combat, so it cannot strike again in the normal damage step',()=>{
  const s=podState();s.activePlayer='ai2';s.priorityPlayer='ai2';s.currentPhase='combatDamage';s.combatDeclarations={blockersComplete:true};
  const a=creature('attacker',{owner:'ai2',power:'4',toughness:'4',attacking:'ai3',attackingPlayer:'ai3',blockedBy:['blocker'],keywords:['Double strike']});
  const b=creature('blocker',{owner:'ai3',power:'3',toughness:'3',blocking:'attacker',regenerationShields:1,keywords:[]});
  s.ai2Battlefield=[a];s.ai3Battlefield=[b];
  let done=resolveCombatDamageStep(s);expect(done.ai3Battlefield[0]).toMatchObject({regenerationShields:0,tapped:true,blocking:null});
  expect(done.ai3Graveyard).toEqual([]);expect(done.pendingCombatDamage?.step).toBe('normal');
  done=resolveCombatDamageStep({...done,stack:[]});expect(done.ai2Battlefield[0].damageMarked||0).toBe(0);expect(done.ai3Life).toBe(40);
 });
});
