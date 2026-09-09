import {describe,it,expect,vi,beforeEach} from 'vitest';

vi.mock('../scryfall',()=>({fetchCardDetails:vi.fn(async()=>{throw new Error('Exact captures must not fetch cards.');})}));

import {loadScenario,toScenario} from '../scenario';
import {fetchCardDetails} from '../scryfall';
import {LOCAL_CARD_DATABASE} from '../cardDatabase';
import {preconCard as card,creature,podState,seats} from '../../engine/__tests__/precon-helpers';
import {compileAbilities} from '../../engine/abilities';
import {applyMutations} from '../../engine/mutations';
import {applyAiAction} from '../../engine/aiExecutor';
import {resolveScriptedItem} from '../../engine/resolution';
import {emitEvent} from '../../engine/events';
import {stackCopy} from '../../engine/stackCopies';
import {viewFor,fromView,swapAction} from '../../engine/mirror';
import {effectiveStats} from '../../engine/statics';
import {answerResolutionChoice} from '../../engine/resolutionChoices';

const chestName="Dead Man's Chest";
const nextSeat=seat=>seats[(seats.indexOf(seat)+1)%seats.length];
const json=value=>JSON.parse(JSON.stringify(value));
const fullLibraries=state=>{
 for(const side of seats)state[side+'Library']=Array.from({length:100},(_,i)=>
  card(['Sol Ring','Forest','Island'][i%3],side,{instanceId:side+'_library_'+i}));
 return state;
};
const resolve=state=>{
 const result=resolveScriptedItem(state,state.stack.at(-1));
 expect(result.handled).toBe(true);return result.state;
};
const act=(state,side,action)=>fromView(applyAiAction(viewFor(state,side),swapAction(action,side,'ai')).state,side);
const activate=(state,side,name,pattern,extra={})=>{
 const source=state[side+'Battlefield'].find(c=>c.name===name),ability=compileAbilities(source).find(a=>pattern.test(a.raw));
 expect(ability).toBeTruthy();
 return act(state,side,{type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:ability.id,...extra});
};
const roundTrip=async state=>{
 const snapshot=toScenario(state,{mode:'capture',name:'resolution equivalence'}),serialized=JSON.stringify(snapshot);
 const loaded=await loadScenario(JSON.parse(serialized));
 expect(loaded.warnings).toEqual([]);expect(loaded.state).toEqual(json(state));
 expect(loaded.state).not.toBe(state);expect(fetchCardDetails).not.toHaveBeenCalled();
 return loaded.state;
};
const identityFields=new Set(['instanceId','graveyardObjectId']);
const identities=value=>{
 const ids=new Set();
 const walk=value=>{
  if(!value||typeof value!=='object')return;
  for(const [key,child] of Object.entries(value)){
   if(identityFields.has(key)&&typeof child==='string')ids.add(child);
   else walk(child);
  }
 };
 walk(value);return ids;
};
// Preserve every pre-capture identity. Alias only identities created by the
// transition, consistently across card objects, target/link fields, and logs.
const normalizeNewIds=(value,before)=>{
 const existing=identities(before),fresh=[...identities(value)].filter(id=>!existing.has(id));
 const aliases=fresh.map((id,index)=>[id,`__new_identity_${index}__`]).sort((a,b)=>b[0].length-a[0].length);
 const replace=text=>aliases.reduce((text,[id,alias])=>text.split(id).join(alias),text);
 const walk=value=>typeof value==='string'?replace(value):Array.isArray(value)?value.map(walk):
  value&&typeof value==='object'?Object.fromEntries(Object.entries(value).map(([key,child])=>[replace(key),walk(child)])):value;
 return walk(json(value));
};
const equivalent=async(state,advance=resolve)=>{
 const restored=await roundTrip(state);
 const originalResult=advance(state),restoredResult=advance(restored);
 expect(normalizeNewIds(restoredResult,state)).toEqual(normalizeNewIds(originalResult,state));
 return restoredResult;
};
beforeEach(()=>vi.clearAllMocks());

