import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats,creature} from './precon-helpers';
import {resolveCombatDamageStep} from '../combatDamage';
import {combatDamageRecipients} from '../combatHistory';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {generateDummyActions} from '../../services/dummyAi';
import {resolveScriptedItem} from '../resolution';
import {compileAbilities} from '../abilities';
import {applyMutations} from '../mutations';
import {viewFor,fromView,swapAction} from '../mirror';
import {progressPhase} from '../../services/gameEngine';
import {stampPlayerProtection} from '../playerProtection';

const name='Steel Hellkite';
const hit=(side='ai2',defender='ai3')=>{
 const s=podState();s.activePlayer=side;s.currentPhase='declareBlockers';s[side+'Battlefield']=[card(name,side,{attacking:true,attackingPlayer:defender})];
 s[defender+'Battlefield']=[card('Arcane Signet',defender),card('Sol Ring',defender),card('Forest',defender)];
 const done=resolveCombatDamageStep(s);done.currentPhase='main2';done.priorityPlayer=side;done[side+'ManaPool']={C:5};return done;
};
const action=(s,side,x)=>{
 const source=s[side+'Battlefield'].find(c=>c.name===name),ability=compileAbilities(source).find(a=>a.effects?.[0]?.kind==='damagedPlayerWipe');
 return {type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:ability.id,xValue:x};
};
const use=(s,side='ai2',x=2)=>fromView(applyAiAction(viewFor(s,side),swapAction(action(s,side,x),side,'ai')).state,side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};

