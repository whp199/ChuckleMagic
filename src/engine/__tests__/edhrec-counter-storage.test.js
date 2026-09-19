import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-counter-movement.json';
import {fourSeatState,SEATS,human} from './deckd.fixture';
import {applyMutations,beginPhaseTriggers} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {chooseZoneTriggerTarget,zoneTargetCandidates,announcedTriggerSpec} from '../zoneTargets';
import {answerResolutionChoice} from '../resolutionChoices';
import {normalizeCounters,hasKeywordWithStatics} from '../../services/rules';
import {computeStatics,effectiveStats} from '../statics';
import {progressPhase} from '../../services/gameEngine';
import {viewFor,fromView} from '../mirror';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {toScenario,loadScenario} from '../../services/scenario';
import {compileAbilities} from '../abilities';
import {parseCounterStorage} from '../counterStorageShape';
const ozolith='The Ozolith';
const card=(n,side='ai2',extra={})=>{const c=fixture.cards.find(c=>c.name===n);expect(c,n).toBeTruthy();return {...c,owner:side,instanceId:side+'_'+n,enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra};};
const setup=(side='ai2')=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Battlefield']:[card(ozolith,side),card('Grizzly Bears',side,{counters:{'+1/+1':2,flying:1}}),card('Llanowar Elves',side)]});
const get=(s,n=ozolith,side=s.activePlayer)=>s[side+'Battlefield'].find(c=>c.name===n);
const mutate=(s,ms)=>applyMutations(s,ms,s.activePlayer);
const leave=(s,n='Grizzly Bears',to='graveyard',side=s.activePlayer)=>mutate(s,[{type:'MOVE_CARD',cardId:side+'_'+n,to}]);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const combat=s=>beginPhaseTriggers(progressPhase({...s,currentPhase:'main1'}));
const store=s=>resolve(leave(s));
describe('counter storage and all-counter transfers',()=>{
 it.each(SEATS)('%s stacks last-known counters on departure, then announces a creature before optional combat movement',side=>{
  let s=leave(setup(side));expect(s.stack).toHaveLength(1);expect(normalizeCounters(get(s))).toEqual({});expect(s.stack[0].triggerContext.subject.counters).toEqual({'+1/+1':2,flying:1});s=resolve(s);expect(normalizeCounters(get(s))).toEqual({'+1/+1':2,flying:1});expect(s[side+'Graveyard'][0].counters).toBeUndefined();
  s=combat(s);expect(s.stack).toHaveLength(1);expect(s.stack[0].targetCardId).toBe(side+'_Llanowar Elves');expect(s.stack[0].targetEnteredAt).toBe(1);s=resolve(s);expect(normalizeCounters(get(s))).toEqual({});expect(normalizeCounters(get(s,'Llanowar Elves'))).toEqual({'+1/+1':2,flying:1});expect(effectiveStats(s,get(s,'Llanowar Elves')).power).toBe(3);expect(hasKeywordWithStatics(get(s,'Llanowar Elves'),'flying',computeStatics(s))).toBe(true);
 });
 it('observes bounce and exile as well as death, and each independent source receives a full copy',()=>{
  for(const to of ['hand','exile','graveyard']){
   let s=setup();s.ai2Battlefield.push(card(ozolith,'ai2',{instanceId:'ai2_second',name:'Second Counter Store',rulesText:card(ozolith).rulesText.replaceAll(ozolith,'Second Counter Store')}));s=leave(s,'Grizzly Bears',to);expect(s.stack).toHaveLength(2);s=resolve(resolve(s));expect(normalizeCounters(get(s))).toEqual({'+1/+1':2,flying:1});expect(normalizeCounters(get(s,'Second Counter Store'))).toEqual({'+1/+1':2,flying:1});
  }
 });
 it('does not trigger for a counterless creature, opposing creature, noncreature, phased departure or a blanked source',()=>{
  let s=setup();expect(leave(s,'Llanowar Elves').stack).toHaveLength(0);s.ai3Battlefield=[card('Grizzly Bears','ai3',{counters:{'+1/+1':2}})];expect(leave(s,'Grizzly Bears','graveyard','ai3').stack).toHaveLength(0);
  s.ai2Battlefield.push(card('Forest','ai2',{counters:{'+1/+1':2}}));expect(leave(s,'Forest').stack).toHaveLength(0);
  s.ai2Battlefield=s.ai2Battlefield.map(c=>c.name==='Grizzly Bears'?{...c,phasedOut:true}:c);expect(leave(s).stack).toHaveLength(0);
  s=setup();s=mutate(s,[{type:'BECOME_VANILLA_CREATURE',cardId:'ai2_'+ozolith,color:'green',subtype:'Elk',power:3,toughness:3}]);expect(leave(s).stack).toHaveLength(0);
 });
 it('uses the departed object’s effective creature type and retains keyword counter counts after state-based death',()=>{
  let s=setup();s.ai2Battlefield.push(card('Forest','ai2',{counters:{'+1/+1':1}}));s=mutate(s,[{type:'SET_TEMP_CHARACTERISTICS',cardIds:['ai2_Forest'],addTypes:['Creature'],power:1,toughness:1}]);s=leave(s,'Forest');expect(s.stack).toHaveLength(1);s=resolve(s);expect(normalizeCounters(get(s))['+1/+1']).toBe(1);
  s=setup();s=mutate(s,[{type:'ADD_COUNTER',cardId:'ai2_Llanowar Elves',counterType:'flying',amount:1},{type:'ADD_COUNTER',cardId:'ai2_Llanowar Elves',counterType:'-1/-1',amount:1}]);expect(s.ai2Graveyard[0].counterTimestamps).toBeUndefined();expect(s.stack).toHaveLength(1);s=resolve(s);expect(normalizeCounters(get(s))).toEqual({flying:1,'-1/-1':1});
 });
 it('counter placements double on storage and again on movement, without doubling counter removal',()=>{
  let s=setup();s.ai2Battlefield.push(card('Doubling Season'));s=store(s);expect(normalizeCounters(get(s))).toEqual({'+1/+1':4,flying:2});s=resolve(combat(s));expect(normalizeCounters(get(s))).toEqual({});expect(normalizeCounters(get(s,'Llanowar Elves'))).toEqual({'+1/+1':8,flying:4});
 });
 it('a destroyed or blinked storage source receives no counters from its old trigger',()=>{
  for(const blink of [false,true]){
   let s=leave(setup());s=leave(s,ozolith,'hand');if(blink)s=mutate(s,[{type:'MOVE_CARD',cardId:'ai2_'+ozolith,to:'battlefield',controller:'ai2'}]);s=resolve(s);expect(s.stack).toHaveLength(0);if(blink)expect(normalizeCounters(get(s))).toEqual({});
  }
 });
 it('checks the combat condition on its own turn, then rechecks the current source and target at resolution',()=>{
  expect(combat(setup()).stack).toHaveLength(0);let s=store(setup());expect(combat({...s,activePlayer:'ai3',priorityPlayer:'ai3'}).stack).toHaveLength(0);
  for(const changed of ['empty','sourceBlink','targetBlink','targetPhase','targetShroud']){
   s=combat(store(setup()));if(changed==='empty')s=mutate(s,[{type:'REMOVE_COUNTER',cardId:'ai2_'+ozolith,counterType:'+1/+1',amount:2},{type:'REMOVE_COUNTER',cardId:'ai2_'+ozolith,counterType:'flying',amount:1}]);
   if(changed==='sourceBlink'||changed==='targetBlink'){const name=changed==='sourceBlink'?ozolith:'Llanowar Elves';s=leave(s,name,'hand');s=mutate(s,[{type:'MOVE_CARD',cardId:'ai2_'+name,to:'battlefield',controller:'ai2'}]);}
   if(changed==='targetPhase'||changed==='targetShroud')s.ai2Battlefield=s.ai2Battlefield.map(c=>c.name==='Llanowar Elves'?{...c,...(changed==='targetPhase'?{phasedOut:true}:{shroud:true})}:c);
   s=resolve(s);expect(normalizeCounters(get(s,'Llanowar Elves'))).toEqual({});
  }
 });
 it('a human announces any legal creature, then may decline or move every current counter, including counters added in response',()=>{
  for(const accept of [false,true]){
   let s=human(store(setup('player')),'player');s.aiBattlefield=[card('Grizzly Bears','ai')];s=combat(s);expect(s.pendingZoneTarget).toBeTruthy();expect(zoneTargetCandidates(s,announcedTriggerSpec(s.stack[0]),'player').some(c=>c.instanceId==='ai_Grizzly Bears')).toBe(true);s=chooseZoneTriggerTarget(s,'ai_Grizzly Bears');s=mutate(s,[{type:'ADD_COUNTER',cardId:'player_'+ozolith,counterType:'charge',amount:3}]);s=resolve(s);expect(s.pendingResolutionChoice.resumeKey).toBe('counterStorage');s=answerResolutionChoice(s,accept?0:1);expect(normalizeCounters(get(s,'Grizzly Bears','ai'))).toEqual(accept?{'+1/+1':2,flying:1,charge:3}:{});expect(normalizeCounters(get(s))).toEqual(accept?{}:{'+1/+1':2,flying:1,charge:3});
  }
 });
 it('captures the unannounced target and optional movement choice and preserves all seat perspectives',async()=>{
  let s=combat(human(store(setup('player')),'player'));expect(canRestorePendingRequests(s)).toBe(true);let loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);s=chooseZoneTriggerTarget(loaded.state,'player_Llanowar Elves');s=resolve(s);expect(canRestorePendingRequests(s)).toBe(true);const bad=JSON.parse(JSON.stringify(s));bad.pendingResolutionChoice.labels=['Move some'];expect(canRestorePendingRequests(bad)).toBe(false);loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);s=loaded.state;for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);s=answerResolutionChoice(s,0);expect(normalizeCounters(get(s))).toEqual({});
 });
 it('a copied storage trigger repeats its last-known counts while a copied transfer can only move remaining counters',()=>{
  let s=leave(setup());s.stack.push({...s.stack[0],instanceId:'counter_copy'});s=resolve(resolve(s));expect(normalizeCounters(get(s))).toEqual({'+1/+1':4,flying:2});s=combat(s);s.stack.push({...s.stack[0],instanceId:'transfer_copy'});s=resolve(resolve(s));expect(normalizeCounters(get(s,'Llanowar Elves'))).toEqual({'+1/+1':4,flying:2});
 });
 it('source control changes preserve the trigger and use the receiving permanent’s replacement effects',()=>{
  let s=leave(setup());s=mutate(s,[{type:'GAIN_CONTROL',cardId:'ai2_'+ozolith,controller:'ai3'}]);s.ai3Battlefield.push(card('Doubling Season','ai3'));s=resolve(s);expect(normalizeCounters(get(s,ozolith,'ai3'))).toEqual({'+1/+1':4,flying:2});
 });
 it('the whole two-trigger shape refuses unknown transfer tails',()=>{
  expect(compileAbilities(card(ozolith)).filter(a=>a.kind==='triggered')).toHaveLength(2);for(const text of card(ozolith).rulesText.split('\n'))expect(parseCounterStorage(text.replace('counters','seven counters'),card(ozolith))).toBeNull();
 });
});
