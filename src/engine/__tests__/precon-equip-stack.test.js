import {describe,it,expect,vi} from 'vitest';
import {preconCard as card,podState,seats,creature} from './precon-helpers';
import {compileAbilities,triggerTargetSpec} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {viewFor,fromView,swapAction} from '../mirror';
import {computeStatics,effectiveStats} from '../statics';
import {equipActivationError,canAttachEquipment,unattachReason} from '../equipment';
import {copyTargetPatch,copyTargetSlots} from '../copyTargets';
import {generateDummyActions} from '../../services/dummyAi';
import {toScenario,loadScenario} from '../../services/scenario';
vi.mock('../../services/scryfall',()=>({fetchCardDetails:async name=>card(name)}));
const total=pool=>['W','U','B','R','G','C'].reduce((n,c)=>n+(pool[c]||0),0);
const equipmentNames=['Fiendlash','Heirloom Blade','Sword of Hours',"Battlemage's Bracers",'Lightning Greaves','Skullclamp','Inquisitorial Rosette'];
const setup=(side='ai',name='Inquisitorial Rosette')=>{
 const s=podState();s.activePlayer=side;s.priorityPlayer=side;
 s[side+'Battlefield']=[card(name,side,{enteredAt:1}),card('Anger',side,{enteredAt:2}),card('Steel Hellkite',side,{enteredAt:3})];
 s[side+'ManaPool']={C:3,R:1};return s;
};
const activate=(s,side=s.activePlayer,index=1)=>{
 const source=s[side+'Battlefield'][0],ability=compileAbilities(source).find(a=>a.keyword==='equip');
 const action={type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:ability.id,targetCardId:s[side+'Battlefield'][index].instanceId};
 const view=viewFor(s,side),swapped=swapAction(action,side,'ai');
 const checked=validateAiAction(view,swapped);expect(checked.ok,checked.reason).toBe(true);
 return fromView(applyAiAction(view,checked.action).state,side);
};
const resolve=s=>{const result=resolveScriptedItem(s,s.stack.at(-1));expect(result.handled).toBe(true);return result.state;};
const change=(s,id,extra)=>({...s,...Object.fromEntries(seats.map(side=>[side+'Battlefield',s[side+'Battlefield'].map(c=>c.instanceId===id?{...c,...extra}:c)]))});

