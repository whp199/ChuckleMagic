import {describe,it,expect,vi} from 'vitest';
import fixture from './fixtures/edhrec-library-selection.json';
import {fourSeatState,SEATS,human} from './deckd.fixture';
import {compileAbilities,compiledSpellEffects,manuallyActivatedAbilities,librarySelectionShape} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {applyMutations,completeAsEntersChoice} from '../mutations';
import {resumeRequest} from '../requests';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice} from '../resolutionChoices';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {generateDummyActions} from '../../services/dummyAi';
const dig='Dig Through Time',rites='Growing Rites of Itlimoc // Itlimoc, Cradle of the Sun',loot='Loot, Exuberant Explorer';
const card=(name,side='ai2',over={})=>{const c=fixture.cards.find(c=>c.name===name);expect(c,name).toBeTruthy();return {...c,owner:side,instanceId:side+'_'+name,counters:{},summoningSickness:false,...over};};
const library=(side='ai2')=>['Forest','Grizzly Bears','Sol Ring','Island','Walking Ballista','Avenger of Zendikar','Swamp','Stifle','Chord of Calling'].map(n=>card(n,side));
const setup=(name=dig,side='ai2',over={})=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Library']:library(side),[side+'ManaPool']:{C:6,U:2,G:2},
 [side+'Hand']:name===dig?[card(name,side)]:[],[side+'Battlefield']:name===loot?[card(name,side),...Array.from({length:2},(_,i)=>card('Forest',side,{instanceId:'forest_'+i}))]:[],...over});
