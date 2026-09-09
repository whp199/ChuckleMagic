import {describe,it,expect,vi,afterEach} from 'vitest';
import {preconCard as card,podState,seats,creature} from './precon-helpers';
import {compileAbilities,compiledSpellEffects,decisionServedTrigger,toMutations} from '../abilities';
import {resolveScriptedItem} from '../resolution';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {answerResolutionChoice} from '../resolutionChoices';
import {applyMutations} from '../mutations';
import {stripUntilEndOfTurn} from '../temporary';
import {canCastNow} from '../../services/rules';
import {requiredBlockPlan,blockPlanProblem,applyBlockPlan} from '../blockRequirements';
import {blockChooserFor} from '../blockingControl';
import {beginChosenBlocks} from '../blockChoices';
import {turnOrdinal} from '../phases';
import {blockWindowOf} from '../../services/tableSeats';
import * as gameEngine from '../../services/gameEngine';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {captureState,loadStateCapture} from '../../services/stateCapture';
import {generateDummyActions} from '../../services/dummyAi';
import {eliminateSeat} from '../elimination';

afterEach(()=>vi.restoreAllMocks());
const name="Berserker's Frenzy";
const setup=(side='ai2')=>{const s=podState();s.activePlayer=side;s.priorityPlayer=side;s[side+'Hand']=[card(name,side)];s[side+'ManaPool']={C:2,R:1};return s;};
const cast=(s,side=s.activePlayer)=>fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:s[side+'Hand'][0].instanceId},side,'ai')).state,side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const roll=(values=[1,14])=>vi.spyOn(gameEngine,'rollDice').mockReturnValue(values);
const combat=()=>{const s=setup('player');s.currentPhase='declareBlockers';s.playerHand=[];s.playerBattlefield=[creature('a',{owner:'player',attacking:true,attackingPlayer:'ai'})];s.aiBattlefield=[creature('b',{owner:'ai',mustBlockThisTurn:1})];return s;};
const control=(s,controller='player')=>({...s,blockChooser:{controller,untilTurn:turnOrdinal(s),sourceName:name}});
const answer=(s,a)=>answerResolutionChoice(s,a);

