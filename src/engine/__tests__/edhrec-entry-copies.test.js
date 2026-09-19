import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-entry-copies.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {cloneShapeOf,compileAbilities} from '../abilities';
import {cloneCandidates,enterBattlefield,applyMutations} from '../mutations';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {resolveScriptedItem} from '../resolution';
import {parseManaCost,solveManaPayment,hasKeywordWithStatics} from '../../services/rules';
import {computeStatics} from '../statics';
import {generateDummyActions} from '../../services/dummyAi';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {toScenario,loadScenario} from '../../services/scenario';
const card=(name,side='ai2',extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name,owner:side,counters:{},tapped:false,summoningSickness:false,...extra});
const action=(s,a)=>fromView(applyAiAction(viewFor(s,s.activePlayer),swapAction(a,s.activePlayer,'ai')).state,s.activePlayer);
const cast=(s,xValue=1)=>action(s,{type:'CAST_SPELL',cardId:s[s.activePlayer+'Hand'][0].instanceId,xValue});
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const choose=(s,id)=>applyMutations({...s,pendingCardPick:null},[{type:'ENTER_AS_COPY',...s.pendingCardPick.rider,copyOfId:id}],'player');
describe('entry copies of lands and mana-limited creatures',()=>{
 it('reads actual Oracle text and refuses unsupported restrictions',()=>{
  expect(cloneShapeOf(card('Vesuva'))).toMatchObject({filter:'land',tapped:true});
  expect(cloneShapeOf(card('Mockingbird'))).toMatchObject({maxManaSpent:true,keywords:['flying'],addTypes:['Bird']});
  for(const name of ['Vesuva','Mockingbird'])expect(compileAbilities(card(name)).some(a=>a.kind==='static'&&a.confidence==='exact')).toBe(true);
  expect(cloneShapeOf(card('Mockingbird','ai2',{rulesText:card('Mockingbird').rulesText.replace('mana spent','life paid')}))).toBeNull();
 });
 it.each(SEATS)('%s plays Vesuva as a land and copies a rival’s land tapped',side=>{
  const rival=SEATS.find(p=>p!==side),land=card('Vesuva',side),island=card('Island',rival);
  let s=fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Hand']:[land],[rival+'Battlefield']:[island,card('Sol Ring',rival)]});
  s=action(s,{type:'PLAY_LAND',cardId:land.instanceId});
  expect(s[side+'Battlefield'].find(c=>c.instanceId===land.instanceId)).toMatchObject({name:'Island',typeLine:'Basic Land — Island',tapped:true,owner:side});
  expect(s[side+'Hand']).toEqual([]);expect(s.stack).toEqual([]);
 });
 it('a human land choice survives Resume and may decline the tapped copy',async()=>{
  const land=card('Vesuva','player'),island=card('Island','ai3');
  let s=fourSeatState({playerHand:[land],ai3Battlefield:[island]});s.seats.player.kind='human';
  // This is the same entry funnel used after the human land play removes its hand card.
  s=enterBattlefield({...s,playerHand:[]},land,'player');expect(s.pendingCardPick.candidateIds).toEqual([island.instanceId]);
  expect(canRestorePendingRequests(s)).toBe(true);
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);s=loaded.state;
  for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);
  expect(choose(s,island.instanceId).playerBattlefield[0]).toMatchObject({name:'Island',tapped:true});
  expect(choose(s,null).playerBattlefield[0]).toMatchObject({name:'Vesuva',tapped:false});
 });
 it.each(SEATS)('%s spends X plus blue and enters as a flying Bird copy within the actual payment',side=>{
  const rival=SEATS.find(p=>p!==side),bird=card('Mockingbird',side);
  let s=fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Hand']:[bird],[side+'ManaPool']:{U:1,C:1},[rival+'Battlefield']:[card('Grizzly Bears',rival)]});
  s=cast(s);expect(s.stack).toHaveLength(1);expect(s.stack[0].card.castManaSpent).toBe(2);
  s=resolve(s);const copy=s[side+'Battlefield'].find(c=>c.instanceId===bird.instanceId);
  expect(copy).toMatchObject({name:'Grizzly Bears',typeLine:'Creature — Bear Bird',power:'2',toughness:'2'});
  expect(hasKeywordWithStatics(copy,'flying',computeStatics(s))).toBe(true);expect(copy.castManaSpent).toBeUndefined();
 });
 it('limits human choices by actual mana, ignores hexproof, phased cards and spell X on existing permanents',async()=>{
  const bird=card('Mockingbird','player',{castManaSpent:2}),bear=card('Grizzly Bears','ai',{rulesText:'Hexproof'}),big=card('Grizzly Bears','ai2',{cmc:3}),zero=card('Ornithopter','ai3',{xValue:20});
  let s=fourSeatState({aiBattlefield:[bear],ai2Battlefield:[big],ai3Battlefield:[zero,card('Grizzly Bears','ai3',{phasedOut:true})]});s.seats.player.kind='human';
  s=enterBattlefield(s,bird,'player',{castEntry:true});expect(s.pendingCardPick.candidateIds).toEqual([bear.instanceId,zero.instanceId]);
  expect(canRestorePendingRequests({...s,pendingCardPick:{...s.pendingCardPick,candidateIds:[big.instanceId]}})).toBe(false);
  expect(canRestorePendingRequests({...s,pendingCardPick:{...s.pendingCardPick,rider:{...s.pendingCardPick.rider,shape:{...s.pendingCardPick.rider.shape,maxManaSpent:false}}}})).toBe(false);
  expect(canRestorePendingRequests(s)).toBe(true);
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);
  expect(choose(loaded.state,bear.instanceId).playerBattlefield[0].name).toBe('Grizzly Bears');
 });
 it('an uncast entry, a copied spell, and a blink cannot reuse old mana spent',()=>{
  const bird=card('Mockingbird','ai2',{castManaSpent:9}),bear=card('Grizzly Bears','ai'),zero=card('Ornithopter','ai3'),s=fourSeatState({aiBattlefield:[bear],ai3Battlefield:[zero]}),shape=cloneShapeOf(bird);
  expect(cloneCandidates(s,bird,'ai2',shape).map(c=>c.name)).toEqual(['Ornithopter']);
  expect(cloneCandidates(s,{...bird,isCopy:true},'ai2',shape,{castEntry:true}).map(c=>c.name)).toEqual(['Ornithopter']);
  const entered=enterBattlefield(s,bird,'ai2',{castEntry:true});
  const exiled=applyMutations(entered,[{type:'MOVE_CARD',cardId:bird.instanceId,to:'exile'}],'ai2');
  expect(exiled.ai2Exile[0].name).toBe('Mockingbird');
  const blink=applyMutations(exiled,[{type:'MOVE_CARD',cardId:bird.instanceId,to:'battlefield'}],'ai2').ai2Battlefield[0];expect(blink.name).toBe('Ornithopter');
 });
 it('Practice plays Mockingbird even at X=0 and chooses a payable X',()=>{
  for(const pool of [{U:1},{U:1,C:1}]){
   const s=fourSeatState({activePlayer:'ai',priorityPlayer:'ai',aiHand:[card('Mockingbird','ai')],aiManaPool:pool,ai3Battlefield:[card('Grizzly Bears','ai3')]});
   expect(generateDummyActions(s).actions.some(a=>a.type==='CAST_SPELL'&&a.cardId===s.aiHand[0].instanceId)).toBe(true);
  }
 });
});
describe('actual mana paid',()=>{
 it('counts final costs, excludes source activation payments, excess production, life and nonmana payments',()=>{
  const solve=(cost,pool={},field=[],ctx={},x=0)=>solveManaPayment(parseManaCost(cost),pool,field,x,{battlefield:field,...ctx});
  expect(solve('{X}{U}',{C:3,U:1},[],{},3).manaSpentAmount).toBe(4);
  expect(solve('{1}',{},[card('Sol Ring')]).manaSpentAmount).toBe(1);
  const signet=solve('{U}{R}',{C:1},[card('Izzet Signet')]);expect(signet.ok).toBe(true);expect(signet.manaSpentAmount).toBe(2);
  expect(solve('{U/P}',{},[],{life:40}).manaSpentAmount).toBe(0);
  expect(solve('{1}{U}',{U:1},[card('Ornithopter')],{spell:{rulesText:'Improvise'}}).manaSpentAmount).toBe(1);
  expect(solve('{1}{G}',{},[card('Grizzly Bears'),card('Ornithopter')],{spell:{rulesText:'Convoke'}}).manaSpentAmount).toBe(0);
 });
});