describe('announced Equip activation',()=>{
 it.each(equipmentNames)('%s exposes its printed cost and own-creature target',name=>{
  const source=card(name),ability=compileAbilities(source).find(a=>a.keyword==='equip'),spec=triggerTargetSpec(ability);
  expect(ability.timing).toBe('sorcery');expect(spec.ownSideOnly).toBe(true);
  expect(spec.legal(card('Anger'))).toBe(true);expect(spec.legal(card('Sol Ring'))).toBe(false);
  expect(spec.legal(card('Anger','ai',{phasedOut:true}))).toBe(false);
 });
 it.each(seats)('%s pays once, announces its actual target, and allows responses',side=>{
  const s=activate(setup(side)),source=s[side+'Battlefield'][0],host=s[side+'Battlefield'][1];
  expect(s.stack).toHaveLength(1);expect(source.attachedTo).toBeUndefined();
  expect(total(s[side+'ManaPool'])).toBe(1);
  expect(s.stack[0]).toMatchObject({controller:side,targetCardId:host.instanceId,equipTargetEnteredAt:2});
  const next=resolve(s);expect(next.stack).toHaveLength(0);
  expect(next[side+'Battlefield'][0].attachedTo).toBe(host.instanceId);
  expect(next[side+'ManaPool']).toEqual(s[side+'ManaPool']);
 });
 it('refuses missing, opposing, shrouded and noncreature targets before payment',()=>{
  const s=setup(),source=s.aiBattlefield[0],ability=compileAbilities(source).find(a=>a.keyword==='equip');
  s.playerBattlefield=[card('Anger','player')];s.aiBattlefield.push(card('Sol Ring','ai'),creature('shrouded',{rulesText:'Shroud',keywords:['Shroud']}));
  for(const targetCardId of [null,s.playerBattlefield[0].instanceId,s.aiBattlefield[3].instanceId,'shrouded']){
   const action={type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:ability.id,targetCardId};
   expect(validateAiAction(s,action).ok).toBe(false);
   const next=applyAiAction(s,action).state;expect(next.aiManaPool).toEqual(s.aiManaPool);expect(next.stack).toHaveLength(0);
  }
 });
 it('accepts own hexproof but rejects protection from the colored Equipment',()=>{
  let s=setup('ai','Fiendlash');s=change(s,s.aiBattlefield[1].instanceId,{rulesText:'Hexproof',keywords:['Hexproof']});
  expect(activate(s).stack).toHaveLength(1);
  s=change(s,s.aiBattlefield[1].instanceId,{rulesText:'Protection from red',keywords:['Protection']});
  expect(equipActivationError(s,s.aiBattlefield[0],'ai',s.aiBattlefield[1].instanceId)).toBeTruthy();
 });
 it('rejects combat, another turn, a occupied stack, and missing priority',()=>{
  const s=setup(),source=s.aiBattlefield[0],id=s.aiBattlefield[1].instanceId;
  for(const extra of [{currentPhase:'beginCombat'},{activePlayer:'ai2'},{stack:[{instanceId:'pending'}]},{priorityPlayer:'ai2'},{priorityPlayer:null}]){
   expect(equipActivationError({...s,...extra},source,'ai',id)).toBeTruthy();
  }
 });
 it('rejects a departed, re-entered, stolen or phased source before payment',()=>{
  const s=setup(),source=s.aiBattlefield[0],id=s.aiBattlefield[1].instanceId;
  for(const next of [{...s,aiBattlefield:s.aiBattlefield.slice(1)},change(s,source.instanceId,{enteredAt:4}),
   {...s,aiBattlefield:s.aiBattlefield.slice(1),ai2Battlefield:[source]},change(s,source.instanceId,{phasedOut:true})]){
   expect(equipActivationError(next,source,'ai',id)).toBeTruthy();
  }
 });
 it('zero-cost Equip still uses the stack and does not tap its source',()=>{
  const s=setup('ai','Lightning Greaves');s.aiManaPool={};const next=activate(s);
  expect(next.stack).toHaveLength(1);expect(next.aiBattlefield[0].tapped).toBeFalsy();expect(total(next.aiManaPool)).toBe(0);
 });
 it('refuses unaffordable mana without attaching or pushing a stack item',()=>{
  const s=setup();s.aiManaPool={};const source=s.aiBattlefield[0],ability=compileAbilities(source).find(a=>a.keyword==='equip');
  const next=applyAiAction(s,{type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:ability.id,targetCardId:s.aiBattlefield[1].instanceId}).state;
  expect(next.stack).toHaveLength(0);expect(next.aiBattlefield[0].attachedTo).toBeUndefined();
 });
});

