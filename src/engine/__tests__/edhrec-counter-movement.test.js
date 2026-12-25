import {blockPairError} from '../../services/combat';
import {tokenCopySpec} from '../tokens';
import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-counter-movement.json';
import {fourSeatState,SEATS,human} from './deckd.fixture';
import {applyAiAction} from '../aiExecutor';
import {applyMutations,enterBattlefield} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice} from '../resolutionChoices';
import {activatableAbilities,parseEffectAtoms} from '../abilities';
import {computeStatics,effectiveStats} from '../statics';
import {hasKeywordWithStatics,normalizeCounters} from '../../services/rules';
import {validateAiAction} from '../../services/aiValidation';
import {generateDummyActions} from '../../services/dummyAi';
import {viewFor,fromView,swapAction} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {copyTargetPatch,copyTargetSlots} from '../copyTargets';
const grounds='Nesting Grounds';
const card=(n,side='ai2',extra={})=>{const c=fixture.cards.find(c=>c.name===n);expect(c,n).toBeTruthy();return {...c,owner:side,instanceId:side+'_'+n,enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra};};
const setup=(side='ai2')=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'ManaPool']:{C:1},ai3Battlefield:[card('Llanowar Elves','ai3')],[side+'Battlefield']:[card(grounds,side),card('Forest',side,{counters:{'+1/+1':2,charge:1}}),card('Grizzly Bears',side)]});
const get=(s,name='Forest',side=s.activePlayer)=>s[side+'Battlefield']?.find(c=>c.name===name);
const action=(s,ids=[s.activePlayer+'_Forest',s.activePlayer+'_Grizzly Bears'])=>({type:'ACTIVATE_ABILITY',cardId:s.activePlayer+'_'+grounds,abilityId:activatableAbilities(get(s,grounds),computeStatics(s))[0].id,targetCardIds:ids});
const activate=(s,a=action(s))=>fromView(applyAiAction(viewFor(s,s.activePlayer),swapAction(a,s.activePlayer,'ai')).state,s.activePlayer);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const mutate=(s,ms)=>applyMutations(s,ms,s.activePlayer);
const counter=(s,n,k,side=s.activePlayer)=>normalizeCounters(get(s,n,side))[k]||0;
describe('counter movement',()=>{
 it.each(SEATS)('%s pays one mana and taps the land before moving exactly one chosen counter',side=>{
  let s=setup(side);
  expect(validateAiAction(viewFor(s,side),swapAction(action(s),side,'ai')).ok).toBe(true);s=activate(s);expect(s.stack).toHaveLength(1);expect(get(s,grounds).tapped).toBe(true);expect(s[side+'ManaPool'].C).toBe(0);expect(counter(s,'Forest','+1/+1')).toBe(2);expect(s.stack[0].fixedTargetRefs).toHaveLength(2);s=resolve(s);expect(counter(s,'Forest','+1/+1')).toBe(1);expect(counter(s,'Forest','charge')).toBe(1);expect(counter(s,'Grizzly Bears','+1/+1')).toBe(1);expect(effectiveStats(s,get(s,'Grizzly Bears')).power).toBe(3);
 });
 it('announces any permanent types, permits a source without counters, and rejects wrong count, duplicate, opposing first target and phased target before costs',()=>{
  let s=setup();for(const ids of [[],['ai2_Forest'],['ai2_Forest','ai2_Forest'],['ai3_Llanowar Elves','ai2_Grizzly Bears']]){
   const a=action(s,ids);expect(validateAiAction(viewFor(s,'ai2'),swapAction(a,'ai2','ai')).ok).toBe(false);expect(activate(s,a).stack).toHaveLength(0);expect(get(activate(s,a),grounds).tapped).toBe(false);
  }
  s.ai2Battlefield[1]={...s.ai2Battlefield[1],phasedOut:true};expect(validateAiAction(viewFor(s,'ai2'),swapAction(action(s),'ai2','ai')).ok).toBe(false);s.ai2Battlefield[1]={...s.ai2Battlefield[1],phasedOut:false,counters:{}};s=resolve(activate(s));expect(s.stack).toHaveLength(0);expect(counter(s,'Grizzly Bears','+1/+1')).toBe(0);
 });
 it('only activates as a sorcery and cannot pay its generic cost using its own tap cost',()=>{
  for(const changes of [{currentPhase:'beginCombat'},{activePlayer:'ai3',priorityPlayer:'ai2'},{stack:[{instanceId:'other',card:card('Grizzly Bears','ai')}] }]){
   const s=setup(),a=action(s),changed={...s,...changes};expect(validateAiAction(viewFor(changed,'ai2'),swapAction(a,'ai2','ai')).ok).toBe(false);
  }
  const s=setup();s.ai2ManaPool={};s.ai2Battlefield=s.ai2Battlefield.map(c=>c.name==='Forest'?{...c,tapped:true}:c);expect(activate(s).stack).toHaveLength(0);expect(get(activate(s),grounds).tapped).toBe(false);
 });
 it('counter choice uses the counters present at resolution, survives exact capture and refuses forged kinds',async()=>{
  let s=activate(setup('player'));s=mutate(s,[{type:'REMOVE_COUNTER',cardId:'player_Forest',counterType:'+1/+1',amount:2},{type:'ADD_COUNTER',cardId:'player_Forest',counterType:'flying',amount:1}]);s=resolve(human(s,'player'));expect(s.pendingResolutionChoice.payload.counterTypes).toEqual(['charge','flying']);expect(canRestorePendingRequests(s)).toBe(true);
  const bad=JSON.parse(JSON.stringify(s));bad.pendingResolutionChoice.payload.counterTypes.push('loyalty');expect(canRestorePendingRequests(bad)).toBe(false);expect(answerResolutionChoice(s,99)).toBe(s);
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);s=loaded.state;for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);s=answerResolutionChoice(s,1);expect(counter(s,'Forest','flying')).toBe(0);expect(hasKeywordWithStatics(get(s,'Grizzly Bears'),'flying',computeStatics(s))).toBe(true);expect(blockPairError({...get(s,'Grizzly Bears'),attacking:true},card('Llanowar Elves','ai'),computeStatics(s))).toBeTruthy();expect(s.pendingResolutionChoice).toBeFalsy();
 });
 it('either target leaving, blinking, phasing, or losing first-target control prevents the entire move',()=>{
  for(const [target,change] of [['Forest','leave'],['Grizzly Bears','leave'],['Forest','blink'],['Grizzly Bears','blink'],['Grizzly Bears','phase'],['Forest','control']]){
   let s=activate(setup());const id='ai2_'+target;
   if(change==='leave'||change==='blink')s=mutate(s,[{type:'MOVE_CARD',cardId:id,to:'hand'},...(change==='blink'?[{type:'MOVE_CARD',cardId:id,to:'battlefield',controller:'ai2'}]:[])]);
   if(change==='phase')s.ai2Battlefield=s.ai2Battlefield.map(c=>c.instanceId===id?{...c,phasedOut:true}:c);
   if(change==='control')s=mutate(s,[{type:'GAIN_CONTROL',cardId:id,controller:'ai3'}]);
   s=resolve(s);expect(counter(s,'Grizzly Bears','+1/+1')).toBe(0);if(!['leave','blink'].includes(change)||target!=='Forest')expect(counter(s,'Forest','+1/+1',change==='control'?'ai3':'ai2')).toBe(2);
  }
 });
 it('the stacked ability survives loss of Nesting Grounds; countering keeps both paid costs',()=>{
  let s=activate(setup());s=mutate(s,[{type:'MOVE_CARD',cardId:'ai2_'+grounds,to:'graveyard'}]);s=resolve(s);expect(counter(s,'Grizzly Bears','+1/+1')).toBe(1);
  s=activate(setup());s=mutate(s,[{type:'COUNTER_STACK_ITEM',stackItemId:s.stack[0].id}]);expect(s.stack).toHaveLength(0);expect(get(s,grounds).tapped).toBe(true);expect(s.ai2ManaPool.C).toBe(0);expect(counter(s,'Forest','+1/+1')).toBe(2);
 });
 it('counter-placement replacements modify the destination and never multiply the removal',()=>{
  let s=setup();s.ai2Battlefield.push(card('Doubling Season'),card('Hardened Scales'));s=resolve(activate(s));expect(counter(s,'Forest','+1/+1')).toBe(1);expect(counter(s,'Grizzly Bears','+1/+1')).toBe(4);
 });
 it('can move a harmful counter to an opponent and uses the destination controller’s replacements',()=>{
  let s=setup();s.ai2Battlefield[1].counters={'-1/-1':1};s=resolve(activate(s,action(s,['ai2_Forest','ai3_Llanowar Elves'])));expect(s.ai3Graveyard.some(c=>c.name==='Llanowar Elves')).toBe(true);expect(counter(s,'Forest','-1/-1')).toBe(0);
  s=setup();s.ai2Battlefield[1].counters={'+1/+1':2};s.ai3Battlefield.push(card('Doubling Season','ai3'));s=resolve(activate(s,action(s,['ai2_Forest','ai3_Llanowar Elves'])));expect(counter(s,'Llanowar Elves','+1/+1','ai3')).toBe(2);
 });
 it('moving the final loyalty counter puts the zero-loyalty planeswalker in its graveyard',()=>{
  let s=setup();s.ai2Battlefield.push(card('Daretti, Scrap Savant','ai2',{counters:{loyalty:1}}));s=resolve(activate(s,action(s,['ai2_Daretti, Scrap Savant','ai2_Forest'])));expect(s.ai2Graveyard.some(c=>c.name==='Daretti, Scrap Savant')).toBe(true);expect(counter(s,'Forest','loyalty')).toBe(1);
 });
 it('keyword counter timestamps interact with ability loss and do not copy or survive zone changes',()=>{
  let s=setup();s=mutate(s,[{type:'ADD_COUNTER',cardId:'ai2_Grizzly Bears',counterType:'flying',amount:1}]);expect(hasKeywordWithStatics(get(s,'Grizzly Bears'),'flying',computeStatics(s))).toBe(true);expect(hasKeywordWithStatics(tokenCopySpec(get(s,'Grizzly Bears'),{controller:'ai2'}),'flying')).toBe(false);
  s=enterBattlefield(s,card('Lignify','ai3',{attachedTo:'ai2_Grizzly Bears'}),'ai3',{auraSpellEntry:true});expect(hasKeywordWithStatics(get(s,'Grizzly Bears'),'flying',computeStatics(s))).toBe(false);
  s=mutate(s,[{type:'ADD_COUNTER',cardId:'ai2_Grizzly Bears',counterType:'flying',amount:1}]);expect(hasKeywordWithStatics(get(s,'Grizzly Bears'),'flying',computeStatics(s))).toBe(true);
  s=mutate(s,[{type:'REMOVE_COUNTER',cardId:'ai2_Grizzly Bears',counterType:'flying',amount:1}]);expect(hasKeywordWithStatics(get(s,'Grizzly Bears'),'flying',computeStatics(s))).toBe(true);
  s=mutate(s,[{type:'MOVE_CARD',cardId:'ai2_Grizzly Bears',to:'hand'},{type:'MOVE_CARD',cardId:'ai2_Grizzly Bears',to:'battlefield',controller:'ai2'}]);expect(get(s,'Grizzly Bears').counterTimestamps).toBeUndefined();expect(hasKeywordWithStatics(get(s,'Grizzly Bears'),'flying',computeStatics(s))).toBe(false);
 });
 it('copied target slots stay distinct and retargeting updates object identity',()=>{
  let s=setup();s.ai2Battlefield[1].counters={'+1/+1':2};s=activate(s);const item=s.stack[0];expect(copyTargetSlots(item).every(slot=>slot.distinct)).toBe(true);const changed={...item,...copyTargetPatch(item,['ai2_Forest','ai3_Llanowar Elves'],s)};expect(changed.fixedTargetRefs[1]).toEqual({cardId:'ai3_Llanowar Elves',enteredAt:1});s.stack=[changed];s=resolve(s);expect(counter(s,'Llanowar Elves','+1/+1','ai3')).toBe(1);
 });
 it('Practice generates a legal useful move and holds when moving counters offers no gain',()=>{
  const s=setup('ai');const a=generateDummyActions(s).actions.find(a=>a.type==='ACTIVATE_ABILITY');expect(a).toMatchObject({cardId:'ai_'+grounds,targetCardIds:['ai_Forest','ai_Grizzly Bears']});expect(validateAiAction(s,a).ok).toBe(true);s.aiBattlefield[1].counters={charge:1};expect(generateDummyActions(s).actions.some(a=>a.cardId==='ai_'+grounds&&a.type==='ACTIVATE_ABILITY')).toBe(false);
 });
 it('refuses unsupported movement quantities and filters as complete effects',()=>{
  for(const text of ['Move two counters from target permanent you control onto a second target permanent.','Move a counter from target creature you control onto a second target permanent.'])expect(parseEffectAtoms(text).some(e=>e.kind==='unparsed')).toBe(true);
 });
});
