import {describe,it,expect} from 'vitest';
import fixture from './fixtures/cleanup-priority.json';
import {fourSeatState,SEATS,bear,human} from './deckd.fixture';
import {runCleanupStep} from '../cleanupStep';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice} from '../resolutionChoices';
import {viewFor,fromView} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {passPriority} from '../priority';
import {applyMutations} from '../mutations';
const card=(name,side,id=name,over={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+id,enteredAt:1,counters:{},...over});
const hand=side=>Array.from({length:8},(_,i)=>card('Forest',side,'forest'+i));
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};

describe('cleanup priority and repeated cleanup',()=>{
 it.each(SEATS)('%s discards during its own cleanup and keeps Nath’s trigger in that turn',side=>{
  const observer=side==='player'?'ai3':'player',buffed=bear(side,'buffed',{tempPower:2,tempToughness:2,damageMarked:3});
  const s=fourSeatState({activePlayer:side,priorityPlayer:side,currentPhase:'end',[side+'Hand']:hand(side),[side+'Battlefield']:[buffed],
   [observer+'Battlefield']:[card('Nath of the Gilt-Leaf',observer)],drawsThisTurn:{[side]:2},spellsCastThisTurn:{[side]:{all:3}}});
  const pending=runCleanupStep(s);expect(pending).toMatchObject({activePlayer:side,currentPhase:'cleanup',priorityPlayer:side});
  expect(pending.stack).toHaveLength(1);expect(pending.stack[0].controller).toBe(observer);expect(pending[side+'Hand']).toHaveLength(7);
  expect(pending[side+'Battlefield'][0].damageMarked||0).toBe(0);expect(pending[side+'Battlefield'][0].tempPower||0).toBe(0);expect(pending.drawsThisTurn[side]).toBe(2);
  expect(runCleanupStep(pending)).toBe(pending);let passed=pending;for(let i=0;i<4;i++){const r=passPriority(passed);passed=r.state;if(i===3)expect(r.action).toBe('RESOLVE');}
  const done=resolve(passed);expect(done[observer+'Battlefield'].filter(c=>c.isToken)).toHaveLength(1);
  const next=runCleanupStep(done);expect(next.currentPhase).toBe('untap');expect(next.activePlayer).not.toBe(side);expect(next.stack).toEqual([]);expect(next.drawsThisTurn[side]).toBe(0);
 });
 it.each(SEATS)('%s can restore its own mandatory cleanup discard choice',async side=>{
  const observer=side==='player'?'ai3':'player',s=human(fourSeatState({activePlayer:side,priorityPlayer:side,currentPhase:'end',[side+'Hand']:hand(side),[observer+'Battlefield']:[card('Nath of the Gilt-Leaf',observer)]}),side);
  const pending=runCleanupStep(s);expect(pending.pendingResolutionChoice?.resumeKey).toBe('cleanupDiscard');expect(pending.priorityPlayer).toBeNull();expect(canRestorePendingRequests(pending)).toBe(true);
  const restored=await loadScenario(JSON.parse(JSON.stringify(toScenario(pending,{mode:'capture'}))));expect(restored.warnings).toEqual([]);expect(restored.state.currentPhase).toBe('cleanup');
  for(const view of SEATS)expect(fromView(viewFor(restored.state,view),view)).toEqual(restored.state);
  expect(answerResolutionChoice(restored.state,[])).toBe(restored.state);expect(answerResolutionChoice(restored.state,['unknown'])).toBe(restored.state);
  const done=answerResolutionChoice(restored.state,[restored.state[side+'Hand'][0].instanceId]);expect(done.currentPhase).toBe('cleanup');expect(done.stack).toHaveLength(1);expect(done[side+'Hand']).toHaveLength(7);
 });
 it('a cleanup draw requires another discard, without another end-step event',()=>{
  const side='player',s=human(fourSeatState({activePlayer:side,priorityPlayer:side,currentPhase:'end',phaseTriggersFiredFor:'original-end',aiBattlefield:[card('Nath of the Gilt-Leaf','ai')],
   playerHand:[card('Forest',side),...Array.from({length:7},(_,i)=>card('Sol Ring',side,'ring'+i))],playerLibrary:[card('Sol Ring',side,'drawn')]}),side);
  const first=answerResolutionChoice(runCleanupStep(s),[s.playerHand[0].instanceId]);expect(first.stack).toHaveLength(1);
  const drawn=applyMutations(resolve(first),[{type:'DRAW_CARDS',controller:side,amount:1}],side);expect(drawn.playerHand).toHaveLength(8);
  const second=runCleanupStep(drawn);expect(second.pendingResolutionChoice.min).toBe(1);expect(second.phaseTriggersFiredFor).toBe('original-end');
  const done=runCleanupStep(resolve(answerResolutionChoice(second,[second.playerHand[0].instanceId])));expect(done.currentPhase).toBe('untap');expect(done.playerHand).toHaveLength(7);expect(done.stack).toEqual([]);
 });
 it('a state-based death when a pump expires opens priority even without a death trigger',()=>{
  const small=bear('ai2','small',{power:'0',toughness:'0',tempPower:1,tempToughness:1}),s=fourSeatState({currentPhase:'end',ai2Battlefield:[small]});
  const pending=runCleanupStep(s);expect(pending.currentPhase).toBe('cleanup');expect(pending.priorityPlayer).toBe('ai2');expect(pending.ai2Battlefield).toEqual([]);expect(pending.ai2Graveyard).toHaveLength(1);
  expect(runCleanupStep(pending).currentPhase).toBe('untap');
 });
 it('cleanup responses that add another temporary effect expire in the repeated cleanup',()=>{
  const b=bear('ai2'),s=fourSeatState({currentPhase:'end',ai2Hand:hand('ai2'),ai2Battlefield:[b],playerBattlefield:[card('Nath of the Gilt-Leaf','player')]});
  const pending=runCleanupStep(s),changed=applyMutations(pending,[{type:'GRANT_TEMP',cardIds:[b.instanceId],tempPower:3,tempToughness:3}],'ai2');
  expect(changed.ai2Battlefield[0].tempPower).toBe(3);const resolved=resolve(changed);const next=runCleanupStep(resolved);expect(next.ai2Battlefield[0].tempPower||0).toBe(0);expect(next.currentPhase).toBe('untap');
 });
 it('no excess hand and no state-based action advances without a priority window',()=>{
  const s=fourSeatState({currentPhase:'end',ai2Hand:hand('ai2').slice(0,7)}),next=runCleanupStep(s);expect(next.currentPhase).toBe('untap');expect(next.priorityPlayer).toBeNull();
 });
});
