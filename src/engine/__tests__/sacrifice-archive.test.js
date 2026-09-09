import {describe,it,expect,vi,afterEach} from 'vitest';
import {preconCard as card,podState,seats,creature} from './precon-helpers';
import {compileAbilities,decisionServedTrigger,toMutations} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {applyMutations,beginPhaseTriggers} from '../mutations';
import {runStateBasedActions} from '../sba';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice} from '../resolutionChoices';
import {archiveKey} from '../sacrificeArchiveShape';
import {archivedCards} from '../sacrificeArchive';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {captureState,loadStateCapture} from '../../services/stateCapture';
import {generateDummyActions} from '../../services/dummyAi';
import {compileGameStatePrompt} from '../../services/gemini';
import * as gameEngine from '../../services/gameEngine';

afterEach(()=>vi.restoreAllMocks());
const bag='Bag of Devouring';
const setup=(side='ai2')=>{const s=podState();s.activePlayer=side;s.priorityPlayer=side;s[side+'Battlefield']=[card(bag,side,{enteredAt:'bag-visit'})];
 s[side+'ManaPool']={C:10};s[side+'Library']=[card('Forest',side),card('Island',side)];return s;};
const body=(side='ai2',extra={})=>creature('cost',{owner:side,cmc:3,...extra});
const resolve=(s,item=s.stack.at(-1))=>{const r=resolveScriptedItem(s,item);expect(r.handled).toBe(true);return r.state;};
const trigger=s=>s.stack.filter(i=>i.card.archivedSacrifice);
const sacrifice=(s,id='cost')=>applyMutations(s,[{type:'MOVE_CARD',cardId:id,to:'graveyard',sacrifice:true}],s.activePlayer);
const activate=(s,roll=false,side=s.activePlayer)=>{
 const source=s[side+'Battlefield'].find(c=>c.name===bag),ability=compileAbilities(source).find(a=>a.kind==='activated'&&
  (roll?a.effects?.[0]?.kind==='rollArchiveReturn':a.effects?.[0]?.kind==='draw'));
 const action={type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:ability.id,costChoices:{0:['cost']}};
 return fromView(applyAiAction(viewFor(s,side),swapAction(action,side,'ai')).state,side);
};
const store=(s,owner=s.activePlayer)=>{const side=s.activePlayer;s={...s,[side+'Battlefield']:[...s[side+'Battlefield'],body(owner)]};return resolve(sacrifice(s));};
const untap=s=>({...s,[s.activePlayer+'Battlefield']:s[s.activePlayer+'Battlefield'].map(c=>({...c,tapped:false}))});

