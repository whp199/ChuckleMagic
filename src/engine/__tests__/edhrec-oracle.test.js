import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-oracle.json';
import {fourSeatState,SEATS,human} from './deckd.fixture';
import {compileAbilities,librarySelectionShape} from '../abilities';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice} from '../resolutionChoices';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {toScenario,loadScenario} from '../../services/scenario';
const oracle="Thassa's Oracle";
const card=(name,side,id=name,extra={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+id,counters:{},...extra});
const enter=(side,count=4,over={})=>{
 const s=fourSeatState({activePlayer:side,[side+'Hand']:[card(oracle,side)],[side+'Library']:Array.from({length:count},(_,i)=>card('Grizzly Bears',side,'lib'+i)),...over});
 return applyMutations(s,[{type:'MOVE_CARD',cardId:side+'_'+oracle,to:'battlefield',controller:side}],side,{forceStackTriggers:true});
};
const resolve=s=>{expect(s.stack).toHaveLength(1);const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
describe('Thassa’s Oracle and devotion-sized library selection',()=>{
 it.each(SEATS)('%s looks with live devotion and wins when the library is small enough',side=>{
  for(const count of [0,1,2,3,8]){
   const s=resolve(enter(side,count));expect(s.gameOver?.winner).toBe(count<=2?side:undefined);
   expect(s[side+'Library']).toHaveLength(count);expect(s[side+'Hand']).toEqual([]);expect(s.drawsThisTurn?.[side]||0).toBe(0);expect(s.stack).toEqual([]);
  }
 });
 it('does not target, counts hybrid devotion, ignores phased and opposing permanents, and permits source departure',()=>{
  let s=enter('ai2',4,{ai2Battlefield:[card(oracle,'ai2','phased',{phasedOut:true}),card('Grizzly Bears','ai2','hybrid',{manaCost:'{U/B}{2/U}'})],aiBattlefield:[card(oracle,'ai')]});
  expect(resolve(s).gameOver.winner).toBe('ai2');
  s=enter('ai2',1);s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_'+oracle,to:'exile'}],'ai2');expect(resolve(s).gameOver).toBeFalsy();
  s=enter('ai2',0);s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_'+oracle,to:'exile'}],'ai2');expect(resolve(s).gameOver.winner).toBe('ai2');
 });
 it('lets a human choose zero or one, saves that choice, and preserves the untouched library suffix',async()=>{
  for(const take of [true,false]){
   let s=resolve(human(enter('player',5),'player'));expect(s.pendingResolutionChoice.cards).toHaveLength(2);expect(s.pendingResolutionChoice.min).toBe(0);expect(s.pendingResolutionChoice.max).toBe(1);
   expect(canRestorePendingRequests(s)).toBe(true);const saved=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(saved.warnings).toEqual([]);
   s=answerResolutionChoice(saved.state,take?['player_lib1']:[]);
   expect(s.playerLibrary.slice(take?1:0,take?4:3).map(c=>c.instanceId)).toEqual(['player_lib2','player_lib3','player_lib4']);
   if(take)expect(s.playerLibrary[0].instanceId).toBe('player_lib1');expect(s.stack).toEqual([]);expect(s.pendingResolutionChoice).toBeFalsy();
  }
 });
 it('respects Platinum Angel and never draws from an empty library',()=>{
  const s=resolve(enter('ai2',0,{aiBattlefield:[card('Platinum Angel','ai')]}));expect(s.gameOver).toBeFalsy();expect(s.seats.ai2.eliminated).toBeFalsy();expect(s.stack).toEqual([]);
 });
 it('a countered trigger does nothing and the full oracle text compiles as a selection',()=>{
  const a=compileAbilities(card(oracle,'ai')).find(librarySelectionShape);expect(a).toBeTruthy();
  let s=enter('ai2',0);s.stack[0].countered=true;s=resolve(s);expect(s.gameOver).toBeFalsy();
 });
});