describe('Berserker’s Frenzy casting and resolution',()=>{
 it('classifies timing separately and serves all three effect clauses through one complete spell',()=>{
  const c=card(name),a=compileAbilities(c);expect(a).toHaveLength(4);expect(a[0].kind).toBe('property');
  expect(a.slice(1).every(decisionServedTrigger)).toBe(true);expect(compiledSpellEffects(c)).toHaveLength(3);
  expect(toMutations(a[1],{state:setup(),controller:'ai2',sourceCard:c})).toEqual([]);
 });
 it.each(['upkeep','draw','main1','beginCombat','declareAttackers'])('allows casting during %s',phase=>{
  const s=setup();s.currentPhase=phase;expect(canCastNow(s.ai2Hand[0],s,'ai2').ok).toBe(true);
 });
 it.each(['declareBlockers','combatDamage','endCombat','main2','end','cleanup'])('refuses %s before mana or cards change',phase=>{
  const s=setup();s.currentPhase=phase;expect(canCastNow(s.ai2Hand[0],s,'ai2').ok).toBe(false);
  const next=cast(s);expect(next.ai2Hand).toHaveLength(1);expect(next.stack).toEqual([]);expect(next.ai2ManaPool).toEqual(s.ai2ManaPool);
 });
 it.each(seats)('%s casts, ignores the low result, and creates a requirement without targeting',side=>{
  const spy=roll();let s=setup(side);const opponent=seats.find(p=>p!==side);s[opponent+'Battlefield']=[creature('shroud',{owner:opponent,rulesText:'Shroud'})];
  s=cast(s);expect(s.stack).toHaveLength(1);expect(s[side+'ManaPool'].R).toBe(0);s=resolve(s);
  expect(spy).toHaveBeenCalledWith(2,20);expect(s[opponent+'Battlefield'][0].mustBlockThisTurn).toBe(1);expect(s[side+'Graveyard'][0].name).toBe(name);
 });
 it.each([1,14,15,20])('uses kept result %s, including the exact low/high boundary',result=>{
  roll([result,result]);const s=resolve(cast(setup()));expect(!!s.blockChooser).toBe(result>=15);
 });
 it('Barbarian Class adds one die and only the highest retained result matters',()=>{
  const spy=roll([4,17,12]);let s=setup();s.ai2Battlefield=[card('Barbarian Class','ai2'),card('Vrondiss, Rage of Ancients','ai2')];
  s=resolve(cast(s));expect(spy).toHaveBeenCalledWith(3,20);expect(s.blockChooser.controller).toBe('ai2');
  expect(s.stack.filter(i=>i.card.originalCard?.name==='Vrondiss, Rage of Ancients')).toHaveLength(1);
  expect(s.logHistory.some(line=>line.includes('keeping 17'))).toBe(true);
 });
 it('a countered spell never rolls or grants any combat effect',()=>{
  const spy=roll();let s=cast(setup());s={...s,stack:s.stack.map(i=>({...i,countered:true}))};s=resolve(s);
  expect(spy).not.toHaveBeenCalled();expect(s.blockChooser).toBeUndefined();
 });
 it('low-roll human choices happen after rolling and may select none',()=>{
  const spy=roll();let s=setup('player');s.seats.player.kind='human';s.aiBattlefield=[creature('b',{owner:'ai'})];s=resolve(cast(s));
  expect(s.pendingResolutionChoice.resumeKey).toBe('frenzyRequired');expect(s.stack[0].frenzyRoll.result).toBe(14);
  s=answer(s,[]);expect(s.aiBattlefield[0].mustBlockThisTurn).toBeUndefined();expect(s.playerGraveyard).toHaveLength(1);expect(spy).toHaveBeenCalledTimes(1);
 });
 it('requirements follow control changes but end on a new battlefield visit or cleanup',()=>{
  let s=combat();const b=s.aiBattlefield[0];s={...s,aiBattlefield:[],ai3Battlefield:[b]};expect(s.ai3Battlefield[0].mustBlockThisTurn).toBe(1);
  expect(stripUntilEndOfTurn(b).mustBlockThisTurn).toBeUndefined();s=applyMutations(s,[{type:'MOVE_CARD',cardId:b.instanceId,to:'hand'},{type:'MOVE_CARD',cardId:b.instanceId,to:'battlefield',controller:'ai'}],'ai');
  expect(s.aiBattlefield[0].mustBlockThisTurn).toBeUndefined();
 });
 it('an exile-on-resolve permission still exiles the finished spell',()=>{
  roll([20,1]);let s=cast(setup());s={...s,stack:s.stack.map(i=>({...i,exileOnResolve:true}))};s=resolve(s);
  expect(s.ai2Graveyard).toEqual([]);expect(s.ai2Exile[0].name).toBe(name);
 });
 it('an exact capture preserves the low result and its human selection without rerolling',()=>{
  const spy=roll([14,2]);let s=setup('player');s.seats.player.kind='human';s.aiBattlefield=[creature('b',{owner:'ai'})];s=resolve(cast(s));
  expect(canRestorePendingRequests(s)).toBe(true);s=loadStateCapture(captureState(s)).state;s=answer(s,['b']);
  expect(s.aiBattlefield[0].mustBlockThisTurn).toBe(1);expect(spy).toHaveBeenCalledTimes(1);
 });
 it('rejects a corrupted saved low-roll result or a mismatched chooser',()=>{
  roll();let s=setup('player');s.seats.player.kind='human';s.aiBattlefield=[creature('b',{owner:'ai'})];s=resolve(cast(s));
  const broken=structuredClone(s);broken.stack[0].frenzyRoll.result=99;expect(canRestorePendingRequests(broken)).toBe(false);
  expect(canRestorePendingRequests({...s,pendingResolutionChoice:{...s.pendingResolutionChoice,who:'ai'}})).toBe(false);
 });
 it('Practice does not propose the spell in the postcombat main phase',()=>{
  const s=setup('ai');s.currentPhase='main2';expect(generateDummyActions(s).actions.some(a=>a.type==='CAST_SPELL')).toBe(false);
 });
});

