import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-restricted-modes.json';
import {fourSeatState,SEATS,human} from './deckd.fixture';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {chooseZoneTriggerTarget,announcedTriggerSpec,zoneTargetCandidates} from '../zoneTargets';
import {viewFor,fromView} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
const name='Monument to Endurance';
const card=(n,side='ai2',extra={})=>({...fixture.cards.find(c=>c.name===n),owner:side,instanceId:side+'_'+n,enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const setup=(side='ai2')=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Battlefield']:[card(name,side)],
 [side+'Hand']:Array.from({length:5},(_,i)=>card('Forest',side,{instanceId:side+'_hand'+i})),[side+'Library']:Array.from({length:5},(_,i)=>card('Grizzly Bears',side,{instanceId:side+'_lib'+i}))});
const discard=(s,count=1,side=s.activePlayer)=>applyMutations(s,[{type:'DISCARD',controller:side,amount:count,cardIds:s[side+'Hand'].slice(0,count).map(c=>c.instanceId)}],side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const choices=s=>zoneTargetCandidates(s,announcedTriggerSpec(s.stack.find(i=>i.instanceId===s.pendingZoneTarget?.stackItemId)),s.activePlayer).map(c=>c.modeIndex);
const choose=(s,index)=>chooseZoneTriggerTarget(s,'mode_'+index);
describe('choose a mode that has not been chosen this turn',()=>{
 it.each(SEATS)('%s automatically spends each mode once before resolving, then removes triggers with no legal mode',side=>{
  let s=discard(setup(side),4);expect(s.stack.map(i=>i.chosenModes[0])).toEqual([0,1,2]);expect(s[side+'Library']).toHaveLength(5);expect(s.chosenTriggerModes).toHaveLength(3);
  s=resolve(resolve(resolve(s)));expect(s[side+'Hand']).toHaveLength(2);expect(s[side+'Battlefield'].filter(c=>c.isToken&&/Treasure/.test(c.typeLine))).toHaveLength(1);
  for(const p of SEATS)expect(s[p+'Life']).toBe(p===side?40:37);
 });
 it('narrows the human choices between waiting triggers, not when they resolve',()=>{
  let s=discard(human(setup('player'),'player'),4);expect(s.pendingZoneTarget).toBeTruthy();expect(choices(s)).toEqual([0,1,2]);s=choose(s,2);expect(choices(s)).toEqual([0,1]);expect(choose(s,2)).toBe(s);
  s=choose(s,0);expect(choices(s)).toEqual([1]);s=choose(s,1);expect(s.pendingZoneTarget).toBeNull();expect(s.stack).toHaveLength(3);expect(s.stack.map(i=>i.chosenModes[0])).toEqual([2,0,1]);
  expect(s.aiLife).toBe(40);s=resolve(resolve(resolve(s)));expect(s.aiLife).toBe(37);
 });
 it('a countered trigger consumes its mode while a copied trigger repeats its already chosen mode',()=>{
  let s=choose(discard(human(setup('player'),'player')),2);s.stack[0].countered=true;s=resolve(s);s=discard(s);expect(choices(s)).toEqual([0,1]);s=choose(s,0);
  s.stack.push({...s.stack[0],instanceId:'mode_copy',card:{...s.stack[0].card,isCopy:true}});s=resolve(resolve(s));expect(s.playerLibrary).toHaveLength(3);expect(s.aiLife).toBe(40);expect(s.chosenTriggerModes).toHaveLength(2);
 });
 it('a new turn resets choices, a control change does not, and a new battlefield visit does',()=>{
  let s=resolve(choose(discard(human(setup('player'),'player')),0));s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'player_'+name,controller:'ai'}],'player');s.aiHand=[card('Forest','ai')];s=discard(s,1,'ai');expect(s.stack.at(-1).chosenModes).toEqual([1]);s=resolve(s);
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:'player_'+name,to:'exile'},{type:'MOVE_CARD',cardId:'player_'+name,to:'battlefield',controller:'player'}],'player');s=discard(s);expect(choices(s)).toEqual([0,1,2]);s=resolve(choose(s,0));
  s={...s,activePlayer:'ai',priorityPlayer:'ai'};s=discard(s,1,'player');expect(choices(s)).toEqual([0,1,2]);
 });
 it('separates multiple source objects and preserves spent choices when a source leaves',()=>{
  let s=setup('player');s.playerBattlefield.push(card(name,'player',{instanceId:'second_monument'}));s=discard(human(s,'player'));s=choose(s,0);expect(choices(s)).toEqual([0,1,2]);s=choose(s,0);expect(s.stack).toHaveLength(2);expect(s.chosenTriggerModes).toHaveLength(2);
  s=resolve(resolve(s));s=discard(s,2);s=applyMutations(s,[{type:'MOVE_CARD',cardId:'player_'+name,to:'exile'},{type:'MOVE_CARD',cardId:'second_monument',to:'exile'}],'player');expect(choices(s)).toEqual([1,2]);s=choose(s,1);s=choose(s,1);s=choose(s,2);s=choose(s,2);expect(s.pendingZoneTarget).toBeNull();expect(s.stack).toHaveLength(4);
 });
 it('does not observe opponents discarding or fire after losing its abilities',()=>{
  let s=setup();s.aiHand=[card('Forest','ai')];expect(discard(s,1,'ai').stack).toHaveLength(0);
  s.aiBattlefield=[card('Song of the Dryads','ai',{attachedTo:'ai2_'+name})];expect(discard(s).stack).toHaveLength(0);
 });
 it('restores the narrowed pending picker and keeps the spent modes invariant across seat views',async()=>{
  let s=choose(discard(human(setup('player'),'player'),2),1);expect(choices(s)).toEqual([0,2]);expect(canRestorePendingRequests(s)).toBe(true);
  const saved=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(saved.warnings).toEqual([]);s=saved.state;expect(choices(s)).toEqual([0,2]);for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);
  s=choose(s,2);s=resolve(resolve(s));s=discard(s);expect(choices(s)).toEqual([0]);
 });
});
