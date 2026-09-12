import {buildSelectableCheck} from '../../components/librarySearchFilter';
import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-draw-limits.json';
import {fourSeatState,SEATS,bear,basic,perm,human} from './deckd.fixture';
import {drawCards,progressPhase} from '../../services/gameEngine';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {applyMutations} from '../mutations';
import {compileAbilities,matchesSearchFilter,soleLookPick} from '../abilities';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice} from '../resolutionChoices';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
const card=(name,owner='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner,instanceId:owner+'_'+name,enteredAt:1,counters:name.startsWith('Narset')?{loyalty:5}:{},tapped:false,...over});
const library=(seat,n=8)=>Array.from({length:n},(_,i)=>basic(seat,'forest'+i,'Forest','G'));
const state=(over={})=>fourSeatState({...Object.fromEntries(SEATS.map(s=>[s+'Library',library(s)])),...over});
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{forceStackTriggers:true});expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const act=(s,side,action)=>fromView(applyAiAction(viewFor(s,side),swapAction(action,side,'ai')).state,side);
const deal=(s,side='ai2')=>{const c=card('Cut a Deal',side);return act({...s,activePlayer:side,priorityPlayer:side,[side+'Hand']:[...s[side+'Hand'],c],[side+'ManaPool']:{W:1,C:2}},side,{type:'CAST_SPELL',cardId:c.instanceId});};
const restore=async s=>{expect(canRestorePendingRequests(s)).toBe(true);const r=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(r.warnings).toEqual([]);return r.state;};

