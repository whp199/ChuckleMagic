import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats,creature} from './precon-helpers';
import {enterBattlefield,applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {chooseZoneTriggerTarget,zoneTargetCandidates,announcedTriggerSpec} from '../zoneTargets';
import {answerResolutionChoice} from '../resolutionChoices';
import {computeStatics,effectiveStats} from '../statics';
import {effectiveTypeLine} from '../replacements';
import {viewFor,fromView} from '../mirror';
import {imprintKey} from '../imprint';
import {passPriority} from '../priority';

const setup=(side='ai2',victim='Triplicate Titan')=>{const s=podState();const other=seats.find(id=>id!==side);s[other+'Battlefield']=[card(victim,other)];return enterBattlefield(s,card('Duplicant',side),side,{});};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const dupe=(s,side='ai2')=>s[side+'Battlefield'].find(c=>c.name==='Duplicant');
const stats=(s,side='ai2')=>effectiveStats(s,dupe(s,side));

describe('Duplicant linked exile and characteristics',()=>{
 it.each(seats)('%s announces its creature and imprints its exiled characteristics after priority',side=>{
  const other=seats.find(id=>id!==side),s=setup(side);expect(s.stack).toHaveLength(1);expect(s.stack[0].targetCardId).toBe(other+'_Triplicate Titan');expect(stats(s,side)).toMatchObject({power:2,toughness:4});
  const done=resolve(s);expect(done[other+'Exile'][0].name).toBe('Triplicate Titan');expect(stats(done,side)).toMatchObject({power:9,toughness:9});expect(effectiveTypeLine(dupe(done,side),computeStatics(done))).toBe('Artifact Creature — Shapeshifter Golem');expect(done.stack).toEqual([]);
  expect(fromView(viewFor(done,'ai3'),'ai3')).toEqual(done);
 });
 it('uses printed exiled values without the victim’s battlefield counters, pumps, or keywords',()=>{
  const s=setup();s.playerBattlefield[0]={...s.playerBattlefield[0],counters:{'+1/+1':5},tempPower:7,tempToughness:8};const done=resolve(s);
  expect(stats(done)).toMatchObject({power:9,toughness:9});expect(dupe(done).keywords).not.toContain('Flying');expect(dupe(done).name).toBe('Duplicant');expect(dupe(done).cmc).toBe(6);
 });
 it('its own counters and anthems apply after the linked base values',()=>{
  let s=resolve(setup());s=applyMutations(s,[{type:'ADD_COUNTER',cardId:dupe(s).instanceId,counterType:'+1/+1',amount:2}],'ai2');expect(stats(s)).toMatchObject({power:11,toughness:11});
 });
 it('a type anthem sees the imprinted types',()=>{
  const s=setup('ai2','Steel Hellkite');s.ai2Battlefield.push({instanceId:'lord',name:'Dragon Lord',typeLine:'Creature — Human',power:1,toughness:1,rulesText:'Dragon creatures you control get +1/+1.'});
  const done=resolve(s);expect(stats(done)).toMatchObject({power:6,toughness:6});expect(effectiveTypeLine(dupe(done),computeStatics(done))).toContain('Dragon');
 });
 it('star values continue to update while the creature card is in exile',()=>{
  const seed=podState();seed.playerBattlefield=[card('Consuming Aberration','player')];seed.aiGraveyard=[card('Anger','ai')];const s=enterBattlefield(seed,card('Duplicant'),'ai2',{});let done=resolve(s);expect(stats(done)).toMatchObject({power:1,toughness:1});
  done={...done,ai3Graveyard:[card('Sun Titan','ai3')]};expect(stats(done)).toMatchObject({power:2,toughness:2});
 });
 it('an animated noncreature artifact is exiled but supplies no creature-card characteristics',()=>{
  let s=podState();s.playerBattlefield=[card('Sol Ring','player')];s=applyMutations(s,[{type:'ANIMATE_PERMANENT',cardIds:['player_Sol Ring'],power:6,toughness:6,subtypes:['Robot']}],'player');
  s=enterBattlefield(s,card('Duplicant'),'ai2',{});const done=resolve(s);expect(done.playerExile[0].typeLine).toBe('Artifact');expect(stats(done)).toMatchObject({power:2,toughness:4});
 });
 it.each(['countered','protected','removed'])('does not exile a %s target or choose a new one',reason=>{
  let s=setup();if(reason==='countered')s.stack[0].countered=true;if(reason==='protected')s.playerBattlefield[0].shroud=true;if(reason==='removed')s=applyMutations(s,[{type:'MOVE_CARD',cardId:'player_Triplicate Titan',to:'hand'}],'player');
  const done=resolve(s);expect(done.playerExile).toEqual([]);expect(stats(done)).toMatchObject({power:2,toughness:4});
 });
 it('can still exile when Duplicant leaves, but a new Duplicant does not inherit the link',()=>{
  let s=setup();s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_Duplicant',to:'exile'}],'ai2');s=resolve(s);expect(s.playerExile[0].name).toBe('Triplicate Titan');
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_Duplicant',to:'battlefield'}],'ai2');expect(stats(s)).toMatchObject({power:2,toughness:4});
 });
 it('tracks the latest of multiple imprints and falls back when that card leaves exile',()=>{
  let s=setup();const first=s.stack[0];s.playerBattlefield.push(card('Anger','player'));s.stack.push({...first,instanceId:'copy',targetCardId:'player_Anger'});
  s=resolve(s);expect(stats(s)).toMatchObject({power:2,toughness:2});s=resolve(s);expect(stats(s)).toMatchObject({power:9,toughness:9});
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:'player_Triplicate Titan',to:'hand'}],'player');expect(stats(s)).toMatchObject({power:2,toughness:2});
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:'player_Anger',to:'graveyard'}],'player');expect(stats(s)).toMatchObject({power:2,toughness:4});expect(s.playerGraveyard[0].imprintedBy).toBeUndefined();
 });
 it('losing its printed abilities suspends the characteristic effect',()=>{
  const s=resolve(setup());s.ai2Battlefield=[...s.ai2Battlefield,{instanceId:'song',name:'Song of the Dryads',typeLine:'Enchantment — Aura',rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.',attachedTo:'ai2_Duplicant'}];
  expect(effectiveTypeLine(dupe(s),computeStatics(s))).toBe('Land — Forest');
 });
 it('rechecks the exile zone when its array changes on a working state object',()=>{
  const s=resolve(setup());expect(stats(s).power).toBe(9);s.playerExile=[];expect(stats(s).power).toBe(2);
 });
 it('does not inherit another source’s linked exile',()=>{
  const s=podState();s.ai2Battlefield=[card('Duplicant')];s.playerExile=[card('Triplicate Titan','player',{imprintedBy:imprintKey(card('Duplicant','ai3')),imprintOrdinal:1})];expect(stats(s).power).toBe(2);
 });
});

describe('human Duplicant decisions',()=>{
 const human=()=>{const s=podState();s.seats.player.kind='human';s.ai3Battlefield=[card('Triplicate Titan','ai3'),creature('token',{isToken:true})];return enterBattlefield(s,card('Duplicant','player'),'player',{});};
 it.each([0,1])('announces a nontoken creature, then may choose option %s on resolution',answer=>{
  let s=human();expect(s.pendingZoneTarget).toMatchObject({controller:'player'});expect(zoneTargetCandidates(s,announcedTriggerSpec(s.stack[0]),'player').map(c=>c.instanceId)).not.toContain('token');
  s=chooseZoneTriggerTarget(s,'ai3_Triplicate Titan');s=resolve(s);expect(s.pendingResolutionChoice).toMatchObject({resumeKey:'imprintExile',who:'player'});expect(s.ai3Exile).toEqual([]);expect(passPriority(s).action).toBe('NONE');
  s=answerResolutionChoice(JSON.parse(JSON.stringify(s)),answer);expect(s.ai3Exile).toHaveLength(answer===0?1:0);expect(stats(s,'player').power).toBe(answer===0?9:2);expect(s.pendingResolutionChoice).toBeNull();
 });
});