describe('Bag of Devouring sacrifice observation',()=>{
 it('compiles the linked trigger and die return as separately served abilities',()=>{
  const a=compileAbilities(card(bag));expect(a).toHaveLength(3);expect(a[0].sacrificeArchive).toBe(true);
  expect(a[2].effects[0].kind).toBe('rollArchiveReturn');expect(decisionServedTrigger(a[0])).toBe(true);expect(decisionServedTrigger(a[2])).toBe(true);
  expect(toMutations(a[2],{sourceCard:card(bag),state:setup(),controller:'ai2'})).toEqual([]);
 });
 it.each(seats)('%s pays, sacrifices, exiles through a separate trigger, and draws',side=>{
  let s=setup(side);s[side+'Battlefield'].push(body(side));s=activate(s,false,side);
  expect(s[side+'ManaPool'].C).toBe(8);expect(s[side+'Battlefield'][0].tapped).toBe(true);expect(s[side+'Hand']).toEqual([]);
  expect(s[side+'Graveyard'][0].instanceId).toBe('cost');expect(trigger(s)).toHaveLength(1);expect(s.stack.at(-1).card.archivedSacrifice).toBeTruthy();
  s=resolve(s);expect(s[side+'Exile'][0].sacrificeArchive.key).toBe(archiveKey(s[side+'Battlefield'][0]));expect(s[side+'Hand']).toEqual([]);
  s=resolve(s);expect(s[side+'Hand'][0].name).toBe('Forest');
 });
 it.each(['destroy','damage','zero toughness','legend rule'])('does not confuse %s with a sacrifice',kind=>{
  let s=setup();s.ai2Battlefield.push(body('ai2',kind==='zero toughness'?{toughness:'0'}:kind==='legend rule'?{name:'Twin',typeLine:'Legendary Creature — Bear'}:{}));
  if(kind==='legend rule')s.ai2Battlefield.push(body('ai2',{instanceId:'other',name:'Twin',typeLine:'Legendary Creature — Bear'}));
  s=['zero toughness','legend rule'].includes(kind)?runStateBasedActions(s):applyMutations(s,[kind==='damage'?{type:'DAMAGE_CREATURE',cardId:'cost',amount:3}:
   {type:'MOVE_CARD',cardId:'cost',to:'graveyard',destroy:true}],'ai3');expect(trigger(s)).toHaveLength(0);
 });
 it.each(['token','other controller','land','Bag itself','phased Bag','silenced Bag'])('ignores an ineligible sacrifice: %s',kind=>{
  let s=setup();s.ai2Battlefield.push(body('ai2',kind==='token'?{isToken:true}:kind==='land'?{typeLine:'Land'}:{}));
  if(kind==='other controller'){s.ai3Battlefield=[s.ai2Battlefield.pop()];}
  if(kind==='phased Bag')s.ai2Battlefield[0].phasedOut=true;
  if(kind==='silenced Bag')s.ai2Battlefield[0].controlEffects=[{id:'lock',controller:'ai2',lockAbilitiesAndCombat:true}];
  s=sacrifice(s,kind==='Bag itself'?'ai2_'+bag:'cost');expect(trigger(s)).toHaveLength(0);
 });
 it('follows the controller’s sacrificed card to its different owner’s graveyard',()=>{
  let s=setup();s.ai2Battlefield.push(body('ai3'));s=sacrifice(s);expect(trigger(s)[0].card.archivedSacrifice.owner).toBe('ai3');s=resolve(s);
  expect(s.ai3Exile[0].instanceId).toBe('cost');expect(s.ai2Exile).toEqual([]);
 });
 it('Teysa does not double an ability triggered by the sacrifice action',()=>{
  let s=setup();s.ai2Battlefield.push(body(),creature('teysa',{owner:'ai2',rulesText:'If a creature dying causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time.'}));
  s=sacrifice(s);expect(trigger(s)).toHaveLength(1);
 });
 it('a creature Bag still receives Roaming Throne’s type-based trigger doubling',()=>{
  let s=setup();s.ai2Battlefield[0].typeLine='Artifact Creature — Horror';
  s.ai2Battlefield[0].power='2';s.ai2Battlefield[0].toughness='2';
  s.ai2Battlefield.push(body(),creature('throne',{owner:'ai2',chosenType:'Horror',rulesText:'If a triggered ability of another creature you control of the chosen type triggers, it triggers an additional time.'}));
  s=sacrifice(s);expect(trigger(s)).toHaveLength(2);
 });
 it('observes the sacrificed type before a copied artifact returns to its printed land face',()=>{
  let s=setup();s.ai2Battlefield.push(body('ai2',{typeLine:'Artifact',copyOriginal:{typeLine:'Land',name:'Printed land'}}));s=resolve(sacrifice(s));
  expect(s.ai2Exile[0].typeLine).toBe('Land');expect(s.ai2Exile[0].sacrificeArchive).toBeTruthy();
 });
 it('keeps an already-triggered exile linked to the old Bag after it leaves and reenters',()=>{
  let s=setup();const old=s.ai2Battlefield[0];s.ai2Battlefield.push(body());s=sacrifice(s);
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:old.instanceId,to:'hand'},{type:'MOVE_CARD',cardId:old.instanceId,to:'battlefield',controller:'ai2'}],'ai2');s=resolve(s);
  expect(archivedCards(s,archiveKey(old))).toHaveLength(1);expect(archivedCards(s,archiveKey(s.ai2Battlefield[0]))).toEqual([]);
 });
 it.each(['hand','new graveyard visit','exile replacement'])('does not exile the stale sacrificed object after %s',kind=>{
  let s=setup();s.ai2Battlefield.push(body('ai2',kind==='exile replacement'?{typeLine:'Creature — Warlock'}:{}));
  if(kind==='exile replacement')s.ai2Battlefield.push(card('Lorcan, Warlock Collector','ai2'));
  s=sacrifice(s);const item=trigger(s)[0];expect(item).toBeTruthy();
  if(kind!=='exile replacement')s=applyMutations(s,[{type:'MOVE_CARD',cardId:'cost',to:'hand'},...(kind==='new graveyard visit'?[{type:'MOVE_CARD',cardId:'cost',to:'graveyard'}]:[])],'ai2');
  s=resolve(s,item);expect(s.ai2Exile.filter(c=>c.sacrificeArchive)).toEqual([]);
 });
 it('two Bags cannot both store the same card',()=>{
  let s=setup();s.ai2Battlefield.push(card(bag,'ai2',{instanceId:'second-bag'}),body());s=sacrifice(s);expect(trigger(s)).toHaveLength(2);
  const winner=trigger(s).at(-1).card.archivedSacrifice.key;s=resolve(resolve(s));expect(s.ai2Exile).toHaveLength(1);expect(s.ai2Exile[0].sacrificeArchive.key).toBe(winner);
 });
 it('sees another permanent sacrificed simultaneously with Bag',()=>{
  let s=setup();const source=s.ai2Battlefield[0];s.ai2Battlefield.push(body());s=applyMutations(s,[{type:'SACRIFICE_ALL',filter:{side:'ai2'}}],'ai2');
  expect(trigger(s)).toHaveLength(1);s=resolve(s);expect(archivedCards(s,archiveKey(source))).toHaveLength(1);
 });
 it.each(['vanishing','Saga','delayed sacrifice','sacrificeSelf'])('observes %s through the shared departure bus',kind=>{
  let s=setup();s.ai2Battlefield.push(body('ai2',kind==='vanishing'?{rulesText:'Vanishing 1',counters:{time:1}}:kind==='Saga'?{typeLine:'Artifact Enchantment — Saga',rulesText:'I — Draw a card.',counters:{lore:1}}:
   kind==='delayed sacrifice'?{atNextEndStep:{action:'sacrifice'}}:{}));
  if(kind==='Saga')s=runStateBasedActions(s);
  else if(kind==='vanishing'||kind==='delayed sacrifice'){s.currentPhase=kind==='vanishing'?'upkeep':'end';s=beginPhaseTriggers(s);}
  else s=applyMutations(s,toMutations({effects:[{kind:'sacrificeSelf'}]},{sourceCard:s.ai2Battlefield[1],state:s,controller:'ai2'}),'ai2');
  expect(trigger(s)).toHaveLength(1);
 });
 it('can counter the archive trigger without undoing the paid sacrifice or draw',()=>{
  let s=setup();s.ai2Battlefield.push(body());s=activate(s);s={...s,stack:s.stack.map(i=>i.card.archivedSacrifice?{...i,countered:true}:i)};
  s=resolve(resolve(s));expect(s.ai2Graveyard[0].instanceId).toBe('cost');expect(s.ai2Exile).toEqual([]);expect(s.ai2Hand).toHaveLength(1);
 });
 it.each(['activation','direct sacrifice'])('a human orders Bag and the sacrificed creature’s death trigger after %s',kind=>{
  let s=setup('player');s.seats.player.kind='human';s.playerBattlefield.push(card('Solemn Simulacrum','player',{instanceId:'cost'}));
  s=kind==='activation'?activate(s):sacrifice(s);expect(s.pendingResolutionChoice?.resumeKey).toBe('triggerOrder');
  expect(s.pendingResolutionChoice.cards).toHaveLength(2);expect(canRestorePendingRequests(s)).toBe(true);
  s=answerResolutionChoice(s,[trigger(s)[0].instanceId]);expect(s.stack.at(-1).card.archivedSacrifice).toBeTruthy();
  s=resolve(s);expect(s.playerExile[0].name).toBe('Solemn Simulacrum');expect(s.playerHand).toEqual([]);
 });
 it('pays a two-artifact sacrifice cost simultaneously, including Bag itself',()=>{
  let s=setup();const source=creature('outlet',{owner:'ai2',rulesText:'Sacrifice two artifacts: Draw a card.'});
  s.ai2Battlefield.push(body('ai2',{typeLine:'Artifact'}),source);const ability=compileAbilities(source)[0];
  s=fromView(applyAiAction(viewFor(s,'ai2'),swapAction({type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:ability.id,
   costChoices:{0:['ai2_'+bag,'cost']}},'ai2','ai')).state,'ai2');
  expect(s.ai2Battlefield.map(c=>c.instanceId)).toEqual(['outlet']);expect(trigger(s)).toHaveLength(1);s=resolve(s);
  expect(s.ai2Exile[0].instanceId).toBe('cost');
 });
 it('orders a sacrifice’s Bag and opposing Lorcan triggers in APNAP order',()=>{
  let s=setup();s.ai2Battlefield.push(body('ai2',{manaCost:'{3}'}));s.ai3Battlefield=[card('Lorcan, Warlock Collector','ai3')];
  s=sacrifice(s);expect(s.stack.map(i=>i.controller)).toEqual(['ai2','ai3']);s=resolve(resolve(s));
  expect(s.ai3Battlefield.some(c=>c.instanceId==='cost')).toBe(true);expect(s.ai2Exile).toEqual([]);
 });
 it.each(['indestructible','regeneration'])('a sacrifice ignores %s and still creates the archive trigger',kind=>{
  let s=setup();s.ai2Battlefield.push(body('ai2',kind==='indestructible'?{keywords:['Indestructible']}:{regenerationShields:1}));
  s=sacrifice(s);expect(trigger(s)).toHaveLength(1);expect(s.ai2Battlefield).toHaveLength(1);
 });
});

