import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-counter-grants.json';
import {fourSeatState,SEATS,human} from './deckd.fixture';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {chooseZoneTriggerTarget,announcedTriggerSpec} from '../zoneTargets';
import {effectiveStats} from '../statics';
import {hasKeyword} from '../../services/rules';
import {progressPhase} from '../../services/gameEngine';
import {viewFor,fromView} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
const card=(name,side='ai2',extra={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,counters:{},tapped:false,summoningSickness:false,...extra});
const setup=(side='ai2')=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Battlefield']:[card('Felidar Retreat',side),card('Grizzly Bears',side)],[side+'Hand']:[card('Forest',side)]});
const land=s=>applyMutations(s,[{type:'MOVE_CARD',cardId:s.activePlayer+'_Forest',to:'battlefield',controller:s.activePlayer}],s.activePlayer);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const bear=(s,side=s.activePlayer)=>s[side+'Battlefield'].find(c=>c.name==='Grizzly Bears');
const counters=s=>chooseZoneTriggerTarget(s,'mode_1');
describe('announced untargeted modes and counters followed by a temporary grant',()=>{
 it.each(SEATS)('%s can announce either mode before any effect resolves',side=>{
  const ai=land(setup(side));expect(ai.stack[0].chosenModes).toEqual([0]);expect(ai[side+'Battlefield']).toHaveLength(3);expect(resolve(ai)[side+'Battlefield'].some(c=>c.isToken&&Number(c.power)===2)).toBe(true);
  let s=land(human(setup(side),side));expect(s.pendingZoneTarget.controller).toBe(side);expect(announcedTriggerSpec(s.stack[0]).zone).toBe('modes');expect(bear(s).counters).toEqual({});
  expect(chooseZoneTriggerTarget(s,'mode_7')).toBe(s);s=counters(s);expect(s.pendingZoneTarget).toBeNull();expect(s.stack[0].chosenModes).toEqual([1]);expect(bear(s).counters).toEqual({});
  s=resolve(s);expect(bear(s).counters['+1/+1']).toBe(1);expect(hasKeyword(bear(s),'vigilance')).toBe(true);expect(s.pendingResolutionChoice).toBeFalsy();
 });
 it('uses the creatures present at resolution, excludes opponents, phased objects and effective noncreatures',()=>{
  let s=counters(land(human(setup('player'),'player')));s.playerBattlefield.push(card('Grizzly Bears','player',{instanceId:'new_bear'}),card('Grizzly Bears','player',{instanceId:'phased_bear',phasedOut:true}),card('Grizzly Bears','player',{instanceId:'land_bear'}));s.aiBattlefield=[card('Grizzly Bears','ai'),card('Song of the Dryads','ai',{attachedTo:'land_bear'})];
  s=resolve(s);expect(s.playerBattlefield.filter(c=>c.counters?.['+1/+1']).map(c=>c.instanceId)).toEqual(['player_Grizzly Bears','new_bear']);expect(s.aiBattlefield[0].counters).toEqual({});
  s.playerBattlefield.push(card('Grizzly Bears','player',{instanceId:'later_bear'}));expect(hasKeyword(s.playerBattlefield.at(-1),'vigilance')).toBe(false);
 });
 it('doubles counters, retains them after cleanup, and removes only the temporary vigilance',()=>{
  let s=setup('player');s.playerBattlefield.push(card('Doubling Season','player'));s=resolve(counters(land(human(s,'player'))));expect(bear(s).counters['+1/+1']).toBe(2);expect(effectiveStats(s,bear(s)).power).toBe(4);
  s=progressPhase({...s,currentPhase:'cleanup'});expect(bear(s,'player').counters['+1/+1']).toBe(2);expect(hasKeyword(bear(s,'player'),'vigilance')).toBe(false);
 });
 it('allows the counter mode with an empty board, resolves after source removal, and does nothing when countered',()=>{
  let s=setup('player');s.playerBattlefield=s.playerBattlefield.slice(0,1);s=resolve(counters(land(human(s,'player'))));expect(s.stack).toHaveLength(0);expect(s.pendingResolutionChoice).toBeFalsy();
  s=counters(land(human(setup('player'),'player')));s=applyMutations(s,[{type:'MOVE_CARD',cardId:'player_Felidar Retreat',to:'exile'}],'player');s=resolve(s);expect(bear(s).counters['+1/+1']).toBe(1);
  s=counters(land(human(setup('player'),'player')));s.stack[0].countered=true;s=resolve(s);expect(bear(s).counters).toEqual({});
 });
 it('restores both an unchosen announcement and an announced copied mode without choosing again',async()=>{
  let s=land(human(setup('player'),'player'));expect(canRestorePendingRequests(s)).toBe(true);let saved=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(saved.warnings).toEqual([]);s=counters(saved.state);
  s.stack.push({...s.stack[0],instanceId:'copied_mode',card:{...s.stack[0].card,isCopy:true}});saved=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(saved.warnings).toEqual([]);s=saved.state;
  for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);s=resolve(resolve(s));expect(bear(s).counters['+1/+1']).toBe(2);expect(s.pendingZoneTarget).toBeNull();
 });
});