describe('Steel Hellkite combat damage and X activation',()=>{
 it.each(seats)('%s records its damaged opponent and pays the announced X before destroying matching nonlands',side=>{
  const defender=seats.find(x=>x!==side),s=hit(side,defender);expect(s[defender+'Life']).toBe(35);expect(combatDamageRecipients(s,s[side+'Battlefield'][0])).toEqual([defender]);expect(fromView(viewFor(s,'ai3'),'ai3')).toEqual(s);
  const paid=use(s,side,2);expect(paid.stack).toHaveLength(1);expect(paid.stack[0].xValue).toBe(2);expect(paid[side+'ManaPool'].C).toBe(3);expect(paid[defender+'Battlefield']).toHaveLength(3);
  const done=resolve(paid);expect(done[defender+'Battlefield'].map(c=>c.name)).toEqual(['Sol Ring','Forest']);expect(done[defender+'Graveyard'][0].name).toBe('Arcane Signet');
 });
 it('once each turn survives countering, source control changes, and JSON save/load',()=>{
  const paid=use(hit());paid.stack[0].countered=true;let done=resolve(paid);expect(use(done).stack).toEqual([]);expect(done.ai2ManaPool.C).toBe(3);
  done=applyMutations(done,[{type:'GAIN_CONTROL',cardId:'ai2_'+name,controller:'ai'}],'ai');done.priorityPlayer='ai';
  const a=action(done,'ai',2);expect(validateAiAction(JSON.parse(JSON.stringify(done)),a).ok).toBe(false);expect(fromView(viewFor(done,'ai3'),'ai3')).toEqual(done);
 });
 it('next turn clears combat history and permits a new activation',()=>{
  let done=resolve(use(hit()));done.currentPhase='end';done=progressPhase(done);done.currentPhase='upkeep';done.priorityPlayer='ai2';done.ai2ManaPool={C:2};
  expect(done.combatPlayerDamageThisTurn).toEqual([]);expect(use(done).stack).toHaveLength(1);expect(resolve(use(done)).ai3Battlefield).toHaveLength(2);
 });
 it('a blink is a new object with neither old damage qualification nor activation limit',()=>{
  let done=resolve(use(hit()));done=applyMutations(done,[{type:'MOVE_CARD',cardId:'ai2_'+name,to:'exile'},{type:'MOVE_CARD',cardId:'ai2_'+name,to:'battlefield'}],'ai2');
  expect(done.ai2Battlefield[0].activationLimits).toBeUndefined();expect(combatDamageRecipients(done,done.ai2Battlefield[0])).toEqual([]);expect(use(done).stack).toHaveLength(1);
 });
 it('X zero destroys tokens and other zero-value nonlands while lands survive',()=>{
  const s=hit();s.ai3Battlefield.push(creature('token',{isToken:true,owner:'ai3',cmc:0}),card('Forest','ai3',{instanceId:'artifact_land',typeLine:'Artifact Land'}));
  const done=resolve(use(s,'ai2',0));expect(done.ai3Battlefield.some(c=>c.instanceId==='token')).toBe(false);expect(done.ai3Battlefield.some(c=>c.instanceId==='artifact_land')).toBe(true);expect(done.ai2ManaPool.C).toBe(5);
 });
 it('uses current controllers, allows shroud, skips phased cards, and respects indestructible',()=>{
  let s=hit();s.ai3Battlefield[0].shroud=true;s.ai3Battlefield.push(card('Arcane Signet','ai3',{instanceId:'phased',phasedOut:true}),card('Arcane Signet','ai3',{instanceId:'indestructible',indestructible:true}));s.aiBattlefield=[card('Arcane Signet','ai')];
  s=use(s);s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'ai_Arcane Signet',controller:'ai3'}],'ai3');const done=resolve(s);
  expect(done.ai3Battlefield.map(c=>c.instanceId)).toEqual(['ai3_Sol Ring','ai3_Forest','phased','indestructible']);expect(done.aiGraveyard[0].name).toBe('Arcane Signet');
 });
 it('still uses the source’s recorded damage after it leaves in response',()=>{
  let s=use(hit());s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_'+name,to:'exile'}],'ai2');const done=resolve(s);expect(done.ai3Graveyard[0].name).toBe('Arcane Signet');
 });
 it('noncombat or fully prevented combat damage never qualifies a player',()=>{
  const s=podState();s.ai2Battlefield=[card(name)];s.ai3Battlefield=[card('Arcane Signet','ai3')];s.ai2ManaPool={C:2};
  const noncombat=applyMutations(s,[{type:'CHANGE_LIFE',target:'ai3',amount:-5,isDamage:true,sourceCard:s.ai2Battlefield[0],sourceSide:'ai2'}],'ai2');expect(resolve(use(noncombat)).ai3Battlefield).toHaveLength(1);
  s.currentPhase='declareBlockers';s.ai2Battlefield[0].attacking=true;s.ai2Battlefield[0].attackingPlayer='ai3';const prevented=resolveCombatDamageStep(stampPlayerProtection(s,'ai3',{everything:true}));expect(prevented.combatPlayerDamageThisTurn).toEqual([]);
 });
 it('remembers multiple damaged players across separate combats',()=>{
  let s=hit();s.combatDamageComplete=false;s.currentPhase='declareBlockers';s.ai2Battlefield[0].attackingPlayer='ai';s.aiBattlefield=[card('Arcane Signet','ai')];s=resolveCombatDamageStep(s);s.currentPhase='main2';s.ai2ManaPool={C:2};
  expect(combatDamageRecipients(s,s.ai2Battlefield[0]).sort()).toEqual(['ai','ai3']);const done=resolve(use(s));expect(done.aiGraveyard[0].name).toBe('Arcane Signet');expect(done.ai3Graveyard[0].name).toBe('Arcane Signet');
 });
 it.each([-1,1.5,'2',Infinity])('refuses invalid X %s before payment',x=>{
  const s=hit('ai','ai3');expect(validateAiAction(s,action(s,'ai',x)).ok).toBe(false);expect(use(s,'ai',x).stack).toEqual([]);expect(s.aiManaPool.C).toBe(5);
 });
 it('first strike and normal damage add separate positive records without forgetting the recipient',()=>{
  const s=podState();s.currentPhase='declareBlockers';s.ai2Battlefield=[card(name,'ai2',{attacking:true,attackingPlayer:'ai3',keywords:['Flying','Double strike']})];
  const first=resolveCombatDamageStep(s);expect(first.combatPlayerDamageThisTurn).toHaveLength(1);expect(first.combatDamageComplete).toBe(false);
  const second=resolveCombatDamageStep(first);expect(second.combatPlayerDamageThisTurn).toHaveLength(2);expect(second.ai3Life).toBe(30);expect(combatDamageRecipients(second,second.ai2Battlefield[0])).toEqual(['ai3']);
 });
 it('spending the wipe does not prevent the separate pump ability',()=>{
  const s=resolve(use(hit('ai','ai3'),'ai')),source=s.aiBattlefield[0],pump=compileAbilities(source).find(a=>a.effects?.[0]?.kind==='selfPump');
  const a={type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:pump.id};expect(validateAiAction(s,a).ok).toBe(true);
  const done=resolve(applyAiAction(s,a).state);expect(done.aiManaPool.C).toBe(1);expect(done.aiBattlefield[0].tempPower).toBe(1);
 });
 it('insufficient mana leaves the activation unused',()=>{
  const s=hit();s.ai2ManaPool={C:1};const done=use(s,'ai2',2);expect(done.stack).toEqual([]);expect(done.ai2Battlefield[0].activationLimits).toBeUndefined();expect(use(done,'ai2',1).stack).toHaveLength(1);
 });
 it('practice AI chooses an affordable useful X and holds after spending its once-per-turn activation',()=>{
  const s=hit('ai','ai3'),a=generateDummyActions(s).actions.find(a=>a.type==='ACTIVATE_ABILITY');expect(a?.xValue).toBe(2);expect(validateAiAction(s,a).ok).toBe(true);const done=resolve(applyAiAction(s,a).state);
  expect(generateDummyActions(done).actions.filter(a=>a.type==='ACTIVATE_ABILITY')).toEqual([]);
 });
});
