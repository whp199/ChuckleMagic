import {describe,it,expect} from 'vitest';
import fixture from './fixtures/pod-death-upkeep.json';
import {fourSeatState,SEATS,bear,human} from './deckd.fixture';
import {applyMutations} from '../mutations';
import {emitEvent} from '../events';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice} from '../resolutionChoices';
import {viewFor,fromView} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {hasKeywordWithStatics} from '../../services/rules';
import {computeStatics} from '../statics';
import {canRestorePendingRequests} from '../../services/captureEligibility';
const card=(name,side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,enteredAt:1,counters:{},...over});
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{forceStackTriggers:true});expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const kill=(s,c)=>applyMutations(s,[{type:'MOVE_CARD',cardId:c.instanceId,to:'graveyard'}],s.activePlayer,{forceStackTriggers:true});
const upkeep=(s,side='ai2')=>emitEvent({...s,activePlayer:side,currentPhase:'upkeep'},{type:'upkeep',controller:side},{forceStackTriggers:true}).state;
describe('fresh-pod trigger failures',()=>{
 it.each(SEATS)('%s Slumlord ignores token deaths and creates Rats only for other nontoken creatures',side=>{
  const ogre=card('Ogre Slumlord',side),token=bear('ai3','token',{isToken:true}),other=bear('ai','other');
  let s=fourSeatState({[side+'Battlefield']:[ogre]});s.ai3Battlefield.push(token);s.aiBattlefield.push(other);
  expect(kill(s,token).stack).toEqual([]);
  const dead=kill(s,other);expect(dead.stack).toHaveLength(1);const done=resolve(dead);
  const rat=done[side+'Battlefield'].find(c=>c.isToken&&/Rat/.test(c.typeLine));expect(rat).toBeTruthy();expect(hasKeywordWithStatics(rat,'deathtouch',computeStatics(done))).toBe(true);
  expect(kill(s,ogre).stack).toEqual([]);
 });
 it.each(SEATS)('%s Monument sacrifices an available creature and otherwise sacrifices itself',side=>{
  const monument=card('Eldrazi Monument',side),creature=bear(side);
  const s=fourSeatState({[side+'Battlefield']:[monument,creature]});let done=resolve(upkeep(s,side));
  expect(done[side+'Battlefield'].map(c=>c.name)).toEqual(['Eldrazi Monument']);expect(done[side+'Graveyard'][0].instanceId).toBe(creature.instanceId);
  done=resolve(upkeep(done,side));expect(done[side+'Battlefield']).toEqual([]);expect(done[side+'Graveyard'].some(c=>c.name==='Eldrazi Monument')).toBe(true);
 });
 it('saves a mandatory human creature choice and refuses an empty answer',async()=>{
  const monument=card('Eldrazi Monument'),creature=bear('ai2'),s=human(fourSeatState({ai2Battlefield:[monument,creature]}),'ai2');
  let pending=resolve(upkeep(s));expect(pending.pendingResolutionChoice?.min).toBe(1);expect(canRestorePendingRequests(pending)).toBe(true);expect(canRestorePendingRequests({...pending,pendingResolutionChoice:{...pending.pendingResolutionChoice,min:0}})).toBe(false);expect(answerResolutionChoice(pending,[])).toBe(pending);
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(pending,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);pending=loaded.state;
  for(const side of SEATS)expect(fromView(viewFor(pending,side),side)).toEqual(pending);
  const done=answerResolutionChoice(pending,[creature.instanceId]);expect(done.ai2Graveyard[0].instanceId).toBe(creature.instanceId);expect(done.pendingResolutionChoice).toBeFalsy();
 });
 it('still requires the creature sacrifice after the Monument leaves',()=>{
  const monument=card('Eldrazi Monument'),creature=bear('ai2'),pending=upkeep(fourSeatState({ai2Battlefield:[monument,creature]}));
  const done=resolve(kill(pending,monument));expect(done.ai2Battlefield).toEqual([]);expect(done.ai2Graveyard.map(c=>c.instanceId)).toContain(creature.instanceId);
 });
 it('does not sacrifice the same Monument after control changes or it returns as a new object',()=>{
  const monument=card('Eldrazi Monument'),pending=upkeep(fourSeatState({ai2Battlefield:[monument]}));
  const moved=applyMutations(pending,[{type:'GAIN_CONTROL',cardId:monument.instanceId,controller:'ai3'}],'ai2');expect(resolve(moved).ai3Battlefield[0].instanceId).toBe(monument.instanceId);
  const returned={...pending,ai2Battlefield:[{...monument,enteredAt:2}]};expect(resolve(returned).ai2Battlefield[0].enteredAt).toBe(2);
 });
 it('does not trigger on another seat’s upkeep and allows countering the real trigger',()=>{
  const monument=card('Eldrazi Monument'),s=fourSeatState({ai2Battlefield:[monument]});expect(upkeep(s,'ai3').stack).toEqual([]);
  const pending=upkeep(s);pending.stack=pending.stack.map(i=>({...i,countered:true}));expect(resolve(pending).ai2Battlefield[0].name).toBe('Eldrazi Monument');
 });
 it('a simultaneous wipe lets Slumlord see another nontoken creature but no tokens or itself',()=>{
  const ogre=card('Ogre Slumlord'),other=bear('ai3'),token=bear('ai3','token',{isToken:true});
  let pending=applyMutations(fourSeatState({ai2Battlefield:[ogre],ai3Battlefield:[other,token]}),[{type:'DESTROY_ALL',filter:{types:['creature'],side:'all'}}],'ai2',{forceStackTriggers:true});
  expect(pending.stack).toHaveLength(1);pending=resolve(pending);expect(pending.ai2Battlefield.filter(c=>c.isToken)).toHaveLength(1);
 });
 it('Monument can sacrifice a token without making Slumlord trigger',()=>{
  const monument=card('Eldrazi Monument'),ogre=card('Ogre Slumlord'),token=bear('ai2','token',{isToken:true,cmc:0});
  const done=resolve(upkeep(fourSeatState({ai2Battlefield:[monument,ogre,token]})));expect(done.stack).toEqual([]);expect(done.ai2Battlefield.map(c=>c.name)).toEqual(['Eldrazi Monument','Ogre Slumlord']);
 });

});
