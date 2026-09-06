import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats} from './precon-helpers';
import {applyAiAction} from '../aiExecutor';
import {compileAbilities} from '../abilities';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {answerResolutionChoice} from '../resolutionChoices';
import {viewFor,fromView,swapAction} from '../mirror';
import {emitEvent} from '../events';
import {concedeSeat} from '../elimination';
import {generateDummyActions} from '../../services/dummyAi';
import {findCommanders} from '../../services/deckImport';
const name='Daretti, Scrap Savant';
const setup=(side='ai2',loyalty=3)=>{const s=podState();s.activePlayer=side;s.priorityPlayer=side;s[side+'Battlefield']=[card(name,side,{counters:{loyalty}}),card('Sol Ring',side)];s[side+'Graveyard']=[card('Triplicate Titan',side)];s[side+'Hand']=[card('Forest',side),card('Swamp',side),card('Mountain',side)];s[side+'Library']=[card('Island',side),card('Plains',side),card('Arcane Signet',side)];return s;};
const activate=(s,index,side='ai2',targetId=null)=>{
 const source=s[side+'Battlefield'].find(c=>c.name===name),ability=compileAbilities(source).filter(a=>a.kind==='loyalty')[index];
 const action={type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:ability.id,targetCardId:targetId};
 return fromView(applyAiAction(viewFor(s,side),swapAction(action,side,'ai')).state,side);
};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const move=(s,id,to='graveyard',side='ai2')=>applyMutations(s,[{type:'MOVE_CARD',cardId:id,to}],side);
const emblem=(side='ai2')=>resolve(activate(setup(side,10),2,side));
const end=(s,side='ai3')=>emitEvent({...s,currentPhase:'end',activePlayer:side},{type:'endStep',controller:side},{}).state;

describe('Daretti loyalty choices',()=>{
 it('its printed commander permission is offered at deck setup and is not a resolving effect',()=>{
  const c=card(name);expect(findCommanders([c]).map(c=>c.name)).toEqual([name]);expect(compileAbilities(c).at(-1)).toMatchObject({kind:'property',property:'commanderPermission'});
 });
 it('practice AI chooses the ultimate when payable and uses artifact recursion otherwise',()=>{
  const high=setup('ai',10);high.aiHand=[];const ultimate=compileAbilities(high.aiBattlefield[0]).find(a=>a.effects?.[0]?.kind==='artifactReturnEmblem');
  expect(generateDummyActions(high).actions.some(a=>a.type==='ACTIVATE_ABILITY'&&a.abilityId===ultimate.id)).toBe(true);
  const low=setup('ai',3);low.aiHand=[];const recursion=compileAbilities(low.aiBattlefield[0]).find(a=>a.effects?.[0]?.kind==='sacrificeReanimate');
  expect(generateDummyActions(low).actions.some(a=>a.type==='ACTIVATE_ABILITY'&&a.abilityId===recursion.id&&a.targetCardId==='ai_Triplicate Titan')).toBe(true);
 });
 it.each(seats)('%s pays +2 before priority and discards/draws only on resolution',side=>{
  const s=activate(setup(side),0,side);expect(s[side+'Battlefield'][0].counters.loyalty).toBe(5);expect(s[side+'Hand']).toHaveLength(3);expect(s.stack).toHaveLength(1);
  const done=resolve(s);expect(done[side+'Graveyard'].map(c=>c.name)).toEqual(['Triplicate Titan','Forest','Swamp']);expect(done[side+'Hand'].map(c=>c.name)).toEqual(['Mountain','Island','Plains']);
 });
 it.each([0,1,2])('human chooses to discard %s cards on resolution',n=>{
  let s=activate(setup('player'),0,'player');s.seats.player.kind='human';s=resolve(s);expect(s.pendingResolutionChoice).toMatchObject({min:0,max:2});
  const ids=s.playerHand.slice(0,n).map(c=>c.instanceId);s=answerResolutionChoice(JSON.parse(JSON.stringify(s)),ids);expect(s.playerGraveyard).toHaveLength(1+n);expect(s.playerHand).toHaveLength(3);expect(s.playerLibrary).toHaveLength(3-n);
 });
 it('a countered +2 keeps its loyalty payment without discarding or drawing',()=>{
  let s=activate(setup(),0);s.stack[0].countered=true;s=resolve(s);expect(s.ai2Hand).toHaveLength(3);expect(s.ai2Library).toHaveLength(3);expect(s.ai2Battlefield[0].counters.loyalty).toBe(5);
 });
 it.each(seats)('%s announces the graveyard target before paying -2, then sacrifices an artifact',side=>{
  const s=activate(setup(side),1,side,side+'_Triplicate Titan');expect(s.stack[0].targetCardId).toBe(side+'_Triplicate Titan');expect(s[side+'Battlefield'][0].counters.loyalty).toBe(1);expect(s[side+'Battlefield'].some(c=>c.name==='Sol Ring')).toBe(true);
  const done=resolve(s);expect(done[side+'Battlefield'].map(c=>c.name)).toEqual([name,'Triplicate Titan']);expect(done[side+'Graveyard'].map(c=>c.name)).toEqual(['Sol Ring']);
 });
 it('cannot announce an artifact that will only reach the graveyard through the sacrifice',()=>{
  const s=activate(setup(),1,'ai2','ai2_Sol Ring');expect(s.stack).toEqual([]);expect(s.ai2Battlefield[0].counters.loyalty).toBe(3);
 });
 it('no legal graveyard target on resolution means no sacrifice',()=>{
  let s=activate(setup(),1,'ai2','ai2_Triplicate Titan');s=move(s,'ai2_Triplicate Titan','exile');s=resolve(s);expect(s.ai2Battlefield.some(c=>c.name==='Sol Ring')).toBe(true);
 });
 it('an artifact is required at resolution, and losing it prevents the return',()=>{
  let s=activate(setup(),1,'ai2','ai2_Triplicate Titan');s=move(s,'ai2_Sol Ring','exile');s=resolve(s);expect(s.ai2Graveyard[0].name).toBe('Triplicate Titan');
 });
 it('the human sacrifices only on resolution and cannot decline when an artifact is available',()=>{
  let s=activate(setup('player'),1,'player','player_Triplicate Titan');s.seats.player.kind='human';s=resolve(s);expect(s.pendingResolutionChoice).toMatchObject({min:1,max:1});expect(answerResolutionChoice(s,[])).toBe(s);
  s=answerResolutionChoice(s,['player_Sol Ring']);expect(s.playerBattlefield.map(c=>c.name)).toEqual([name,'Triplicate Titan']);
 });
});

