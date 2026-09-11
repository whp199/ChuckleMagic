import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats,creature} from './precon-helpers';
import {emitEvent} from '../events';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice} from '../resolutionChoices';
import {chooseZoneTriggerTarget,announcedTriggerSpec,zoneTargetCandidates} from '../zoneTargets';
import {compileAbilities,parseEffectAtoms,decisionServedTrigger} from '../abilities';
import {passPriority} from '../priority';
import {viewFor,fromView} from '../mirror';
import {loadScenario,toScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {stackCopy} from '../stackCopies';
import {copyTargetPatch} from '../copyTargets';

const name='Archon of Cruelty';
const archon=side=>({instanceId:'archon',name,owner:side,typeLine:'Creature — Archon',manaCost:'{6}{B}{B}',cmc:8,power:'6',toughness:'6',enteredAt:1,
 rulesText:'Flying\nWhenever this creature enters or attacks, target opponent sacrifices a creature or planeswalker of their choice, discards a card, and loses 3 life. You draw a card and gain 3 life.'});
const targetOf=side=>seats[(seats.indexOf(side)+1)%seats.length];
const setup=(side='ai2',human=true)=>{
 const s=podState(),target=targetOf(side);s.entryOrdinal=20;s.activePlayer=side;s.priorityPlayer=side;s.seats[target].kind=human?'human':'ai';
 s[side+'Battlefield']=[archon(side)];s[target+'Battlefield']=[creature('victim',{owner:target,enteredAt:2}),
  {instanceId:'walker',name:'Walker',owner:target,enteredAt:3,typeLine:'Planeswalker',loyalty:4,counters:{loyalty:4}}];
 s[target+'Hand']=[card('Sol Ring',target),card('Mountain',target)];s[side+'Library']=[card('Island',side),card('Forest',side)];
 return s;
};
const trigger=(s,event='etb')=>emitEvent(s,{type:event,controller:s.activePlayer,subject:s[s.activePlayer+'Battlefield'][0]}).state;
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const aim=s=>({...s,stack:s.stack.map(i=>({...i,targetCardId:targetOf(s.activePlayer)}))});
const restore=async s=>{expect(canRestorePendingRequests(s)).toBe(true);const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);return loaded.state;};
const finishChoices=s=>{while(s.pendingResolutionChoice?.resumeKey==='opponentSequence')s=answerResolutionChoice(s,[s.pendingResolutionChoice.cards[0].instanceId]);return s;};

