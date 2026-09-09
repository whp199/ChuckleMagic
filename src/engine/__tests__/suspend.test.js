import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats,creature} from './precon-helpers';
import {suspendCost,suspended} from '../suspend';
import {suspendFromHand,suspendActionError} from '../suspendAction';
import {emitEvent} from '../events';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {finishResolutionCast} from '../resolutionCast';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {generateDummyActions,generateDummyResponse} from '../../services/dummyAi';
import {viewFor,fromView,swapAction} from '../mirror';
import {hasKeywordWithStatics,normalizeCounters} from '../../services/rules';
import {computeStatics} from '../statics';
import {stackCopy} from '../stackCopies';
import {answerResolutionChoice} from '../resolutionChoices';
import {runStateBasedActions} from '../sba';
import {moveCardBetweenZones,progressPhase} from '../../services/gameEngine';
import {compileAbilities} from '../abilities';
import {phaseOutPermanents,phaseInFor} from '../phasing';
import {captureState,loadStateCapture} from '../../services/stateCapture';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {respondableOptions} from '../priority';
import {compileGameStatePrompt,KNOWN_ACTION_TYPES,RESPONSE_ACTION_TYPES} from '../../services/gemini';

const setup=(side='ai2',name='Nihilith')=>{
 const s=podState();s.activePlayer=side;s.priorityPlayer=side;s[side+'Hand']=[card(name,side)];s[side+'ManaPool']={B:1,C:1};return s;
};
const suspend=(s,side='ai2')=>{const r=suspendFromHand(s,s[side+'Hand'][0].instanceId,side);expect(r.ok,r.reason).toBe(true);return r.state;};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const last=(s,side='ai2')=>applyMutations(s,[{type:'REMOVE_COUNTER',cardId:s[side+'Exile'][0].instanceId,counterType:'time',amount:7}],side);

describe('Suspend special action',()=>{
 it.each(seats)('%s pays two, exiles with seven counters, retains priority, and casts nothing',side=>{
  const before=setup(side);before.passedInSuccession=2;const s=suspend(before,side);
  expect(s[side+'Hand']).toEqual([]);expect(s[side+'ManaPool']).toMatchObject({B:0,C:0});
  expect(s[side+'Exile'][0].counters).toEqual({time:7});expect(s.stack).toEqual([]);
  expect(s.spellsCastThisTurn).toEqual(before.spellsCastThisTurn);expect(s.priorityPlayer).toBe(side);expect(s.passedInSuccession).toBe(0);
 });
 it.each(['Nihilith','Phthisis'])('reads %s’s printed cost without requiring its spell targets',name=>{
  const s=setup('ai2',name);expect(suspendCost(s.ai2Hand[0])).toMatchObject({manaCost:'{1}{B}'});
  expect(suspend(s).ai2Exile[0].counters.time).toBe(name==='Nihilith'?7:5);
 });
 it.each(['opponent turn','combat','stack','no priority','resolution','not in hand','no mana'])('refuses %s without changing costs or zones',kind=>{
  const s=setup();
  if(kind==='opponent turn')s.activePlayer='ai';if(kind==='combat')s.currentPhase='beginCombat';
  if(kind==='stack')s.stack=[{instanceId:'other',card:card('Explore','ai'),controller:'ai'}];
  if(kind==='no priority')s.priorityPlayer='ai';if(kind==='resolution')s.pendingResolutionCast={controller:'ai2'};
  if(kind==='not in hand'){s.ai2Exile=s.ai2Hand;s.ai2Hand=[];}if(kind==='no mana')s.ai2ManaPool={};
  const result=suspendFromHand(s,'ai2_Nihilith','ai2');expect(result.ok).toBe(false);expect(result.state).toBe(s);
 });
 it('uses flash permission but does not use mana restricted to casting creatures',()=>{
  const s=setup();s.activePlayer='ai3';s.currentPhase='end';s.ai2Battlefield=[creature('flash',{rulesText:'You may cast creature spells as though they had flash.'})];
  expect(suspendActionError(s,s.ai2Hand[0],'ai2')).toBeNull();expect(suspend(s).ai2Exile).toHaveLength(1);
  const restricted=setup();restricted.ai2ManaPool={};restricted.ai2Battlefield=[{name:'Restricted mana source',instanceId:'restricted',typeLine:'Land',rulesText:'{T}: Add {B}. Spend this mana only to cast a creature spell.'},card('Sol Ring','ai2')];
  expect(suspendFromHand(restricted,'ai2_Nihilith','ai2').ok).toBe(false);
 });
 it('does not expose variable or nonmana costs without their own choice support',()=>{
  for(const rulesText of ['Suspend X—{X}{U}','Suspend 2—Pay 2 life.','Suspend 2—{R}\nSuspend 1—{U}'])expect(suspendCost({rulesText})).toBeNull();
 });
 it.each(seats)('%s AI validates and pays the shared action, and Practice chooses it',side=>{
  const s=setup(side),local=viewFor(s,side),action={type:'SUSPEND_CARD',cardId:local.aiHand[0].instanceId};
  expect(validateAiAction(local,action).ok).toBe(true);
  const done=fromView(applyAiAction(local,action).state,side);expect(done[side+'Exile'][0].counters.time).toBe(7);
  expect(generateDummyActions(local).actions).toContainEqual(action);
  expect(respondableOptions(s,side,{anySpeed:true}).specialActions).toHaveLength(1);
  expect(compileGameStatePrompt(local)).toContain('CARDS YOU CAN SUSPEND');
  expect(swapAction(action,'ai',side).cardId).toBe(side+'_Nihilith');
 });
 it('admits suspend through the model schema and response gate',()=>{
  expect(KNOWN_ACTION_TYPES.has('SUSPEND_CARD')).toBe(true);expect(RESPONSE_ACTION_TYPES.has('SUSPEND_CARD')).toBe(true);
  const s=setup('ai');s.activePlayer='ai3';s.currentPhase='end';s.aiHand[0]={...s.aiHand[0],keywords:['Flash']};
  expect(generateDummyResponse(s).actions).toEqual([{type:'SUSPEND_CARD',cardId:'ai_Nihilith'}]);
 });
 it('rechecks a saved payment before committing the special action',()=>{
  const s=setup();s.ai2ManaPool={};
  const result=suspendFromHand(s,'ai2_Nihilith','ai2',{payment:{ok:true,tapPlan:[],poolSpend:{B:1,C:1}}});
  expect(result.ok).toBe(false);expect(result.state).toBe(s);
 });
});