const cast=s=>fromView(applyAiAction(viewFor(s,s.activePlayer),swapAction({type:'CAST_SPELL',cardId:s[s.activePlayer+'Hand'][0].instanceId},s.activePlayer,'ai')).state,s.activePlayer);
const activate=s=>{const side=s.activePlayer,c=s[side+'Battlefield'][0],a=manuallyActivatedAbilities(c)[0];return fromView(applyAiAction(viewFor(s,side),swapAction({type:'ACTIVATE_ABILITY',cardId:c.instanceId,abilityId:a.id},side,'ai')).state,side);};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const etb=(name=rites,side='ai2',over={})=>{const c=card(name,side),s=setup(name,side,{[side+'Hand']:[c],...over});return applyMutations(s,[{type:'MOVE_CARD',cardId:c.instanceId,to:'battlefield',controller:side}],side,{forceStackTriggers:true});};
const capture=async s=>{expect(canRestorePendingRequests(s)).toBe(true);const r=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(r.warnings).toEqual([]);for(const side of SEATS)expect(fromView(viewFor(r.state,side),side)).toEqual(r.state);return r.state;};
const ids=s=>s.pendingResolutionChoice.cards.map(c=>c.instanceId);
describe('library selection and bottom order',()=>{
 it.each(SEATS)('%s pays Dig and keeps two of the top seven without drawing or disturbing the untouched suffix',side=>{
  const s=setup(dig,side),paid=cast(s);expect(paid.stack).toHaveLength(1);const done=resolve(paid);
  expect(done[side+'Hand'].map(c=>c.name)).toEqual(['Avenger of Zendikar','Grizzly Bears']);expect(done[side+'Library'].slice(0,2).map(c=>c.name)).toEqual(['Stifle','Chord of Calling']);expect(done[side+'Library']).toHaveLength(7);expect(done[side+'Graveyard'].map(c=>c.name)).toEqual([dig]);expect(done.drawsThisTurn?.[side]||0).toBe(0);
  expect(done.logHistory.some(l=>/Avenger of Zendikar|Grizzly Bears/.test(l))).toBe(false);
 });
 it('keeps both private selections and the chosen bottom order across captures',async()=>{
  let pending=resolve(human(cast(setup(dig,'player')),'player'));expect(pending.playerHand).toEqual([]);expect(pending.pendingResolutionChoice.min).toBe(2);expect(pending.playerLibrary).toHaveLength(9);pending=await capture(pending);
  expect(answerResolutionChoice(pending,[ids(pending)[0]])).toBe(pending);expect(answerResolutionChoice(pending,[ids(pending)[0],ids(pending)[0]])).toBe(pending);
  const selected=ids(pending).slice(0,2);pending=answerResolutionChoice(pending,selected);expect(pending.pendingResolutionChoice.orderCards).toBe(true);expect(pending.playerHand).toEqual([]);pending=await capture(pending);
  const order=ids(pending).reverse(),done=answerResolutionChoice(pending,order);expect(done.playerHand.map(c=>c.instanceId)).toEqual(selected);expect(done.playerLibrary.slice(2).map(c=>c.instanceId)).toEqual(order);expect(done.stack).toEqual([]);
 });
 it.each([0,1,2,3])('does as much as possible with only %s library cards',n=>{
  const s=setup(dig,'ai2',{ai2Library:library().slice(0,n)}),done=resolve(cast(s));expect(done.ai2Hand).toHaveLength(Math.min(2,n));expect(done.ai2Library).toHaveLength(Math.max(0,n-2));expect(done.seats.ai2.eliminated).toBeUndefined();
 });
 it('puts cards into hand despite Narset and does not produce draw triggers',()=>{
  const s=setup(dig,'ai2',{ai3Battlefield:[card('Narset, Parter of Veils','ai3')],drawsThisTurn:{ai2:1}});expect(resolve(cast(s)).ai2Hand).toHaveLength(2);
 });
 it.each(SEATS)('%s gets the Rites entry selection through the event bus and may take a revealed creature',side=>{
  const pending=etb(rites,side);expect(pending.stack.some(i=>librarySelectionShape(i.card.ability))).toBe(true);const done=resolve(pending);expect(done[side+'Hand'].map(c=>c.name)).toEqual(['Grizzly Bears']);expect(done[side+'Library'].slice(0,5).map(c=>c.name)).toEqual(['Walking Ballista','Avenger of Zendikar','Swamp','Stifle','Chord of Calling']);expect(done.logHistory.some(l=>/reveals "Grizzly Bears"/.test(l))).toBe(true);
 });
 it('shows every looked card but rejects noncreatures; declining retains all four in the chosen order',async()=>{
  let s=resolve(human(etb(rites,'player'),'player'));expect(s.pendingResolutionChoice.cards).toHaveLength(4);expect(s.pendingResolutionChoice.selectableIds).toEqual(['player_Grizzly Bears']);expect(answerResolutionChoice(s,['player_Sol Ring'])).toBe(s);s=await capture(s);s=answerResolutionChoice(s,[]);const order=ids(s).reverse();s=answerResolutionChoice(s,order);expect(s.playerHand).toEqual([]);expect(s.playerLibrary.slice(-4).map(c=>c.instanceId)).toEqual(order);
 });
 it('still lets a human see and order a group with no eligible creature',()=>{
  const pending=etb(rites,'player',{playerLibrary:library('player').filter(c=>!/creature/i.test(c.typeLine)).slice(0,4)});let s=resolve(human(pending,'player'));expect(s.pendingResolutionChoice.min).toBe(0);expect(s.pendingResolutionChoice.max).toBe(0);expect(s.pendingResolutionChoice.cards).toHaveLength(4);s=answerResolutionChoice(s,[]);expect(s.pendingResolutionChoice.orderCards).toBe(true);
 });
 it.each(SEATS)('%s pays and taps Loot, then puts one affordable creature directly onto the battlefield',side=>{
  const paid=activate(setup(loot,side));expect(paid.stack).toHaveLength(1);expect(paid[side+'Battlefield'][0].tapped).toBe(true);const done=resolve(paid);expect(done[side+'Battlefield'].find(c=>c.name==='Grizzly Bears')?.summoningSickness).toBe(true);expect(done[side+'Hand']).toEqual([]);expect(done[side+'Library'].slice(0,3).map(c=>c.name)).toEqual(['Swamp','Stifle','Chord of Calling']);expect(done[side+'Library']).toHaveLength(8);
 });
 it('Loot measures lands at resolution, ignores phased and opposing lands, and uses zero for X in a library',()=>{
  let s=activate(setup(loot,'player'));s={...s,playerBattlefield:s.playerBattlefield.map(c=>c.name==='Forest'?{...c,phasedOut:true}:c),ai3Battlefield:Array.from({length:10},(_,i)=>card('Forest','ai3',{instanceId:'opponent_'+i}))};s=resolve(human(s,'player'));expect(s.pendingResolutionChoice.selectableIds).toEqual(['player_Walking Ballista']);
 });
 it('Loot puts an entering creature through the real entry-trigger pipeline',()=>{
  const s=setup(loot,'ai2',{ai2Battlefield:[card(loot),...Array.from({length:7},(_,i)=>card('Forest','ai2',{instanceId:'land_'+i}))]}),done=resolve(activate(s));expect(done.ai2Battlefield.some(c=>c.name==='Avenger of Zendikar')).toBe(true);expect(done.stack.some(i=>i.card.originalCard?.name==='Avenger of Zendikar')).toBe(true);
 });
 it('Loot allows declining and randomizes just the looked cards once',()=>{
  let s=resolve(human(activate(setup(loot,'player')),'player'));const random=vi.spyOn(Math,'random').mockReturnValue(0.25);s=answerResolutionChoice(s,[]);random.mockRestore();expect(s.playerLibrary.slice(0,3).map(c=>c.name)).toEqual(['Swamp','Stifle','Chord of Calling']);expect(new Set(s.playerLibrary.slice(3).map(c=>c.name))).toEqual(new Set(library().slice(0,6).map(c=>c.name)));expect(s.playerBattlefield).toHaveLength(3);
 });
 it('countering the spell or ability prevents looking and leaves paid costs spent',()=>{
  for(const s of [cast(setup()),activate(setup(loot))]){const libraryBefore=s.ai2Library,done=resolve({...s,stack:s.stack.map(i=>({...i,countered:true}))});expect(done.ai2Library).toEqual(libraryBefore);expect(done.pendingResolutionChoice).toBeFalsy();expect(done.ai2Hand).toEqual([]);}
 });
 it('source departure does not cancel a pending entry selection',()=>{
  let s=etb();s=applyMutations(s,[{type:'MOVE_CARD',cardId:s.ai2Battlefield[0].instanceId,to:'graveyard'}],'ai2');expect(resolve(s).ai2Hand).toHaveLength(1);
 });
 it('Practice chooses a paid Loot activation when it has no spell to cast',()=>{
  const actions=generateDummyActions(viewFor(setup(loot),'ai2')).actions;expect(actions[0].type).toBe('ACTIVATE_ABILITY');
 });
 it('a copied Dig makes a separate selection and the copy does not enter a graveyard',()=>{
  const s=cast(setup()),copy={...s.stack[0],instanceId:'copy_stack',card:{...s.stack[0].card,isCopy:true,instanceId:'copy_card'}};const done=resolve({...s,stack:[s.stack[0],copy]});expect(done.ai2Hand).toHaveLength(2);expect(done.ai2Graveyard).toEqual([]);expect(done.stack).toHaveLength(1);
 });
 it('Loot parks a copy entering from the library, preserving its source and bottom order across capture',async()=>{
  const setupState=setup(loot,'player',{playerBattlefield:[card(loot,'player'),card('Grizzly Bears','player',{instanceId:'player_host'}),...Array.from({length:4},(_,i)=>card('Forest','player',{instanceId:'land_'+i}))],playerLibrary:[card('Phyrexian Metamorph','player'),...library('player')]});
  let s=resolve(human(activate(setupState),'player'));s=answerResolutionChoice(s,['player_Phyrexian Metamorph']);expect(s.pendingCardPick).toBeTruthy();expect(s.playerLibrary[0].name).toBe('Phyrexian Metamorph');s=await capture(s);const req=s.pendingCardPick;
  s=req.resumeKey?resumeRequest(s,req,'player_host',{}).state:applyMutations({...s,pendingCardPick:null},[{type:'ENTER_AS_COPY',...req.rider,copyOfId:'player_host'}],'player');
  expect(s.playerBattlefield.filter(c=>c.name==='Grizzly Bears')).toHaveLength(2);expect(s.playerLibrary.slice(0,4).map(c=>c.name)).toEqual(['Avenger of Zendikar','Swamp','Stifle','Chord of Calling']);expect(s.stack).toEqual([]);
 });
 it('a creature chosen by Loot makes its as-enters type choice before the resolution finishes',async()=>{
  let s=resolve(human(activate(setup(loot,'player',{playerBattlefield:[card(loot,'player'),...Array.from({length:3},(_,i)=>card('Forest','player',{instanceId:'land_'+i}))],playerLibrary:[card('Realmwalker','player'),...library('player')]})),'player'));
  s=answerResolutionChoice(s,['player_Realmwalker']);expect(s.pendingAsEntersChoice.kind).toBe('creatureType');s=await capture(s);s=completeAsEntersChoice(s,'Elf');expect(s.playerBattlefield.find(c=>c.name==='Realmwalker').chosenType).toBe('Elf');expect(s.playerLibrary).toHaveLength(9);expect(s.stack).toEqual([]);
 });
 it('two Rites entry triggers look at successive groups without sharing either choice',()=>{
  let s=etb(rites,'ai2');s={...s,stack:[...s.stack,{...s.stack[0],instanceId:'copied_rites',isCopy:true}]};expect(s.stack).toHaveLength(2);s=resolve(s);expect(s.ai2Hand.map(c=>c.name)).toEqual(['Grizzly Bears']);s=resolve(s);expect(s.ai2Hand.map(c=>c.name)).toEqual(['Grizzly Bears','Avenger of Zendikar']);expect(s.ai2Library).toHaveLength(7);
 });
 it('all whole effects compile without swallowing an unsupported rider',()=>{
  expect(compiledSpellEffects(card(dig))).toHaveLength(1);for(const n of [dig,rites,loot])expect(compileAbilities(card(n)).some(librarySelectionShape)).toBe(true);expect(compiledSpellEffects(card(dig,'ai2',{rulesText:card(dig).rulesText+'\nTake an extra turn.'}))).toEqual([]);
 });
});