const pendingChest=(controller='player')=>{
 const hostSide=nextSeat(controller),hostOwner=nextSeat(hostSide),auraOwner=nextSeat(hostOwner);
 const state=fullLibraries(podState());state.activePlayer=controller;state.priorityPlayer=controller;state.entryOrdinal=12;
 state[hostSide+'Battlefield']=[creature('enchanted_host',{owner:hostOwner,enteredAt:3,counters:{'+1/+1':2},tempPower:1}),
  creature('host_anthem',{owner:hostSide,enteredAt:4,rulesText:'Other creatures you control get +2/+2.'})];
 state[controller+'Battlefield']=[card(chestName,auraOwner,{attachedTo:'enchanted_host',attachedToName:'enchanted_host',enteredAt:7})];
 expect(effectiveStats(state,state[hostSide+'Battlefield'][0]).power).toBe(8);
 const pending=applyMutations(state,[{type:'DESTROY_ALL',filter:{types:['permanent']}}],controller);
 expect(pending.stack).toHaveLength(1);expect(pending[controller+'Battlefield']).toEqual([]);
 expect(pending.stack[0].triggerContext.subject).toMatchObject({instanceId:'enchanted_host',owner:hostOwner,lastKnownPower:8});
 expect(pending[auraOwner+'Graveyard'].some(c=>c.name===chestName)).toBe(true);
 return {state:pending,controller,hostOwner};
};

describe('exact capture preserves pending Chest resolution',()=>{
 it.each(seats)('%s reloads the departed Aura’s real trigger with its modified power and distinct owner',async controller=>{
  const {state,hostOwner}=pendingChest(controller),done=await equivalent(state);
  for(const side of seats){
   expect(done[side+'Library']).toHaveLength(side===hostOwner?92:100);
   expect(done[side+'Exile']).toHaveLength(side===hostOwner?8:0);
  }
  expect(done[hostOwner+'Exile'].map(c=>c.instanceId)).toEqual(state[hostOwner+'Library'].slice(0,8).map(c=>c.instanceId));
  expect(done[hostOwner+'Exile'].filter(c=>c.castPermission).every(c=>c.castPermission.by===controller)).toBe(true);
  expect(done.stack).toEqual([]);
 });
 it('retains copied-trigger ownership and independently resolves both captured powers',async()=>{
  const {state,hostOwner}=pendingChest('ai3'),copy=stackCopy(state.stack[0],'player','copied_death_trigger');state.stack.push(copy);
  const copied=await equivalent(state);
  expect(copied[hostOwner+'Exile'].filter(c=>c.castPermission).every(c=>c.castPermission.by==='player')).toBe(true);
  const done=await equivalent(copied);expect(done[hostOwner+'Exile']).toHaveLength(16);
  expect(done[hostOwner+'Exile'].slice(8).filter(c=>c.castPermission).every(c=>c.castPermission.by==='ai3')).toBe(true);
 });
 it('preserves a countered death trigger without creating exile permissions',async()=>{
  const {state,hostOwner}=pendingChest();state.stack[0].countered=true;
  const done=await equivalent(state);expect(done[hostOwner+'Exile']).toEqual([]);expect(done[hostOwner+'Library']).toHaveLength(100);
 });
});

const collectiveCast=(controller='player')=>{
 const state=podState(),opponent=nextSeat(controller),third=nextSeat(opponent);
 state.activePlayer=controller;state.priorityPlayer=controller;
 state[controller+'Battlefield']=[creature(controller+'_cost_1',{owner:controller,enteredAt:1,summoningSickness:true}),
  creature(controller+'_cost_2',{owner:controller,enteredAt:2})];
 state[opponent+'Battlefield']=[creature(opponent+'_large',{owner:third,power:'5',toughness:'5',enteredAt:3})];
 state[third+'Battlefield']=[card('Barbarian Class',opponent,{enteredAt:4})];
 state[controller+'Hand']=[card('Collective Effort',controller)];state[controller+'ManaPool']={W:2,C:1};
 const pending=act(state,controller,{type:'CAST_SPELL',cardId:controller+'_Collective Effort',chosenModes:[2,0,1],
  targetCardIds:[controller,opponent+'_large',opponent+'_Barbarian Class'],tapIds:[controller+'_cost_1',controller+'_cost_2']});
 expect(pending.stack).toHaveLength(1);expect(pending[controller+'Battlefield'].every(c=>c.tapped)).toBe(true);
 return {state:pending,controller,opponent,third};
};

