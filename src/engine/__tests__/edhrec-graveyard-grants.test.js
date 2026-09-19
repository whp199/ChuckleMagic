import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-graveyard-grants.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {generateDummyActions} from '../../services/dummyAi';
import {viewFor,fromView,swapAction} from '../mirror';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {graveyardCastOptions,graveyardCastOption,ghostHandEntries} from '../abilities';
import {graveyardGrantOf} from '../graveyardCasting';
import {toScenario,loadScenario} from '../../services/scenario';
const card=(name,side='ai2',extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name,owner:side,counters:{},tapped:false,summoningSickness:false,...extra});
const setup=(side='ai2',source='Underworld Breach',spell='Grizzly Bears')=>fourSeatState({activePlayer:side,priorityPlayer:side,
 [side+'Battlefield']:[card(source,side)],[side+'ManaPool']:{G:1,C:1,R:5},[side+'Hand']:[card('Forest',side)],
 [side+'Graveyard']:[card(spell,side),...Array.from({length:8},(_,i)=>card('Forest',side,{instanceId:side+'_fodder'+i}))]});
const action=(s,mode='granted-escape')=>({type:'CAST_SPELL',cardId:s.activePlayer+'_'+s[s.activePlayer+'Graveyard'][0].name,graveyardMode:mode});
const cast=(s,a=action(s))=>fromView(applyAiAction(viewFor(s,s.activePlayer),swapAction(a,s.activePlayer,'ai')).state,s.activePlayer);
const valid=(s,a=action(s))=>validateAiAction(viewFor(s,s.activePlayer),swapAction(a,s.activePlayer,'ai')).ok;
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
describe('live graveyard casting grants and distinct casting routes',()=>{
 it.each(SEATS)('%s escapes a permanent for its mana cost plus three other graveyard cards',side=>{
  let s=setup(side);expect(valid(s)).toBe(true);expect(ghostHandEntries(s,side).some(e=>e.card.name==='Grizzly Bears')).toBe(true);
  s=cast(s);expect(s[side+'Exile']).toHaveLength(3);expect(s[side+'Graveyard']).toHaveLength(5);expect(s[side+'ManaPool'].G).toBe(0);expect(s.stack[0].card.escaped).toBe(true);
  expect(s.stack[0].exileOnResolve).toBeFalsy();s=resolve(s);const bear=s[side+'Battlefield'].find(c=>c.name==='Grizzly Bears');expect(bear).toBeTruthy();expect(bear.graveyardMode).toBeUndefined();
 });
 it('distinguishes native escape from a granted escape cost on the same card',()=>{
  const s=setup('ai2','Underworld Breach','Ox of Agonas'),c=s.ai2Graveyard[0];
  expect(graveyardCastOptions(c,s,'ai2').map(o=>o.id)).toEqual(['printed-escape','granted-escape']);
  const granted=cast(s);expect(granted.ai2Exile).toHaveLength(3);expect(granted.ai2ManaPool.R+granted.ai2ManaPool.C+granted.ai2ManaPool.G).toBe(2);
  const printed=cast(s,action(s,'printed-escape'));expect(printed.ai2Exile).toHaveLength(8);expect(printed.ai2ManaPool.R).toBe(3);
 });
 it('keeps flashback and granted escape separate, including countered disposal',()=>{
  const s=setup('ai2','Underworld Breach','Faithless Looting');
  const escaped=cast(s);expect(escaped.ai2Exile).toHaveLength(3);expect(escaped.stack[0].exileOnResolve).toBeFalsy();
  escaped.stack[0].countered=true;const returned=resolve(escaped);expect(returned.ai2Graveyard.some(c=>c.name==='Faithless Looting')).toBe(true);
  expect(returned.ai2Graveyard.find(c=>c.name==='Faithless Looting').graveyardMode).toBeUndefined();
  returned.ai2Battlefield=[];expect(ghostHandEntries(returned,'ai2').some(e=>e.card.name==='Faithless Looting')).toBe(true);
  const flashed=cast(s,action(s,'printed-flashback'));expect(flashed.ai2Exile).toHaveLength(0);expect(flashed.stack[0].exileOnResolve).toBe(true);
  flashed.stack[0].countered=true;expect(resolve(flashed).ai2Exile.some(c=>c.name==='Faithless Looting')).toBe(true);
 });
 it('rechecks current control, phasing and ability loss; never substitutes a different route after grant loss',()=>{
  for(const kind of ['missing','phased','changedController','abilityLoss']){
   let s=setup('ai2','Underworld Breach','Ox of Agonas');
   if(kind==='missing')s.ai2Battlefield=[];
   if(kind==='phased')s.ai2Battlefield[0].phasedOut=true;
   if(kind==='changedController')s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:s.ai2Battlefield[0].instanceId,controller:'ai3'}],'ai3');
   if(kind==='abilityLoss')s.ai3Battlefield=[card('Song of the Dryads','ai3',{attachedTo:s.ai2Battlefield[0].instanceId})];
   expect(valid(s)).toBe(false);expect(cast(s).stack).toHaveLength(0);
   expect(graveyardCastOption({...s.ai2Graveyard[0],graveyardMode:'granted-escape'},s,'ai2')).toBeNull();
  }
 });
 it('requires three other distinct cards, refuses forged modes, and charges no resources on failure',()=>{
  const s=setup(),a=action(s);
  for(const invalid of [{...a,graveyardMode:'free'},{...a,exileIds:[a.cardId,'ai2_fodder0','ai2_fodder1']},{...a,exileIds:['ai2_fodder0','ai2_fodder0','ai2_fodder1']},{...a,dashed:true}]){
   expect(valid(s,invalid)).toBe(false);const after=cast(s,invalid);expect(after.stack).toHaveLength(0);expect(after.ai2Graveyard).toEqual(s.ai2Graveyard);expect(after.ai2ManaPool).toEqual(s.ai2ManaPool);
  }
  const short={...s,ai2Graveyard:s.ai2Graveyard.slice(0,3)};expect(valid(short)).toBe(false);expect(cast(short).stack).toHaveLength(0);
 });
 it('grants Six retrace only to nonland permanents, during the controller’s turn, and discards a real land',()=>{
  let s=setup('ai2','Six');expect(valid(s,action(s,'granted-retrace'))).toBe(true);
  s=cast(s,action(s,'granted-retrace'));expect(s.ai2Hand).toHaveLength(0);expect(s.ai2Graveyard.some(c=>c.instanceId==='ai2_Forest')).toBe(true);expect(s.ai2Exile).toHaveLength(0);expect(s.stack[0].card.escaped).toBeFalsy();
  for(const name of ['Forest','Faithless Looting']){
   const state=setup('ai2','Six',name);expect(graveyardCastOptions(state.ai2Graveyard[0],state,'ai2').some(o=>o.id==='granted-retrace')).toBe(false);
  }
  const offTurn={...setup('ai2','Six'),activePlayer:'ai3'};expect(graveyardCastOptions(offTurn.ai2Graveyard[0],offTurn,'ai2')).toHaveLength(0);
  const noLand={...setup('ai2','Six'),ai2Hand:[]};expect(valid(noLand,action(noLand,'granted-retrace'))).toBe(false);
 });
 it('offers separate grants without stacking their costs, and Practice carries its chosen route',()=>{
  const s={...setup('ai','Six'),landsPlayedThisTurn:1};s.aiBattlefield.push(card('Underworld Breach','ai'),card('Underworld Breach','ai',{instanceId:'second_breach'}));
  expect(graveyardCastOptions(s.aiGraveyard[0],s,'ai').map(o=>o.id)).toEqual(['granted-retrace','granted-escape']);
  const proposal=generateDummyActions(s).actions.find(a=>a.type==='CAST_SPELL');expect(proposal?.graveyardMode).toBeTruthy();expect(valid(s,proposal)).toBe(true);
  const after=cast(s,proposal);expect(after.stack).toHaveLength(1);expect(after.aiHand.length+after.aiExile.length).toBe(proposal.graveyardMode==='granted-retrace'?0:4);
 });
 it('preserves a selected route through exact stack capture and needs no grant after the cast',async()=>{
  let s=cast(setup());s=(await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))))).state;
  expect(s.stack[0].graveyardMode).toBe('granted-escape');for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_Underworld Breach',to:'graveyard'}],'ai2');expect(resolve(s).ai2Battlefield.some(c=>c.name==='Grizzly Bears')).toBe(true);
 });
 it('recognizes complete grants only and does not let a land escape',()=>{
  const s=setup('ai2','Underworld Breach','Forest');expect(graveyardCastOptions(s.ai2Graveyard[0],s,'ai2')).toHaveLength(0);
  const text=card('Underworld Breach').rulesText.split('\n')[0];expect(graveyardGrantOf(text)?.keyword).toBe('escape');expect(graveyardGrantOf(text+' Draw a card.')).toBeNull();
 });
});
