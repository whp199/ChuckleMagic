// The may-gate on an ATTACHMENT's trigger: "Whenever enchanted creature deals
// damage to an opponent, you may draw a card." (Curiosity, Keen Sense,
// Ophidian Eye). The trigger stacked in the four-seat practice game and then
// fell to the enactor, because the may-gate rung re-matched it with two
// subject framings — the Aura itself, and a pseudo-subject with a fresh id —
// and an "enchanted creature" trigger matches only the subject whose id is
// the one the Aura is attached to. The rung now tries the real subject too.
import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-attached-may-gate.json';
import {fourSeatState,SEATS,human} from './deckd.fixture';
import {emitEvent} from '../events';
import {resolveScriptedItem} from '../resolution';
const ctx={forceStackTriggers:true};
const AURAS=['Curiosity','Keen Sense','Ophidian Eye'];
const card=(name,side,extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name,owner:side,enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const setup=(side,aura)=>{
 const host=card('Grizzly Bears',side),donor=card(aura,side,{attachedTo:host.instanceId,enteredAt:2,attachedAt:2});
 const s=fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Battlefield']:[host,donor],
  [side+'Library']:Array.from({length:5},(_,i)=>card('Forest',side,{instanceId:side+'_lib_'+i}))});
 return {s,host};
};
const damage=(s,side,host,defender)=>emitEvent(s,{type:'damageDealt',controller:side,subject:host,payload:{damage:2,isCombat:true,targetKind:'player',defender}},ctx).state;
const stackedTrigger=(s,aura)=>s.stack.find(i=>i.card?.isTrigger&&i.card.originalCard?.name===aura);

describe('the may-gate on an enchanted creature’s damage trigger',()=>{
 it.each(SEATS.flatMap(side=>AURAS.map(aura=>[side,aura])))('%s: %s stacks on the host’s damage and the AI seat draws at the rung',(side,aura)=>{
  const {s,host}=setup(side,aura),defender=SEATS.find(x=>x!==side);
  const stacked=damage(s,side,host,defender),item=stackedTrigger(stacked,aura);
  expect(item,'the trigger is on the stack').toBeTruthy();
  const r=resolveScriptedItem(stacked,item,ctx);
  expect(r.handled).toBe(true);
  expect(r.requests).toBeUndefined();
  expect(r.state.stack).toHaveLength(0);
  expect(r.state[side+'Hand']).toHaveLength(1);
  expect(r.state[side+'Library']).toHaveLength(4);
 });
 it.each(AURAS)('%s asks the human seat and draws nothing until the answer',aura=>{
  const {s,host}=setup('player',aura);
  const stacked=damage(human(s,'player'),'player',host,'ai2'),item=stackedTrigger(stacked,aura);
  expect(item).toBeTruthy();
  const r=resolveScriptedItem(stacked,item,ctx);
  expect(r.handled).toBe(true);
  expect(r.requests?.[0]?.type).toBe('mayGate');
  expect(r.requests[0].sourceCardName).toBe(aura);
  expect(stacked.playerHand).toHaveLength(0);
 });
 it('does not fire when the enchanted creature damages a creature or planeswalker rather than an opponent',()=>{
  const {s,host}=setup('ai2','Curiosity');
  for(const targetTypeLine of ['Creature — Bear','Legendary Planeswalker — Jace']){
   const stacked=emitEvent(s,{type:'damageDealt',controller:'ai2',subject:host,payload:{damage:2,isCombat:true,targetKind:'permanent',targetTypeLine,defender:'ai3'}},ctx).state;
   expect(stackedTrigger(stacked,'Curiosity'),targetTypeLine).toBeUndefined();
  }
 });
});