describe('Suspend exile triggers and casting',()=>{
 it.each(seats)('%s gets a counterable upkeep trigger only during its own upkeep',side=>{
  let s=suspend(setup(side),side);s=emitEvent(s,{type:'upkeep',controller:seats.find(x=>x!==side)}).state;expect(s.stack).toEqual([]);
  s=emitEvent(s,{type:'upkeep',controller:side}).state;expect(s.stack).toHaveLength(1);expect(s[side+'Exile'][0].counters.time).toBe(7);
  const countered=applyMutations(s,[{type:'COUNTER_STACK_ITEM',stackItemId:s.stack[0].instanceId}],side);expect(countered[side+'Exile'][0].counters.time).toBe(7);
  s=resolve(s);expect(s[side+'Exile'][0].counters.time).toBe(6);expect(s.stack).toEqual([]);
 });
 it('checks the same exile object and suspended condition on upkeep resolution',()=>{
  let s=suspend(setup());s=emitEvent(s,{type:'upkeep',controller:'ai2'}).state;
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_Nihilith',to:'hand'},{type:'MOVE_CARD',cardId:'ai2_Nihilith',to:'exile'}],'ai2');
  s=applyMutations(s,[{type:'ADD_COUNTER',cardId:'ai2_Nihilith',counterType:'time',amount:4}],'ai2');
  expect(resolve(s).ai2Exile[0].counters.time).toBe(4);
 });
 it.each(seats)('%s gets a separate last-counter trigger, casts free during resolution, and gains persistent haste',side=>{
  let s=last(suspend(setup(side),side),side);expect(s.stack).toHaveLength(1);expect(suspended(s[side+'Exile'][0])).toBe(false);
  s=resolve(s);expect(s.stack).toHaveLength(1);expect(s.stack[0].card.name).toBe('Nihilith');expect(s.stack[0].castFrom).toBe('exile');
  expect(s.spellsCastThisTurn[side].all).toBe(1);expect(s.stack[0].card.counters).toBeUndefined();
  const copy=stackCopy(s.stack[0],side,'copy');expect(copy.card.suspendHaste).toBeUndefined();
  s=resolve(s);const c=s[side+'Battlefield'].find(c=>c.name==='Nihilith');
  expect(hasKeywordWithStatics(c,'haste',computeStatics(s))).toBe(true);expect(c.suspendHaste).toEqual({controller:side});
  const other=seats.find(x=>x!==side);s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:c.instanceId,controller:other},{type:'GAIN_CONTROL',cardId:c.instanceId,controller:side}],other);
  expect(s[side+'Battlefield'][0].suspendHaste).toBeUndefined();
 });
 it('the final trigger may be countered, and zero counters do not create another upkeep trigger',()=>{
  let s=last(suspend(setup()));s=applyMutations(s,[{type:'COUNTER_STACK_ITEM',stackItemId:s.stack[0].instanceId}],'ai');
  s=emitEvent(s,{type:'upkeep',controller:'ai2'}).state;expect(s.stack).toEqual([]);expect(normalizeCounters(s.ai2Exile[0]).time||0).toBe(0);
 });
 it('adding a time counter after the final trigger has triggered does not revoke the cast offer',()=>{
  let s=last(suspend(setup()));s=applyMutations(s,[{type:'ADD_COUNTER',cardId:'ai2_Nihilith',counterType:'time',amount:2}],'ai2');
  expect(resolve(s).stack[0].card.name).toBe('Nihilith');
 });
 it('a human may decline the free cast after capture and the card stays exiled without permission',()=>{
  let s=setup('player');s.seats.player.kind='human';s=resolve(last(suspend(s,'player'),'player'));
  expect(s.pendingResolutionCast.suspendHaste).toBe(true);expect(canRestorePendingRequests(s)).toBe(true);
  s=loadStateCapture(captureState(s)).state;s=finishResolutionCast(s);
  expect(s.stack).toEqual([]);expect(s.playerExile).toHaveLength(1);expect(s.playerExile[0].castPermission).toBeUndefined();
 });
 it('haste survives cleanup and phasing but ends on a zone change',()=>{
  let s=resolve(resolve(last(suspend(setup()))));const source=s.ai2Battlefield[0];
  s={...s,currentPhase:'cleanup'};s=progressPhase(s);
  expect(s.ai2Battlefield[0].suspendHaste).toBeTruthy();
  s=phaseInFor(phaseOutPermanents(s,[source.instanceId]).state,'ai2');expect(s.ai2Battlefield[0].suspendHaste).toBeTruthy();
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:source.instanceId,to:'hand'},{type:'MOVE_CARD',cardId:source.instanceId,to:'battlefield',controller:'ai2'}],'ai2');
  expect(s.ai2Battlefield[0].suspendHaste).toBeUndefined();
 });
 it('a final-counter trigger cannot cast a later exile incarnation',()=>{
  let s=last(suspend(setup()));
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_Nihilith',to:'hand'},{type:'MOVE_CARD',cardId:'ai2_Nihilith',to:'exile'}],'ai2');
  s=resolve(s);expect(s.stack).toEqual([]);expect(s.ai2Exile[0].castPermission).toBeUndefined();
 });
 it('a zero-count suspend action creates no last-counter trigger',()=>{
  const s=setup();s.ai2Hand=s.ai2Hand.map(c=>({...c,rulesText:c.rulesText.replace('Suspend 7','Suspend 0')}));
  const next=suspend(s);expect(next.stack).toEqual([]);expect(next.ai2Exile[0].counters.time).toBe(0);
 });
 it('refuses damaged saved free-cast requests',()=>{
  let s=setup('player');s.seats.player.kind='human';s=resolve(last(suspend(s,'player'),'player'));
  for(const change of [{sourceItemId:'missing'},{controller:'ai'},{cardIds:['missing']},{exiledIds:[]},{multiple:true},{cleanup:'removeCopies'}]){
   expect(canRestorePendingRequests({...s,pendingResolutionCast:{...s.pendingResolutionCast,...change}})).toBe(false);
  }
  expect(canRestorePendingRequests({...s,playerExile:s.playerExile.map(c=>({...c,suspendId:'new-visit'}))})).toBe(false);
 });
});