describe('Equip resolution and responses',()=>{
 it('preserves the old attachment until the ability resolves',()=>{
  const s=setup();s.aiBattlefield[0]={...s.aiBattlefield[0],attachedTo:s.aiBattlefield[2].instanceId,attachedToName:'Steel Hellkite',attachedAt:8};
  const pending=activate(s);expect(pending.aiBattlefield[0].attachedTo).toBe(s.aiBattlefield[2].instanceId);
  expect(resolve(pending).aiBattlefield[0].attachedTo).toBe(s.aiBattlefield[1].instanceId);
 });
 it('countering Equip spends its cost and leaves the old attachment intact',()=>{
  const s=setup();s.aiBattlefield[0]={...s.aiBattlefield[0],attachedTo:s.aiBattlefield[2].instanceId,attachedAt:8};
  const pending=activate(s);pending.stack=pending.stack.map(i=>({...i,countered:true}));const next=resolve(pending);
  expect(next.stack).toHaveLength(0);expect(next.aiBattlefield[0].attachedTo).toBe(s.aiBattlefield[2].instanceId);expect(total(next.aiManaPool)).toBe(1);
 });
 it('a departed or re-entered target fizzles without finding another creature',()=>{
  const pending=activate(setup()),target=pending.aiBattlefield[1];
  for(const s of [{...pending,aiBattlefield:pending.aiBattlefield.filter(c=>c.instanceId!==target.instanceId)},change(pending,target.instanceId,{enteredAt:20})]){
   const next=resolve(s);expect(next.stack).toHaveLength(0);expect(next.aiBattlefield[0].attachedTo).toBeUndefined();expect(next.logHistory.some(l=>/fizzle/i.test(l))).toBe(true);
  }
 });
 it('a target that changes controller, loses creature type, phases or gains shroud fizzles',()=>{
  const pending=activate(setup()),target=pending.aiBattlefield[1];
  const stolen={...pending,aiBattlefield:pending.aiBattlefield.filter(c=>c.instanceId!==target.instanceId),ai2Battlefield:[target]};
  for(const s of [stolen,change(pending,target.instanceId,{typeLine:'Artifact'}),change(pending,target.instanceId,{phasedOut:true}),change(pending,target.instanceId,{rulesText:'Shroud',keywords:['Shroud']})]){
   const next=resolve(s);expect(next.aiBattlefield[0].attachedTo).toBeUndefined();expect(next.stack).toHaveLength(0);
  }
 });
 it('a removed, re-entered, phased, animated or transformed Equipment cannot attach',()=>{
  const pending=activate(setup()),source=pending.aiBattlefield[0];
  for(const s of [{...pending,aiBattlefield:pending.aiBattlefield.slice(1)},change(pending,source.instanceId,{enteredAt:20}),
   change(pending,source.instanceId,{phasedOut:true}),change(pending,source.instanceId,{typeLine:'Artifact Creature — Equipment',power:2,toughness:2}),
   change(pending,source.instanceId,{typeLine:'Creature — Elk',power:3,toughness:3})]){
   const next=resolve(s);expect(next.stack).toHaveLength(0);expect(next.aiBattlefield.find(c=>c.instanceId===source.instanceId)?.attachedTo).toBeUndefined();
  }
 });
 it('changing control of the Equipment leaves the original controller’s ability intact',()=>{
  const pending=activate(setup()),source=pending.aiBattlefield[0];
  const next=resolve({...pending,aiBattlefield:pending.aiBattlefield.slice(1),ai3Battlefield:[source]});
  expect(next.ai3Battlefield[0].attachedTo).toBe(pending.aiBattlefield[1].instanceId);
 });
 it('ability loss in response does not remove an existing Equip ability',()=>{
  const pending=activate(setup()),source=pending.aiBattlefield[0];const next=resolve(change(pending,source.instanceId,{rulesText:'',activationLocked:true}));
  expect(next.aiBattlefield[0].attachedTo).toBe(pending.aiBattlefield[1].instanceId);
 });
 it('protection gained in response and current Equipment colors prevent attachment',()=>{
  let pending=activate(setup('ai','Fiendlash'));const source=pending.aiBattlefield[0],target=pending.aiBattlefield[1];
  expect(resolve(change(pending,target.instanceId,{rulesText:'Protection from red',keywords:['Protection']})).aiBattlefield[0].attachedTo).toBeUndefined();
  pending=change(pending,target.instanceId,{rulesText:'Protection from blue',keywords:['Protection']});
  pending=change(pending,source.instanceId,{manaCost:'{U}',colors:['U']});
  expect(resolve(pending).aiBattlefield[0].attachedTo).toBeUndefined();
 });
 it('equipping an already attached creature does not reset the attachment timestamp',()=>{
  const s=setup();s.aiBattlefield[0]={...s.aiBattlefield[0],attachedTo:s.aiBattlefield[1].instanceId,attachedToName:'Anger',attachedAt:8};
  expect(resolve(activate(s)).aiBattlefield[0].attachedAt).toBe(8);
 });
 it('Skullclamp grants its toughness penalty only on resolution, causing death and draw triggers',()=>{
  const s=setup('ai','Skullclamp');s.aiLibrary=[card('Forest','ai'),card('Mountain','ai'),card('Island','ai')];s.aiBattlefield[1]=card("Pilgrim's Eye",'ai',{enteredAt:2});
  const pending=activate(s);expect(pending.aiBattlefield.some(c=>c.name==="Pilgrim's Eye")).toBe(true);
  const next=resolve(pending);expect(next.aiGraveyard.some(c=>c.name==="Pilgrim's Eye")).toBe(true);
  expect(next.aiBattlefield[0].attachedTo).toBeUndefined();expect(next.stack.some(i=>/Skullclamp/.test(i.card.name))).toBe(true);
  expect(next.aiHand).toHaveLength(0);expect(resolve(next).aiHand).toHaveLength(2);
 });
 it('a creature can be targeted by its own Equip ability but cannot equip itself',()=>{
  const s=setup();s.aiBattlefield[0]={...s.aiBattlefield[0],typeLine:'Artifact Creature — Equipment',power:2,toughness:2};
  const next=resolve(activate(s,'ai',0));expect(next.aiBattlefield[0].attachedTo).toBeUndefined();
 });
 it.each([false,true])('Skullclamp’s stacked draw survives source departure and can be countered (%s)',countered=>{
  const s=setup('ai','Skullclamp');s.aiLibrary=[card('Forest','ai'),card('Mountain','ai'),card('Island','ai')];
  s.aiBattlefield[1]=card("Pilgrim's Eye",'ai',{enteredAt:2});
  let pending=resolve(activate(s));expect(pending.aiHand).toHaveLength(0);expect(pending.stack).toHaveLength(1);
  pending=applyMutations(pending,[{type:'MOVE_CARD',cardId:s.aiBattlefield[0].instanceId,to:'exile'}],'ai');
  pending={...pending,stack:pending.stack.map(i=>({...i,countered}))};
  const next=resolve(pending);expect(next.aiHand).toHaveLength(countered?0:2);expect(next.stack).toHaveLength(0);
 });
 it('the attachment sweep uses current types and detaches from a noncreature host',()=>{
  let s=resolve(activate(setup()));s=change(s,s.aiBattlefield[1].instanceId,{typeLine:'Artifact'});
  expect(applyMutations(s,[],'ai').aiBattlefield[0].attachedTo).toBeUndefined();
  const source=card('Inquisitorial Rosette','ai',{attachedTo:'host'}),host=creature('host');
  const statics=new Map([[source.instanceId,{typeLineOverride:'Creature — Elk'}]]);
  expect(canAttachEquipment(source,host,statics)).toBe(false);expect(unattachReason(source,new Set(['host']),statics)).toBeTruthy();
 });
 it('preserves pending Equip identity through JSON and all seat views',()=>{
  const s=JSON.parse(JSON.stringify(activate(setup('ai3'))));
  for(const side of seats)expect(fromView(viewFor(s,side),side)).toEqual(s);
  expect(resolve(s).ai3Battlefield[0].attachedTo).toBe(s.ai3Battlefield[1].instanceId);
 });
 it('copies retain their target identity, and legal retargeting stamps the new one',()=>{
  const pending=activate(setup()),original=pending.stack[0];expect(copyTargetSlots(original)).toHaveLength(1);
  const stale=change(pending,pending.aiBattlefield[1].instanceId,{enteredAt:40});
  expect(copyTargetPatch(original,[original.targetCardId],stale).equipTargetEnteredAt).toBe(2);
  const target=pending.aiBattlefield[2],copy={...original,...copyTargetPatch(original,[target.instanceId],pending),instanceId:'copied-equip',isCopy:true};
  expect(copy.equipTargetEnteredAt).toBe(3);const next=resolve({...pending,stack:[original,copy]});
  expect(next.aiBattlefield[0].attachedTo).toBe(target.instanceId);expect(next.aiManaPool).toEqual(pending.aiManaPool);
 });
 it('Practice Mode announces a legal target and stops activating attached Equipment repeatedly',()=>{
  const s=setup('ai','Lightning Greaves');s.aiHand=[];const plan=generateDummyActions(s);
  const action=plan.actions.find(a=>a.type==='ACTIVATE_ABILITY');expect(action.targetCardId).toBeTruthy();expect(validateAiAction(s,action).ok).toBe(true);
  const next=resolve(applyAiAction(s,action).state);next.priorityPlayer='ai';
  expect(generateDummyActions(next).actions.some(a=>a.type==='ACTIVATE_ABILITY'&&a.cardId===s.aiBattlefield[0].instanceId)).toBe(false);
 });
 it('completed-board scenario reload preserves the attachment and its bonuses',async()=>{
  const s=resolve(activate(setup('ai3','Heirloom Blade'))),loaded=(await loadScenario(toScenario(s))).state;
  const host=loaded.ai3Battlefield.find(c=>c.name==='Anger'),source=loaded.ai3Battlefield.find(c=>c.name==='Heirloom Blade');
  expect(source.attachedTo).toBe(host.instanceId);expect(effectiveStats(loaded,host).power).toBe(5);expect(computeStatics(loaded)).toBeTruthy();
 });
});
