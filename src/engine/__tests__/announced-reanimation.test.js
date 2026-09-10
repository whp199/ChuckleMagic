import {describe,it,expect} from 'vitest';
import {podState,seats,creature,preconCard as card} from './precon-helpers';
import {compileAbilities,decisionServedActivated,triggerTargetSpec} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {generateDummyActions} from '../../services/dummyAi';
import {viewFor,fromView,swapAction} from '../mirror';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {emitEvent} from '../events';
import {chooseZoneTriggerTarget,announcedTriggerSpec,zoneTargetCandidates,rememberGraveyardTarget} from '../zoneTargets';
import {answerResolutionChoice} from '../resolutionChoices';
import {stackCopy} from '../stackCopies';
import {copyTargetPatch} from '../copyTargets';
import {loadScenario,toScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';

const priest=side=>({instanceId:'priest',owner:side,name:'Priest of Fell Rites',typeLine:'Creature — Human Warlock',manaCost:'{W}{B}',cmc:2,power:'2',toughness:'2',enteredAt:1,
 rulesText:'{T}, Pay 3 life, Sacrifice this creature: Return target creature card from your graveyard to the battlefield. Activate only as a sorcery.\nUnearth {3}{W}{B}'});
const gix=side=>({instanceId:'gix',owner:side,name:'The Cruelty of Gix',typeLine:'Enchantment — Saga',cmc:5,counters:{lore:3},enteredAt:2,
 rulesText:'Read ahead\nI — Target opponent reveals their hand. You choose a creature or planeswalker card from it. That player discards that card.\nII — Search your library for a card, put that card into your hand, then shuffle. You lose 3 life.\nIII — Put target creature card from a graveyard onto the battlefield under your control.'});
const setup=(side='ai2')=>{const s=podState();s.activePlayer=side;s.priorityPlayer=side;s.entryOrdinal=10;s[side+'Battlefield']=[priest(side)];
 s[side+'Graveyard']=[creature('target',{owner:side,cmc:7}),card('Mountain',side)];return s;};
const action=s=>({type:'ACTIVATE_ABILITY',cardId:'priest',abilityId:compileAbilities(s[s.activePlayer+'Battlefield'][0]).find(a=>a.kind==='activated'&&!a.keyword).id,targetCardId:'target'});
const valid=(s,a=action(s))=>validateAiAction(viewFor(s,s.activePlayer),swapAction(a,s.activePlayer,'ai'));
const activate=(s,a=action(s))=>fromView(applyAiAction(viewFor(s,s.activePlayer),swapAction(a,s.activePlayer,'ai'),{}).state,s.activePlayer);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const move=(s,id,to)=>applyMutations(s,[{type:'MOVE_CARD',cardId:id,to}],s.activePlayer);
const restore=async s=>{expect(canRestorePendingRequests(s)).toBe(true);const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);return loaded.state;};
const chapter=(side='ai2',human=false,stage=3)=>{
 const s=podState();s.activePlayer=side;s.priorityPlayer=side;s.seats[side].kind=human?'human':'ai';s.entryOrdinal=10;s[side+'Battlefield']=[{...gix(side),counters:{lore:stage}}];
 for(const who of seats)s[who+'Graveyard']=[creature(who+'_target',{owner:who,cmc:5})];
 return emitEvent(s,{type:'sagaChapter',controller:side,subject:s[side+'Battlefield'][0]}).state;
};

