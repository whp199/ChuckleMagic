import {describe,it,expect,vi} from 'vitest';
import {podState,seats} from './precon-helpers';
import {enterBattlefield,completeAsEntersChoice,applyMutations,advanceSagas} from '../mutations';
import {compileAbilities} from '../abilities';
import {asEntersChoice} from '../asEnters';
import {finalChapter,sagaIsFinished} from '../sagas';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice} from '../resolutionChoices';
import {tokenCopySpec} from '../tokens';
import {stackCopy} from '../stackCopies';
import {viewFor,fromView} from '../mirror';
import {loadScenario,toScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {completeLibraryEntry,shouldDeferLibraryEntry} from '../libraryEntry';

vi.mock('../../services/scryfall',()=>({fetchCardDetails:async name=>({name,typeLine:'Enchantment — Saga',cmc:3,
 rulesText:'Read ahead\nI — You gain 1 life.\nII — You gain 2 life.\nIII — You gain 3 life.'})}));

const saga=(side='player',extra={})=>({instanceId:'saga',owner:side,name:'Chapter Test',typeLine:'Enchantment — Saga',cmc:3,
 rulesText:'Read ahead\nI — You gain 1 life.\nII — You gain 2 life.\nIII — You gain 3 life.',...extra});
const season=side=>({instanceId:'season',owner:side,name:'Doubling Season',typeLine:'Enchantment',
 rulesText:'If an effect would put one or more counters on a permanent you control, it puts twice that many of those counters on that permanent instead.'});
const setup=(side='player',human=false)=>{const s=podState();s.activePlayer=side;s.priorityPlayer=side;s.turnNumber=6;s.seats[side].kind=human?'human':'ai';return s;};
const enter=(s,c=saga(s.activePlayer))=>enterBattlefield(s,c,c.owner,{forceStackTriggers:true});
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const numbers=s=>s.stack.filter(i=>i.card.ability?.stage?.kind==='chapter').map(i=>i.card.ability.stage.n);
const change=(s,type,amount)=>applyMutations(s,[{type,cardId:'saga',counterType:'lore',amount}],s.activePlayer,{forceStackTriggers:true});
const restore=async s=>{expect(canRestorePendingRequests(s)).toBe(true);const r=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(r.warnings).toEqual([]);return r.state;};

describe('Read Ahead entry choice',()=>{
 it.each(seats)('%s chooses before entry and only its selected chapter triggers',side=>{
  for(const n of [1,2,3]){
   let s=enter(setup(side,true));expect(s[side+'Battlefield']).toEqual([]);expect(s.stack).toEqual([]);
   expect(s.pendingAsEntersChoice).toMatchObject({kind:'chapter',controller:side,options:['1','2','3'],chosen:null});
   expect(completeAsEntersChoice(s,'4')).toBe(s);s=completeAsEntersChoice(s,String(n));expect(numbers(s)).toEqual([n]);
   expect(s[side+'Battlefield'][0].counters.lore).toBe(n);expect(s[side+'Life']).toBe(40);
   s=resolve(s);expect(s[side+'Life']).toBe(40+n);expect(s[side+'Battlefield']).toHaveLength(n===3?0:1);
  }
 });
 it.each(seats)('%s Practice chooses a valid chapter without opening a human request',side=>{
  const s=enter(setup(side));expect(s.pendingAsEntersChoice).toBeFalsy();expect(numbers(s)).toEqual([1]);
 });
 it('restores before entry, then preserves its first-turn restriction through every seat view',async()=>{
  let s=await restore(enter(setup('player',true)));s=completeAsEntersChoice(s,'1');s=resolve(s);
  for(const side of seats)expect(fromView(viewFor(s,side),side)).toEqual(s);
  s=await restore(s);s=change(s,'ADD_COUNTER',2);expect(numbers(s)).toEqual([3]);
 });
 it('a permanent spell finishes entry once after its captured Read Ahead choice',async()=>{
  let s=setup('player',true);s=applyMutations(s,[],'player',{resolvingCard:saga(),forceStackTriggers:true});
  expect(s.playerBattlefield).toEqual([]);s=await restore(s);s=completeAsEntersChoice(s,'2');expect(numbers(s)).toEqual([2]);
  s=resolve(s);expect(s.playerLife).toBe(42);expect(s.playerBattlefield).toHaveLength(1);
 });
 it('returning from a graveyard parks the source until its choice and preserves ownership',async()=>{
  let s=setup('player',true);s.ai3Graveyard=[saga('ai3')];s=applyMutations(s,[{type:'MOVE_CARD',cardId:'saga',to:'battlefield',controller:'player'}],'player');
  expect(s.ai3Graveyard).toHaveLength(1);expect(s.playerBattlefield).toEqual([]);s=await restore(s);s=completeAsEntersChoice(s,'3');
  expect(s.ai3Graveyard).toEqual([]);expect(s.playerBattlefield[0].owner).toBe('ai3');s=resolve(s);expect(s.ai3Graveyard[0].name).toBe('Chapter Test');
 });
 it('a fresh entry chooses again and never retains old lore counters',()=>{
  let s=completeAsEntersChoice(enter(setup('player',true)),'2');s=resolve(s);s=applyMutations(s,[{type:'MOVE_CARD',cardId:'saga',to:'exile'}],'player');
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:'saga',to:'battlefield'}],'player');expect(s.pendingAsEntersChoice?.kind).toBe('chapter');
  s=completeAsEntersChoice(s,'1');expect(numbers(s)).toEqual([1]);expect(s.playerBattlefield[0].counters.lore).toBe(1);
 });
 it('each token copy chooses independently before either token enters',async()=>{
  let s=setup('player',true);s=applyMutations(s,[tokenCopySpec(saga(),{controller:'player',amount:2})],'player');
  expect(s.playerBattlefield).toEqual([]);s=await restore(s);s=completeAsEntersChoice(s,'1');expect(s.playerBattlefield).toEqual([]);
  s=await restore(s);s=completeAsEntersChoice(s,'2');expect(s.playerBattlefield.map(c=>c.counters.lore)).toEqual([1,2]);
  expect(numbers(s)).toEqual([1,2]);expect(s.pendingResolutionChoice?.resumeKey).toBe('triggerOrder');
 });
 it('a library entry saves its chosen card and shuffled remainder before Read Ahead',async()=>{
  let s=setup('player',true);const c=saga();s.playerLibrary=[c,{instanceId:'land',name:'Island',typeLine:'Basic Land — Island'}];
  expect(shouldDeferLibraryEntry(c)).toBe(true);s=completeLibraryEntry(s,{controller:'player',request:{libraryOwner:'player'},
    assignments:{battlefield:[c]},newLibrary:[s.playerLibrary[1]],overrides:{tapped:false}});
  expect(s.playerLibrary).toHaveLength(2);expect(s.playerBattlefield).toEqual([]);s=await restore(s);s=completeAsEntersChoice(s,'2');
  expect(s.playerLibrary.map(c=>c.instanceId)).toEqual(['land']);expect(numbers(s)).toEqual([2]);
 });
 it('named scenarios preserve the Read Ahead entry-turn restriction',async()=>{
  let s=completeAsEntersChoice(enter(setup('player',true)),'1');s=resolve(s);
  const named=toScenario(s);const loaded=await loadScenario(named);
  const c=loaded.state.playerBattlefield[0];expect(c.sagaEnteredTurn).toEqual(s.playerBattlefield[0].sagaEnteredTurn);
  const advanced=applyMutations(loaded.state,[{type:'ADD_COUNTER',cardId:c.instanceId,counterType:'lore',amount:2}],'player');
  expect(numbers(advanced)).toEqual([3]);
 });
 it('rejects altered saved chapter options',()=>{
  const s=enter(setup('player',true));s.pendingAsEntersChoice.options.push('4');expect(canRestorePendingRequests(s)).toBe(false);
 });
});

