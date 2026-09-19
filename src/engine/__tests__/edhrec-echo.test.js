import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-echo.json';
import {fourSeatState,SEATS,human} from './deckd.fixture';
import {compileAbilities,decisionServedTrigger} from '../abilities';
import {applyMutations,enterBattlefield} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {emitEvent} from '../events';
import {resumeRequest} from '../requests';
import {viewFor,fromView} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {revertControlWhere} from '../ownership';
import {settleLinkedControl} from '../linkedControl';
import {echoCost} from '../upkeepPaymentShape';
const guide='Karmic Guide',ctx={forceStackTriggers:true};
const card=(name,side='ai2',extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name,owner:side,
 enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const mana=side=>Array.from({length:5},(_,i)=>card('Plains',side,{instanceId:side+'_land'+i}));
const setup=(side='ai2',lands=true)=>fourSeatState({[side+'Battlefield']:[card(guide,side),...(lands?mana(side):[])]});
const upkeep=(s,side='ai2')=>emitEvent({...s,activePlayer:side,currentPhase:'upkeep'},{type:'upkeep',controller:side},ctx).state;
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),ctx);expect(r.handled).toBe(true);return r.state;};
const answer=(s,n)=>resumeRequest(s,s.pendingResolutionChoice,n,ctx).state;
const capture=async s=>{expect(canRestorePendingRequests(s)).toBe(true);return (await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))))).state;};
describe('echo is a real optional upkeep payment',()=>{
 it.each(SEATS)('%s pays only at the first upkeep after entering, including extra upkeeps in the same turn',side=>{
  let s=setup(side);s=upkeep(s,SEATS.find(p=>p!==side));expect(s.stack).toHaveLength(0);
  s=upkeep(s,side);expect(s.stack).toHaveLength(1);expect(s.stack[0].card.upkeepPayment).toMatchObject({kind:'echo',manaCost:'{3}{W}{W}'});
  s=resolve(s);expect(s[side+'Battlefield']).toHaveLength(6);expect(s[side+'Battlefield'].filter(c=>c.tapped)).toHaveLength(5);
  expect(upkeep(s,side).stack).toHaveLength(0);expect(s.seats[side].eliminated).toBeFalsy();
 });
 it.each(SEATS)('%s sacrifices its own source when unable to pay, without losing the game',side=>{
  const other=SEATS.find(p=>p!==side);let s=setup(side,false);s[other+'Battlefield']=mana(other);
  s=resolve(upkeep(s,side));expect(s[side+'Graveyard'].some(c=>c.name===guide)).toBe(true);expect(s.seats[side].eliminated).toBeFalsy();
  expect(s[other+'Battlefield'].every(c=>!c.tapped)).toBe(true);
 });
 it('can decline, pay, and capture the human choice without changing its consequence',async()=>{
  const s=await capture(resolve(upkeep(human(setup('player'),'player'),'player')));
  expect(s.pendingResolutionChoice.labels).toEqual(['Pay {3}{W}{W}','Do not pay — sacrifice it']);
  expect(answer(s,0).playerBattlefield).toHaveLength(6);const declined=answer(s,1);
  expect(declined.playerGraveyard[0].name).toBe(guide);expect(declined.seats.player.eliminated).toBeFalsy();
  for(const side of SEATS){const v=viewFor(s,side);expect(fromView(v,side)).toEqual(s);expect(v.upkeepsBegun[side==='player'?'ai':'player']).toBe(1);}
 });
 it('revalidates mana and the same object at payment and refuses altered captured terms',()=>{
  const s=resolve(upkeep(human(setup('player'),'player'),'player'));
  expect(answer({...s,playerBattlefield:[s.playerBattlefield[0]]},0).playerGraveyard[0].name).toBe(guide);
  for(const field of ['kind','manaCost','enteredAt','cardId']){const bad=structuredClone(s);bad.stack[0].card.upkeepPayment[field]=field==='enteredAt'?99:'invalid';expect(canRestorePendingRequests(bad)).toBe(false);}
  const blinked={...s,playerBattlefield:s.playerBattlefield.map(c=>c.name===guide?{...c,enteredAt:99}:c)};
  expect(answer(blinked,1).playerBattlefield).toHaveLength(6);
 });
 it('countering the trigger consumes that upkeep opportunity',()=>{
  let s=upkeep(setup('ai2',false));s.stack[0].countered=true;s=resolve(s);
  expect(s.ai2Battlefield).toHaveLength(1);expect(upkeep(s).stack).toHaveLength(0);
 });
 it('records entries during upkeep for the next upkeep, even in the same turn',()=>{
  let s=upkeep(fourSeatState());s=enterBattlefield(s,card(guide),'ai2',ctx);s={...s,stack:[]};
  expect(s.ai2Battlefield[0].controlledSinceUpkeep).toBe(1);s=upkeep(s);expect(s.stack).toHaveLength(1);
  s=resolve(s);expect(s.ai2Graveyard[0].name).toBe(guide);
 });
 it('tracks control changes, exchanges and both forms of returning control',()=>{
  let s=resolve(upkeep(setup()));s=upkeep(s,'ai3');s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'ai2_'+guide,controller:'ai3',duration:'endOfTurn'}],'ai3',ctx);
  expect(s.ai3Battlefield[0].controlledSinceUpkeep).toBe(1);expect(upkeep(s,'ai3').stack).toHaveLength(1);
  const returned=revertControlWhere(s,c=>c.controlUntilEndOfTurn).state;expect(upkeep(returned).stack).toHaveLength(1);
  s=applyMutations(s,[{type:'EXCHANGE_CONTROL',cardIds:['ai2_'+guide,s.ai2Battlefield[0].instanceId]}],'ai3',ctx);
  expect(upkeep(s).stack).toHaveLength(1);
  // Source-bound control ends through a separate shared path.
  let linked=resolve(upkeep(setup()));linked=applyMutations(linked,[{type:'GAIN_CONTROL',cardId:'ai2_'+guide,controller:'ai3',whileSourcePresent:true,sourceId:'missing'}],'ai3',ctx);
  linked=settleLinkedControl(linked);expect(upkeep(linked).stack).toHaveLength(1);
 });
 it('never sacrifices a source that left, phased out, changed identity or changed controller',()=>{
  const start=upkeep(setup('ai2',false));
  for(const why of ['left','phase','identity','control']){
   let s=structuredClone(start);
   if(why==='left')s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_'+guide,to:'hand'}],'ai2',ctx);
   if(why==='phase')s.ai2Battlefield[0].phasedOut=true;
   if(why==='identity')s.ai2Battlefield[0].enteredAt=99;
   if(why==='control')s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'ai2_'+guide,controller:'ai3'}],'ai2',ctx);
   s=resolve(s);expect(s.ai2Graveyard).toHaveLength(0);expect(s.ai3Graveyard).toHaveLength(0);
  }
 });
 it('does not postpone echo when abilities are lost or the permanent is phased out',()=>{
  for(const why of ['phase','abilities']){let s=setup('ai2',false);
   if(why==='phase')s.ai2Battlefield[0].phasedOut=true;
   else s.ai3Battlefield=[card('Darksteel Mutation','ai3',{attachedTo:'ai2_'+guide})];
   s=upkeep(s);expect(s.stack).toHaveLength(0);s.ai2Battlefield[0].phasedOut=false;s.ai3Battlefield=[];
   expect(upkeep(s).stack).toHaveLength(0);
  }
 });
 it('trigger doubling produces separate payable obligations',()=>{
  let s=setup();s.ai2Battlefield.push(card('Roaming Throne','ai2',{chosenType:'Angel'}));s=upkeep(s);expect(s.stack).toHaveLength(2);
  s=resolve(s);s=resolve(s);expect(s.ai2Graveyard.some(c=>c.name===guide)).toBe(true);expect(s.seats.ai2.eliminated).toBeFalsy();
 });
 it('serves a complete mana echo clause and refuses unsupported nonmana echo costs',()=>{
  const ability=compileAbilities(card(guide)).find(a=>a.keyword==='echo');expect(decisionServedTrigger(ability)).toBe(true);
  expect(echoCost('Echo {0}')).toBe('{0}');expect(echoCost('Echo—Discard a card.')).toBeNull();expect(echoCost('Echo {X}')).toBeNull();
 });
});
