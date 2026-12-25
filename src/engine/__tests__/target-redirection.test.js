import {describe,it,expect} from 'vitest';
import {podState,preconCard as card,seats} from './precon-helpers';
import {compileAbilities,decisionServedActivated,triggerTargetSpec} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {generateDummyResponse} from '../../services/dummyAi';
import {viewFor,fromView,swapAction} from '../mirror';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice} from '../resolutionChoices';
import {singleTargetChanges} from '../targetRedirection';
import {copyTargetSlots,copyTargetPatch} from '../copyTargets';
import {zoneTargetCandidates} from '../zoneTargets';
import {respondableOptions} from '../priority';
import {observeTargetEvents} from '../targetEvents';
import {lockDamageDivision} from '../damageDivision';
import {loadScenario,toScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';

const setup=(side='player',name='Swords to Plowshares')=>{
 const s=podState();s.priorityPlayer=side;
 s[side+'Battlefield']=[card('Spellskite',side,{enteredAt:1}),card('Steel Hellkite',side,{enteredAt:2})];
 s.stack=[{instanceId:'original_spell',controller:seats.find(seat=>seat!==side),card:card(name,'ai3'),targetCardId:side+'_Steel Hellkite'}];return s;
};
const action=(s,side)=>({type:'ACTIVATE_ABILITY',cardId:side+'_Spellskite',
 abilityId:compileAbilities(s[side+'Battlefield'][0]).find(a=>a.kind==='activated').id,targetCardId:'original_spell'});
const activate=(s,side='player')=>fromView(applyAiAction(viewFor(s,side),swapAction(action(s,side),side,'ai')).state,side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const divided=(s)=>{
 const source=card('Bogardan Hellkite','ai3');s.ai3Battlefield.push(source);
 const ability=compileAbilities(source).find(a=>a.kind==='triggered');
 s.stack=[lockDamageDivision({instanceId:'original_spell',controller:'ai3',card:{instanceId:'hellkite_trigger',name:'Bogardan Hellkite trigger',isTrigger:true,ability,originalCard:source}},
  [{targetId:'player_Steel Hellkite',name:'Steel Hellkite',controller:'player',targetEnteredAt:2,isPlayerTarget:false},
   {targetId:'ai2',name:'AI2',controller:'ai2',targetEnteredAt:null,isPlayerTarget:true}],5,
  [{targetId:'player_Steel Hellkite',amount:3},{targetId:'ai2',amount:2}])];return s;
};

describe('change one target to the ability source',()=>{
 it('compiles the printed instruction and offers spells and abilities on the stack',()=>{
  const s=setup(),ability=compileAbilities(s.playerBattlefield[0]).find(a=>a.kind==='activated');
  expect(ability.effects).toMatchObject([{kind:'redirectTargetToSource'}]);expect(decisionServedActivated(ability)).toBe(true);
  s.stack.push({instanceId:'targetless',controller:'ai2',card:{name:'Draw trigger',isTrigger:true}});
  expect(zoneTargetCandidates(s,triggerTargetSpec(ability),'player').map(c=>c.instanceId)).toEqual(['original_spell','targetless']);
 });
 it.each(seats)('%s validates, pays once, redirects removal and preserves the protected creature',side=>{
  const s=setup(side),view=viewFor(s,side);expect(validateAiAction(view,swapAction(action(s,side),side,'ai')).ok).toBe(true);
  let next=activate(s,side);expect(next[side+'Life']).toBe(38);expect(next.stack).toHaveLength(2);
  next=resolve(next);expect(next.stack[0].targetCardId).toBe(side+'_Spellskite');next=resolve(next);
  expect(next[side+'Battlefield'].map(c=>c.name)).toContain('Steel Hellkite');
  expect(next[side+'Exile'].map(c=>c.name)).toContain('Spellskite');expect(next[side+'Life']).toBe(38);
 });
 it.each(['gone','blinked','phased'])('cannot redirect to a source that has %s',reason=>{
  let s=activate(setup());s.playerBattlefield=s.playerBattlefield.flatMap(c=>c.name!=='Spellskite'?[c]:
   reason==='gone'?[]:[{...c,...(reason==='blinked'?{enteredAt:9}:{phasedOut:true})}]);
  expect(resolve(s).stack[0].targetCardId).toBe('player_Steel Hellkite');
 });
 it('an already activated ability survives loss of its source abilities',()=>{
  let s=activate(setup());s.playerBattlefield[0]={...s.playerBattlefield[0],rulesText:'',keywords:[]};
  expect(resolve(s).stack[0].targetCardId).toBe('player_Spellskite');
 });
 it('the source can change controller without changing the original spell controller',()=>{
  let s=activate(setup());s.ai2Battlefield.push(s.playerBattlefield.shift());s=resolve(s);
  expect(s.stack[0]).toMatchObject({targetCardId:'player_Spellskite',controller:'ai'});
 });
 it.each(['targetless','land-only','player-only','already-source','gone','countered'])('legally activates but makes no change for %s',reason=>{
  const s=setup();if(reason==='targetless'){s.stack[0].card={...s.stack[0].card,name:'Draw fixture',rulesText:'Draw two cards.'};s.stack[0].targetCardId=null;}
  if(reason==='land-only')s.stack[0].card={...s.stack[0].card,name:'Land removal fixture',rulesText:'Destroy target land.'};
  if(reason==='player-only')s.stack[0].card={...s.stack[0].card,name:'Player draw fixture',rulesText:'Target player draws two cards and loses 2 life.'};
  if(reason==='already-source')s.stack[0].targetCardId='player_Spellskite';
  let next=activate(s);expect(next.stack).toHaveLength(2);const id=next.stack[0].targetCardId;
  if(reason==='gone')next.stack.shift();if(reason==='countered')next.stack[0].countered=true;
  next=resolve(next);expect(next.stack).toHaveLength(reason==='gone'?0:1);if(next.stack.length)expect(next.stack[0].targetCardId).toBe(id);
 });
 it.each(['hexproof','shroud','protection'])('uses the original spell to enforce %s on the new target',kind=>{
  let s=activate(setup());s.playerBattlefield[0]={...s.playerBattlefield[0],...(kind==='protection'?{tempProtection:['white']}:{[kind]:true})};
  expect(resolve(s).stack[0].targetCardId).toBe('player_Steel Hellkite');
 });
 it('the original controller may target its own hexproof Spellskite',()=>{
  const s=setup();s.stack[0].controller='player';s.playerBattlefield[0].hexproof=true;
  expect(resolve(activate(s)).stack[0].targetCardId).toBe('player_Spellskite');
 });
 it('does not use Spellskite as the source for protection checks',()=>{
  const s=setup();s.playerBattlefield[0].tempProtection=['blue'];expect(resolve(activate(s)).stack[0].targetCardId).toBe('player_Spellskite');
 });
 it('respects an Aura’s controller restriction',()=>{
  const s=setup('player',"Dead Man's Chest");s.stack[0].controller='player';expect(resolve(activate(s)).stack[0].targetCardId).toBe('player_Steel Hellkite');
  s.stack[0]={...s.stack[0],controller:'ai'};expect(resolve(activate(s)).stack[0].targetCardId).toBe('player_Spellskite');
 });
 it('preserves assigned damage and target identity when changing one occurrence',()=>{
  const next=resolve(activate(divided(setup()))),original=next.stack[0];
  expect(original.damageAssignments).toEqual([{targetId:'player_Spellskite',amount:3},{targetId:'ai2',amount:2}]);
  expect(original.damageTargets[0]).toMatchObject({targetId:'player_Spellskite',controller:'player',targetEnteredAt:1,isPlayerTarget:false});
  const done=resolve(next);expect(done.playerBattlefield.find(c=>c.name==='Spellskite').damageMarked).toBe(3);
  expect(done.ai2Life).toBe(38);expect(done.playerBattlefield.find(c=>c.name==='Steel Hellkite').damageMarked||0).toBe(0);
 });
 it('a human chooses exactly one occurrence without allocating damage again',()=>{
  const s=divided(setup());s.seats.player.kind='human';let next=resolve(activate(s));
  expect(next.pendingResolutionChoice.labels).toHaveLength(2);expect(next.stack).toHaveLength(2);
  next=answerResolutionChoice(JSON.parse(JSON.stringify(next)),1);
  expect(next.stack[0].damageAssignments).toEqual([{targetId:'player_Steel Hellkite',amount:3},{targetId:'player_Spellskite',amount:2}]);
  expect(answerResolutionChoice(next,0)).toBe(next);
 });
 it('keeps an unrelated illegal target and its damage unchanged',()=>{
  const s=divided(setup());s.seats.player.kind='human';s.playerBattlefield.pop();let next=resolve(activate(s));
  next=answerResolutionChoice(next,1);expect(next.stack[0].damageAssignments).toEqual([{targetId:'player_Steel Hellkite',amount:3},{targetId:'player_Spellskite',amount:2}]);
 });
 it('cannot repeat a target in one divided-damage group',()=>{
  const s=divided(setup());s.stack[0]={...s.stack[0],...copyTargetPatch(s.stack[0],['player_Spellskite','ai2'],s)};
  expect(singleTargetChanges(s,s.stack[0],s.playerBattlefield[0])).toEqual([]);
 });
 it('refuses an unreadable target schema to manual resolution',()=>{
  const s=setup();s.stack[0].card={name:'Unknown target fixture',rulesText:'Invent something with target object.'};
  const next=activate(s);expect(resolveScriptedItem(next,next.stack.at(-1))).toEqual({handled:false});
 });
 it('ward belongs to the original spell and fires once for the new target',()=>{
  let s=setup();s.playerBattlefield[0]={...s.playerBattlefield[0],rulesText:s.playerBattlefield[0].rulesText+'\nWard {2}',keywords:['Ward']};
  s=resolve(activate(observeTargetEvents(s)));const wards=s.stack.filter(i=>i.ward);
  expect(wards).toHaveLength(1);expect(wards[0].ward).toEqual({cost:2,who:'ai',stackItemId:'original_spell'});
  expect(observeTargetEvents(s).stack.filter(i=>i.ward)).toHaveLength(1);
 });
 it('requires a stack target and rejects a missing target before paying',()=>{
  const s=setup();s.stack=[];expect(respondableOptions(s,'player').abilities.filter(o=>o.card.name==='Spellskite')).toHaveLength(0);
  const next=activate(s);expect(next.stack).toEqual([]);expect(next.playerLife).toBe(40);
 });
 it.each(seats)('%s Practice protects a threatened permanent with a valid payable response',side=>{
  const s=setup(side),view=viewFor(s,side),response=generateDummyResponse(view);
  expect(response.actions).toHaveLength(1);expect(response.actions[0].type).toBe('ACTIVATE_ABILITY');expect(validateAiAction(view,response.actions[0]).ok).toBe(true);
  const next=fromView(applyAiAction(view,response.actions[0]).state,side);expect(next[side+'Life']).toBe(38);
  expect(resolve(next).stack[0].targetCardId).toBe(side+'_Spellskite');
 });
 it.each(['targetless','own spell','other seat','already redirected','unpayable','pending redirect'])('Practice holds the ability for %s',reason=>{
  let s=setup('ai');if(reason==='targetless')s.stack[0].targetCardId=null;if(reason==='own spell')s.stack[0].controller='ai';
  if(reason==='other seat')s.stack[0].targetCardId='player';if(reason==='already redirected')s.stack[0].targetCardId='ai_Spellskite';
  if(reason==='unpayable')s.aiLife=2;if(reason==='pending redirect')s=activate(s,'ai');expect(generateDummyResponse(s).actions).toEqual([]);
 });
 it('seat views round trip a parked occurrence choice',()=>{
  const s=divided(setup());s.seats.player.kind='human';const waiting=resolve(activate(s));
  for(const side of seats)expect(fromView(viewFor(waiting,side),side)).toEqual(waiting);expect(copyTargetSlots(waiting.stack[0])).toHaveLength(2);
 });
 it('separate modal target words may name the same creature while modes and X remain locked',()=>{
  const s=setup();s.seats.player.kind='human';s.stack[0]={...s.stack[0],
   card:{instanceId:'modal',name:'Modal removal fixture',rulesText:'Choose two —\n• Destroy target artifact.\n• Destroy target creature.',typeLine:'Sorcery'},
   chosenModes:[0,1],modeTargets:[{mode:0,targetId:'player_Spellskite',targetEnteredAt:1},{mode:1,targetId:'player_Steel Hellkite',targetEnteredAt:2}],
   targetCardId:'player_Spellskite',targetCardIds:['player_Spellskite','player_Steel Hellkite'],xValue:7};
  const next=resolve(activate(s));expect(next.pendingResolutionChoice).toBeFalsy();
  expect(next.stack[0]).toMatchObject({chosenModes:[0,1],xValue:7,targetCardIds:['player_Spellskite','player_Spellskite'],
   modeTargets:[{mode:0,targetId:'player_Spellskite',targetEnteredAt:1},{mode:1,targetId:'player_Spellskite',targetEnteredAt:1}]});
 });
 it('updates a spell’s scalar incarnation stamp and preserves it when keeping its old target',()=>{
  const s=setup();s.stack[0].spellTargetEnteredAt=2;s.stack[0].targetEnteredAt=2;
  const next=resolve(activate(s));expect(next.stack[0]).toMatchObject({spellTargetEnteredAt:1,targetEnteredAt:1});
  s.playerBattlefield[1].enteredAt=99;expect(copyTargetPatch(s.stack[0],['player_Steel Hellkite'],s)).toMatchObject({spellTargetEnteredAt:2,targetEnteredAt:2});
 });
 it('changes the target of an activated ability and its original effect resolves against Spellskite',()=>{
  const s=setup(),source=card('Osgir, the Reconstructor','ai');s.aiBattlefield.push(source);
  const ability=compileAbilities(source).find(a=>a.kind==='activated'&&a.effects.some(e=>e.kind==='pump'));
  s.stack[0].card={instanceId:'osgir_ability',name:'Osgir Ability',isAbility:true,originalCard:source,ability};
  // Osgir requires its controller’s creature, so the opposing Spellskite is illegal.
  expect(resolve(activate(s)).stack[0].targetCardId).toBe('player_Steel Hellkite');
  s.stack[0]={...s.stack[0],controller:'player'};expect(resolve(activate(s)).stack[0].targetCardId).toBe('player_Spellskite');
 });
 it('a countered redirection does not change the spell or refund its cost',()=>{
  const s=activate(setup());s.stack.at(-1).countered=true;const next=resolve(s);
  expect(next.stack[0].targetCardId).toBe('player_Steel Hellkite');expect(next.playerLife).toBe(38);
 });
 it.each(['source moved','new protection','target disappeared'])('rechecks a parked choice after %s',change=>{
  const s=divided(setup());s.seats.player.kind='human';let next=resolve(activate(s));
  if(change==='source moved')next.playerBattlefield.shift();if(change==='new protection')next.playerBattlefield[0].shroud=true;
  if(change==='target disappeared')next.stack.shift();next=answerResolutionChoice(next,1);
  expect(next.stack).toHaveLength(change==='target disappeared'?0:1);
  if(next.stack.length)expect(next.stack[0].damageAssignments[1]).toEqual({targetId:'ai2',amount:2});
 });
 it('restores a serialized occurrence choice with the same payment and damage division',async()=>{
  const s=divided(setup());s.seats.player.kind='human';const waiting=resolve(activate(s));
  expect(canRestorePendingRequests(waiting)).toBe(true);
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(waiting,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);
  const next=answerResolutionChoice(loaded.state,1);expect(next.playerLife).toBe(38);
  expect(next.stack[0].damageAssignments).toEqual([{targetId:'player_Steel Hellkite',amount:3},{targetId:'player_Spellskite',amount:2}]);
 });
 it.each(['wrong controller','duplicate','out of range','missing source','callback'])('rejects an unverified saved occurrence choice: %s',change=>{
  const s=divided(setup());s.seats.player.kind='human';const waiting=resolve(activate(s)),req=waiting.pendingResolutionChoice;
  if(change==='wrong controller')req.controller='ai';if(change==='duplicate')req.payload.indices=[0,0];
  if(change==='out of range')req.payload.indices=[0,8];if(change==='missing source')req.payload.itemId='missing';
  if(change==='callback')req.payload.callback=()=>{};expect(canRestorePendingRequests(waiting)).toBe(false);
 });
});