describe('Daretti persistent emblem and delayed return',()=>{
 it.each(seats)('%s pays ten loyalty, loses Daretti, and gets a persistent emblem on resolution',side=>{
  let s=activate(setup(side,10),2,side);expect(s[side+'Battlefield'].some(c=>c.name===name)).toBe(false);expect(s.emblems).toBeUndefined();s=resolve(s);expect(s.emblems).toMatchObject([{controller:side,kind:'artifactEndStepReturn'}]);expect(fromView(viewFor(s,'ai3'),'ai3')).toEqual(s);
 });
 it('artifact death creates a counterable emblem trigger, then a separate next-end-step trigger',()=>{
  let s=move(emblem(),'ai2_Sol Ring');expect(s.stack).toHaveLength(1);expect(s.delayedDepartures||[]).toEqual([]);s=resolve(s);expect(s.delayedDepartures).toHaveLength(1);expect(s.ai2Battlefield).toEqual([]);
  s=end(s);expect(s.stack).toHaveLength(1);expect(s.stack[0].card.delayedDeparture.action).toBe('return');expect(s.delayedDepartures).toEqual([]);s=resolve(s);expect(s.ai2Battlefield[0].name).toBe('Sol Ring');
 });
 it.each(['emblem','delayed'])('countering the %s trigger prevents that return',which=>{
  let s=move(emblem(),'ai2_Sol Ring');if(which==='delayed'){s=resolve(s);s=end(s);}s.stack[0].countered=true;s=resolve(s);s=end(s,'player');expect(s.stack).toEqual([]);expect(s.ai2Battlefield).toEqual([]);
 });
 it('a card leaving and returning to the graveyard is a different object',()=>{
  let s=resolve(move(emblem(),'ai2_Sol Ring'));s=move(s,'ai2_Sol Ring','hand');s=move(s,'ai2_Sol Ring');s=resolve(end(s));expect(s.ai2Battlefield).toEqual([]);
 });
 it('uses whose graveyard the artifact entered, regardless of its battlefield controller',()=>{
  let s=emblem('player');s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'player_Sol Ring',controller:'ai3'}],'ai3');s=move(s,'player_Sol Ring');expect(s.stack[0].controller).toBe('player');s=resolve(s);s=resolve(end(s));expect(s.playerBattlefield[0].name).toBe('Sol Ring');expect(s.ai3Battlefield).toEqual([]);
 });
 it('a death during an end step waits until the following end step',()=>{
  let s=end(emblem());s=resolve(move(s,'ai2_Sol Ring'));const again=end(s);expect(again.stack).toEqual([]);s=end({...s,turnNumber:5},'player');expect(s.stack).toHaveLength(1);s=resolve(s);expect(s.ai2Battlefield[0].name).toBe('Sol Ring');
 });
 it('multiple emblems trigger independently but return the card only once',()=>{
  let s=emblem();s.emblems=[...s.emblems,{...s.emblems[0],id:'second'}];s=move(s,'ai2_Sol Ring');expect(s.stack).toHaveLength(2);s=resolve(resolve(s));s=end(s);expect(s.stack).toHaveLength(2);s=resolve(resolve(s));expect(s.ai2Battlefield.map(c=>c.name)).toEqual(['Sol Ring']);
 });
 it('exile does not create a graveyard trigger, and concession removes the emblem',()=>{
  let s=move(emblem(),'ai2_Sol Ring','exile');expect(s.stack).toEqual([]);s=concedeSeat(s,'ai2');expect(s.emblems).toEqual([]);
 });
});
