import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats,creature} from './precon-helpers';
import {emitEvent} from '../events';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice} from '../resolutionChoices';
import {chooseZoneTriggerTarget,announcedTriggerSpec,zoneTargetCandidates} from '../zoneTargets';
import {passPriority} from '../priority';
import {viewFor,fromView} from '../mirror';
import {loadScenario,toScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {stackCopy} from '../stackCopies';
import {copyTargetSlots} from '../copyTargets';
import {resolveCopyInstruction} from '../copyTriggerResolution';

const name='Kroxa and Kunoros';
const kroxa=side=>({instanceId:'kroxa',name,owner:side,typeLine:'Legendary Creature — Elder Giant Dog',
 manaCost:'{3}{R}{W}{B}',cmc:6,power:'6',toughness:'6',enteredAt:1,
 rulesText:'Vigilance, menace, lifelink\nWhenever Kroxa and Kunoros enters or attacks, you may exile five cards from your graveyard. When you do, return target creature card from your graveyard to the battlefield.'});
const setup=(side='player',human=true)=>{
 const s=podState();s.activePlayer=side;s.priorityPlayer=side;s.entryOrdinal=10;s.seats[side].kind=human?'human':'ai';
 s[side+'Battlefield']=[kroxa(side)];
 s[side+'Graveyard']=[...Array.from({length:5},(_,i)=>card('Mountain',side,{instanceId:'cost'+i})),
  creature('target',{owner:side,cmc:8}),creature('other',{owner:side,cmc:3})];
 return s;
};
const trigger=(s,event='etb')=>emitEvent(s,{type:event,controller:s.activePlayer,subject:s[s.activePlayer+'Battlefield'][0]}).state;
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const payment=Array.from({length:5},(_,i)=>'cost'+i);
const pay=s=>answerResolutionChoice(s,payment);
const move=(s,id,to)=>applyMutations(s,[{type:'MOVE_CARD',cardId:id,to}],s.activePlayer);
const restore=async s=>{expect(canRestorePendingRequests(s)).toBe(true);const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);return loaded.state;};

