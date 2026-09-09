import {describe,it,expect} from 'vitest';
import {podState,preconCard as card,seats} from './precon-helpers';
import {enterBattlefield,applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {compileAbilities,decisionServedTrigger} from '../abilities';
import {triggerReachable,orderSimultaneousTriggers,emitEvent} from '../events';
import {answerResolutionChoice} from '../resolutionChoices';
import {chooseZoneTriggerTarget,chooseDamageDivision} from '../zoneTargets';
import {orderNewControllerTriggers} from '../triggerOrder';
import {tokenCopySpec} from '../tokens';
import {viewFor,fromView} from '../mirror';
import {loadScenario,toScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';

const name='Aboleth Spawn',other=side=>seats.find(s=>s!==side);
const drawCard=side=>({instanceId:side+'_draw_fixture',owner:side,name:'Entry draw fixture',typeLine:'Creature — Bird',power:2,toughness:2,
 rulesText:'When this creature enters, draw a card.'});
const setup=(observer='ai2',active=observer)=>{
 const s=podState();s.activePlayer=active;s[observer+'Battlefield']=[card(name,observer)];
 for(const side of seats)s[side+'Library']=[card('Island',side),card('Swamp',side)];return s;
};
const enter=(s,owner='player',c=drawCard(owner))=>enterBattlefield(s,c,owner);
const resolve=s=>{const result=resolveScriptedItem(s,s.stack.at(-1));expect(result.handled).toBe(true);return result.state;};
const copies=s=>s.stack.filter(i=>i.card.copyInstruction?.kind==='opposingEntry');

describe('Aboleth Spawn opposing entry-trigger copies',()=>{
 it('classifies the exact observer and does not mistake it for an ordinary entry trigger',()=>{
  const c=card(name),a=compileAbilities(c).find(a=>a.effects?.[0]?.kind==='opposingEntryCopy');
  expect(a).toBeTruthy();expect(decisionServedTrigger(a)).toBe(true);expect(triggerReachable(c,a)).toBe(true);
 });
 it.each(seats.flatMap(observer=>seats.map(active=>[observer,active])))('%s copies an opposing entry above its original with %s active', (observer,active)=>{
  const owner=other(observer);let s=enter(setup(observer,active),owner);
  expect(s[owner+'Hand']).toEqual([]);expect(s.stack).toHaveLength(2);expect(copies(s)).toHaveLength(1);
  expect(s.stack.at(-1).controller).toBe(observer);s=orderSimultaneousTriggers(s,[]);expect(s.stack.at(-1).triggeredByAbility).toBe(true);
  s=resolve(s);expect(copies(s)).toHaveLength(0);expect(s.stack.at(-1).isCopy).toBe(true);
  s=resolve(s);expect(s[observer+'Hand']).toHaveLength(1);expect(s[owner+'Hand']).toHaveLength(0);
  s=resolve(s);expect(s[owner+'Hand']).toHaveLength(1);expect(s[observer+'Hand']).toHaveLength(1);expect(s.stack).toEqual([]);
 });
 it.each(['own creature','opposing noncreature','no entry ability','phased observer','silenced observer'])('does not copy for %s',reason=>{
  const s=setup(),owner=reason==='own creature'?'ai2':'player',c=drawCard(owner);
  if(reason==='opposing noncreature')c.typeLine='Artifact';if(reason==='no entry ability')c.rulesText='Flying';
  if(reason==='phased observer')s.ai2Battlefield[0].phasedOut=true;
  if(reason==='silenced observer')s.ai2Battlefield[0].rulesText='';
  expect(copies(enter(s,owner,c))).toHaveLength(0);
 });
 it('copies each own triggered clause but not another permanent’s entry observer',()=>{
  const s=setup(),c=drawCard('player');c.rulesText+='\nWhen this creature enters, you gain 3 life.';
  s.playerBattlefield=[{...drawCard('player'),instanceId:'player_observer',name:'Entry observer fixture',rulesText:'Whenever another creature enters, you gain 1 life.'}];
  const next=enter(s,'player',c);expect(copies(next)).toHaveLength(2);
  expect(copies(next).every(i=>i.card.copyInstruction.original.card.originalCard.instanceId===c.instanceId)).toBe(true);
  let done=next;for(let i=0;i<8&&done.stack.length;i++)done=resolve(done);
  expect(done.stack).toEqual([]);expect(done.playerHand).toHaveLength(1);expect(done.ai2Hand).toHaveLength(1);
  expect(done.playerLife).toBe(44);expect(done.ai2Life).toBe(43);
 });
 it.each([true,false])('a human may accept or decline copying a targetless ability: %s',accept=>{
  const s=setup('player');s.seats.player.kind='human';let next=resolve(enter(s,'ai'));
  expect(next.pendingResolutionChoice?.resumeKey).toBe('stackCopyChoice');
  next=answerResolutionChoice(next,accept?0:1);if(accept)next=resolve(next);
  next=resolve(next);expect(next.playerHand).toHaveLength(accept?1:0);expect(next.aiHand).toHaveLength(1);
 });
 it('copies after Aboleth leaves, and the copied ability does not trigger Aboleth again',()=>{
  let s=enter(setup());s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_Aboleth Spawn',to:'exile'}],'ai2');
  s=resolve(s);expect(s.stack).toHaveLength(2);expect(copies(s)).toHaveLength(0);
  expect(resolve(s).ai2Hand).toHaveLength(1);
 });
 it('announces Sun Titan’s original target before offering new targets for the copy',()=>{
  const s=setup('player');s.seats.player.kind='human';s.aiGraveyard=[card('Sol Ring','ai')];s.playerGraveyard=[card('Mountain','player')];
  let next=enter(s,'ai',card('Sun Titan','ai'));expect(next.stack[0].targetCardId).toBe('ai_Sol Ring');
  next=answerResolutionChoice(resolve(next),0);expect(next.pendingResolutionChoice.labels.some(l=>l.includes('Mountain'))).toBe(true);
  const index=next.pendingResolutionChoice.labels.findIndex(l=>l.startsWith('Target Mountain'));
  next=answerResolutionChoice(next,index);expect(next.stack.at(-1).targetCardId).toBe('player_Mountain');
  next=answerResolutionChoice(resolve(next),0);expect(next.playerBattlefield.some(c=>c.name==='Mountain')).toBe(true);
  next=resolve(next);expect(next.aiBattlefield.some(c=>c.name==='Sol Ring')).toBe(true);
 });
 it('waits for an opposing human’s target announcement before resolving Aboleth',()=>{
  const s=setup();s.seats.player.kind='human';s.playerGraveyard=[card('Sol Ring','player')];
  let next=enter(s,'player',card('Sun Titan','player'));expect(next.pendingZoneTarget?.controller).toBe('player');
  expect(resolve(next)).toBe(next);next=chooseZoneTriggerTarget(next,'player_Sol Ring');
  expect(next.stack.at(-1).card.copyInstruction.kind).toBe('opposingEntry');
 });
 it('human ordering cannot mix ordinary triggers with triggers caused by other abilities',()=>{
  const s=setup('player');s.seats.player.kind='human';
  s.stack=[0,1,0,1].map((stage,i)=>({instanceId:'order_'+i,controller:'player',triggeredByAbility:!!stage,card:{name:'Trigger '+i,isTrigger:true,instanceId:'card_'+i}}));
  const sorted=orderSimultaneousTriggers(s,[]),next=orderNewControllerTriggers(sorted,[]);
  expect(next.pendingResolutionChoice.payload.targetCardIds).toEqual(['order_0','order_2']);
  expect(next.pendingResolutionChoice.payload.remainingGroups[0].targetCardIds).toEqual(['order_1','order_3']);
 });
 it('non-entry events cannot create an opposing-entry copy instruction',()=>{
  const s=setup();expect(copies(emitEvent(s,{type:'upkeep',controller:'player'}).state)).toEqual([]);
 });
 it('multiple observers each see the original triggers doubled by Panharmonicon',()=>{
  const s=setup();s.ai3Battlefield=[card(name,'ai3')];
  s.playerBattlefield=[{instanceId:'panharmonicon',name:'Panharmonicon',typeLine:'Artifact',rulesText:'If an artifact or creature entering the battlefield causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time.'}];
  s.ai2Battlefield.push({...s.playerBattlefield[0],instanceId:'second_panharmonicon'});
  const next=enter(s);expect(next.stack).toHaveLength(6);expect(copies(next)).toHaveLength(4);
  expect(copies(next).filter(i=>i.controller==='ai2')).toHaveLength(2);
 });
 it('Roaming Throne doubles Aboleth’s own ability without doubling its copied result',()=>{
  const s=setup();s.ai2Battlefield.push({instanceId:'throne',name:'Roaming Throne',typeLine:'Artifact Creature — Golem',chosenType:'Horror',
   power:4,toughness:4,rulesText:'If a triggered ability of another creature you control of the chosen type triggers, it triggers an additional time.'});
  let next=enter(s);expect(copies(next)).toHaveLength(2);
  next=resolve(resolve(next));expect(copies(next)).toHaveLength(1);expect(next.ai2Hand).toHaveLength(1);
 });
 it.each([false,true])('opposing simultaneous token entries see an Aboleth that arrives alongside them: reverse %s',reverse=>{
  const s=podState(),tokens=[tokenCopySpec(card(name,'ai2'),{controller:'ai2'}),tokenCopySpec(drawCard('player'),{controller:'player'})];
  const next=applyMutations(s,[{type:'CREATE_TOKEN_BATCH',tokens:reverse?tokens.reverse():tokens}],'ai2');
  expect(copies(next)).toHaveLength(1);expect(next.stack.at(-1).triggeredByAbility).toBe(true);
 });
 it('an actual ability-removing Aura prevents observing entry',()=>{
  const s=setup();s.playerBattlefield=[{instanceId:'song',name:'Song of the Dryads',typeLine:'Enchantment — Aura',
   rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.',attachedTo:'ai2_Aboleth Spawn'}];
  expect(copies(enter(s))).toHaveLength(0);
 });
 it('changing Aboleth’s controller after triggering keeps the original trigger controller',()=>{
  let s=enter(setup());s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'ai2_Aboleth Spawn',controller:'ai3'}],'ai3');
  s=resolve(s);expect(s.stack.at(-1).controller).toBe('ai2');expect(resolve(s).ai2Hand).toHaveLength(1);
 });
 it('an original countered after its target changed is copied with its last target',()=>{
  const s=setup('player');s.seats.player.kind='human';s.aiGraveyard=[card('Sol Ring','ai'),card('Mountain','ai')];
  let next=enter(s,'ai',card('Sun Titan','ai')),original=next.stack[0];
  next.stack[0]={...original,targetCardId:'ai_Mountain',targetGraveyardObjectId:'last_target_object'};
  next=applyMutations(next,[{type:'COUNTER_STACK_ITEM',stackItemId:original.instanceId}],'ai3');
  expect(next.stack).toHaveLength(1);next=answerResolutionChoice(resolve(next),0);next=answerResolutionChoice(next,0);
  expect(next.stack[0]).toMatchObject({isCopy:true,targetCardId:'ai_Mountain',targetGraveyardObjectId:'last_target_object'});
  expect(resolve(next).stack).toEqual([]);
 });
 it.each(seats.flatMap(viewer=>['accept','target'].map(stage=>[viewer,stage])))('the %s view and exact capture preserve the %s copy choice',async(viewer,stage)=>{
  const s=setup('player');s.seats.player.kind='human';s.aiGraveyard=[card('Sol Ring','ai')];s.playerGraveyard=[card('Mountain','player')];
  let next=resolve(enter(s,'ai',card('Sun Titan','ai')));if(stage==='target')next=answerResolutionChoice(next,0);
  expect(canRestorePendingRequests(next)).toBe(true);expect(fromView(viewFor(next,viewer),viewer)).toEqual(next);
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(next,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);
  expect(loaded.state).toEqual(JSON.parse(JSON.stringify(next)));
  let done=loaded.state;if(stage==='accept')done=answerResolutionChoice(done,0);
  done=answerResolutionChoice(done,done.pendingResolutionChoice.labels.findIndex(l=>l.startsWith('Target Mountain')));
  expect(done.stack.at(-1).targetCardId).toBe('player_Mountain');done=answerResolutionChoice(resolve(done),0);
  expect(done.playerBattlefield.some(c=>c.name==='Mountain')).toBe(true);
 });
 it.each(['wrong controller','different original','unknown family','bad index','callback'])('capture refuses a corrupted copy continuation: %s',corruption=>{
  const s=setup('player');s.seats.player.kind='human';s.aiGraveyard=[card('Sol Ring','ai')];
  const next=answerResolutionChoice(resolve(enter(s,'ai',card('Sun Titan','ai'))),0),data=next.pendingResolutionChoice.payload;
  if(corruption==='wrong controller')data.controller='ai3';if(corruption==='different original')data.original={...data.original,instanceId:'absent'};
  if(corruption==='unknown family')data.item.card.copyInstruction.kind='unknown';if(corruption==='bad index')data.index=10;
  if(corruption==='callback')data.callback=()=>{};
  expect(canRestorePendingRequests(next)).toBe(false);
 });
 it.each([true,false])('a trigger removed for lack of original targets can choose a new copy target when available: %s',available=>{
  const s=setup('player');s.seats.player.kind='human';if(available)s.playerGraveyard=[card('Mountain','player')];
  let next=enter(s,'ai',card('Sun Titan','ai'));expect(next.stack).toHaveLength(1);expect(copies(next)).toHaveLength(1);
  expect(next.stack[0].card.copyInstruction.original.unannouncedTargetCount).toBe(1);
  next=answerResolutionChoice(resolve(next),0);
  if(available){
   expect(next.pendingResolutionChoice.labels).toEqual(['Target Mountain (PLAYER)']);
   expect(canRestorePendingRequests(next)).toBe(true);next=answerResolutionChoice(next,0);
   expect(next.stack[0].targetCardId).toBe('player_Mountain');next=answerResolutionChoice(resolve(next),0);
   expect(next.playerBattlefield.some(c=>c.name==='Mountain')).toBe(true);
  }
  expect(next.stack).toEqual([]);
 });
 it('a human orders all Aboleth triggers from one simultaneous entry batch',()=>{
  const s=setup('player');s.seats.player.kind='human';
  const next=applyMutations(s,[{type:'CREATE_TOKEN_BATCH',tokens:[tokenCopySpec(drawCard('ai'),{controller:'ai',amount:2})]}],'ai');
  expect(copies(next)).toHaveLength(2);expect(next.pendingResolutionChoice.resumeKey).toBe('triggerOrder');
  const ids=next.pendingResolutionChoice.payload.targetCardIds;expect(ids).toHaveLength(2);
  expect(ids.every(id=>next.stack.find(i=>i.instanceId===id).triggeredByAbility)).toBe(true);
 });
 it('copies Bogardan Hellkite’s chosen damage amounts while a human changes both targets',async()=>{
  const s=setup('player');s.seats.player.kind='human';s.seats.ai.kind='human';
  let next=enter(s,'ai',card('Bogardan Hellkite','ai'));
  next=chooseZoneTriggerTarget(next,['player','ai2']);next=chooseDamageDivision(next,[{targetId:'player',amount:3},{targetId:'ai2',amount:2}]);
  next=answerResolutionChoice(resolve(next),0);
  next=answerResolutionChoice(next,next.pendingResolutionChoice.labels.indexOf('Target AI3 (AI3)'));
  expect(next.pendingResolutionChoice.payload.index).toBe(1);expect(canRestorePendingRequests(next)).toBe(true);
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(next,{mode:'capture'}))));next=loaded.state;
  expect(next.pendingResolutionChoice.labels.includes('Target AI3 (AI3)')).toBe(false);
  next=answerResolutionChoice(next,next.pendingResolutionChoice.labels.indexOf('Target AI (AI)'));
  expect(next.stack.at(-1).damageAssignments).toEqual([{targetId:'ai3',amount:3},{targetId:'ai',amount:2}]);
  next=resolve(next);expect(next.ai3Life).toBe(37);expect(next.aiLife).toBe(38);expect(next.playerLife).toBe(40);
  next=resolve(next);expect(next.playerLife).toBe(37);expect(next.ai2Life).toBe(38);
 });
 it('retains Primaris Eliminator’s selected mode while choosing a different player',()=>{
  const s=setup('player');s.seats.player.kind='human';s.seats.ai.kind='human';
  s.ai3Battlefield=[card('Anger','ai3')];
  let next=enter(s,'ai',card('Primaris Eliminator','ai'));
  next=chooseZoneTriggerTarget(next,'mode_1');next=chooseZoneTriggerTarget(next,'player');
  next=answerResolutionChoice(resolve(next),0);
  expect(next.pendingResolutionChoice.labels).toContain('Target AI3 (AI3)');
  next=answerResolutionChoice(next,next.pendingResolutionChoice.labels.indexOf('Target AI3 (AI3)'));
  expect(next.stack.at(-1).chosenModes).toEqual([1]);next=resolve(next);
  expect(next.ai3Battlefield).toEqual([]);expect(next.playerBattlefield.some(c=>c.name===name)).toBe(true);
 });
});