describe('Phthisis destroys and uses power plus toughness',()=>{
 const cast=(s,side,target)=>{
  const local=viewFor(s,side),action=swapAction({type:'CAST_SPELL',cardId:side+'_Phthisis',targetCardId:target},side,'ai');
  const checked=validateAiAction(local,action);expect(checked.ok,checked.reason).toBe(true);
  return fromView(applyAiAction(local,action).state,side);
 };
 it.each(seats)('%s pays the normal cost and charges the victim’s current controller using its last stats',side=>{
  const other=seats.find(x=>x!==side);let s=setup(side,'Phthisis');s[side+'ManaPool']={B:4,C:3};
  s[other+'Battlefield']=[creature('victim',{owner:side,power:'4',toughness:'5',counters:{'+1/+1':2}})];
  s=resolve(cast(s,side,'victim'));expect(s[other+'Life']).toBe(27);expect(s[other+'Battlefield']).toEqual([]);
  expect(s[side+'Graveyard'].some(c=>c.instanceId==='victim')).toBe(true);
 });
 it.each(['indestructible','regeneration'])('still loses life when destruction is stopped by %s',protection=>{
  let s=setup('ai2','Phthisis');s.ai2ManaPool={B:4,C:3};s.ai3Battlefield=[creature('victim',{
   owner:'ai3',...(protection==='indestructible'?{keywords:['Indestructible']}:{regenerationShields:1})})];
  s=resolve(cast(s,'ai2','victim'));expect(s.ai3Life).toBe(34);expect(s.ai3Battlefield).toHaveLength(1);
 });
 it('reads changed power at resolution and never turns a negative total into life gain',()=>{
  let s=setup('ai2','Phthisis');s.ai2ManaPool={B:4,C:3};s.ai3Battlefield=[creature('victim',{owner:'ai3'})];
  s=cast(s,'ai2','victim');s={...s,ai3Battlefield:s.ai3Battlefield.map(c=>({...c,power:'-5',toughness:'3'}))};
  s=resolve(s);expect(s.ai3Life).toBe(40);expect(s.ai3Battlefield).toEqual([]);
 });
 it('fizzles against a new battlefield incarnation without a life-loss rider',()=>{
  let s=setup('ai2','Phthisis');s.ai2ManaPool={B:4,C:3};s.ai3Battlefield=[creature('victim',{owner:'ai3',enteredAt:4})];
  s=cast(s,'ai2','victim');s=applyMutations(s,[{type:'MOVE_CARD',cardId:'victim',to:'hand'},{type:'MOVE_CARD',cardId:'victim',to:'battlefield',controller:'ai3'}],'ai3');
  s=resolve(s);expect(s.ai3Life).toBe(40);expect(s.ai3Battlefield).toHaveLength(1);
 });
 it('casts for free from Suspend only when it can choose a creature target',()=>{
  let s=suspend(setup('ai2','Phthisis'));s.ai3Battlefield=[creature('victim',{owner:'ai3'})];s=last(s);s=resolve(s);
  expect(s.stack[0].card.name).toBe('Phthisis');expect(s.stack[0].targetCardId).toBe('victim');
  s=resolve(s);expect(s.ai3Life).toBe(34);expect(s.ai3Battlefield).toEqual([]);
  const noTarget=resolve(last(suspend(setup('ai2','Phthisis'))));expect(noTarget.stack).toEqual([]);expect(noTarget.ai2Exile[0].name).toBe('Phthisis');
 });
 it('Practice aims Phthisis at an opponent even when its own creature is larger',()=>{
  let s=suspend(setup('ai2','Phthisis'));s.ai2Battlefield=[creature('own-large',{owner:'ai2',power:'10',toughness:'10'})];s.ai3Battlefield=[creature('victim',{owner:'ai3'})];
  s=resolve(last(s));expect(s.stack[0].targetCardId).toBe('victim');
 });
 it('respects a locked life total while still destroying the creature',()=>{
  let s=setup('ai2','Phthisis');s.ai2ManaPool={B:4,C:3};s.ai3Battlefield=[creature('victim',{owner:'ai3'})];
  s.playerProtection={ai3:{lifeLocked:true}};s=resolve(cast(s,'ai2','victim'));
  expect(s.ai3Battlefield).toEqual([]);expect(s.ai3Life).toBe(40);
 });
});