describe('Kroxa and Kunoros reflexive graveyard trigger',()=>{
 it.each(seats)('%s announces no target on entry, pays five, then targets before opponents respond',side=>{
  let s=trigger(setup(side));expect(s.stack).toHaveLength(1);expect(announcedTriggerSpec(s.stack[0])).toBeFalsy();
  expect(s.pendingZoneTarget).toBeFalsy();expect(s.pendingResolutionChoice).toBeFalsy();
  s=resolve(s);expect(s.pendingResolutionChoice).toMatchObject({resumeKey:'graveyardExileGate',who:side,exactOrNone:true,min:0,max:5});
  expect(passPriority(s).action).toBe('NONE');for(const viewer of seats)expect(fromView(viewFor(s,viewer),viewer)).toEqual(s);
  s=pay(s);expect(s[side+'Exile']).toHaveLength(5);expect(s[side+'Battlefield']).toHaveLength(1);
  expect(s.stack).toHaveLength(1);expect(s.stack[0].triggerContext.eventType).toBe('reflexive');
  expect(s.pendingZoneTarget.controller).toBe(side);expect(passPriority(s).action).toBe('NONE');
  s=chooseZoneTriggerTarget(s,'target');expect(s.stack[0].targetGraveyardObjectId).toBeTruthy();
  expect(s.pendingZoneTarget).toBeNull();expect(passPriority(s).action).toBe('HAND_OVER');
  expect(passPriority(s).state.priorityPlayer).not.toBe(side);
  s=resolve(s);expect(s[side+'Battlefield'].map(c=>c.instanceId)).toEqual(['kroxa','target']);
  expect(s[side+'Graveyard'].map(c=>c.instanceId)).toEqual(['other']);expect(s.stack).toEqual([]);
 });
 it.each(seats)('%s Practice pays on attack and waits on a separate targeted trigger',side=>{
  let s=resolve(trigger(setup(side,false),'attack'));expect(s[side+'Exile']).toHaveLength(5);
  expect(s[side+'Battlefield']).toHaveLength(1);expect(s.stack[0]).toMatchObject({targetCardId:'target',triggerContext:{eventType:'reflexive'}});
  expect(s.stack[0].targetGraveyardObjectId).toBeTruthy();s=resolve(s);expect(s[side+'Battlefield']).toHaveLength(2);
 });
 it('rejects one through four, duplicate, oversized and foreign payments without leaving the choice',()=>{
  const s=resolve(trigger(setup()));
  for(const ids of [payment.slice(0,1),payment.slice(0,2),payment.slice(0,3),payment.slice(0,4),[...payment,'other'],
   ['cost0','cost0','cost1','cost2','cost3'],['cost0','cost1','cost2','cost3','foreign']])expect(answerResolutionChoice(s,ids)).toBe(s);
  const declined=answerResolutionChoice(s,[]);expect(declined.stack).toEqual([]);expect(declined.playerExile).toEqual([]);
  expect(declined.playerGraveyard).toHaveLength(7);expect(answerResolutionChoice(declined,payment)).toBe(declined);
 });
 it('offers no payment below five cards, while humans may pay all five with no target left',()=>{
  let s=setup();s.playerGraveyard=s.playerGraveyard.slice(0,4);s=resolve(trigger(s));
  expect(s.pendingResolutionChoice).toBeFalsy();expect(s.stack).toEqual([]);expect(s.playerExile).toEqual([]);
  s=setup();s.playerGraveyard=s.playerGraveyard.slice(0,5);s=pay(resolve(trigger(s)));
  expect(s.playerExile).toHaveLength(5);expect(s.playerGraveyard).toEqual([]);expect(s.stack).toEqual([]);expect(s.pendingZoneTarget).toBeFalsy();
 });
 it('Practice declines if paying would leave no creature to return',()=>{
  let s=setup('ai3',false);s.ai3Graveyard=s.ai3Graveyard.slice(2);s=resolve(trigger(s));
  expect(s.ai3Exile).toEqual([]);expect(s.stack).toEqual([]);
 });
 it.each(['payment','target','announced'])('capture restores the %s stage without repeating exile',async stage=>{
  let s=resolve(trigger(setup()));if(stage!=='payment')s=pay(s);if(stage==='announced')s=chooseZoneTriggerTarget(s,'target');
  s=await restore(s);if(stage==='payment')s=pay(s);if(stage!=='announced')s=chooseZoneTriggerTarget(s,'target');
  s=resolve(s);expect(s.playerExile).toHaveLength(5);expect(s.playerBattlefield.map(c=>c.instanceId)).toContain('target');
 });
 it.each(['count','optional','cards','controller','item'])('rejects malformed saved payment %s',why=>{
  const s=resolve(trigger(setup())),r=s.pendingResolutionChoice;
  if(why==='count')r.max=4;if(why==='optional')r.exactOrNone=false;if(why==='cards')r.cards=r.cards.slice(1);
  if(why==='controller')r.controller='ai3';if(why==='item')r.payload.itemId='missing';expect(canRestorePendingRequests(s)).toBe(false);
 });
 it.each(['beforePayment','beforeReturn'])('source removal %s does not stop the trigger',when=>{
  let s=trigger(setup());if(when==='beforePayment')s=move(s,'kroxa','exile');s=pay(resolve(s));
  s=chooseZoneTriggerTarget(s,'target');if(when==='beforeReturn')s=move(s,'kroxa','exile');s=resolve(s);
  expect(s.playerBattlefield.map(c=>c.instanceId)).toEqual(['target']);expect(s.playerExile).toHaveLength(6);
 });
 it('can exile its own source after it dies and return another creature',()=>{
  let s=move(trigger(setup()),'kroxa','graveyard');s=resolve(s);
  s=answerResolutionChoice(s,['kroxa',...payment.slice(0,4)]);s=chooseZoneTriggerTarget(s,'target');s=resolve(s);
  expect(s.playerExile.map(c=>c.instanceId)).toContain('kroxa');expect(s.playerBattlefield.map(c=>c.instanceId)).toEqual(['target']);
 });
 it.each(['original','reflexive'])('countering the %s never offers or refunds its payment',stage=>{
  let s=trigger(setup());if(stage==='reflexive')s=chooseZoneTriggerTarget(pay(resolve(s)),'target');
  s={...s,stack:s.stack.map(i=>({...i,countered:true}))};s=resolve(s);
  expect(s.stack).toEqual([]);expect(s.playerBattlefield).toHaveLength(1);expect(s.playerExile).toHaveLength(stage==='original'?0:5);
 });
 it.each(['exile','newVisit'])('a target moved to %s is illegal even if the same physical card returns',kind=>{
  let s=chooseZoneTriggerTarget(pay(resolve(trigger(setup()))),'target');s=move(s,'target','exile');
  if(kind==='newVisit')s=move(s,'target','graveyard');s=resolve(s);
  expect(s.playerBattlefield.map(c=>c.instanceId)).toEqual(['kroxa']);expect(s.logHistory.some(l=>/Fizzle/.test(l))).toBe(true);
 });
 it('targets only a remaining creature in the controller’s graveyard',()=>{
  let s=setup();s.ai3Graveyard=[creature('opposing',{owner:'ai3'})];s=pay(resolve(trigger(s)));
  expect(chooseZoneTriggerTarget(s,'cost0')).toBe(s);expect(chooseZoneTriggerTarget(s,'opposing')).toBe(s);
  expect(zoneTargetCandidates(s,announcedTriggerSpec(s.stack[0]),'player').map(c=>c.instanceId)).toEqual(['target','other']);
 });
 it('copies of the original make independent payment decisions',()=>{
  let s=trigger(setup());s.stack.push(stackCopy(s.stack[0],'player','originalCopy'));
  s=answerResolutionChoice(resolve(s),[]);expect(s.stack).toHaveLength(1);s=chooseZoneTriggerTarget(pay(resolve(s)),'target');s=resolve(s);
  expect(s.playerExile).toHaveLength(5);expect(s.playerBattlefield).toHaveLength(2);
 });
 it('copies of the reflexive ability can retarget without exiling another five cards',()=>{
  let s=chooseZoneTriggerTarget(pay(resolve(trigger(setup()))),'target'),original=s.stack[0];
  expect(copyTargetSlots(original)[0].spec.zone).toBe('graveyard');
  const copier={instanceId:'copier',controller:'player',card:{name:'Copy ability',isAbility:true,copyInstruction:{kind:'activated',original}}};
  s.stack.push(copier);s=resolveCopyInstruction(s,copier).state;s=answerResolutionChoice(s,0);
  s=answerResolutionChoice(s,s.pendingResolutionChoice.labels.findIndex(l=>l.startsWith('Target other')));s=resolve(resolve(s));
  expect(s.playerBattlefield.map(c=>c.instanceId)).toEqual(['kroxa','other','target']);expect(s.playerExile).toHaveLength(5);
 });
 it.each(['Panharmonicon','Roaming Throne','Panharmonicon (legacy)'])('%s doubles the original trigger only',doubler=>{
  let s=setup('ai2',false);s.ai2Battlefield.push(doubler.startsWith('Panharmonicon')?{instanceId:'panharmonicon',name:doubler,owner:'ai2',typeLine:'Artifact',rulesText:`If an artifact or creature entering${doubler.includes('legacy')?' the battlefield':''} causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time.`}:
   creature('throne',{name:doubler,owner:'ai2',chosenType:'Giant',rulesText:'If a triggered ability of another creature you control of the chosen type triggers, it triggers an additional time.'}));
  s=trigger(s);expect(s.stack).toHaveLength(2);s=resolve(s);
  expect(s.stack.filter(i=>i.triggerContext.eventType==='reflexive')).toHaveLength(1);
  s=resolve(resolve(s));expect(s.stack).toEqual([]);expect(s.ai2Exile).toHaveLength(5);
 });
 it('Laelia gets one exile trigger, ordered with the reflexive return after the full payment',()=>{
  let s=setup();s.playerBattlefield.push(card('Laelia, the Blade Reforged','player',{enteredAt:2}));
  s=pay(resolve(trigger(s)));expect(s.playerExile).toHaveLength(5);expect(s.stack).toHaveLength(2);
  expect(s.pendingResolutionChoice.resumeKey).toBe('triggerOrder');expect(s.pendingZoneTarget).toBeFalsy();
  expect(s.stack.filter(i=>i.triggerContext.eventType==='cardsExiled')).toHaveLength(1);
  const reflexive=s.stack.find(i=>i.triggerContext.eventType==='reflexive');s=answerResolutionChoice(s,[reflexive.instanceId]);
  s=chooseZoneTriggerTarget(s,'target');s=resolve(resolve(s));
  expect(s.playerBattlefield.find(c=>c.name==='Laelia, the Blade Reforged').counters['+1/+1']).toBe(1);
 });
});
