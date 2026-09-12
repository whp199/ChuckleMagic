import {describe,it,expect} from 'vitest';
import fixture from './fixtures/halimar-depths.json';
import {fourSeatState,SEATS,human} from './deckd.fixture';
import {applyAiAction} from '../aiExecutor';
import {applyMutations,enterBattlefield} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice} from '../resolutionChoices';
import {viewFor,fromView,swapAction} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
const name='Halimar Depths';
const card=(name,side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,enteredAt:1,counters:{},...over});
const library=side=>['Forest','Island','Swamp','Sol Ring'].map(n=>card(n,side));
const setup=(side='ai2')=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Hand']:[card(name,side)],...Object.fromEntries(SEATS.map(s=>[s+'Library',library(s)]))});
const play=(s,side='ai2')=>fromView(applyAiAction(viewFor(s,side),swapAction({type:'PLAY_LAND',cardId:card(name,side).instanceId},side,'ai')).state,side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const names=(s,side='ai2')=>s[side+'Library'].map(c=>c.name);
const change=(s,m)=>applyMutations(s,m,'ai2',{forceStackTriggers:true});
const reverse=s=>answerResolutionChoice(s,s.pendingResolutionChoice.cards.map(c=>c.instanceId).reverse());

describe('Halimar Depths entry ordering',()=>{
 it.each(SEATS)('%s plays Depths tapped and keeps its top three cards in a legal order without drawing',side=>{
  const pending=play(setup(side),side);expect(pending.stack).toHaveLength(1);expect(pending[side+'Battlefield'][0].tapped).toBe(true);expect(pending[side+'Hand']).toHaveLength(0);
  const done=resolve(pending);expect(done.stack).toHaveLength(0);expect(done.pendingResolutionChoice).toBeFalsy();expect(names(done,side)).toEqual(['Forest','Island','Swamp','Sol Ring']);expect(done[side+'Hand']).toHaveLength(0);expect(done.landsPlayedThisTurn).toBe(1);expect(done.logHistory.join('\n')).not.toMatch(/enactor|could not resolve/i);
 });
 it.each(SEATS)('%s human orders only their top three cards and keeps the rest of the library intact',side=>{
  const pending=resolve(human(play(setup(side),side),side));expect(pending.pendingResolutionChoice).toMatchObject({kind:'cards',orderCards:true,controller:side,min:3,max:3});expect(pending.stack).toHaveLength(1);
  const done=reverse(pending);expect(names(done,side)).toEqual(['Swamp','Island','Forest','Sol Ring']);expect(done[side+'Hand']).toHaveLength(0);expect(done.stack).toHaveLength(0);
  for(const other of SEATS.filter(s=>s!==side))expect(names(done,other)).toEqual(['Forest','Island','Swamp','Sol Ring']);
 });
 it('the exact choice survives source removal, capture, and every mirrored perspective',async()=>{
  let s=play(setup());s=change(s,[{type:'MOVE_CARD',cardId:card(name).instanceId,to:'graveyard'}]);s=resolve(human(s,'ai2'));expect(canRestorePendingRequests(s)).toBe(true);
  for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);expect(names(reverse(loaded.state))).toEqual(['Swamp','Island','Forest','Sol Ring']);
 });
 it('reads the library when the trigger resolves, after a response changed its top cards',()=>{
  const pending=play(setup()),milled=change(pending,[{type:'MILL',target:'ai2',amount:1}]),asked=resolve(human(milled,'ai2'));
  expect(asked.pendingResolutionChoice.cards.map(c=>c.name)).toEqual(['Island','Swamp','Sol Ring']);expect(names(reverse(asked))).toEqual(['Sol Ring','Swamp','Island']);
 });
 it('empty libraries finish without a prompt or game loss; a single card can still be inspected',()=>{
  const empty=resolve(human(play({...setup(),ai2Library:[]}), 'ai2'));expect(empty.stack).toHaveLength(0);expect(empty.pendingResolutionChoice).toBeFalsy();expect(empty.ai2DeckedOut).toBeFalsy();
  const one=resolve(human(play({...setup(),ai2Library:[card('Forest')]}),'ai2'));expect(one.pendingResolutionChoice.cards).toHaveLength(1);expect(names(reverse(one))).toEqual(['Forest']);
 });
 it('countering the trigger creates no ordering choice and does not remove the land',()=>{
  const s=play(setup()),countered=change(s,[{type:'COUNTER_STACK_ITEM',stackItemId:s.stack[0].instanceId}]);expect(countered.stack).toHaveLength(0);expect(countered.ai2Battlefield[0].name).toBe(name);expect(countered.pendingResolutionChoice).toBeFalsy();expect(names(countered)).toEqual(names(setup()));
 });
 it('duplicate IDs, missing cards, and a card below the looked-at group are rejected without changing state',()=>{
  const s=resolve(human(play(setup()),'ai2')),ids=s.pendingResolutionChoice.cards.map(c=>c.instanceId);
  for(const answer of [[ids[0],ids[0],ids[2]],ids.slice(0,2),[ids[0],ids[1],card('Sol Ring').instanceId]])expect(answerResolutionChoice(s,answer)).toBe(s);
  expect(canRestorePendingRequests({...s,pendingResolutionChoice:{...s.pendingResolutionChoice,cards:[...s.pendingResolutionChoice.cards].reverse()}})).toBe(false);
 });
 it('successive entry triggers reread the order chosen for the previous one, without triggering a draw limit',()=>{
  let s=play({...setup(),ai3Battlefield:[card('Narset, Parter of Veils','ai3')],drawsThisTurn:{ai2:1}});s=enterBattlefield(s,card(name,'ai2',{instanceId:'second-depths'}),'ai2');expect(s.stack).toHaveLength(2);
  s=reverse(resolve(human(s,'ai2')));expect(names(s)).toEqual(['Swamp','Island','Forest','Sol Ring']);s=resolve(s);expect(s.pendingResolutionChoice.cards[0].name).toBe('Swamp');s=reverse(s);expect(names(s)).toEqual(['Forest','Island','Swamp','Sol Ring']);expect(s.drawsThisTurn.ai2).toBe(1);expect(s.ai2Hand).toHaveLength(0);
 });
});
