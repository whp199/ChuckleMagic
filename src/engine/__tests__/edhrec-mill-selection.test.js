import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-graveyard-grants.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {declareAttackers} from '../attackers';
import {compileAbilities,millSelectionShape} from '../abilities';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {answerResolutionChoice} from '../resolutionChoices';
import {viewFor,fromView} from '../mirror';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {toScenario,loadScenario} from '../../services/scenario';
const card=(name,side='ai2',extra={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,counters:{},tapped:false,summoningSickness:false,...extra});
const setup=(side='ai2')=>fourSeatState({activePlayer:side,priorityPlayer:side,currentPhase:'declareAttackers',[side+'Battlefield']:[card('Six',side)],
 [side+'Graveyard']:[card('Mountain',side,{instanceId:side+'_old'})],
 [side+'Library']:['Grizzly Bears','Forest','Mountain','Six','Forest'].map((n,i)=>card(n,side,{instanceId:side+'_lib'+i}))});
const attack=s=>declareAttackers(s,s.activePlayer,[{cardId:s.activePlayer+'_Six',defender:SEATS.find(p=>p!==s.activePlayer)}]).state;
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const human=s=>({...s,seats:{...s.seats,player:{...s.seats.player,kind:'human'}}});
describe('mill then optionally recover one of those cards',()=>{
 it.each(SEATS)('%s mills before choosing a land and leaves the untouched library suffix in order',side=>{
  let s=attack(setup(side));expect(s[side+'Library']).toHaveLength(5);expect(s.stack).toHaveLength(1);
  s=resolve(s);expect(s[side+'Library'].map(c=>c.instanceId)).toEqual([side+'_lib3',side+'_lib4']);expect(s[side+'Hand']).toHaveLength(1);
  expect([side+'_lib1',side+'_lib2']).toContain(s[side+'Hand'][0].instanceId);expect(s[side+'Graveyard']).toHaveLength(3);expect(s[side+'Graveyard'].some(c=>c.instanceId===side+'_old')).toBe(true);expect(s.stack).toHaveLength(0);
 });
 it('lets the human choose a particular milled land or none and rejects unrelated graveyard cards',()=>{
  for(const take of [true,false]){
   let s=resolve(attack(human(setup('player'))));const req=s.pendingResolutionChoice;
   expect(req.cards.map(c=>c.instanceId)).toEqual(['player_lib1','player_lib2']);expect(s.playerLibrary).toHaveLength(2);expect(s.playerGraveyard).toHaveLength(4);
   expect(answerResolutionChoice(s,['player_old'])).toBe(s);expect(answerResolutionChoice(s,['player_lib0'])).toBe(s);
   s=answerResolutionChoice(s,take?['player_lib2']:[]);expect(s.playerHand.map(c=>c.instanceId)).toEqual(take?['player_lib2']:[]);expect(s.playerLibrary).toHaveLength(2);expect(s.pendingResolutionChoice).toBeFalsy();expect(s.stack).toHaveLength(0);
  }
 });
 it('captures the already-milled stage and resumes without milling a second time in every view',async()=>{
  let s=resolve(attack(human(setup('player'))));expect(canRestorePendingRequests(s)).toBe(true);
  const restored=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(restored.warnings).toEqual([]);s=restored.state;
  for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);
  const replay=resolve(s);expect(replay.playerLibrary).toHaveLength(2);
  s=answerResolutionChoice(replay,['player_lib1']);expect(s.playerLibrary).toHaveLength(2);expect(s.playerHand[0].instanceId).toBe('player_lib1');
 });
 it('does nothing when countered, and still resolves after Six leaves',()=>{
  let s=attack(setup());s.stack[0].countered=true;s=resolve(s);expect(s.ai2Library).toHaveLength(5);expect(s.ai2Hand).toHaveLength(0);
  s=attack(setup());s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_Six',to:'exile'}],'ai2');s=resolve(s);expect(s.ai2Library).toHaveLength(2);expect(s.ai2Hand).toHaveLength(1);
 });
 it('handles short libraries, no eligible lands, and two independent copied triggers',()=>{
  for(const library of [[],[card('Grizzly Bears')],[card('Forest')]]){
   const s=resolve(attack({...setup(),ai2Library:library}));expect(s.ai2Library).toHaveLength(0);expect(s.ai2Hand).toHaveLength(library[0]?.name==='Forest'?1:0);
  }
  let s=attack(setup());s.stack=[...s.stack,{...s.stack[0],instanceId:'copy_mill',card:{...s.stack[0].card,isCopy:true}}];s=resolve(resolve(s));expect(s.ai2Library).toHaveLength(0);expect(s.ai2Hand).toHaveLength(2);
 });
 it('does not recover a new incarnation of a chosen card, or restore a forged choice pool',()=>{
  let s=resolve(attack(human(setup('player'))));const forged=structuredClone(s);forged.pendingResolutionChoice.cards.push(card('Mountain','player',{instanceId:'player_old'}));expect(canRestorePendingRequests(forged)).toBe(false);
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:'player_lib1',to:'exile'},{type:'MOVE_CARD',cardId:'player_lib1',to:'graveyard'}],'player');s=answerResolutionChoice(s,['player_lib1']);expect(s.playerHand).toHaveLength(0);expect(s.playerGraveyard.some(c=>c.instanceId==='player_lib1')).toBe(true);
 });
 it('compiles the complete printed trigger as one linked effect',()=>{
  const a=compileAbilities(card('Six')).find(millSelectionShape);expect(a).toMatchObject({kind:'triggered',effects:[{kind:'millSelection',amount:3,filter:'land'}]});
 });
});
