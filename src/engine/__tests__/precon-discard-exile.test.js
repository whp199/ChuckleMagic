import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats} from './precon-helpers';
import {emitEvent} from '../events';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice} from '../resolutionChoices';
import {passPriority} from '../priority';
import {viewFor,fromView} from '../mirror';
import {loadScenario,toScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {stackCopy} from '../stackCopies';
import {compileAbilities,toMutations} from '../abilities';

const genius='Quicksmith Genius',laelia='Laelia, the Blade Reforged';
const setup=(name,side='player',human=true)=>{
 const s=podState();s.activePlayer=side;s.priorityPlayer=side;s.entryOrdinal=10;s.seats[side].kind=human?'human':'ai';
 s[side+'Battlefield']=[card(name,side,{enteredAt:1})];s[side+'Hand']=[card('Sol Ring',side),card('Mountain',side)];
 s[side+'Library']=Array.from({length:10},(_,i)=>card('Island',side,{instanceId:side+'_library_'+i}));return s;
};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const move=(s,id,to)=>applyMutations(s,[{type:'MOVE_CARD',cardId:id,to}],s.activePlayer);
const restore=async s=>{expect(canRestorePendingRequests(s)).toBe(true);const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);return loaded.state;};
const enter=s=>move(s,s.activePlayer+'_Sol Ring','battlefield');

describe('Quicksmith Genius optional discard and draw',()=>{
 it.each(seats)('%s chooses its own discard at resolution, with no intervening response',side=>{
  let s=resolve(enter(setup(genius,side)));expect(s.pendingResolutionChoice).toMatchObject({resumeKey:'discardDraw',who:side,min:0,max:1});
  expect(passPriority(s).action).toBe('NONE');for(const seat of seats)expect(fromView(viewFor(s,seat),seat)).toEqual(s);
  s=answerResolutionChoice(s,[side+'_Mountain']);expect(s[side+'Graveyard'].map(c=>c.name)).toEqual(['Mountain']);
  expect(s[side+'Hand'].map(c=>c.name)).toEqual(['Island']);expect(s.stack).toEqual([]);expect(answerResolutionChoice(s,[])).toBe(s);
 });
 it('restores either declining or paying without repeating entry or payment',async()=>{
  let s=await restore(resolve(enter(setup(genius))));const declined=answerResolutionChoice(s,[]);
  expect(declined.playerHand.map(c=>c.name)).toEqual(['Mountain']);expect(declined.playerLibrary).toHaveLength(10);
  s=answerResolutionChoice(s,['player_Mountain']);expect(s.playerHand.map(c=>c.name)).toEqual(['Island']);expect(s.playerBattlefield).toHaveLength(2);
 });
 it('needs a card to discard and Practice chooses its own card in each seat',()=>{
  for(const side of seats){let s=enter(setup(genius,side,false));s=resolve(s);expect(s[side+'Hand'].map(c=>c.name)).toEqual(['Island']);}
  let s=setup(genius);s.playerHand=s.playerHand.slice(0,1);s=resolve(enter(s));expect(s.pendingResolutionChoice).toBeFalsy();expect(s.playerHand).toEqual([]);
 });
 it('copies make independent decisions; source removal does not stop the draw',()=>{
  let s=enter(setup(genius));s.playerHand.push(card('Plains','player'));s.stack.push(stackCopy(s.stack[0],'player','copy'));
  s=move(s,'player_'+genius,'exile');s=answerResolutionChoice(resolve(s),['player_Mountain']);s=answerResolutionChoice(resolve(s),[]);
  expect(s.playerHand.map(c=>c.name)).toEqual(['Plains','Island']);expect(s.playerGraveyard.map(c=>c.name)).toEqual(['Mountain']);
 });
 it('observes only its controller’s artifacts, including tokens, without choosing on entry',()=>{
  let s=setup(genius);s=emitEvent(s,{type:'etb',controller:'ai3',subject:card('Sol Ring','ai3')}).state;expect(s.stack).toEqual([]);
  const source=card('Myr Battlesphere','player'),ability=compileAbilities(source).find(a=>a.trigger?.includes('enters'));
  s=applyMutations(s,toMutations(ability,{state:s,sourceCard:source,controller:'player'}),'player');
  expect(s.stack.filter(i=>i.card.originalCard?.name===genius)).toHaveLength(4);
  expect(s.pendingResolutionChoice?.resumeKey).toBe('triggerOrder');expect(s.playerHand).toHaveLength(2);
 });
 it.each(['hand','controller','item'])('rejects a mismatched saved %s',why=>{
  const s=resolve(enter(setup(genius))),req=s.pendingResolutionChoice;
  if(why==='hand')req.cards=[];if(why==='controller')req.controller='ai3';if(why==='item')req.payload.itemId='gone';
  expect(canRestorePendingRequests(s)).toBe(false);
 });
});

