import {describe,it,expect,vi,afterEach} from 'vitest';
import fixture from './fixtures/pod-random-discard.json';
import {fourSeatState,SEATS,human} from './deckd.fixture';
import {emitEvent} from '../events';
import {resolveScriptedItem} from '../resolution';
import {chooseZoneTriggerTarget,announcedTriggerSpec,zoneTargetCandidates} from '../zoneTargets';
import {answerResolutionChoice} from '../resolutionChoices';
import {applyMutations} from '../mutations';
import {toScenario,loadScenario} from '../../services/scenario';
import {viewFor,fromView} from '../mirror';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {compileAbilities} from '../abilities';
const NAME='Nath of the Gilt-Leaf';
const card=(name,side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,counters:{},...over});
const hand=side=>['Grizzly Bears','Sol Ring','Forest'].map(n=>card(n,side));
const upkeep=(s,side=s.activePlayer)=>emitEvent({...s,activePlayer:side,currentPhase:'upkeep'},{type:'upkeep',controller:side},{forceStackTriggers:true}).state;
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{forceStackTriggers:true});expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const board=(side='ai2',other='ai3')=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Battlefield']:[card(NAME,side)],[other+'Hand']:hand(other)});
afterEach(()=>vi.restoreAllMocks());
describe('Nath’s optional targeted random discard',()=>{
 it.each(SEATS)('%s announces an opponent before priority, discards randomly and then creates its Elf',side=>{
  const other=side==='ai3'?'ai2':'ai3';let s=upkeep(board(side,other));expect(s.stack).toHaveLength(1);expect(s.stack[0]).toMatchObject({targetCardId:other,zoneTargetAnnounced:true});expect(s[other+'Hand']).toHaveLength(3);
  s=resolve(s);expect(s[other+'Hand']).toHaveLength(2);expect(s[other+'Graveyard']).toHaveLength(1);expect(s.stack).toHaveLength(1);expect(s.stack[0].card.ability.trigger).toMatch(/opponent discards/i);expect(s.pendingDiscardRequest).toBeFalsy();
  s=resolve(s);expect(s[side+'Battlefield'].filter(c=>c.isToken)).toHaveLength(1);expect(s[side+'Battlefield'].find(c=>c.isToken).typeLine).toMatch(/Elf Warrior/);expect(s.stack).toHaveLength(0);
 });
 it.each([0,0.4,0.99])('random value %s can select every card without a strategic discard policy',random=>{
  let s=upkeep(board());const original=s.ai3Hand;vi.spyOn(Math,'random').mockReturnValue(random);s=resolve(s);expect(s.ai3Graveyard[0].instanceId).toBe(original[Math.floor(random*3)].instanceId);
 });
 it.each([0,1])('the human controller can save and resume decision %s without revealing or choosing the discarded card',async answer=>{
  let s=upkeep(human(board(),'ai2'));expect(s.pendingZoneTarget.controller).toBe('ai2');expect(zoneTargetCandidates(s,announcedTriggerSpec(s.stack[0]),'ai2').map(c=>c.instanceId)).not.toContain('ai2');
  s=chooseZoneTriggerTarget(s,'ai3');const announced=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(announced.warnings).toEqual([]);s=resolve(announced.state);
  expect(s.pendingResolutionChoice).toMatchObject({resumeKey:'randomDiscard',who:'ai2',kind:'options'});expect(s.pendingResolutionChoice.cards).toBeUndefined();expect(s.ai3Hand).toHaveLength(3);
  expect(canRestorePendingRequests({...s,pendingResolutionChoice:{...s.pendingResolutionChoice,labels:['Force discard','Decline']}})).toBe(false);
  const saved=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(saved.warnings).toEqual([]);for(const side of SEATS)expect(fromView(viewFor(saved.state,side),side)).toEqual(saved.state);
  s=answerResolutionChoice(saved.state,answer);expect(s.ai3Hand).toHaveLength(answer===0?2:3);expect(s.stack).toHaveLength(answer===0?1:0);
 });
 it('a human opponent loses a random card without a discard chooser',()=>{
  let s=upkeep(human(board('ai2','player'),'player'));s=resolve(s);expect(s.playerHand).toHaveLength(2);expect(s.pendingDiscardRequest).toBeFalsy();expect(s.pendingResolutionChoice).toBeFalsy();
 });
 it('an empty target hand resolves without a fallback or a token',()=>{
  let s=upkeep(board());s.ai3Hand=[];s=resolve(s);expect(s.stack).toHaveLength(0);expect(s.ai2Battlefield).toHaveLength(1);
 });
 it('targets are still announced when every opponent has an empty hand',()=>{
  let s=board();s.ai3Hand=[];s=upkeep(s);expect(s.stack[0].zoneTargetAnnounced).toBe(true);s=resolve(s);expect(s.stack).toHaveLength(0);
 });
 it('player protection before resolution makes the target illegal',()=>{
  let s=upkeep(board());s.playerProtection={ai3:{everything:true}};s=resolve(s);expect(s.ai3Hand).toHaveLength(3);expect(s.stack).toHaveLength(0);
 });
 it('a countered trigger does not discard, and another player’s upkeep does not trigger it',()=>{
  const s=board();expect(upkeep(s,'ai3').stack).toHaveLength(0);const pending=upkeep(s);pending.stack[0].countered=true;expect(resolve(pending).ai3Hand).toHaveLength(3);
 });
 it('the discard survives the source leaving, but no absent Nath observes it',()=>{
  let s=upkeep(board());s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_'+NAME,to:'hand'}],'ai2');s=resolve(s);expect(s.ai3Hand).toHaveLength(2);expect(s.stack).toHaveLength(0);expect(s.ai2Battlefield).toHaveLength(0);
 });
 it('an empty-hand human target choice completes without an unnecessary decision',()=>{
  let s=board();s.ai3Hand=[];s=upkeep(human(s,'ai2'));s=chooseZoneTriggerTarget(s,'ai3');s=resolve(s);expect(s.pendingResolutionChoice).toBeFalsy();expect(s.stack).toHaveLength(0);
 });
 it('multiple random discards select distinct cards and emit a trigger for each',()=>{
  const c=card(NAME,'ai2',{rulesText:card(NAME).rulesText.replace('discard a card at random','discard two cards at random')});let s=upkeep({...board(),ai2Battlefield:[c]});vi.spyOn(Math,'random').mockReturnValue(0);s=resolve(s);expect(s.ai3Hand).toHaveLength(1);expect(new Set(s.ai3Graveyard.map(c=>c.instanceId)).size).toBe(2);expect(s.stack).toHaveLength(2);
 });
 it('unknown random-discard riders remain unsupported',()=>{
  const c=card(NAME,'ai2',{rulesText:'At the beginning of your upkeep, you may have target opponent discard a card at random unless they reveal a green card.'});expect(compileAbilities(c)[0].effects.some(e=>e.kind==='unparsed')).toBe(true);
 });
});
