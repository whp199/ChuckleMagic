import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-command-zone.json';
import {fourSeatState,SEATS,human} from './deckd.fixture';
import {applyAiAction} from '../aiExecutor';
import {activatableAbilities,decisionServedActivated} from '../abilities';
import {commanderHandShape} from '../commanderHandShape';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {commanderEntries} from '../commandZone';
import {viewFor,fromView,swapAction} from '../mirror';
import {answerResolutionChoice} from '../resolutionChoices';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
const card=(name,side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,enteredAt:1,counters:{},tapped:false,...over});
const setup=(side='ai2',pair=false)=>fourSeatState({activePlayer:side,priorityPlayer:side,currentPhase:'main1',
 [side+'Battlefield']:[card('Command Beacon',side)],
 [side+'CommandZone']:{commander:card(pair?'Zellix, Sanity Flayer':'Lathril, Blade of the Elves',side,{isCommander:true}),taxCount:3,inZone:true,
 ...(pair?{additional:[{commander:card('Haunted One',side,{isCommander:true}),taxCount:5,inZone:true}]}:{})}});
const act=(s,side,action)=>fromView(applyAiAction(viewFor(s,side),swapAction(action,side,'ai')).state,side);
const activate=(s,side=s.activePlayer)=>{const c=s[side+'Battlefield'].find(c=>c.name==='Command Beacon'),a=activatableAbilities(c).find(commanderHandShape);expect(decisionServedActivated(a)).toBe(true);return act(s,side,{type:'ACTIVATE_ABILITY',cardId:c.instanceId,abilityId:a.id});};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
describe('Command Beacon and commander casting history',()=>{
 it.each(SEATS)('%s pays the tap/sacrifice cost and casts its returned commander from hand without tax',side=>{
  let pending=activate(setup(side));expect(pending[side+'Battlefield']).toEqual([]);expect(pending[side+'Graveyard'][0].name).toBe('Command Beacon');expect(pending.stack).toHaveLength(1);
  let done=resolve(pending);expect(done[side+'Hand']).toHaveLength(1);expect(done[side+'CommandZone']).toMatchObject({inZone:false,taxCount:3});
  const commander=done[side+'Hand'][0];done=act({...done,currentPhase:'main1',activePlayer:side,priorityPlayer:side,[side+'ManaPool']:{C:2,B:1,G:1}},side,{type:'CAST_SPELL',cardId:commander.instanceId});
  expect(done.stack).toHaveLength(1);expect(done.stack[0].castFrom).toBe('hand');expect(done[side+'CommandZone'].taxCount).toBe(3);
  done=resolve(done);expect(done[side+'Battlefield'].some(c=>c.name===commander.name)).toBe(true);
  done=applyMutations(done,[{type:'MOVE_CARD',cardId:commander.instanceId,to:'commandZone'}],side);
  const insufficient=act({...done,priorityPlayer:side,[side+'ManaPool']:{C:2,B:1,G:1}},side,{type:'CAST_SPELL',cardId:commander.instanceId});expect(insufficient.stack).toEqual([]);expect(insufficient[side+'CommandZone'].taxCount).toBe(3);
  const recast=act({...done,priorityPlayer:side,[side+'ManaPool']:{C:8,B:1,G:1}},side,{type:'CAST_SPELL',cardId:commander.instanceId});expect(recast.stack).toHaveLength(1);expect(recast[side+'CommandZone'].taxCount).toBe(4);
 });
 it('countering the activated ability leaves Beacon sacrificed and the commander in its zone',()=>{
  const pending=activate(setup());pending.stack=pending.stack.map(i=>({...i,countered:true}));const done=resolve(pending);expect(done.ai2Hand).toEqual([]);expect(done.ai2CommandZone.inZone).toBe(true);expect(done.ai2Graveyard[0].name).toBe('Command Beacon');
 });
 it('an empty command zone resolves without a fallback and never pulls a commander from another zone',()=>{
  let s=setup();s.ai2Hand=[s.ai2CommandZone.commander];s.ai2CommandZone={...s.ai2CommandZone,inZone:false};const done=resolve(activate(s));expect(done.ai2Hand).toHaveLength(1);expect(done.ai2CommandZone.inZone).toBe(false);
 });
 it('chooses at resolution, allowing a commander that enters the command zone in response',()=>{
  const s=setup();s.ai2CommandZone={...s.ai2CommandZone,inZone:false};let pending=activate(s);pending={...pending,ai2CommandZone:{...pending.ai2CommandZone,inZone:true}};expect(resolve(pending).ai2Hand[0].name).toBe('Lathril, Blade of the Elves');
 });
 it('a human chooses exactly one of two commanders; the choice survives capture and mirrors',async()=>{
  const pending=resolve(activate(human(setup('player',true),'player')));expect(pending.pendingResolutionChoice?.cards).toHaveLength(2);expect(canRestorePendingRequests(pending)).toBe(true);expect(answerResolutionChoice(pending,[])).toBe(pending);
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(pending,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);for(const side of SEATS)expect(fromView(viewFor(loaded.state,side),side)).toEqual(loaded.state);
  const id=loaded.state.playerCommandZone.additional[0].commander.instanceId,done=answerResolutionChoice(loaded.state,[id]);expect(done.playerHand.map(c=>c.name)).toEqual(['Haunted One']);expect(done.playerCommandZone.inZone).toBe(true);expect(done.playerCommandZone.additional[0]).toMatchObject({inZone:false,taxCount:5});expect(done.playerCommandZone.taxCount).toBe(3);
 });
 it('the AI chooses one commander with the greater tax, and ignores a partner already outside the zone',()=>{
  const done=resolve(activate(setup('ai3',true)));expect(done.ai3Hand.map(c=>c.name)).toEqual(['Haunted One']);expect(commanderEntries(done.ai3CommandZone).filter(e=>e.inZone)).toHaveLength(1);
  const s=setup('ai3',true);s.ai3CommandZone.additional[0].inZone=false;expect(resolve(activate(s)).ai3Hand[0].name).toBe('Zellix, Sanity Flayer');
 });
 it('does not move a stale choice after the selected commander leaves the zone',()=>{
  const pending=resolve(activate(human(setup('player',true),'player'))),id=pending.playerCommandZone.additional[0].commander.instanceId;
  const changed={...pending,playerCommandZone:{...pending.playerCommandZone,additional:pending.playerCommandZone.additional.map(e=>({...e,inZone:false}))}};
  expect(answerResolutionChoice(changed,[id]).playerHand).toEqual([]);
 });
 it('a tapped Beacon cannot pay the activation cost',()=>{
  const s=setup();s.ai2Battlefield[0].tapped=true;const done=activate(s);expect(done.stack).toEqual([]);expect(done.ai2Battlefield[0].name).toBe('Command Beacon');
 });
});
