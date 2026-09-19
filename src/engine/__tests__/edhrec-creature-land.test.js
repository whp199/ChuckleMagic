import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-creature-land.json';
import staticFixture from './fixtures/edhrec-self-statics.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {validateAiAction} from '../../services/aiValidation';
import {getManaProduction,isUsableManaSource,parseManaCost,solveManaPayment,canDeclareAttacker} from '../../services/rules';
import {cardColors} from '../colors';
import {computeStatics} from '../statics';
import {compileAbilities,splitClauses} from '../abilities';
import {enterBattlefield} from '../mutations';
import {progressPhase} from '../../services/gameEngine';
const name='Dryad Arbor';
const card=(n,side='ai2',extra={})=>({...fixture.cards.find(c=>c.name===n)||staticFixture.cards.find(c=>c.name===n),instanceId:side+'_'+n,owner:side,counters:{},tapped:false,summoningSickness:false,...extra});
const act=(s,side,a)=>fromView(applyAiAction(viewFor(s,side),swapAction(a,side,'ai'),{forceStackTriggers:true}).state,side);
const legal=(s,side,a)=>validateAiAction(viewFor(s,side),swapAction(a,side,'ai')).ok;
describe('creature lands and reminder-only coverage',()=>{
 it.each(SEATS)('%s plays Dryad Arbor as its land drop, and summoning sickness prevents tapping or attacking',side=>{
  let s=fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Hand']:[card(name,side)]});const id=side+'_'+name;
  expect(legal(s,side,{type:'CAST_SPELL',cardId:id})).toBe(false);
  expect(act(s,side,{type:'CAST_SPELL',cardId:id})[side+'Hand']).toHaveLength(1);
  expect(legal(s,side,{type:'PLAY_LAND',cardId:id})).toBe(true);s=act(s,side,{type:'PLAY_LAND',cardId:id});
  const arbor=s[side+'Battlefield'][0];expect(s.stack).toHaveLength(0);expect(s.landsPlayedThisTurn).toBe(1);expect(arbor.summoningSickness).toBe(true);
  const map=computeStatics(s);expect(getManaProduction(arbor,{staticsMap:map}).options[0].bundle.G).toBe(1);
  expect(isUsableManaSource(arbor,{staticsMap:map})).toBe(false);expect(canDeclareAttacker(arbor,map).ok).toBe(false);
  const normalized=validateAiAction(viewFor(s,side),swapAction({type:'TAP_CARD',cardId:id,addMana:'G'},side,'ai'));
  expect(normalized.action.addMana).toBeUndefined();
  const tapped=fromView(applyAiAction(viewFor(s,side),normalized.action).state,side);expect(tapped[side+'ManaPool'].G).toBe(0);
  expect([...cardColors(arbor)]).toEqual(['green']);
 });
 it('can tap with granted haste or after its controller’s next untap, and the mana solver agrees',()=>{
  let s=fourSeatState({activePlayer:'ai2',priorityPlayer:'ai2',ai2Hand:[card(name)]});s=act(s,'ai2',{type:'PLAY_LAND',cardId:'ai2_'+name});const arbor=s.ai2Battlefield[0];
  const plan=state=>solveManaPayment(parseManaCost('{G}'),state.ai2ManaPool,state.ai2Battlefield,0,{battlefield:state.ai2Battlefield,staticsMap:computeStatics(state)});
  expect(plan(s).ok).toBe(false);s={...s,ai2Battlefield:[arbor,card('Lightning Greaves','ai2',{attachedTo:arbor.instanceId})]};expect(plan(s).ok).toBe(true);
  s={...s,ai2Battlefield:[arbor],activePlayer:'ai',currentPhase:'cleanup'};s=progressPhase(s);expect(s.activePlayer).toBe('ai2');expect(s.ai2Battlefield[0].summoningSickness).toBe(false);expect(plan(s).ok).toBe(true);
 });
 it('is both a creature entry and a land entry, with separate triggered abilities',()=>{
  const s=fourSeatState({ai2Battlefield:[card('Soul Warden'),card('Tireless Provisioner')]});
  const entered=enterBattlefield(s,card(name),'ai2',{forceStackTriggers:true});expect(entered.stack.map(i=>i.card.originalCard?.name).sort()).toEqual(['Soul Warden','Tireless Provisioner']);
 });
 it('drops explanatory creature-land reminder prose, keeping actual mana and activated abilities',()=>{
  expect(compileAbilities(card(name))).toEqual([]);
  expect(splitClauses('({T}: Add {G}.)')).toEqual(['{T}: Add {G}.']);
  expect(splitClauses('({2}, {T}: Draw a card.)')).toEqual(['{2}, {T}: Draw a card.']);
 });
});
