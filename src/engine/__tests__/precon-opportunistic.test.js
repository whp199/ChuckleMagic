import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats,creature} from './precon-helpers';
import {enterBattlefield,applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {chooseZoneTriggerTarget,zoneTargetCandidates,announcedTriggerSpec} from '../zoneTargets';
import {computeStatics,hasLostAllAbilities,effectiveStats} from '../statics';
import {canDeclareAttacker,getManaProduction,hasKeywordWithStatics} from '../../services/rules';
import {blockPairError} from '../../services/combat';
import {viewFor,fromView} from '../mirror';
import {phaseOutPermanents,phaseInFor} from '../phasing';
import {progressPhase} from '../../services/gameEngine';
import {findPermanent} from '../seats';
import {settleLinkedControl} from '../linkedControl';
import {emitEvent} from '../events';
import {protectionFrom} from '../targeting';
import {concedeSeat} from '../elimination';

const name='Opportunistic Dragon',victimName='Audacious Reshapers';
const setup=(side='ai2',victim=victimName)=>{const s=podState(),other=seats.find(id=>id!==side);s[other+'Battlefield']=[card(victim,other)];return enterBattlefield(s,card(name,side),side,{});};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const target=s=>findPermanent(s,'player_'+victimName);
const assertLocked=(s,id)=>{const c=findPermanent(s,id).card,map=computeStatics(s);expect(hasLostAllAbilities(map,c)).toBe(true);expect(canDeclareAttacker({...c,summoningSickness:false},map).ok).toBe(false);expect(blockPairError(creature('attacker'),c,map)).toMatch(/can't block/);};
const move=(s,id,to='graveyard')=>applyMutations(s,[{type:'MOVE_CARD',cardId:id,to}],'ai2');

describe('Opportunistic Dragon source-bound control and restrictions',()=>{
 it.each(seats)('%s announces an opposing Human and controls it only on resolution',side=>{
  const other=seats.find(id=>id!==side),s=setup(side);expect(s.stack).toHaveLength(1);expect(s.stack[0].targetCardId).toBe(other+'_'+victimName);expect(s[other+'Battlefield']).toHaveLength(1);
  let done=resolve(s);expect(findPermanent(done,other+'_'+victimName).seat).toBe(side);expect(findPermanent(done,other+'_'+victimName).card.owner).toBe(other);assertLocked(done,other+'_'+victimName);
  expect(fromView(viewFor(done,'ai3'),'ai3')).toEqual(done);
  done=move(done,side+'_'+name);expect(findPermanent(done,other+'_'+victimName).seat).toBe(other);expect(hasLostAllAbilities(computeStatics(done),findPermanent(done,other+'_'+victimName).card)).toBe(false);
 });
 it('accepts artifacts and current Human types/changelings, but not own or protected permanents',()=>{
  const s=podState();s.playerBattlefield=[card('Sol Ring','player'),card('Triplicate Titan','player'),creature('changeling',{keywords:['Changeling']}),creature('elf'),creature('protected',{typeLine:'Creature — Human',shroud:true}),creature('phased',{typeLine:'Creature — Human',phasedOut:true})];s.ai2Battlefield=[card('Sol Ring')];
  const entered=enterBattlefield(s,card(name),'ai2',{}),spec=announcedTriggerSpec(entered.stack[0]);expect(zoneTargetCandidates(entered,spec,'ai2').map(c=>c.instanceId)).toEqual(['player_Sol Ring','player_Triplicate Titan','changeling']);
 });
 it.each(['countered','shroud','type changed','target leaves','controlled by caster'])('rechecks its announced target after %s',reason=>{
  let s=setup();if(reason==='countered')s.stack[0].countered=true;
  if(reason==='shroud')s.playerBattlefield=s.playerBattlefield.map(c=>({...c,shroud:true}));
  if(reason==='type changed')s.playerBattlefield=s.playerBattlefield.map(c=>({...c,typeLine:'Creature — Elf'}));
  if(reason==='target leaves')s=move(s,'player_'+victimName,'hand');
  if(reason==='controlled by caster')s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'player_'+victimName,controller:'ai2'}],'ai2');
  const done=resolve(s);expect((target(done)?.card.controlEffects||[]).some(e=>e.lockAbilitiesAndCombat)).toBe(false);
 });
 it.each(['removed','blinked','phased'])('does nothing when the original source already %s',reason=>{
  let s=setup();if(reason==='phased')s=phaseOutPermanents(s,['ai2_'+name]).state;else s=move(s,'ai2_'+name,'exile');
  const original=s.stack[0];if(reason==='blinked'){s=move(s,'ai2_'+name,'battlefield');s.stack=[original];}
  s=resolve(s);expect(target(s).seat).toBe('player');expect(target(s).card.controlEffects).toBeUndefined();
 });
 it('does not end when the Dragon changes controllers or loses abilities',()=>{
  let s=resolve(setup());s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'ai2_'+name,controller:'ai3'}],'ai3');expect(target(s).seat).toBe('ai2');assertLocked(s,'player_'+victimName);
  s=applyMutations(s,[{type:'BECOME_VANILLA_CREATURE',cardId:'ai2_'+name,color:'green',subtype:'Elk',power:3,toughness:3}],'ai3');expect(target(s).seat).toBe('ai2');assertLocked(s,'player_'+victimName);
 });
 it('a later indefinite takeover keeps control, but the earlier restriction persists until its source leaves',()=>{
  let s=resolve(setup());s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'player_'+victimName,controller:'ai3'}],'ai3');expect(target(s).seat).toBe('ai3');assertLocked(s,'player_'+victimName);
  s=move(s,'ai2_'+name);expect(target(s).seat).toBe('ai3');expect(hasLostAllAbilities(computeStatics(s),target(s).card)).toBe(false);
 });
 it('an expiring temporary takeover restores the earlier Dragon effect and its restrictions',()=>{
  let s=resolve(setup());s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'player_'+victimName,controller:'ai3',duration:'endOfTurn',untap:true,haste:true}],'ai3');assertLocked(s,'player_'+victimName);
  s=progressPhase({...s,currentPhase:'end'});expect(target(s).seat).toBe('ai2');assertLocked(s,'player_'+victimName);s=move(s,'ai2_'+name);expect(target(s).seat).toBe('player');
 });
 it('returns to the actual previous controller rather than the owner',()=>{
  let s=podState();s.aiBattlefield=[card(victimName,'player')];s=enterBattlefield(s,card(name),'ai2',{});s=resolve(s);s=move(s,'ai2_'+name);expect(target(s).seat).toBe('ai');
 });
 it('forgets an expired underlying effect while a later theft remains active',()=>{
  let s=resolve(setup());s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'player_'+victimName,controller:'ai3',duration:'endOfTurn'}],'ai3');s=move(s,'ai2_'+name);expect(target(s).seat).toBe('ai3');
  s=settleLinkedControl(s,{endOfTurn:true});expect(target(s).seat).toBe('player');
 });
 it('phasing out the Dragon ends the effect permanently; phasing the target does not',()=>{
  let s=resolve(setup());s=phaseOutPermanents(s,['player_'+victimName]).state;s=phaseInFor(s,'ai2');expect(target(s).seat).toBe('ai2');assertLocked(s,'player_'+victimName);
  s=phaseOutPermanents(s,['ai2_'+name]).state;expect(target(s).seat).toBe('player');s=phaseInFor(s,'ai2');expect(target(s).seat).toBe('player');expect(target(s).card.controlEffects).toBeUndefined();
 });
 it('a stolen mana rock cannot make mana, and regains its ability after release',()=>{
  let s=resolve(setup('ai2','Sol Ring'));const id='player_Sol Ring';expect(getManaProduction(findPermanent(s,id).card,{staticsMap:computeStatics(s)})).toBeNull();
  s=move(s,'ai2_'+name);expect(getManaProduction(findPermanent(s,id).card,{staticsMap:computeStatics(s)})).toBeTruthy();
 });
 it('a keyword granted after the loss applies, and still cannot permit attacking or blocking',()=>{
  let s=resolve(setup());s=applyMutations(s,[{type:'GRANT_TEMP',cardIds:['player_'+victimName],flags:['haste','flying']}],'ai2');
  expect(hasKeywordWithStatics(target(s).card,'flying',computeStatics(s))).toBe(true);assertLocked(s,'player_'+victimName);
  s=progressPhase({...s,currentPhase:'end'});expect(hasKeywordWithStatics(target(s).card,'flying',computeStatics(s))).toBe(false);
 });
 it('temporary protection distinguishes grants before and after losing abilities',()=>{
  let s=setup();s=applyMutations(s,[{type:'GRANT_TEMP',cardIds:['player_'+victimName],protection:['blue']}],'player');s=resolve(s);
  expect(protectionFrom(target(s).card,computeStatics(s))).toEqual([]);
  s=applyMutations(s,[{type:'GRANT_TEMP',cardIds:['player_'+victimName],protection:['green']}],'ai2');expect(protectionFrom(target(s).card,computeStatics(s))).toEqual(['green']);
  s=move(s,'ai2_'+name);expect(protectionFrom(target(s).card,computeStatics(s))).toEqual(['blue','green']);
 });
 it('a departed thief’s control ends even beneath another temporary takeover',()=>{
  let s=resolve(setup());s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'player_'+victimName,controller:'ai3',duration:'endOfTurn'}],'ai3');s=concedeSeat(s,'ai2');expect(target(s).seat).toBe('ai3');
  s=settleLinkedControl(s,{endOfTurn:true});expect(target(s).seat).toBe('player');expect(target(s).card.controlEffects).toBeUndefined();
 });
 it('restores an earlier source-bound theft if that source remains under its controller',()=>{
  let s=podState();s.playerBattlefield=[card(victimName,'player')];s.aiBattlefield=[creature('flayer')];s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'player_'+victimName,controller:'ai',sourceId:'flayer'}],'ai');
  s=resolve(enterBattlefield(s,card(name),'ai2',{}));s=move(s,'ai2_'+name);expect(target(s).seat).toBe('ai');
  s=move(s,'flayer');expect(target(s).seat).toBe('player');
 });
 it('a stolen anthem source stops granting its static bonus',()=>{
  const s=podState();s.playerBattlefield=[{...card(victimName,'player'),rulesText:'Creatures you control get +1/+1.'}];s.ai2Battlefield=[creature('bear')];let done=resolve(enterBattlefield(s,card(name),'ai2',{}));expect(effectiveStats(done,findPermanent(done,'bear').card)).toMatchObject({power:3,toughness:3});
  done=move(done,'ai2_'+name);expect(effectiveStats(done,target(done).card).power).toBe(4);
 });
 it('does not let a stolen listener observe the Dragon’s death',()=>{
  const s=podState();s.playerBattlefield=[{...card(victimName,'player'),rulesText:'Whenever another creature you control dies, draw a card.'}];s.ai2Library=[card('Forest')];
  let done=resolve(enterBattlefield(s,card(name),'ai2',{}));done=move(done,'ai2_'+name);expect(done.ai2Hand).toEqual([]);expect(done.stack).toEqual([]);
 });
 it('does not trigger printed entry or upkeep abilities while locked',()=>{
  let s=resolve(setup('ai2','Triplicate Titan'));const c=findPermanent(s,'player_Triplicate Titan').card;expect(hasKeywordWithStatics(c,'flying',computeStatics(s))).toBe(false);
  s.ai2Battlefield=s.ai2Battlefield.map(c=>c.instanceId==='player_Triplicate Titan'?{...c,rulesText:'At the beginning of your upkeep, draw a card.'}:c);s.ai2Library=[card('Forest')];s=emitEvent(s,{type:'upkeep',controller:'ai2'},{}).state;expect(s.ai2Hand).toEqual([]);
 });
 it('a target changing zones loses the old restriction and control history',()=>{
  let s=resolve(setup());s=move(s,'player_'+victimName,'exile');expect(s.playerExile[0].controlEffects).toBeUndefined();s=move(s,'player_'+victimName,'battlefield');expect(target(s).seat).toBe('player');expect(hasLostAllAbilities(computeStatics(s),target(s).card)).toBe(false);
 });
 it('human target announcement remains readable across a JSON save',()=>{
  let s=podState();s.seats.player.kind='human';s.ai3Battlefield=[card('Sol Ring','ai3')];s=enterBattlefield(s,card(name,'player'),'player',{});expect(s.pendingZoneTarget).toBeTruthy();
  s=chooseZoneTriggerTarget(JSON.parse(JSON.stringify(s)),'ai3_Sol Ring');s=resolve(s);expect(findPermanent(s,'ai3_Sol Ring').seat).toBe('player');assertLocked(s,'ai3_Sol Ring');
 });
});