describe('exact capture preserves cast choices and stack references',()=>{
 it.each(seats)('%s reloads paid escalate modes, ordered targets, and target object identities',async controller=>{
  const {state,opponent,third}=collectiveCast(controller),done=await equivalent(state);
  expect(done[opponent+'Battlefield']).toEqual([]);expect(done[third+'Battlefield']).toEqual([]);
  expect(done[controller+'Battlefield'].every(c=>c.tapped&&c.counters['+1/+1']===1)).toBe(true);
  expect(done[controller+'ManaPool']).toEqual(state[controller+'ManaPool']);
  expect(done[controller+'Graveyard'].filter(c=>c.name==='Collective Effort')).toHaveLength(1);
 });
 it.each(['stack item ID','card ID'])('a counterspell keeps its copied-spell target by %s',async kind=>{
  const {state}=collectiveCast(),original=state.stack[0],copy=stackCopy(original,'ai3','effort_copy');state.stack.push(copy);
  const counter={instanceId:'counterspell_on_copy',controller:'ai2',card:{...LOCAL_CARD_DATABASE.counterspell,instanceId:'counterspell_card',owner:'ai2'},
   targetCardId:kind==='stack item ID'?copy.instanceId:copy.card.instanceId};
  state.stack.push(counter);
  const countered=await equivalent(state);
  expect(countered.stack).toHaveLength(1);expect(countered.stack[0].instanceId).toBe(original.instanceId);
  expect(countered.ai2Graveyard.map(c=>c.name)).toEqual(['Counterspell']);
  expect(countered.playerBattlefield.every(c=>!c.counters?.['+1/+1'])).toBe(true);
  const done=await equivalent(countered);expect(done.playerBattlefield.every(c=>c.counters['+1/+1']===1)).toBe(true);
  expect(done.ai3Graveyard).toEqual([]);
 });
 it('a paid copied activation retains source, exiled cost cards, X, and targets',async()=>{
  let state=podState();state.activePlayer='ai2';state.priorityPlayer='ai2';state.ai2ManaPool={C:2};
  state.ai2Battlefield=[card('Osgir, the Reconstructor','ai2'),card("Battlemage's Bracers",'ai2',{attachedTo:'ai2_Osgir, the Reconstructor'})];
  state.ai2Graveyard=[card('Sol Ring','ai2')];
  state=activate(state,'ai2','Osgir, the Reconstructor',/copies of the exiled card/,{costChoices:{0:['ai2_Sol Ring']}});
  expect(state.stack).toHaveLength(2);
  const copied=await equivalent(state);expect(copied.stack.at(-1)).toMatchObject({isCopy:true,isAbility:true,xValue:1});
  expect(copied.stack.at(-1).costPaid).toEqual(copied.stack[0].costPaid);
  const done=await equivalent(copied);
  expect(done.ai2Battlefield.filter(c=>c.name==='Sol Ring')).toHaveLength(2);expect(done.ai2ManaPool.C).toBe(0);
 });
 it('a pending human copy-payment choice resumes the same trigger without reactivating its source',async()=>{
  let state=podState();state.activePlayer='player';state.priorityPlayer='player';state.playerManaPool={C:2};
  state.playerBattlefield=[card('Osgir, the Reconstructor','player'),card("Battlemage's Bracers",'player',{attachedTo:'player_Osgir, the Reconstructor'})];
  state.playerGraveyard=[card('Sol Ring','player')];
  state=activate(state,'player','Osgir, the Reconstructor',/copies of the exiled card/,{costChoices:{0:['player_Sol Ring']}});
  state.seats.player.kind='human';state=resolve(state);
  expect(state.pendingResolutionChoice).toBeTruthy();
  const pay=state.pendingResolutionChoice.labels.findIndex(label=>label.startsWith('Pay'));
  expect(pay).toBeGreaterThanOrEqual(0);
  const done=await equivalent(state,s=>answerResolutionChoice(s,pay));
  expect(done.playerManaPool.C).toBe(0);expect(done.playerExile.map(c=>c.name)).toEqual(['Sol Ring']);
 });
});

