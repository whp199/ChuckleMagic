import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-sacrifice-choices.json';
import {applyMutations,enterBattlefield} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice} from '../resolutionChoices';
import {activatableAbilities,sacrificePool} from '../abilities';
import {getManaProduction} from '../../services/rules';
import {computeStatics} from '../statics';
import {viewFor,fromView} from '../mirror';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {loadScenario,toScenario} from '../../services/scenario';
import {fourSeatState,bear,basic,perm} from './deckd.fixture';
const card=(name,owner='ai2')=>({...fixture.cards.find(c=>c.name===name),owner,instanceId:owner+'_'+name,counters:{},enteredAt:1});
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{forceStackTriggers:true});expect(r.handled).toBe(true);return r;};
const mutate=(s,muts)=>applyMutations(s,muts,s.activePlayer,{forceStackTriggers:true});
const restore=async s=>{expect(canRestorePendingRequests(s)).toBe(true);const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);return loaded.state;};
const land=(seat,id)=>basic(seat,id,'Forest','G');

describe('Grave Pact and Lotus Field sacrifice choices',()=>{
 for(const seat of ['player','ai','ai2','ai3'])it(seat+' controls Grave Pact and every other player sacrifices',()=>{
  const source=card('Grave Pact',seat),s=fourSeatState({activePlayer:seat,priorityPlayer:seat,[seat+'Battlefield']:[source]});
  for(const side of s.turnOrder)s[side+'Battlefield'].push(bear(side,'one'),bear(side,'two'));
  const died=mutate(s,[{type:'MOVE_CARD',cardId:seat+'_one',to:'graveyard',destroy:true}]);expect(died.stack).toHaveLength(1);
  const done=resolve(died).state;for(const side of s.turnOrder)expect(done[side+'Battlefield'].filter(c=>/creature/i.test(c.typeLine))).toHaveLength(1);
 });
 it('opposing creature deaths do not trigger Grave Pact',()=>{
  const source=card('Grave Pact'),s=fourSeatState({ai2Battlefield:[source],ai3Battlefield:[bear('ai3')]});
  expect(mutate(s,[{type:'MOVE_CARD',cardId:'ai3_bear',to:'graveyard',destroy:true}]).stack).toEqual([]);
 });
 for(const seat of ['player','ai','ai2','ai3'])it(seat+' plays Lotus Field tapped and sacrifices two of its own lands',()=>{
  const source=card('Lotus Field',seat),s=fourSeatState({activePlayer:seat,priorityPlayer:seat,[seat+'Battlefield']:[land(seat,'one'),land(seat,'two')]});
  const entered=enterBattlefield(s,source,seat,{forceStackTriggers:true});expect(entered[seat+'Battlefield'].find(c=>c.name==='Lotus Field').tapped).toBe(true);expect(entered.stack).toHaveLength(1);
  const done=resolve(entered).state;expect(done[seat+'Battlefield']).toHaveLength(1);expect(done[seat+'Graveyard']).toHaveLength(2);
 });
 it('Lotus Field sacrifices itself when no other land is available',()=>{
  const entered=enterBattlefield(fourSeatState(),card('Lotus Field'),'ai2',{forceStackTriggers:true}),done=resolve(entered).state;
  expect(done.ai2Battlefield).toEqual([]);expect(done.ai2Graveyard[0].name).toBe('Lotus Field');
 });
 it('Lotus Field’s mana ability is immediate and yields three of a single color',()=>{
  const source=card('Lotus Field');expect(activatableAbilities(source)).toEqual([]);
  const options=getManaProduction(source).options;expect(options).toHaveLength(5);
  for(const option of options)expect(Object.values(option.bundle).filter(n=>n>0)).toEqual([3]);
 });
 it('a single-human Lotus Field request can be captured after the table parks it',async()=>{
  const s=fourSeatState({playerBattlefield:[land('player','one'),land('player','two')]});s.seats.player.kind='human';
  const entered=enterBattlefield(s,card('Lotus Field','player'),'player',{forceStackTriggers:true}),r=resolve(entered),req=r.requests[0];
  const parked={...entered,stack:[],pendingKeepSacrifice:{sourceCardName:req.sourceCardName,filter:req.filter,keep:null,sacrifice:2}};
  expect((await restore(parked)).pendingKeepSacrifice).toEqual(parked.pendingKeepSacrifice);
  for(const bad of [{filter:'unknown'},{sacrifice:-1},{keep:1},{resumeKey:'unknown'}])expect(canRestorePendingRequests({...parked,pendingKeepSacrifice:{...parked.pendingKeepSacrifice,...bad}})).toBe(false);
 });
 it('sacrifice choices use current card types, including a creature transformed into a land',()=>{
  const body=bear('ai2'),song=perm('ai2','song','Song of the Dryads','Enchantment — Aura',{attachedTo:body.instanceId,rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.'});
  const s=fourSeatState({ai2Battlefield:[body,song]}),options={staticsMap:computeStatics(s)};
  expect(sacrificePool(s.ai2Battlefield,'land',options)).toEqual([body]);expect(sacrificePool(s.ai2Battlefield,'creature',options)).toEqual([]);
 });
});

describe('Plaguecrafter sacrifice-or-discard sequence',()=>{
 it('each player sacrifices a creature or planeswalker and only players unable to do so discard',()=>{
  const source=card('Plaguecrafter'),walker=perm('ai3','walker','Walker','Planeswalker',{counters:{loyalty:4}});
  const s=fourSeatState({aiBattlefield:[bear('ai')],ai3Battlefield:[walker],playerHand:[land('player','hand')],aiHand:[land('ai','hand')],ai2Hand:[land('ai2','hand')],ai3Hand:[land('ai3','hand')]});
  const entered=enterBattlefield(s,source,'ai2',{forceStackTriggers:true}),done=resolve(entered).state;
  for(const side of s.turnOrder)expect(done[side+'Battlefield']).toEqual([]);
  expect(done.playerHand).toEqual([]);for(const side of ['ai','ai2','ai3'])expect(done[side+'Hand']).toHaveLength(1);
  expect(done.stack).toEqual([]);
 });
 it('an empty hand does not prevent the other seats from completing their sacrifices',()=>{
  const entered=enterBattlefield(fourSeatState(),card('Plaguecrafter'),'ai2',{forceStackTriggers:true}),done=resolve(entered).state;
  expect(done.ai2Graveyard[0].name).toBe('Plaguecrafter');expect(done.stack).toEqual([]);
 });
 it('a human chooses a planeswalker while all sacrifices wait for the shared decision',()=>{
  const s=fourSeatState({playerBattlefield:[bear('player'),perm('player','walker','Walker','Planeswalker',{counters:{loyalty:4}})],aiBattlefield:[bear('ai')],playerHand:[land('player','hand')]});s.seats.player.kind='human';
  const entered=enterBattlefield(s,card('Plaguecrafter'),'ai2',{forceStackTriggers:true}),parked=resolve(entered).state;
  expect(parked.pendingResolutionChoice.payload.stage).toBe('sacrifice');expect(parked.aiBattlefield).toHaveLength(1);expect(parked.ai2Battlefield).toHaveLength(1);
  const done=answerResolutionChoice(parked,['player_walker']);expect(done.playerBattlefield[0].instanceId).toBe('player_bear');expect(done.playerHand).toHaveLength(1);expect(done.aiBattlefield).toEqual([]);
 });
 it('the fallback discard choice survives capture and seat transposition without asking sacrificers to discard',async()=>{
  const s=fourSeatState({playerHand:[land('player','one'),land('player','two')],aiHand:[land('ai','hand')]});s.seats.player.kind='human';
  const entered=enterBattlefield(s,card('Plaguecrafter'),'ai2',{forceStackTriggers:true}),parked=resolve(entered).state;
  expect(parked.pendingResolutionChoice.payload.stage).toBe('discard');expect(parked.ai2Graveyard[0].name).toBe('Plaguecrafter');
  for(const seat of s.turnOrder)expect(fromView(viewFor(parked,seat),seat)).toEqual(parked);
  const done=answerResolutionChoice(await restore(parked),['player_one']);expect(done.playerHand[0].instanceId).toBe('player_two');expect(done.aiHand).toEqual([]);expect(done.stack).toEqual([]);
 });
});