describe('draw limits and observed draw payoffs',()=>{
 it.each(SEATS)('%s Narset limits every opponent and leaves its controller unrestricted',side=>{
  let s=state({[side+'Battlefield']:[card('Narset, Parter of Veils',side)]});
  for(const seat of SEATS)s=drawCards(s,seat,3);
  for(const seat of SEATS){expect(s[seat+'Hand']).toHaveLength(seat===side?3:1);expect(s.drawsThisTurn[seat]).toBe(seat===side?3:1);}
 });
 it('reads earlier draws, even if Narset entered later, and resets each turn',()=>{
  const drawn=drawCards(state(),'player',2),s={...drawn,ai3Battlefield:[card('Narset, Parter of Veils','ai3')]};
  expect(drawCards(s,'player',1).playerHand).toHaveLength(2);
  const next=progressPhase({...s,currentPhase:'end'});expect(drawCards(next,'player',2).playerHand).toHaveLength(3);
 });
 it('ignores a phased, silenced, removed, or eliminated source',()=>{
  const n=card('Narset, Parter of Veils','ai3'),song=perm('ai','song','Song of the Dryads','Enchantment — Aura',{attachedTo:n.instanceId,rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.'});
  for(const over of [{ai3Battlefield:[{...n,phasedOut:true}]},{ai3Battlefield:[n],aiBattlefield:[song]},{ai3Battlefield:[]}])expect(drawCards(state(over),'player',2).playerHand).toHaveLength(2);
  const s=applyMutations(state({ai3Battlefield:[n]}),[{type:'LOSE_GAME',loser:'ai3'}],'ai3');expect(drawCards(s,'player',2).playerHand).toHaveLength(2);
 });
 it('stops replacement draws and empty-library losses once a card was drawn',()=>{
  const s=state({ai3Battlefield:[card('Narset, Parter of Veils','ai3')],playerBattlefield:[card('Phial of Galadriel','player')]});
  expect(drawCards(s,'player',1).playerHand).toHaveLength(1);
  const blocked=drawCards({...s,drawsThisTurn:{player:1},playerLibrary:[],playerBattlefield:[card('Laboratory Maniac','player')]},'player',1);
  expect(blocked.pendingResolutionChoice).toBeUndefined();expect(blocked.playerDeckedOut).toBeUndefined();expect(blocked.gameOver).toBeFalsy();
 });
 it('a replaced first draw does not consume Narset’s allowance',()=>{
  const s=state({ai3Battlefield:[card('Narset, Parter of Veils','ai3')],playerBattlefield:[card('Out of the Tombs','player')],playerLibrary:[],playerGraveyard:[bear('player')]});
  const returned=applyMutations(s,[{type:'DRAW_CARDS',controller:'player',amount:1}],'ai2');expect(returned.playerBattlefield.some(c=>c.name==='Bear bear')).toBe(true);expect(returned.drawsThisTurn?.player||0).toBe(0);
  expect(drawCards({...returned,playerLibrary:library('player')},'player',2).playerHand).toHaveLength(1);
 });
 it('optional draw-two and its discard rider cannot be chosen under a one-draw limit',()=>{
  const n=card('Narset, Parter of Veils','ai3'),mask=card('Mask of Memory','player'),ability=compileAbilities(mask).find(a=>a.kind==='triggered');
  const item={instanceId:'trigger',controller:'player',card:{isTrigger:true,originalCard:mask,ability},triggerContext:{eventType:'combatDamageToPlayer',subjectController:'player'}};
  const done=resolve(human(state({ai3Battlefield:[n],stack:[item]}),'player'));expect(done.pendingResolutionChoice).toBeFalsy();expect(done.playerHand).toEqual([]);expect(done.stack).toEqual([]);
  const source=perm('player','optional','Optional draw observer','Enchantment',{rulesText:'At the beginning of your upkeep, you may draw two cards.'}),a=compileAbilities(source).find(a=>a.kind==='triggered');
  const trigger={...item,card:{isTrigger:true,originalCard:source,ability:a},triggerContext:{eventType:'upkeep',subjectController:'player'}};
  expect(resolve(human(state({ai3Battlefield:[n],stack:[trigger]}),'player')).playerHand).toEqual([]);
 });
 it.each(SEATS)('%s actually casts Cut a Deal and draws once for each drawing opponent',side=>{
  const paid=deal(state(),side);expect(paid.stack).toHaveLength(1);const done=resolve(paid);
  for(const seat of SEATS)expect(done[seat+'Hand']).toHaveLength(seat===side?3:1);
  expect(done[side+'Graveyard'].some(c=>c.name==='Cut a Deal')).toBe(true);
 });
 it('counts a doubled opponent once, a blocked opponent zero, and respects a limit on its caster',()=>{
  const s=state({ai2Battlefield:[card('Narset, Parter of Veils')],aiBattlefield:[card("Alhammarret's Archive",'ai')],drawsThisTurn:{player:1}});
  const done=resolve(deal(s));expect(done.aiHand).toHaveLength(1);expect(done.playerHand).toEqual([]);expect(done.ai3Hand).toHaveLength(1);expect(done.ai2Hand).toHaveLength(2);
  const double=resolve(deal(state({aiBattlefield:[card("Alhammarret's Archive",'ai')]})));expect(double.aiHand).toHaveLength(2);expect(double.ai2Hand).toHaveLength(3);
  const capped=resolve(deal(state({ai3Battlefield:[card('Narset, Parter of Veils','ai3')]})));expect(capped.ai2Hand).toHaveLength(1);
 });
 it('waits through a human replaced draw and restores the payoff without counting that opponent',async()=>{
  const paid=deal(human(state({playerBattlefield:[card('Out of the Tombs','player')],playerLibrary:[],playerGraveyard:[bear('player')]}),'player'));
  const pending=resolve(paid);expect(pending.pendingResolutionChoice.resumeKey).toBe('emptyLibraryDraw');expect(pending.ai2Hand).toEqual([]);
  const loaded=await restore(pending);expect(fromView(viewFor(loaded,'ai3'),'ai3').pendingResolutionChoice).toEqual(loaded.pendingResolutionChoice);
  const done=answerResolutionChoice(loaded,['player_bear']);expect(done.ai2Hand).toHaveLength(2);expect(done.playerHand).toEqual([]);expect(done.aiHand).toHaveLength(1);expect(done.ai3Hand).toHaveLength(1);expect(done.ai2Graveyard.filter(c=>c.name==='Cut a Deal')).toHaveLength(1);
 });
 it('holds Cut a Deal through a human first-draw reveal and counts the drawn card once',async()=>{
  const miracle=perm('player','miracle','Terminus','Sorcery',{rulesText:'Miracle {W}',manaCost:'{4}{W}{W}'});
  const pending=resolve(deal(human(state({playerLibrary:[miracle,...library('player')]}),'player')));expect(pending.pendingResolutionChoice.resumeKey).toBe('firstDrawReveal');expect(pending.ai2Hand).toEqual([]);
  const done=answerResolutionChoice(await restore(pending),1);expect(done.playerHand).toHaveLength(1);expect(done.ai2Hand).toHaveLength(3);expect(done.stack).toEqual([]);
 });
 it('countering Cut a Deal gives nobody cards',()=>{const paid=deal(state());const done=resolve({...paid,stack:paid.stack.map(i=>({...i,countered:true}))});for(const side of SEATS)expect(done[side+'Hand']).toEqual([]);});
 it('Narset pays two loyalty, takes only a noncreature nonland from the top four, and does not draw it',()=>{
  const n=card('Narset, Parter of Veils'),cards=['Forest','Coiling Oracle','Sol Ring','Arcane Signet','Brainstorm'].map(name=>card(name));
  const ability=compileAbilities(n).find(a=>a.kind==='loyalty'),filter=soleLookPick(ability).filter;expect(cards.map(c=>matchesSearchFilter(c,filter))).toEqual([false,false,true,true,true]);expect(cards.map(buildSelectableCheck({cardFilter:filter}))).toEqual([false,false,true,true,true]);
  const paid=act(state({ai2Battlefield:[n],ai2Library:cards}),'ai2',{type:'ACTIVATE_ABILITY',cardId:n.instanceId,abilityId:ability.id});expect(paid.ai2Battlefield[0].counters.loyalty).toBe(3);expect(paid.stack).toHaveLength(1);
  const done=resolve(paid);expect(done.ai2Hand.map(c=>c.name)).toEqual(['Arcane Signet']);expect(done.ai2Library[0].name).toBe('Brainstorm');expect(done.ai2Library).toHaveLength(4);expect(done.drawsThisTurn?.ai2||0).toBe(0);
  expect(act(done,'ai2',{type:'ACTIVATE_ABILITY',cardId:n.instanceId,abilityId:ability.id}).stack).toEqual([]);
 });
});