describe('Archon of Cruelty targeted opponent sequence',()=>{
 it('compiles the entire ordered effect as one served sequence and refuses extra unknown instructions',()=>{
  const ability=compileAbilities(archon('player')).find(a=>a.kind==='triggered');expect(decisionServedTrigger(ability)).toBe(true);
  expect(ability.effects).toEqual([{kind:'opponentSequence',targeted:true,sacrificeType:'creature or planeswalker',discard:1,lifeLoss:3,draw:1,lifeGain:3,
   raw:ability.effectText}]);
  expect(parseEffectAtoms(ability.effectText+' Then choose a dessert.').some(e=>e.kind==='opponentSequence')).toBe(false);
 });
 it.each(seats)('%s resolves every instruction in order for its targeted human opponent only',side=>{
  const target=targetOf(side);let s=aim(trigger(setup(side)));expect(s.stack).toHaveLength(1);
  s=resolve(s);expect(s.pendingResolutionChoice).toMatchObject({who:target,controller:side,payload:{stage:'sacrifice'}});
  expect(s.pendingResolutionChoice.cards.map(c=>c.instanceId)).toEqual(['victim','walker']);expect(passPriority(s).action).toBe('NONE');
  for(const viewer of seats)expect(fromView(viewFor(s,viewer),viewer)).toEqual(s);
  s=answerResolutionChoice(s,['walker']);expect(s[target+'Battlefield'].map(c=>c.instanceId)).toEqual(['victim']);
  expect(s[target+'Hand']).toHaveLength(2);expect(s[target+'Life']).toBe(40);expect(s[side+'Hand']).toHaveLength(0);
  expect(s.pendingResolutionChoice.payload.stage).toBe('discard');s=answerResolutionChoice(s,[target+'_Mountain']);
  expect(s[target+'Hand'].map(c=>c.name)).toEqual(['Sol Ring']);expect(s[target+'Life']).toBe(37);
  expect(s[side+'Hand'].map(c=>c.name)).toEqual(['Island']);expect(s[side+'Life']).toBe(43);expect(s.stack).toEqual([]);
  for(const other of seats.filter(seat=>![side,target].includes(seat)))expect(s[other+'Life']).toBe(40);
 });
 it.each(seats)('%s Practice makes its own legal sacrifice and discard choices on attack',side=>{
  const target=targetOf(side);const s=resolve(aim(trigger(setup(side,false),'attack')));
  expect(s.pendingResolutionChoice).toBeFalsy();expect(s[target+'Battlefield']).toHaveLength(1);expect(s[target+'Hand']).toHaveLength(1);
  expect(s[target+'Life']).toBe(37);expect(s[side+'Hand']).toHaveLength(1);expect(s[side+'Life']).toBe(43);
 });
 it('announces an opponent before resolving, excludes the controller, and honors protection',()=>{
  let s=setup('player',false);s.seats.player.kind='human';s.playerProtection={ai2:{everything:true}};s=trigger(s);
  const item=s.stack[0];expect(s.pendingZoneTarget).toBeTruthy();expect(s.pendingResolutionChoice).toBeFalsy();
  expect(zoneTargetCandidates(s,announcedTriggerSpec(item),'player').map(c=>c.instanceId)).toEqual(['ai','ai3']);
  expect(chooseZoneTriggerTarget(s,'player')).toBe(s);s=chooseZoneTriggerTarget(s,'ai3');expect(s.stack[0].targetCardId).toBe('ai3');
 });
 it.each(['absent','self','protected','departed'])('an %s or illegal opponent stops the entire ability, including the draw',why=>{
  let s=aim(trigger(setup()));if(why==='absent')s.stack[0].targetCardId=null;if(why==='self')s.stack[0].targetCardId='ai2';
  if(why==='protected')s.playerProtection={ai3:{everything:true}};if(why==='departed')s.seats.ai3.eliminated=true;
  s=resolve(s);expect(s.ai2Hand).toEqual([]);expect(s.ai2Life).toBe(40);expect(s.ai3Life).toBe(40);expect(s.pendingResolutionChoice).toBeFalsy();
 });
 it.each(['noPermanent','noHand','neither'])('continues the other instructions when the target has %s',why=>{
  let s=setup('ai2',false);if(why!=='noHand')s.ai3Battlefield=[];if(why!=='noPermanent')s.ai3Hand=[];
  s=resolve(aim(trigger(s)));expect(s.ai3Life).toBe(37);expect(s.ai2Life).toBe(43);expect(s.ai2Hand).toHaveLength(1);
 });
 it.each(['sacrifice','discard'])('restores a saved opponent %s choice without repeating previous instructions',async stage=>{
  let s=resolve(aim(trigger(setup('ai3'))));if(stage==='discard')s=answerResolutionChoice(s,['victim']);s=await restore(s);
  s=finishChoices(s);expect(s.playerBattlefield).toHaveLength(1);expect(s.playerHand).toHaveLength(1);
  expect(s.playerLife).toBe(37);expect(s.ai3Life).toBe(43);expect(s.ai3Hand).toHaveLength(1);
 });
 it.each(['who','benefit','target'])('rejects a saved sequence with a mismatched %s',why=>{
  const s=resolve(aim(trigger(setup('ai3')))),r=s.pendingResolutionChoice;
  if(why==='who')r.who='ai';if(why==='benefit')r.payload.shape={...r.payload.shape,draw:20};if(why==='target')r.payload.item={...r.payload.item,targetCardId:'ai3'};
  expect(canRestorePendingRequests(s)).toBe(false);
 });
 it('source removal does not stop the sequence and a countered trigger does nothing',()=>{
  let s=aim(trigger(setup('ai2',false)));s=applyMutations(s,[{type:'MOVE_CARD',cardId:'archon',to:'exile'}],'player');s=resolve(s);
  expect(s.ai2Hand).toHaveLength(1);expect(s.ai3Life).toBe(37);
  s=aim(trigger(setup()));s.stack[0].countered=true;s=resolve(s);expect(s.ai2Hand).toEqual([]);expect(s.ai3Life).toBe(40);
 });
 it('copies can aim at a different opponent and apply their benefits independently',()=>{
  let s=aim(trigger(setup('ai2',false))),original=s.stack[0];s.stack.push(stackCopy(original,'ai2','copy',copyTargetPatch(original,['ai'],s)));
  s=resolve(resolve(s));expect(s.aiLife).toBe(37);expect(s.ai3Life).toBe(37);expect(s.ai2Life).toBe(46);expect(s.ai2Hand).toHaveLength(2);
 });
 it('a sacrificed discard observer is gone before discard; already-triggered death abilities wait',()=>{
  let s=setup('ai2');s.ai3Battlefield=[creature('observer',{owner:'ai3',enteredAt:2,
   rulesText:'Whenever you discard a card, you gain 2 life.\nWhen this creature dies, you gain 1 life.'})];
  s=resolve(aim(trigger(s)));s=answerResolutionChoice(s,['observer']);expect(s.ai3Life).toBe(40);
  expect(s.pendingResolutionChoice.payload.stage).toBe('discard');s=answerResolutionChoice(s,['ai3_Mountain']);
  expect(s.ai3Life).toBe(37);expect(s.stack).toHaveLength(1);s=resolve(s);expect(s.ai3Life).toBe(38);
 });
 it('lethal life loss removes the departing opponent’s pending triggers after the full sequence',()=>{
  let s=setup('ai2',false);s.ai3Life=3;s.ai3Battlefield=[creature('dies',{owner:'ai3',rulesText:'When this creature dies, you gain 1 life.'})];
  s=resolve(aim(trigger(s)));expect(s.seats.ai3.eliminated).toBeTruthy();expect(s.stack).toEqual([]);
  expect(s.ai2Life).toBe(43);expect(s.ai2Hand).toHaveLength(1);
 });
 it('a first-draw reveal pauses before life gain and resumes without repeating the opponent’s losses',async()=>{
  let s=setup('player',false);s.seats.player.kind='human';s.playerLibrary=[{instanceId:'miracle',name:'Reforge the Soul',owner:'player',typeLine:'Sorcery',manaCost:'{3}{R}{R}',cmc:5,rulesText:'Each player discards their hand, then draws seven cards.\nMiracle {1}{R}'}];
  s=trigger(s);s=chooseZoneTriggerTarget(s,'ai');s=resolve(s);expect(s.pendingResolutionChoice.resumeKey).toBe('firstDrawReveal');
  expect(s.aiLife).toBe(37);expect(s.playerLife).toBe(40);s=await restore(s);s=answerResolutionChoice(s,1);
  expect(s.playerLife).toBe(43);expect(s.aiLife).toBe(37);expect(s.playerHand).toHaveLength(1);
 });
 it('reanimating the Archon creates its targeted entry ability naturally',()=>{
  let s=setup('player',false);s.seats.player.kind='human';s.playerGraveyard=s.playerBattlefield;s.playerBattlefield=[];
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:'archon',to:'battlefield',controller:'player'}],'player');
  expect(s.stack).toHaveLength(1);expect(s.pendingZoneTarget).toBeTruthy();s=chooseZoneTriggerTarget(s,'ai');s=resolve(s);
  expect(s.aiLife).toBe(37);expect(s.playerHand).toHaveLength(1);
 });
 it('Kroxa’s paid reflexive trigger returns Archon, which announces and resolves its own ability',()=>{
  let s=setup('player',false);s.seats.player.kind='human';s.playerGraveyard=[archon('player'),
   ...Array.from({length:5},(_,i)=>card('Mountain','player',{instanceId:'cost'+i}))];
  s.playerBattlefield=[creature('kroxa',{owner:'player',name:'Kroxa and Kunoros',
   rulesText:'Whenever Kroxa and Kunoros enters or attacks, you may exile five cards from your graveyard. When you do, return target creature card from your graveyard to the battlefield.'})];
  s=resolve(trigger(s));s=answerResolutionChoice(s,Array.from({length:5},(_,i)=>'cost'+i));
  s=chooseZoneTriggerTarget(s,'archon');s=resolve(s);expect(s.playerBattlefield.map(c=>c.name)).toContain(name);
  expect(s.pendingZoneTarget.sourceCardName).toBe(name);expect(s.aiLife).toBe(40);
  s=chooseZoneTriggerTarget(s,'ai');s=resolve(s);expect(s.aiLife).toBe(37);expect(s.playerLife).toBe(43);expect(s.playerExile).toHaveLength(5);
 });
});