describe('lore counters and chapter intervals',()=>{
 it.each([1,2,3])('Read Ahead chooses %s before Doubling Season modifies its entry counters',n=>{
  let s=setup('player',true);s.playerBattlefield=[season('player')];s=completeAsEntersChoice(enter(s),String(n));
  expect(numbers(s)).toEqual(n===1?[2]:[]);
  if(n===1)expect(s.playerBattlefield.find(c=>c.instanceId==='saga').counters.lore).toBe(2);
  else expect(s.playerGraveyard.some(c=>c.instanceId==='saga')).toBe(true);
 });
 it('an ordinary Saga entering with doubled counters triggers both crossed chapters',()=>{
  let s=setup('ai2');s.ai2Battlefield=[season('ai2')];s=enter(s,saga('ai2',{rulesText:saga().rulesText.replace('Read ahead\n','')}));
  expect(numbers(s)).toEqual([1,2]);s=resolve(resolve(s));expect(s.ai2Life).toBe(43);
 });
 it('on the entry turn a jump from one to three skips chapter II',()=>{
  let s=resolve(enter(setup('ai2')));s=change(s,'ADD_COUNTER',2);expect(numbers(s)).toEqual([3]);s=resolve(s);expect(s.ai2Life).toBe(44);
 });
 it('on later turns a jump from one to three triggers both crossed chapters',()=>{
  let s=resolve(enter(setup('ai2')));s.activePlayer='ai3';s=change(s,'ADD_COUNTER',2);expect(numbers(s)).toEqual([2,3]);
  expect(s.stack.every(i=>i.controller==='ai2')).toBe(true);s=resolve(resolve(s));expect(s.ai2Life).toBe(46);
 });
 it('the human orders simultaneous chapters before either resolves',()=>{
  let s=completeAsEntersChoice(enter(setup('player',true)),'1');s=resolve(s);s.turnNumber++;
  s=change(s,'ADD_COUNTER',2);expect(s.pendingResolutionChoice?.resumeKey).toBe('triggerOrder');
  const second=s.stack.find(i=>i.card.ability.stage.n===2);s=answerResolutionChoice(s,[second.instanceId]);
  expect(s.stack.at(-1).card.ability.stage.n).toBe(2);s=resolve(s);expect(s.playerLife).toBe(43);expect(s.playerBattlefield).toHaveLength(1);
  s=resolve(s);expect(s.playerLife).toBe(46);expect(s.playerBattlefield).toEqual([]);
 });
 it('removing counters does not trigger a chapter, but adding them again does',()=>{
  let s=resolve(enter(setup('ai2')));s=change(s,'REMOVE_COUNTER',1);expect(numbers(s)).toEqual([]);
  s=change(s,'ADD_COUNTER',1);expect(numbers(s)).toEqual([1]);
 });
 it('proliferation fires the new chapter and never repeats the prior chapter',()=>{
  let s=resolve(enter(setup('ai2')));s=applyMutations(s,[{type:'PROLIFERATE_PICKED',cardIds:['saga']}],'ai2');expect(numbers(s)).toEqual([2]);
 });
 it('precombat main-phase lore is not doubled by Doubling Season',()=>{
  let s=setup('ai2');s.ai2Battlefield=[season('ai2')];s=resolve(enter(s));expect(s.ai2Battlefield[1].counters.lore).toBe(2);
  s=advanceSagas(s,'ai2');expect(s.ai2Battlefield[1].counters.lore).toBe(3);expect(numbers(s)).toEqual([3]);
 });
 it('phased-out Sagas neither advance nor get sacrificed',()=>{
  let s=setup('ai2');s.ai2Battlefield=[saga('ai2',{counters:{lore:3},phasedOut:true})];s=advanceSagas(s,'ai2');s=applyMutations(s,[],'ai2');
  expect(s.ai2Battlefield).toHaveLength(1);expect(s.ai2Battlefield[0].counters.lore).toBe(3);expect(s.stack).toEqual([]);
 });
 it('Sagas without chapter abilities do not gain main-phase lore counters',()=>{
  let s=setup('ai2');s.ai2Battlefield=[saga('ai2',{rulesText:'',counters:{lore:1}})];s=advanceSagas(s,'ai2');expect(s.ai2Battlefield[0].counters.lore).toBe(1);
 });
 it('combined and later Roman chapter symbols compile separately',()=>{
  const c=saga('ai2',{rulesText:'Read ahead\nI, II — You gain 1 life.\nIII, IV — You gain 2 life.\nVI — You gain 3 life.'});
  expect(finalChapter(c)).toBe(6);expect(asEntersChoice(c).options).toEqual(['1','2','3','4','5','6']);
  expect(compileAbilities(c).filter(a=>a.stage).map(a=>a.stage.n)).toEqual([1,2,3,4,6]);
 });
 it('countering the final chapter still causes the Saga sacrifice',()=>{
  let s=completeAsEntersChoice(enter(setup('player',true)),'3');s.stack[0].countered=true;s=resolve(s);expect(s.playerBattlefield).toEqual([]);expect(s.playerLife).toBe(40);
 });
 it('unrelated abilities and copies do not keep a completed Saga on the battlefield',()=>{
  const c=saga('player',{enteredAt:2,counters:{lore:3}});
  expect(sagaIsFinished(c,[{card:{originalCard:c,ability:{kind:'activated'},isAbility:true}}])).toBe(true);
  let s=completeAsEntersChoice(enter(setup('player',true)),'3');const copy=stackCopy(s.stack[0],'player','copy');
  expect(sagaIsFinished(s.playerBattlefield[0],[copy])).toBe(true);
 });
 it('a chapter from a previous battlefield visit cannot delay the new Saga’s sacrifice',()=>{
  const c=saga('player',{enteredAt:2,counters:{lore:3}});
  expect(sagaIsFinished(c,[{card:{originalCard:{...c,enteredAt:1},ability:{stage:{kind:'chapter',n:3}}}}])).toBe(true);
 });
});