describe('announced reanimation abilities',()=>{
 it.each(seats)('%s pays Priest’s tap, life and sacrifice after choosing a graveyard target',side=>{
  let s=setup(side);expect(valid(s).ok).toBe(true);const ability=compileAbilities(priest(side))[0];
  expect(decisionServedActivated(ability)).toBe(true);expect(triggerTargetSpec(ability)).toMatchObject({zone:'graveyard',ownSideOnly:true,graveyardIdentity:true});
  s=activate(s);expect(s[side+'Life']).toBe(37);expect(s[side+'Battlefield']).toEqual([]);expect(s[side+'Graveyard'].map(c=>c.instanceId)).toContain('priest');
  expect(s.stack).toHaveLength(1);expect(s.stack[0].targetGraveyardObjectId).toBe(s[side+'Graveyard'].find(c=>c.instanceId==='target').graveyardObjectId);
  s=resolve(s);expect(s[side+'Battlefield'].map(c=>c.instanceId)).toEqual(['target']);expect(s[side+'Graveyard'].map(c=>c.instanceId)).toContain('priest');
 });
 it.each(['none','self','opponent','noncreature'])('rejects the %s target before any cost is paid',kind=>{
  const s=setup();s.ai3Graveyard=[creature('opposing',{owner:'ai3'})];const a=action(s);
  a.targetCardId={none:null,self:'priest',opponent:'opposing',noncreature:'ai2_Mountain'}[kind];expect(valid(s,a).ok).toBe(false);
  const done=activate(s,a);expect(done.ai2Life).toBe(40);expect(done.ai2Battlefield).toHaveLength(1);expect(done.stack).toEqual([]);
 });
 it.each(['opponentTurn','combat','stack','sick','tapped','life'])('rejects Priest activation with %s',why=>{
  const s=setup();if(why==='opponentTurn')s.activePlayer='ai3';if(why==='combat')s.currentPhase='declareAttackers';
  if(why==='stack')s.stack=[{instanceId:'waiting',card:{name:'Waiting spell',typeLine:'Sorcery'},controller:'ai'}];
  if(why==='sick')s.ai2Battlefield[0].summoningSickness=true;if(why==='tapped')s.ai2Battlefield[0].tapped=true;if(why==='life')s.ai2Life=2;
  const a={type:'ACTIVATE_ABILITY',cardId:'priest',abilityId:compileAbilities(priest('ai2'))[0].id,targetCardId:'target'};
  expect(validateAiAction(viewFor(s,'ai2'),swapAction(a,'ai2','ai')).ok).toBe(false);
 });
 it('Practice proposes the activation with a legal target and no longer sends it to dynamic resolution',()=>{
  const s=setup(),v=viewFor(s,'ai2');const actions=generateDummyActions(v).actions;
  expect(actions.some(a=>a.type==='ACTIVATE_ABILITY'&&a.cardId==='priest'&&a.targetCardId==='target')).toBe(true);
 });
 it.each(['countered','exiled','newVisit'])('%s return does not refund Priest’s costs or reanimate the wrong object',why=>{
  let s=activate(setup());if(why==='countered')s.stack[0].countered=true;
  else{s=move(s,'target','exile');if(why==='newVisit')s=move(s,'target','graveyard');}
  s=resolve(s);expect(s.ai2Life).toBe(37);expect(s.ai2Battlefield).toEqual([]);expect(s.ai2Graveyard.map(c=>c.instanceId)).toContain('priest');
 });
 it('restores a paid activation with its graveyard identity intact',async()=>{
  let s=await restore(activate(setup()));s=resolve(s);expect(s.ai2Life).toBe(37);expect(s.ai2Battlefield.map(c=>c.instanceId)).toEqual(['target']);
 });
 it('copied return abilities choose a different graveyard card without paying again',()=>{
  let s=setup();s.ai2Graveyard.push(creature('other',{owner:'ai2'}));s=activate(s);const original=s.stack[0];
  s=rememberGraveyardTarget(s,'other','copy').state;s.stack.push(stackCopy(original,'ai2','copy',copyTargetPatch(original,['other'],s)));
  s=resolve(resolve(s));expect(s.ai2Battlefield.map(c=>c.instanceId)).toEqual(['other','target']);expect(s.ai2Life).toBe(37);
 });
 it.each(seats)('%s Gix chapter III announces a target from any graveyard before its Saga is sacrificed',side=>{
  let s=chapter(side);expect(s.stack).toHaveLength(1);expect(s.stack[0].card.ability.stage).toEqual({kind:'chapter',n:3});
  expect(s[side+'Battlefield']).toHaveLength(1);expect(s.stack[0].targetGraveyardObjectId).toBeTruthy();
  const target=s.stack[0].targetCardId,owner=seats.find(who=>s[who+'Graveyard'].some(c=>c.instanceId===target));s=resolve(s);
  expect(s[side+'Battlefield'].find(c=>c.instanceId===target).owner).toBe(owner);expect(s[side+'Graveyard'].some(c=>c.instanceId==='gix')).toBe(true);
  s=move(s,target,'graveyard');expect(s[owner+'Graveyard'].some(c=>c.instanceId===target)).toBe(true);
 });
 it('a human can target the third opponent’s graveyard, restore, and respond before the return',async()=>{
  let s=chapter('player',true);expect(zoneTargetCandidates(s,announcedTriggerSpec(s.stack[0]),'player')).toHaveLength(4);
  s=await restore(s);s=chooseZoneTriggerTarget(s,'ai3_target');s=await restore(s);expect(s.playerBattlefield.map(c=>c.name)).toEqual(['The Cruelty of Gix']);
  s=resolve(s);expect(s.playerBattlefield[0]).toMatchObject({instanceId:'ai3_target',owner:'ai3'});
 });
 it('a graveyard target leaving and returning cannot satisfy a captured Gix chapter',async()=>{
  let s=chooseZoneTriggerTarget(chapter('player',true),'ai3_target');s=await restore(s);s=move(s,'ai3_target','exile');s=move(s,'ai3_target','graveyard');s=resolve(s);
  expect(s.playerBattlefield).toEqual([]);expect(s.ai3Graveyard.some(c=>c.instanceId==='ai3_target')).toBe(true);
 });
});