describe('Laelia batches exile instructions into counterable triggers',()=>{
 const exile=(s,n=3)=>applyMutations(s,[{type:'EXILE_TOP',from:s.activePlayer,amount:n}],s.activePlayer);
 it.each(seats)('%s gets one separate trigger for a multi-card exile, then one counter',side=>{
  let s=exile(setup(laelia,side));expect(s.stack).toHaveLength(1);expect(s[side+'Battlefield'][0].counters?.['+1/+1']||0).toBe(0);
  s=resolve(s);expect(s[side+'Battlefield'][0].counters['+1/+1']).toBe(1);expect(s[side+'Exile']).toHaveLength(3);
 });
 it('separate exile instructions in one resolution produce separate triggers',()=>{
  let s=setup(laelia);s=applyMutations(s,[{type:'EXILE_TOP',from:'player',amount:2},{type:'EXILE_TOP',from:'player',amount:2}],'player');
  expect(s.stack).toHaveLength(2);s=resolve(resolve(s));expect(s.playerBattlefield[0].counters['+1/+1']).toBe(2);
 });
 it('one bulk graveyard choice produces one trigger, while hand and battlefield exile do not qualify',()=>{
  let s=setup(laelia);s.playerGraveyard=[card('Plains','player'),card('Forest','player')];
  s=applyMutations(s,s.playerGraveyard.map(c=>({type:'MOVE_CARD',cardId:c.instanceId,to:'exile'})),'player');expect(s.stack).toHaveLength(1);
  s.stack=[];s=move(s,'player_Mountain','exile');s=move(s,'player_'+laelia,'exile');expect(s.stack).toHaveLength(0);
 });
 it('an exile is observed before a later instruction removes Laelia',()=>{
  let s=setup(laelia);s=applyMutations(s,[{type:'EXILE_TOP',from:'player',amount:2},{type:'MOVE_CARD',cardId:'player_'+laelia,to:'graveyard'}],'player');
  expect(s.stack).toHaveLength(1);expect(resolve(s).playerGraveyard[0].counters?.['+1/+1']||0).toBe(0);
 });
 it.each(['countered','exile','blink','phased'])('a %s trigger/source cannot put counters on a different object',why=>{
  let s=exile(setup(laelia));if(why==='countered')s.stack[0].countered=true;
  else if(why==='phased')s.playerBattlefield[0].phasedOut=true;
  else{s=move(s,'player_'+laelia,'exile');if(why==='blink')s=move(s,'player_'+laelia,'battlefield');}
  s=resolve(s);expect(s.playerBattlefield[0]?.counters?.['+1/+1']||0).toBe(0);
 });
 it('an ordinary capture restores the waiting trigger without repeating the exile',async()=>{
  let s=await restore(exile(setup(laelia)));s=resolve(s);expect(s.playerExile).toHaveLength(3);expect(s.playerBattlefield[0].counters['+1/+1']).toBe(1);
 });
});