describe('Gix chapter II searches before losing life',()=>{
 const gix=side=>saga(side,{name:'The Cruelty of Gix',rulesText:'Read ahead\nI — Target opponent reveals their hand. You choose a creature or planeswalker card from it. That player discards that card.\nII — Search your library for a card, put that card into your hand, then shuffle. You lose 3 life.\nIII — Put target creature card from a graveyard onto the battlefield under your control.'});
 const begin=(side='player',human=true)=>{
  const s=setup(side,human);s[side+'Library']=[{instanceId:'ring',name:'Sol Ring',typeLine:'Artifact',cmc:1},{instanceId:'land',name:'Mountain',typeLine:'Basic Land — Mountain',cmc:0}];
  return human?completeAsEntersChoice(enter(s,gix(side)),'2'):enterBattlefield(s,gix(side),side,{}, {asEntersAnswer:'2'});
 };
 it.each(seats)('%s human chooses a mandatory card before shuffle and life loss',side=>{
  let s=resolve(begin(side));expect(s[side+'Life']).toBe(40);expect(s[side+'Library']).toHaveLength(2);
  expect(s.pendingResolutionChoice).toMatchObject({resumeKey:'searchThenLife',min:1,max:1,controller:side});
  expect(answerResolutionChoice(s,[])).toBe(s);s=answerResolutionChoice(s,['ring']);
  expect(s[side+'Life']).toBe(37);expect(s[side+'Hand'][0].name).toBe('Sol Ring');expect(s[side+'Library']).toHaveLength(1);
  const log=s.logHistory.join('\n');expect(log.indexOf('shuffles')).toBeLessThan(log.indexOf('life total changes'));
  expect(log).not.toContain('Sol Ring');
 });
 it.each(seats)('%s Practice performs the same ordered search and life loss',side=>{
  const s=resolve(begin(side,false));expect(s[side+'Hand'][0].name).toBe('Sol Ring');expect(s[side+'Life']).toBe(37);expect(s.pendingResolutionChoice).toBeFalsy();
 });
 it('restores the untouched library choice and spends the instruction once',async()=>{
  let s=await restore(resolve(begin()));s=answerResolutionChoice(s,['land']);expect(s.playerLife).toBe(37);expect(s.playerHand[0].name).toBe('Mountain');
  expect(answerResolutionChoice(s,['ring'])).toBe(s);
 });
 it('an empty library still shuffles and loses life without a choice',()=>{
  let s=begin();s.playerLibrary=[];s=resolve(s);expect(s.playerLife).toBe(37);expect(s.pendingResolutionChoice).toBeFalsy();expect(s.stack).toEqual([]);
 });
 it('having less than three life does not make the mandatory search unaffordable',()=>{
  let s=begin();s.playerLife=2;s=resolve(s);expect(s.playerLife).toBe(2);expect(s.pendingResolutionChoice?.resumeKey).toBe('searchThenLife');
  s=answerResolutionChoice(s,['ring']);expect(s.logHistory.some(l=>l.includes('puts a searched card'))).toBe(true);expect(s.playerLife).toBe(-1);
 });
 it('countering the chapter prevents both searching and life loss',()=>{
  let s=begin();s.stack[0].countered=true;s=resolve(s);expect(s.playerLife).toBe(40);expect(s.playerLibrary).toHaveLength(2);expect(s.pendingResolutionChoice).toBeFalsy();
 });
 it('source removal does not stop the search or later life loss',()=>{
  let s=begin();s=applyMutations(s,[{type:'MOVE_CARD',cardId:'saga',to:'exile'}],'player');s=answerResolutionChoice(resolve(s),['ring']);
  expect(s.playerLife).toBe(37);expect(s.playerHand[0].name).toBe('Sol Ring');
 });
 it('a stale saved library choice is refused',()=>{
  const s=resolve(begin());s.playerLibrary=[];expect(canRestorePendingRequests(s)).toBe(false);
 });
});