describe('blocking requirements and another player’s choices',()=>{
 it('refuses an optional no-block declaration when a chosen creature can block',()=>{
  const s=combat();expect(requiredBlockPlan(s,'ai').score).toBe(1);expect(blockPlanProblem(s,'ai',[])).toContain('required');
  expect(blockPlanProblem(s,'ai',[{blockerId:'b',attackerId:'a'}])).toBeNull();
 });
 it.each(['tapped','phased','not creature','flying attacker','cannot block'])('does not force an impossible block: %s',kind=>{
  const s=combat();if(kind==='tapped')s.aiBattlefield[0].tapped=true;if(kind==='phased')s.aiBattlefield[0].phasedOut=true;
  if(kind==='not creature')s.aiBattlefield[0].typeLine='Artifact';if(kind==='flying attacker')s.playerBattlefield[0].rulesText='Flying';
  if(kind==='cannot block')s.aiBattlefield[0].rulesText="This creature can't block.";
  expect(requiredBlockPlan(s,'ai').score).toBe(0);expect(blockPlanProblem(s,'ai',[])).toBeNull();
 });
 it('a lone forced blocker cannot block menace, but must do so when another creature can join',()=>{
  let s=combat();s.playerBattlefield[0].rulesText='Menace';expect(requiredBlockPlan(s,'ai').score).toBe(0);
  s={...s,aiBattlefield:[...s.aiBattlefield,creature('helper',{owner:'ai'})]};const plan=requiredBlockPlan(s,'ai');
  expect(plan.score).toBe(1);expect(plan.assignments).toHaveLength(2);expect(blockPlanProblem(s,'ai',plan.assignments)).toBeNull();
 });
 it('maximizes requirements across menace and asymmetric flying restrictions',()=>{
  const s=combat();s.playerBattlefield=[...s.playerBattlefield,{...creature('fly',{owner:'player',attacking:true,attackingPlayer:'ai'}),rulesText:'Flying\nMenace'}];
  s.aiBattlefield=[creature('ground',{owner:'ai',mustBlockThisTurn:2}),creature('fly1',{owner:'ai',rulesText:'Flying',mustBlockThisTurn:1}),creature('fly2',{owner:'ai',rulesText:'Flying',mustBlockThisTurn:1})];
  const result=requiredBlockPlan(s,'ai');expect(result.score).toBe(4);expect(blockPlanProblem(s,'ai',result.assignments)).toBeNull();
 });
 it('never lets another defender’s creature block this player’s attackers',()=>{
  const s=combat();s.ai3Battlefield=[creature('foreign',{owner:'ai3'})];expect(blockPlanProblem(s,'ai',[{blockerId:'foreign',attackerId:'a'}])).toBeTruthy();
 });
 it('the latest high result chooses blockers for every attacked seat, including creatures that arrive later',()=>{
  let s=control(combat(),'ai3');s=control(s,'player');expect(blockChooserFor(s,'ai')).toBe('player');expect(blockChooserFor(s,'ai2')).toBe('player');
  s={...s,turnNumber:s.turnNumber+1};expect(blockChooserFor(s,'ai')).toBe('ai');
 });
 it('the next surviving player takes a departed chooser’s rule choice',()=>{
  const s=control(combat(),'ai2');s.seats.ai2.eliminated=true;expect(blockChooserFor(s,'ai')).toBe('ai3');
 });
 it('the replacement chooser can clear a draft and must meet all requirements before confirming',()=>{
  let s=control(combat());s.seats.player.kind='human';s=beginChosenBlocks(s,'ai');expect(s.pendingResolutionChoice.controller).toBe('player');
  s=answer(s,2);expect(s.blocksDeclared).toBeFalsy();expect(s.pendingResolutionChoice.prompt).toContain('required');
  s=answer(s,0);s=answer(s,['b']);s=answer(s,['a']);expect(s.pendingResolutionChoice.payload.plan).toHaveLength(1);
  s=answer(s,1);expect(s.pendingResolutionChoice.payload.plan).toEqual([]);
  s=answer(s,0);s=answer(s,['b']);s=answer(s,['a']);s=answer(s,2);
  expect(s.blocksDeclaredBy.ai).toBe(true);expect(s.aiBattlefield[0].blocking).toBe('a');expect(s.playerBattlefield[0].blockedBy).toEqual(['b']);
 });
 it('Practice choosing for an opponent may choose no blockers, but cannot evade requirements',()=>{
  let s=control(combat(),'ai2');s.aiBattlefield[0].mustBlockThisTurn=0;s=beginChosenBlocks(s,'ai');expect(s.playerBattlefield[0].blockedBy).toEqual([]);
  s=beginChosenBlocks(control(combat(),'ai2'),'ai');expect(s.playerBattlefield[0].blockedBy).toEqual(['b']);
 });
 it('multiple defending players still declare in APNAP order',()=>{
  let s=control(combat(),'ai3');s.playerBattlefield.push(creature('second',{owner:'player',attacking:true,attackingPlayer:'ai2'}));
  expect(blockWindowOf(s).pendingSeat).toBe('ai');s=beginChosenBlocks(s,'ai2');expect(s.blocksDeclaredBy).toBeUndefined();
  s=beginChosenBlocks(s,'ai');expect(blockWindowOf(s).pendingSeat).toBe('ai2');s=beginChosenBlocks(s,'ai2');expect(s.blocksDeclared).toBe(true);
 });
 it('committing another defender preserves the earlier defender’s block',()=>{
  let s=combat();s.playerBattlefield.push(creature('second',{owner:'player',attacking:true,attackingPlayer:'ai2'}));s.ai2Battlefield=[creature('second-blocker',{owner:'ai2'})];
  s=applyBlockPlan(s,'ai',[{blockerId:'b',attackerId:'a'}]);s=applyBlockPlan(s,'ai2',[{blockerId:'second-blocker',attackerId:'second'}]);
  expect(s.playerBattlefield.map(c=>c.blockedBy)).toEqual([['b'],['second-blocker']]);
 });
 it.each(['actions','blocker','attacker'])('captures and restores the high-roll chooser’s %s stage',stage=>{
  let s=control(combat());s.seats.player.kind='human';s=beginChosenBlocks(s,'ai');
  if(stage!=='actions')s=answer(s,0);if(stage==='attacker')s=answer(s,['b']);
  expect(canRestorePendingRequests(s)).toBe(true);s=loadStateCapture(captureState(s)).state;
  if(stage==='actions')s=answer(s,0);if(stage!=='attacker')s=answer(s,['b']);s=answer(s,['a']);s=answer(s,2);
  expect(s.blocksDeclared).toBe(true);expect(s.aiBattlefield[0].blocking).toBe('a');
 });
 it('rejects a saved high-roll draft assigning another defender’s creature',()=>{
  let s=control(combat());s.seats.player.kind='human';s=beginChosenBlocks(s,'ai');
  s.pendingResolutionChoice.payload.plan=[{blockerId:'foreign',attackerId:'a'}];expect(canRestorePendingRequests(s)).toBe(false);
 });
 it('a larger required board does not enumerate every possible assignment',()=>{
  const s=combat();s.playerBattlefield=Array.from({length:12},(_,i)=>creature('a'+i,{owner:'player',attacking:true,attackingPlayer:'ai'}));
  s.aiBattlefield=Array.from({length:60},(_,i)=>creature('b'+i,{owner:'ai',mustBlockThisTurn:1}));
  expect(requiredBlockPlan(s,'ai').score).toBe(60);
 });
 it('a shared menace helper cannot be assigned twice, so higher-weight requirements take precedence',()=>{
  const s=combat();s.playerBattlefield=[creature('a',{owner:'player',attacking:true,attackingPlayer:'ai',rulesText:"Menace\nThis creature can't be blocked by white creatures."}),
   creature('a2',{owner:'player',attacking:true,attackingPlayer:'ai',rulesText:"Menace\nThis creature can't be blocked by blue creatures."})];
  s.aiBattlefield=[creature('blue',{owner:'ai',colors:['U'],mustBlockThisTurn:1}),creature('white',{owner:'ai',colors:['W'],mustBlockThisTurn:2}),creature('helper',{owner:'ai',colors:['G']})];
  const best=requiredBlockPlan(s,'ai');expect(best.score).toBe(2);expect(best.assignments).toHaveLength(2);expect(blockPlanProblem(s,'ai',best.assignments)).toBeNull();
 });
 it.each(['player','ai'])('clears a pending replacement declaration when %s leaves',seat=>{
  let s=control(combat());s.seats.player.kind='human';s=beginChosenBlocks(s,'ai');s=eliminateSeat(s,seat,'concede');
  expect(s.pendingResolutionChoice).toBeFalsy();
 });
 it('mirroring a saved replacement choice preserves the chooser, defender and assignment ids',()=>{
  let s=control(combat());s.seats.player.kind='human';s=beginChosenBlocks(s,'ai');s=answer(s,0);s=answer(s,['b']);
  expect(fromView(viewFor(s,'ai3'),'ai3')).toEqual(s);
 });
});
