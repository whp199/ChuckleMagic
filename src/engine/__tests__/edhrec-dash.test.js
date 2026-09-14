// EDHREC cluster 58 — dash and the damaged-player impulse (Ragavan, Nimble
// Pilferer). Dash is an alternative cost the cast asks (Tabletop) or the
// practice seat chooses; the ENTRY path owns its riders — haste while this
// object stays, and a return to its owner's hand at the beginning of the next
// end step through the delayed-departure records. The combat-damage trigger
// mints the Treasure and exiles the damaged player's top card with a cast
// window for the trigger's controller, read from the trigger payload at the
// rung (no inline emitter can see the damaged player).
import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-dash.json';
import {fourSeatState,SEATS,eliminated} from './deckd.fixture';
import {dashCostOf,soleDamagedPlayerImpulse,decisionServedTrigger,stackedEffectRequired,compileAbilities,castableFromExile} from '../abilities';
import {compiledTriggerMutations} from '../abilityTriggers';
import {parseManaCost,hasKeyword} from '../../services/rules';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {resolveScriptedItem} from '../resolution';
import {emitEvent} from '../events';
import {applyMutations} from '../mutations';
import {validateAiAction} from '../../services/aiValidation';
import {toScenario,loadScenario} from '../../services/scenario';
const ctx={forceStackTriggers:true};
const RAGAVAN='Ragavan, Nimble Pilferer';
const card=(name,side,extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name,owner:side,enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const others=side=>SEATS.filter(s=>s!==side);
const setup=(side,over={})=>{
 const s=fourSeatState({activePlayer:side,priorityPlayer:side,currentPhase:'main1',[side+'Hand']:[card(RAGAVAN,side)],[side+'ManaPool']:{R:2},
  ...Object.fromEntries(SEATS.map(s=>[s+'Library',['Lightning Bolt','Island','Forest','Mountain'].map((n,i)=>card(n,s,{instanceId:s+'_lib_'+i}))]))});
 return Object.assign(s,over);
};
const cast=(state,side,action)=>fromView(applyAiAction(viewFor(state,side),swapAction({type:'CAST_SPELL',...action},side,'ai'),ctx).state,side);
const validate=(state,side,action)=>validateAiAction(viewFor(state,side),swapAction({type:'CAST_SPELL',...action},side,'ai'));
const resolveTop=state=>{const r=resolveScriptedItem(state,state.stack.at(-1),ctx);expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const ragavanOf=(s,side)=>s[side+'Battlefield'].find(c=>c.name===RAGAVAN);
const endStep=(s,side)=>emitEvent({...s,currentPhase:'end',activePlayer:side},{type:'endStep',controller:side},ctx).state;
const damage=(s,side,victim)=>emitEvent(s,{type:'combatDamageToPlayer',controller:side,subject:ragavanOf(s,side),payload:{damage:2,isCombat:true,targetKind:'player',defender:victim}},ctx).state;
const dashed=(s,side)=>resolveTop(cast(s,side,{cardId:side+'_'+RAGAVAN,dashed:true}));

describe('dash compiles as an alternative cost, the trigger as the damaged-player impulse',()=>{
 it('reads the dash cost and the trigger shape; the trigger is rung-only',()=>{
  const r=card(RAGAVAN,'ai');
  expect(dashCostOf(r)).toEqual(parseManaCost('{1}{R}'));expect(dashCostOf(card('Grizzly Bears','ai'))).toBeNull();
  const trigger=compileAbilities(r).find(a=>a.kind==='triggered');
  expect(trigger.effects.map(e=>e.kind)).toEqual(['token','exileTopThatPlayer','playExiledWindow']);
  expect(soleDamagedPlayerImpulse(trigger)).toMatchObject({amount:1,verb:'cast',duration:'endOfTurn',free:false});
  expect(soleDamagedPlayerImpulse(trigger).tokens[0]).toMatchObject({kind:'token',subtype:'Treasure'});
  expect(decisionServedTrigger(trigger)).toBe(true);expect(stackedEffectRequired(trigger)).toBe(true);
  expect(compiledTriggerMutations(r,'combatDamageToPlayer',{controller:'ai',subject:r,defender:'ai2',damage:2})).toEqual([]);
 });
});

describe('dash',()=>{
 it.each(SEATS)('%s: pays the dash cost, has haste, and returns to hand at the next end step',side=>{
  const s=setup(side);
  const pending=cast(s,side,{cardId:side+'_'+RAGAVAN,dashed:true});
  expect(pending.stack).toHaveLength(1);expect(pending.stack[0].card.dashed).toBe(true);expect(Object.values(pending[side+'ManaPool']).reduce((n,v)=>n+v,0)).toBe(0);
  const done=resolveTop(pending);
  const r=ragavanOf(done,side);
  expect(r).toBeTruthy();expect(r.dashHaste).toBe(true);expect(typeof r.dashId).toBe('string');expect(r.summoningSickness).toBe(true);
  expect(hasKeyword(r,'haste')).toBe(true);
  expect(done.delayedDepartures).toEqual([expect.objectContaining({controller:side,cardId:r.instanceId,dashId:r.dashId,action:'hand',after:null})]);
  expect(done.logHistory.some(l=>/\[Dash\] "Ragavan, Nimble Pilferer" was cast for its dash cost/.test(l))).toBe(true);
  // Nothing happens at another seat's end step before this turn's; the record fires at the beginning of the next end step.
  const stacked=endStep(done,side);
  expect(stacked.stack.map(i=>i.card.name)).toEqual(['Ragavan, Nimble Pilferer Delayed Return to Hand']);
  const returned=resolveTop(stacked);
  expect(ragavanOf(returned,side)).toBeUndefined();expect(returned[side+'Hand'].map(c=>c.name)).toEqual([RAGAVAN]);
  expect(returned.delayedDepartures).toEqual([]);
  expect(returned.logHistory.some(l=>/\[Dash\] "Ragavan, Nimble Pilferer" returns to its owner's hand/.test(l))).toBe(true);
  // Cast normally afterwards: a new object with no haste and no record.
  const again=resolveTop(cast({...returned,[side+'ManaPool']:{R:1}},side,{cardId:returned[side+'Hand'][0].instanceId,dashed:false}));
  const r2=ragavanOf(again,side);
  expect(r2.dashHaste).toBeUndefined();expect(r2.dashId).toBeUndefined();expect(hasKeyword(r2,'haste')).toBe(false);expect(again.delayedDepartures||[]).toEqual([]);
 });
 it('does not return a Ragavan that left and came back as a new object',()=>{
  const done=dashed(setup('ai2'),'ai2');const r=ragavanOf(done,'ai2');
  const bounced=applyMutations(done,[{type:'MOVE_CARD',cardId:r.instanceId,to:'hand'}],'ai2',ctx);
  const recast=resolveTop(cast({...bounced,ai2ManaPool:{R:1}},'ai2',{cardId:bounced.ai2Hand[0].instanceId,dashed:false}));
  const stacked=endStep(recast,'ai2');expect(stacked.stack).toHaveLength(1);
  const r2=ragavanOf(resolveTop(stacked),'ai2');
  expect(r2).toBeTruthy();expect(r2.dashHaste).toBeUndefined();
 });
 it('refuses dash on a card without it, and a dash the seat cannot pay',()=>{
  const s=setup('ai');s.aiHand.push(card('Grizzly Bears','ai'));
  expect(validate(s,'ai',{cardId:'ai_Grizzly Bears',dashed:true}).ok).toBe(false);
  expect(validate(s,'ai',{cardId:'ai_'+RAGAVAN,dashed:true}).ok).toBe(true);
  const poor={...s,aiManaPool:{R:1}};
  expect(cast(poor,'ai',{cardId:'ai_'+RAGAVAN,dashed:true}).stack).toEqual([]);
  expect(cast(poor,'ai',{cardId:'ai_'+RAGAVAN,dashed:false}).stack).toHaveLength(1);
 });
 it.each(SEATS)('%s: the record and the stamp survive a capture, and the spell keeps its dash on the stack',async side=>{
  const done=dashed(setup(side),side);
  expect(fromView(viewFor(done,side),side)).toEqual(done);
  const restored=(await loadScenario(JSON.parse(JSON.stringify(toScenario(done,{mode:'capture'}))))).state;
  const r=ragavanOf(restored,side);
  expect(r.dashHaste).toBe(true);expect(restored.delayedDepartures).toEqual([expect.objectContaining({action:'hand',dashId:r.dashId,cardId:r.instanceId})]);
  const returned=resolveTop(endStep(restored,side));expect(returned[side+'Hand'].map(c=>c.name)).toEqual([RAGAVAN]);
  const pending=cast(setup(side),side,{cardId:side+'_'+RAGAVAN,dashed:true});
  const restoredStack=(await loadScenario(JSON.parse(JSON.stringify(toScenario(pending,{mode:'capture'}))))).state;
  expect(restoredStack.stack[0].card.dashed).toBe(true);expect(ragavanOf(resolveTop(restoredStack),side).dashHaste).toBe(true);
 });
});

describe("Ragavan's combat-damage trigger",()=>{
 it.each(SEATS)('%s: mints a Treasure and exiles the damaged player\'s top card, castable by the controller this turn',side=>{
  const s=dashed(setup(side),side),victim=others(side)[0];
  const stacked=damage(s,side,victim);
  expect(stacked.stack.map(i=>i.card.name)).toEqual([RAGAVAN+' Damage Trigger'].map(()=>expect.stringMatching(/Ragavan/)));
  const done=resolveTop(stacked);
  expect(done[side+'Battlefield'].filter(c=>c.isToken).map(c=>c.name)).toEqual(['Treasure Token']);
  expect(done[victim+'Library'].map(c=>c.name)).toEqual(['Island','Forest','Mountain']);
  const bolt=done[victim+'Exile'].find(c=>c.name==='Lightning Bolt');
  expect(bolt.castPermission).toMatchObject({by:side,free:false,includeLands:false,sourceName:RAGAVAN});
  expect(castableFromExile(bolt,done,side)).toBe(true);
  for(const o of others(side))expect(castableFromExile(bolt,done,o)).toBe(false);
  expect(done.logHistory.some(l=>new RegExp(`\\[Trigger\\] "Ragavan, Nimble Pilferer": .* exiles the top card of .*'s library and may cast it this turn`).test(l))).toBe(true);
  // The controller casts it from the opponent's exile at a creature the victim controls.
  const withTarget={...done,[victim+'Battlefield']:[card('Grizzly Bears',victim)],[side+'ManaPool']:{R:1}};
  const pending=cast(withTarget,side,{cardId:bolt.instanceId,targetCardId:victim+'_Grizzly Bears'});
  expect(pending.stack.map(i=>i.card.name)).toEqual(['Lightning Bolt']);
  const after=resolveTop(pending);
  expect(after[victim+'Battlefield']).toEqual([]);expect(after[victim+'Graveyard'].map(c=>c.name)).toContain('Lightning Bolt');
  // The window closes with the turn.
  expect(castableFromExile(bolt,{...done,turnNumber:done.turnNumber+1},side)).toBe(false);
 });
 it('still mints the Treasure when the damaged player has left the game',()=>{
  const s=dashed(setup('ai3'),'ai3');
  const gone=eliminated({...s,playerBattlefield:[],playerHand:[],playerLibrary:[]},'player');
  const done=resolveTop(damage(gone,'ai3','player'));
  expect(done.ai3Battlefield.filter(c=>c.isToken)).toHaveLength(1);expect(done.playerExile||[]).toEqual([]);
  expect(done.logHistory.some(l=>/the damaged player has left the game — nothing is exiled/.test(l))).toBe(true);
 });
});
