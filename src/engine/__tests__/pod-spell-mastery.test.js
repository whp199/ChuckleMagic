import {describe,it,expect} from 'vitest';
import fixture from './fixtures/pod-spell-mastery.json';
import {fourSeatState,SEATS,human} from './deckd.fixture';
import {applyAiAction} from '../aiExecutor';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice} from '../resolutionChoices';
import {viewFor,fromView,swapAction} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {compiledSpellEffects,soleSearchSpec} from '../abilities';
import {applyMutations} from '../mutations';
const NAME="Nissa's Pilgrimage";
const card=(name,side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,counters:{},...over});
const setup=(side='ai2',mastery=0)=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Hand']:[card(NAME,side)],
 [side+'ManaPool']:{G:1,C:2},[side+'Graveyard']:['Lightning Bolt','Malakir Rebirth // Malakir Mire'].slice(0,mastery).map(name=>card(name,side)),
 [side+'Library']:[...Array.from({length:4},(_,i)=>card('Forest',side,{instanceId:side+'_Forest'+i})),card('Swamp',side),card('Grizzly Bears',side),card('Forest',side,{name:'Nonbasic Forest',instanceId:side+'_dual',typeLine:'Land — Forest Island'})]});
const cast=s=>fromView(applyAiAction(viewFor(s,s.activePlayer),swapAction({type:'CAST_SPELL',cardId:s.activePlayer+'_'+NAME},s.activePlayer,'ai')).state,s.activePlayer);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
describe('Nissa’s Pilgrimage and spell mastery',()=>{
 it.each(SEATS.flatMap(side=>[0,1,2].map(n=>[side,n])))('%s searches the right count with %i other instant/sorcery cards', (side,n)=>{
  const pending=cast(setup(side,n));expect(pending[side+'ManaPool']).toMatchObject({G:0,C:0});const s=resolve(pending);
  expect(s[side+'Battlefield']).toHaveLength(1);expect(s[side+'Battlefield'][0]).toMatchObject({name:'Forest',tapped:true});
  expect(s[side+'Hand']).toHaveLength(n===2?2:1);expect(s[side+'Hand'].every(c=>c.name==='Forest')).toBe(true);
  expect(s[side+'Library']).toHaveLength(n===2?4:5);expect(s[side+'Graveyard'].some(c=>c.name===NAME)).toBe(true);expect(s.stack).toEqual([]);
 });
 it('checks mastery at resolution and excludes the resolving spell from the count',()=>{
  let s=cast(setup('ai2',1));s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_Lightning Bolt',to:'exile'}],'ai2');expect(resolve(s).ai2Hand).toHaveLength(1);
  s=cast(setup('ai2',1));s.ai2Graveyard.push(card('Swords to Plowshares'));expect(resolve(s).ai2Hand).toHaveLength(2);
  s=cast(setup('ai2',1));s.ai2Graveyard[0]={...s.ai2Graveyard[0],typeLine:'Instant Sorcery'};expect(resolve(s).ai2Hand).toHaveLength(1);
 });
 it('the human selects up to three Forests, then chooses exactly one to enter; both choices survive capture',async()=>{
  let s=resolve(cast(human(setup('player',2),'player')));expect(s.pendingResolutionChoice).toMatchObject({min:0,max:3});expect(s.pendingResolutionChoice.cards).toHaveLength(4);
  for(const stage of ['search','battlefield']){
   expect(s.pendingResolutionChoice.payload.stage).toBe(stage);expect(canRestorePendingRequests(s)).toBe(true);const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);s=loaded.state;
   for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);
   if(stage==='search')s=answerResolutionChoice(s,['player_Forest0','player_Forest1','player_Forest2']);
  }
  expect(answerResolutionChoice(s,[])).toBe(s);s=answerResolutionChoice(s,['player_Forest2']);expect(s.playerBattlefield[0].instanceId).toBe('player_Forest2');expect(s.playerHand.map(c=>c.instanceId).sort()).toEqual(['player_Forest0','player_Forest1']);expect(s.playerGraveyard.some(c=>c.name===NAME)).toBe(true);
 });
 it('can fail to find, and finding only one must put it onto the battlefield',()=>{
  for(const ids of [[],['player_Forest0']]){const s=answerResolutionChoice(resolve(cast(human(setup('player',2),'player'))),ids);expect(s.playerBattlefield).toHaveLength(ids.length);expect(s.playerHand).toEqual([]);expect(s.stack).toEqual([]);expect(s.playerGraveyard.some(c=>c.name===NAME)).toBe(true);}
 });
 it('zero or fewer available Forests, countering, copies and flashback retain ordinary disposal',()=>{
  for(const count of [0,1]){let s=setup();s.ai2Library=s.ai2Library.slice(0,count);s=resolve(cast(s));expect(s.ai2Battlefield).toHaveLength(count);expect(s.ai2Hand).toEqual([]);}
  let s=cast(setup());s.stack[0].countered=true;expect(resolve(s).ai2Battlefield).toEqual([]);
  s=cast(setup());s.stack[0].card.isCopy=true;s=resolve(s);expect(s.ai2Graveyard.some(c=>c.name===NAME)).toBe(false);expect(s.ai2Battlefield).toHaveLength(1);
  s=cast(setup());const r=resolveScriptedItem(s,s.stack[0],{exileOnResolve:true});expect(r.state.ai2Exile.some(c=>c.name===NAME)).toBe(true);expect(r.state.ai2Graveyard).toEqual([]);
 });
 it('the report and compiler claim the exact complete shape and refuse an unknown rider',()=>{
  expect(soleSearchSpec(compiledSpellEffects(card(NAME)))).toMatchObject({splitRestToHand:true,spellMasteryAmount:3,filter:{subtypes:['forest'],basicOnly:true}});
  expect(soleSearchSpec(compiledSpellEffects({...card(NAME),rulesText:card(NAME).rulesText.replace('Then shuffle.','Then shuffle your library.')}))).toMatchObject({splitRestToHand:true});
  expect(compiledSpellEffects({...card(NAME),rulesText:card(NAME).rulesText+'\nChoose a dimension.'})).toEqual([]);
 });
});