describe('Nihilith observes cards entering opposing graveyards',()=>{
 const observers=s=>s.stack.filter(i=>i.card.suspend?.action==='graveyard');
 it('compiles its exile observer as a served triggered ability',()=>{
  expect(compileAbilities(card('Nihilith')).some(a=>a.suspendGraveyard)).toBe(true);
 });
 it.each(seats)('%s gets one optional trigger for each opposing milled card',side=>{
  let s=suspend(setup(side),side),opponent=seats.find(x=>x!==side);s[opponent+'Library']=[card('Island',opponent),card('Explore',opponent)];
  s=applyMutations(s,[{type:'MILL',controller:opponent,amount:2}],opponent);
  expect(observers(s)).toHaveLength(2);expect(s[side+'Exile'][0].counters.time).toBe(7);
  s=resolve(s);s=resolve(s);expect(s[side+'Exile'][0].counters.time).toBe(5);
 });
 it.each(['discard','normal spell','countered spell','counter mutation','SBA death','manual zone move','surveil'])('observes a %s exactly once',kind=>{
  let s=suspend(setup());const source=card('Explore','ai');
  if(kind==='discard'){s.aiHand=[source];s=applyMutations(s,[{type:'DISCARD',controller:'ai',amount:1}],'ai');}
  if(kind==='normal spell'||kind==='countered spell'){s.stack=[{instanceId:'spell',card:source,controller:'ai',countered:kind==='countered spell'}];s.aiLibrary=[card('Island','ai')];s=resolve(s);}
  if(kind==='counter mutation'){s.stack=[{instanceId:'spell',card:source,controller:'ai'}];s=applyMutations(s,[{type:'COUNTER_STACK_ITEM',stackItemId:'spell'}],'ai3');}
  if(kind==='SBA death'){s.aiBattlefield=[creature('victim',{owner:'ai',toughness:'0'})];s=runStateBasedActions(s);}
  if(kind==='manual zone move'){s.aiHand=[source];s=moveCardBetweenZones(s,source.instanceId,'hand','graveyard','ai');}
  if(kind==='surveil'){s.aiLibrary=[source];s=applyMutations(s,[{type:'LOOK_TOP',controller:'ai',mode:'surveil',amount:1}],'ai');}
  expect(observers(s)).toHaveLength(1);s=resolve(s);expect(s.ai2Exile[0].counters.time).toBe(6);
 });
 it('counts the owner’s graveyard, excludes tokens and its own graveyard, and ignores unrelated state changes',()=>{
  let s=suspend(setup());s.aiBattlefield=[creature('stolen',{owner:'ai2'}),creature('token',{owner:'ai',isToken:true})];
  s.ai2Battlefield=[creature('theirs',{owner:'ai3'})];
  s=applyMutations(s,[{type:'DESTROY_ALL',cardType:'creature'}],'ai');
  expect(observers(s)).toHaveLength(1);s=applyMutations(s,[{type:'CHANGE_LIFE',target:'ai2',amount:1}],'ai2');expect(observers(s)).toHaveLength(1);
 });
 it('a card leaving a graveyard and returning triggers again for its new visit',()=>{
  let s=suspend(setup());s.aiHand=[card('Explore','ai')];
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai_Explore',to:'graveyard'},{type:'MOVE_CARD',cardId:'ai_Explore',to:'hand'},{type:'MOVE_CARD',cardId:'ai_Explore',to:'graveyard'}],'ai');
  expect(observers(s)).toHaveLength(2);
 });
 it('a human can keep or remove a counter and restore either pending choice',()=>{
  let s=setup('player');s.seats.player.kind='human';s=suspend(s,'player');s.aiLibrary=[card('Explore','ai'),card('Island','ai')];
  s=applyMutations(s,[{type:'MILL',controller:'ai',amount:2}],'ai');s=resolve(s);
  expect(canRestorePendingRequests(s)).toBe(true);s=loadStateCapture(captureState(s)).state;s=answerResolutionChoice(s,1);expect(s.playerExile[0].counters.time).toBe(7);
  s=resolve(s);s=answerResolutionChoice(s,0);expect(s.playerExile[0].counters.time).toBe(6);
 });
 it('excess pending graveyard triggers stop removing counters after the last one is gone',()=>{
  let s=suspend(setup());s.ai2Exile=s.ai2Exile.map(c=>({...c,counters:{time:1}}));s.aiLibrary=[card('Explore','ai'),card('Island','ai')];
  s=applyMutations(s,[{type:'MILL',controller:'ai',amount:2}],'ai');s=resolve(s);
  expect(s.stack.at(-1).card.suspend.action).toBe('cast');s=resolve(s);s=resolve(s);s=resolve(s);
  expect(s.stack).toEqual([]);expect(s.ai2Battlefield.filter(c=>c.name==='Nihilith')).toHaveLength(1);
 });
 it('refuses stale or redirected saved counter choices',()=>{
  let s=setup('player');s.seats.player.kind='human';s=suspend(s,'player');s.aiHand=[card('Explore','ai')];
  s=resolve(applyMutations(s,[{type:'DISCARD',controller:'ai',amount:1}],'ai'));
  for(const change of [{controller:'ai'},{who:'ai'},{audience:'ai'},{labels:['Only one']},{answers:[{answer:0}]},{remainingSeats:['ai']}]){
   expect(canRestorePendingRequests({...s,pendingResolutionChoice:{...s.pendingResolutionChoice,...change}})).toBe(false);
  }
  expect(canRestorePendingRequests({...s,stack:[]})).toBe(false);
  expect(canRestorePendingRequests({...s,playerExile:[]})).toBe(false);
  const request=s.pendingResolutionChoice;
  expect(canRestorePendingRequests({...s,pendingResolutionChoice:{...request,payload:{...request.payload,item:{...request.payload.item,controller:'ai'}}}})).toBe(false);
 });
});