describe('exact capture preserves attachment and delayed linkage identities',()=>{
 it('duplicate-name hosts and Auras retain distinct attachment IDs when a copied Aura resolves',async()=>{
  const state=podState();state.activePlayer='player';state.priorityPlayer='player';
  state.aiBattlefield=[card('Anger','ai',{instanceId:'same_name_host_first',enteredAt:1}),
   card('Anger','ai2',{instanceId:'same_name_host_second',enteredAt:2})];
  state.playerBattlefield=[card(chestName,'player',{instanceId:'first_chest',attachedTo:'same_name_host_first',enteredAt:3}),
   card(chestName,'ai3',{instanceId:'second_chest',attachedTo:'same_name_host_second',enteredAt:4})];
  const original={instanceId:'original_aura',card:card(chestName,'player',{instanceId:'stack_aura_card'}),controller:'player',targetCardId:'same_name_host_second'};
  state.stack=[original,stackCopy(original,'ai3','copied_aura')];
  const done=await equivalent(state);
  expect(done.playerBattlefield.map(c=>[c.instanceId,c.attachedTo])).toEqual([
   ['first_chest','same_name_host_first'],['second_chest','same_name_host_second']]);
  expect(done.ai3Battlefield[0]).toMatchObject({isToken:true,attachedTo:'same_name_host_second'});
  expect(done.stack[0].targetCardId).toBe('same_name_host_second');
 });
 it.each(seats)('%s retains a delayed return’s exact graveyard object and owner',async controller=>{
  let state=podState();state.activePlayer=controller;state.priorityPlayer=controller;
  state.emblems=[{id:'daretti_emblem',name:'Daretti Emblem',kind:'artifactEndStepReturn',controller}];
  state[nextSeat(controller)+'Battlefield']=[card('Sol Ring',controller,{enteredAt:4})];
  state=applyMutations(state,[{type:'MOVE_CARD',cardId:controller+'_Sol Ring',to:'graveyard'}],nextSeat(controller));
  state=resolve(state);expect(state.delayedDepartures).toHaveLength(1);
  expect(state.delayedDepartures[0].graveyardObjectId).toBe(state[controller+'Graveyard'][0].graveyardObjectId);
  const done=await equivalent(state,s=>resolve(emitEvent({...s,currentPhase:'end',activePlayer:nextSeat(controller)},
   {type:'endStep',controller:nextSeat(controller)}).state));
  expect(done[controller+'Battlefield'][0].name).toBe('Sol Ring');expect(done[controller+'Graveyard']).toEqual([]);
  expect(done.delayedDepartures).toEqual([]);
 });
 it('a sacrificed Chemister’s pending activation keeps only the cards linked to that incarnation',async()=>{
  let state=fullLibraries(podState());state.activePlayer='ai3';state.priorityPlayer='ai3';state.ai3ManaPool={R:3,C:1};
  state.ai3Battlefield=[card('Izzet Chemister','ai3',{enteredAt:20})];state.ai3Graveyard=[card('Explore','ai3')];
  state=resolve(activate(state,'ai3','Izzet Chemister',/Exile target/,{targetCardId:'ai3_Explore'}));
  state.ai3Exile=[...state.ai3Exile,card('Explore','ai3',{instanceId:'old_incarnation_spell',linkedExile:'ai3_Izzet Chemister:10'})];
  state=applyMutations(state,[{type:'TAP_UNTAP_CARD',cardId:'ai3_Izzet Chemister',tapped:false}],'ai3');state.priorityPlayer='ai3';
  state=activate(state,'ai3','Izzet Chemister',/Sacrifice/);
  expect(state.ai3Battlefield).toEqual([]);
  const done=await equivalent(state);expect(done.stack.at(-1).card.name).toBe('Explore');
  expect(done.ai3Exile.map(c=>c.instanceId)).toEqual(['old_incarnation_spell']);
  const castDone=await equivalent(done);expect(castDone.ai3Library).toHaveLength(99);
 });
});