describe('Bag’s rolled return',()=>{
 it.each([1,2,3,4,5,6,7,8,9,10])('result %s limits the number of selected cards, not their mana values',result=>{
  vi.spyOn(gameEngine,'rollDice').mockReturnValue([result]);let s=setup('player');const key=archiveKey(s.playerBattlefield[0]);
  s.playerExile=Array.from({length:11},(_,i)=>body('player',{instanceId:'stored'+i,cmc:20,sacrificeArchive:{key,sourceName:bag,exileId:'visit'+i}}));
  s.seats.player.kind='human';s=resolve(activate(s,true));expect(s.pendingResolutionChoice.max).toBe(result);
  s=answerResolutionChoice(s,s.playerExile.slice(0,result).map(c=>c.instanceId));expect(s.playerHand).toHaveLength(result);expect(s.playerExile).toHaveLength(11-result);
 });
 it.each(seats)('%s sacrifices Bag as a cost, rolls once, and returns its own archived card',side=>{
  const dice=vi.spyOn(gameEngine,'rollDice').mockReturnValue([7]);let s=store(setup(side));s=activate(untap(s),true,side);
  expect(s[side+'Battlefield']).toEqual([]);expect(s[side+'Graveyard'][0].name).toBe(bag);expect(s[side+'ManaPool'].C).toBe(7);
  expect(dice).not.toHaveBeenCalled();s=resolve(s);expect(dice).toHaveBeenCalledExactlyOnceWith(1,10);expect(s[side+'Hand'][0].instanceId).toBe('cost');
  expect(s[side+'Hand'][0].sacrificeArchive).toBeUndefined();expect(s[side+'Exile']).toEqual([]);
 });
 it('countering the return ability does not undo its costs and never rolls',()=>{
  const dice=vi.spyOn(gameEngine,'rollDice').mockReturnValue([7]);let s=activate(store(setup()),true);s={...s,stack:s.stack.map(i=>({...i,countered:true}))};s=resolve(s);
  expect(dice).not.toHaveBeenCalled();expect(s.ai2Graveyard[0].name).toBe(bag);expect(s.ai2Exile).toHaveLength(1);expect(s.ai2ManaPool.C).toBe(7);
 });
 it('still rolls with no archived cards',()=>{
  const dice=vi.spyOn(gameEngine,'rollDice').mockReturnValue([1]);const s=resolve(activate(setup(),true));expect(dice).toHaveBeenCalledOnce();expect(s.stack).toEqual([]);
 });
 it('a human chooses cards for different owners and can restore the already-rolled choice',()=>{
  const dice=vi.spyOn(gameEngine,'rollDice').mockReturnValue([2]);let s=store(setup('player'),'ai3');s=store({...s,playerBattlefield:[...s.playerBattlefield],ai3Exile:s.ai3Exile.map(c=>({...c,instanceId:'opposing'}))},'player');
  s.seats.player.kind='human';s=resolve(activate(s,true));expect(s.pendingResolutionChoice.max).toBe(2);expect(canRestorePendingRequests(s)).toBe(true);
  s=loadStateCapture(captureState(s)).state;s=resolve(s,s.stack.find(i=>i.archiveRoll));expect(dice).toHaveBeenCalledOnce();
  s=answerResolutionChoice(s,['cost','opposing']);expect(s.playerHand[0].instanceId).toBe('cost');expect(s.ai3Hand[0].instanceId).toBe('opposing');expect(s.playerExile).toEqual([]);
 });
 it('lets the human return none and cannot replace its saved result',()=>{
  vi.spyOn(gameEngine,'rollDice').mockReturnValue([4]);let s=store(setup('player'));s.seats.player.kind='human';s=resolve(activate(s,true));
  expect(canRestorePendingRequests({...s,pendingResolutionChoice:{...s.pendingResolutionChoice,max:9}})).toBe(false);
  expect(canRestorePendingRequests({...s,pendingResolutionChoice:{...s.pendingResolutionChoice,who:'ai'}})).toBe(false);
  s=answerResolutionChoice(s,[]);expect(s.playerExile).toHaveLength(1);expect(s.stack).toEqual([]);
 });
 it('uses Barbarian Class and stacks its roll trigger without rerolling the return',()=>{
  const dice=vi.spyOn(gameEngine,'rollDice').mockReturnValue([2,8]);let s=store(setup('player'));s.playerBattlefield.push(card('Barbarian Class','player',{classLevel:2}));
  s.seats.player.kind='human';s=resolve(activate(s,true));expect(dice).toHaveBeenCalledExactlyOnceWith(2,10);
  expect(s.pendingResolutionChoice.payload.item.archiveRoll).toMatchObject({result:8,kept:[8],dropped:[2]});expect(s.stack.some(i=>i.card.originalCard?.name==='Barbarian Class')).toBe(true);
  s=answerResolutionChoice(s,['cost']);expect(dice).toHaveBeenCalledOnce();expect(s.playerHand).toHaveLength(1);
 });
 it('Practice only sacrifices Bag for a return when it can retrieve one of its own cards',()=>{
  let s=setup();expect(generateDummyActions(viewFor(s,'ai2')).actions.some(a=>a.type==='ACTIVATE_ABILITY')).toBe(false);
  s=store(s);expect(generateDummyActions(viewFor(s,'ai2')).actions.some(a=>a.type==='ACTIVATE_ABILITY')).toBe(true);
  expect(compileGameStatePrompt(s)).toContain('Exiled with: Bag of Devouring');
 });
});
