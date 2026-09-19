import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-modal-target-ranges.json';
import {fourSeatState,SEATS,human,spellItem} from './deckd.fixture';
import {applyAiAction} from '../aiExecutor';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice} from '../resolutionChoices';
import {modalTargetSpecs,soleModalClause} from '../abilities';
import {computeStatics} from '../statics';
import {blockPairError} from '../../services/combat';
import {progressPhase} from '../../services/gameEngine';
import {validateAiAction} from '../../services/aiValidation';
import {generateDummyResponse} from '../../services/dummyAi';
import {viewFor,fromView,swapAction} from '../mirror';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {toScenario,loadScenario} from '../../services/scenario';
const malfunction='Untimely Malfunction';
const card=(n,side='ai2',extra={})=>{const c=fixture.cards.find(c=>c.name===n);expect(c,n).toBeTruthy();return {...c,owner:side,instanceId:side+'_'+n,enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra};};
const setup=(side='ai2')=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Hand']:[card(malfunction,side)],[side+'ManaPool']:{C:1,R:1},...Object.fromEntries(SEATS.map(s=>[s+'Battlefield',[card('Grizzly Bears',s),card('Llanowar Elves',s),card('Sol Ring',s),card('Forest',s)]]))});
const action=(side,modes,ids,name=malfunction)=>({type:'CAST_SPELL',cardId:side+'_'+name,chosenModes:modes,targetCardIds:ids});
const cast=(s,a,side=s.activePlayer)=>fromView(applyAiAction(viewFor(s,side),swapAction(a,side,'ai')).state,side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const blocked=(s,id)=>!!blockPairError(card('Grizzly Bears','attacker',{attacking:true}),SEATS.flatMap(side=>s[side+'Battlefield']).find(c=>c.instanceId===id),computeStatics(s));
const bolt=(side,target)=>spellItem(card('Lightning Bolt',side),side,{targetCardId:target});
describe('modal target ranges and single-mode retargeting',()=>{
 it.each(SEATS)('%s pays once and chooses either one or two creatures unable to block until cleanup',side=>{
  const opponent=SEATS.find(s=>s!==side);for(const ids of [[opponent+'_Grizzly Bears'],[opponent+'_Grizzly Bears',opponent+'_Llanowar Elves']]){
   let s=setup(side);const a=action(side,[2],ids);expect(validateAiAction(viewFor(s,side),swapAction(a,side,'ai')).ok).toBe(true);s=cast(s,a);expect(s[side+'ManaPool']).toMatchObject({C:0,R:0});expect(s.stack).toHaveLength(1);expect(s.stack[0].modeTargets.map(r=>r.targetId)).toEqual(ids);expect(ids.every(id=>!blocked(s,id))).toBe(true);s=resolve(s);for(const id of ids)expect(blocked(s,id)).toBe(true);expect(blocked(s,side+'_Grizzly Bears')).toBe(false);s=progressPhase({...s,currentPhase:'cleanup'});for(const id of ids)expect(blocked(s,id)).toBe(false);
  }
 });
 it('refuses zero, three, duplicate, noncreature and untargetable targets before payment',()=>{
  const s=setup();s.ai3Battlefield=s.ai3Battlefield.map(c=>c.name==='Grizzly Bears'?{...c,hexproof:true}:c);for(const ids of [[],['ai_Grizzly Bears','ai_Llanowar Elves','player_Grizzly Bears'],['ai_Grizzly Bears','ai_Grizzly Bears'],['ai_Forest'],['ai3_Grizzly Bears']]){
   const a=action('ai2',[2],ids);expect(validateAiAction(viewFor(s,'ai2'),swapAction(a,'ai2','ai')).ok).toBe(false);const next=cast(s,a);expect(next.stack).toHaveLength(0);expect(next.ai2ManaPool).toMatchObject({C:1,R:1});
  }
 });
 it('mode zero still destroys only the selected artifact',()=>{
  let s=cast(setup(),action('ai2',[0],['ai3_Sol Ring']));s=resolve(s);expect(s.ai3Graveyard.some(c=>c.name==='Sol Ring')).toBe(true);expect(s.ai3Battlefield.some(c=>c.name==='Grizzly Bears')).toBe(true);
 });
 it('a blinked first target does not affect the returning object while a second legal target still receives the effect',async()=>{
  let s=cast(setup(),action('ai2',[2],['ai3_Grizzly Bears','ai3_Llanowar Elves']));s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai3_Grizzly Bears',to:'hand'},{type:'MOVE_CARD',cardId:'ai3_Grizzly Bears',to:'battlefield',controller:'ai3'}],'ai3');const restored=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(restored.warnings).toEqual([]);s=resolve(restored.state);expect(blocked(s,'ai3_Grizzly Bears')).toBe(false);expect(blocked(s,'ai3_Llanowar Elves')).toBe(true);
 });
 it('an all-illegal target set fizzles, and Panic Attack independently supports zero through three targets',()=>{
  let s=cast(setup(),action('ai2',[2],['ai3_Grizzly Bears']));s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai3_Grizzly Bears',to:'hand'}],'ai3');s=resolve(s);expect(s.stack).toHaveLength(0);expect(s.logHistory.some(l=>/Fizzle/.test(l))).toBe(true);
  for(const ids of [[],['ai_Grizzly Bears','ai_Llanowar Elves','player_Grizzly Bears']]){
   s=setup();s.ai2Hand=[card('Panic Attack')];s.ai2ManaPool={C:2,R:1};const a={type:'CAST_SPELL',cardId:'ai2_Panic Attack',targetCardIds:ids};expect(validateAiAction(viewFor(s,'ai2'),swapAction(a,'ai2','ai')).ok).toBe(true);s=resolve(cast(s,a));for(const id of ids)expect(blocked(s,id)).toBe(true);
  }
 });
 it.each(SEATS)('%s redirects a real Lightning Bolt away from its creature through the chosen stack mode',side=>{
  let s=setup(side);const opponent=SEATS.find(s=>s!==side),original=bolt(opponent,side+'_Grizzly Bears');s.stack=[original];const a=action(side,[1],[original.instanceId]);expect(validateAiAction(viewFor(s,side),swapAction(a,side,'ai')).ok).toBe(true);s=cast(s,a);expect(s.stack).toHaveLength(2);s=resolve(s);expect(s.stack).toHaveLength(1);expect(s.stack[0].targetCardId).not.toBe(side+'_Grizzly Bears');s=resolve(s);expect(s[side+'Battlefield'].some(c=>c.name==='Grizzly Bears')).toBe(true);expect(s[side+'ManaPool']).toMatchObject({C:0,R:0});
 });
 it('rejects a stack object with two targets even though each target itself is legal',()=>{
  const s=setup(),original=spellItem(card(malfunction,'ai3'),'ai3',{chosenModes:[2],targetCardIds:['ai2_Grizzly Bears','ai2_Llanowar Elves'],modeTargets:[{mode:2,targetId:'ai2_Grizzly Bears'},{mode:2,targetId:'ai2_Llanowar Elves'}]});s.stack=[original];const a=action('ai2',[1],[original.instanceId]);expect(modalTargetSpecs(card(malfunction))[1].legal(original,null,s)).toBe(false);expect(validateAiAction(viewFor(s,'ai2'),swapAction(a,'ai2','ai')).ok).toBe(false);
 });
 it('a human chooses the new target in a restorable modal and forged options or modes are rejected',async()=>{
  let s=setup('player');const original=bolt('ai3','player_Grizzly Bears');s.stack=[original];s=cast(s,action('player',[1],[original.instanceId]));s=resolve(human(s,'player'));expect(s.pendingResolutionChoice.resumeKey).toBe('changeTarget');expect(canRestorePendingRequests(s)).toBe(true);
  const forged=JSON.parse(JSON.stringify(s));forged.pendingResolutionChoice.payload.options[0].targetId='ai3_Forest';expect(canRestorePendingRequests(forged)).toBe(false);const mode=JSON.parse(JSON.stringify(s));mode.stack.at(-1).chosenModes=[0];expect(canRestorePendingRequests(mode)).toBe(false);
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);s=loaded.state;for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);const pick=s.pendingResolutionChoice.payload.options.findIndex(o=>o.targetId==='ai3_Llanowar Elves');expect(pick).toBeGreaterThanOrEqual(0);s=answerResolutionChoice(s,pick);expect(s.stack.at(-1).targetCardId).toBe('ai3_Llanowar Elves');s=resolve(s);expect(s.ai3Graveyard.some(c=>c.name==='Llanowar Elves')).toBe(true);expect(s.playerBattlefield.some(c=>c.name==='Grizzly Bears')).toBe(true);
 });
 it('Practice uses the retargeting mode as a legal response to harm',()=>{
  const s=setup('ai');s.activePlayer='ai3';s.stack=[bolt('ai3','ai_Grizzly Bears')];const a=generateDummyResponse(s).actions[0];expect(a).toMatchObject({type:'CAST_SPELL',cardId:'ai_'+malfunction,chosenModes:[1]});expect(validateAiAction(s,a).ok).toBe(true);
 });
 it('the whole modal remains readable with all three distinct target shapes',()=>{
  const modal=soleModalClause(card(malfunction));expect(modal.modes).toHaveLength(3);expect(modalTargetSpecs(card(malfunction))[2]).toMatchObject({min:1,max:2,zone:'battlefield'});
 });
});