describe('Gix chapter I reveals an opponent’s hand and chooses a discard',()=>{
 const withHand=s=>{s.ai3Hand=[card('Anger','ai3'),card('Daretti, Scrap Savant','ai3'),card('Mountain','ai3')];return s;};
 const begin=()=>chooseZoneTriggerTarget(withHand(chapter('player',true,1)),'ai3');
 it.each(seats)('%s controls the mandatory choice from its targeted opponent’s revealed hand',side=>{
  const target=seats.find(who=>who!==side);let s=chapter(side,true,1);
  s[target+'Hand']=[card('Anger',target),card('Daretti, Scrap Savant',target),card('Mountain',target)];
  s=chooseZoneTriggerTarget(s,target);expect(s[target+'Hand']).toHaveLength(3);s=resolve(s);
  expect(s.pendingResolutionChoice).toMatchObject({who:side,controller:side,min:1,max:1});
  expect(s.pendingResolutionChoice.cards.map(c=>c.name)).toEqual(['Anger','Daretti, Scrap Savant']);
  expect(s.logHistory.some(l=>l.startsWith('[Reveal]')&&l.includes('Mountain'))).toBe(true);
  for(const viewer of seats)expect(fromView(viewFor(s,viewer),viewer)).toEqual(s);
  expect(answerResolutionChoice(s,[])).toBe(s);expect(answerResolutionChoice(s,[target+'_Mountain'])).toBe(s);
  s=answerResolutionChoice(s,[target+'_Daretti, Scrap Savant']);expect(s[target+'Hand'].map(c=>c.name)).toEqual(['Anger','Mountain']);
  expect(s[target+'Graveyard'].some(c=>c.name==='Daretti, Scrap Savant')).toBe(true);
 });
 it('restores the revealed-hand choice without revealing again or discarding twice',async()=>{
  let s=await restore(resolve(begin()));const before=s.logHistory.filter(l=>l.startsWith('[Reveal]')).length;
  s=answerResolutionChoice(s,['ai3_Anger']);expect(s.ai3Hand).toHaveLength(2);expect(s.logHistory.filter(l=>l.startsWith('[Reveal]'))).toHaveLength(before);
  expect(answerResolutionChoice(s,['ai3_Anger'])).toBe(s);
 });
 it.each(['empty','lands'])('reveals %s and finishes without an impossible discard choice',kind=>{
  let s=begin();s.ai3Hand=kind==='empty'?[]:[card('Mountain','ai3')];s=resolve(s);
  expect(s.pendingResolutionChoice).toBeFalsy();expect(s.ai3Hand).toHaveLength(kind==='empty'?0:1);expect(s.stack).toEqual([]);
 });
 it('an illegal opposing player prevents revealing any cards',()=>{
  let s=begin();s.playerProtection={ai3:{everything:true}};s=resolve(s);
  expect(s.ai3Hand).toHaveLength(3);expect(s.logHistory.some(l=>l.startsWith('[Reveal]'))).toBe(false);
 });
 it('the source may leave before resolution and the selected card is still discarded',()=>{
  let s=move(begin(),'gix','exile');s=answerResolutionChoice(resolve(s),['ai3_Anger']);expect(s.ai3Hand).toHaveLength(2);expect(s.playerBattlefield).toEqual([]);
 });
 it('Practice chooses a legal creature or planeswalker and never a land',()=>{
  let s=chapter('ai2',false,1);const target=s.stack[0].targetCardId;s[target+'Hand']=[card('Mountain',target),card('Anger',target)];
  s=resolve(s);expect(s[target+'Hand'].map(c=>c.name)).toEqual(['Mountain']);expect(s.pendingResolutionChoice).toBeFalsy();
 });
 it('discard events happen through the common mutation path after the choice',()=>{
  let s=begin();s.ai3Battlefield=[creature('observer',{owner:'ai3',rulesText:'Whenever you discard a card, you gain 2 life.'})];
  s=answerResolutionChoice(resolve(s),['ai3_Anger']);expect(s.ai3Life).toBe(40);expect(s.stack).toHaveLength(1);s=resolve(s);expect(s.ai3Life).toBe(42);
 });
 it('a stale saved candidate pool is rejected',()=>{
  const s=resolve(begin());s.ai3Hand=s.ai3Hand.filter(c=>c.name!=='Anger');expect(canRestorePendingRequests(s)).toBe(false);
 });
});
