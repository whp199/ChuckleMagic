import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats,creature} from './precon-helpers';
import {canCastNow,parseManaCost,totalManaCost} from '../../services/rules';
import {effectiveCost} from '../statics';
import {requiredFlashCost} from '../castingTiming';
import {respondableOptions} from '../priority';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {compiledSpellTargetSpec,compileAbilities,triggerTargetSpec} from '../abilities';
import {stampPlayerProtection} from '../playerProtection';
import {zoneTargetCandidates} from '../zoneTargets';
import {answerResolutionChoice} from '../resolutionChoices';
import {loadScenario,toScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {stackCopy} from '../stackCopies';
import {copyTargetPatch} from '../copyTargets';

const setup=(name,side='ai2')=>{
 const s=podState();s.activePlayer=side;s.priorityPlayer=side;s.entryOrdinal=10;s[side+'Hand']=[card(name,side)];
 for(const seat of seats)s[seat+'Library']=Array.from({length:10},(_,i)=>card('Mountain',seat,{instanceId:seat+'_library_'+i}));
 s[side+'ManaPool']={W:2,C:8};return s;
};
const cast=(s,name,side='ai2',extra={})=>fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:side+'_'+name,...extra},side,'ai')).state,side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const move=(s,id,to)=>applyMutations(s,[{type:'MOVE_CARD',cardId:id,to}],s.activePlayer);

describe('Rout additional flash payment',()=>{
 it.each(seats)('%s can cast in response during an opposing turn for seven mana',side=>{
  let s=setup('Rout',side);s.activePlayer=seats.find(x=>x!==side);s.currentPhase='declareBlockers';
  s.stack=[{instanceId:'response',card:card('Sol Ring',s.activePlayer),controller:s.activePlayer}];
  s[side+'Battlefield']=[creature('bear',{owner:side,regenerationShields:1})];s[side+'ManaPool']={W:2,C:5};
  expect(canCastNow(s[side+'Hand'][0],s,side).ok).toBe(true);expect(requiredFlashCost(s[side+'Hand'][0],s,side)).toBe('{2}');
  expect(respondableOptions(s,side).spells.map(x=>x.card.name)).toContain('Rout');
  s=cast(s,'Rout',side);expect(s.stack).toHaveLength(2);expect(s[side+'ManaPool']).toMatchObject({W:0,C:0});
  s=resolve(s);expect(s[side+'Battlefield']).toEqual([]);expect(s[side+'Graveyard'].map(c=>c.name)).toEqual(['bear','Rout']);expect(s.stack).toHaveLength(1);
 });
 it('five mana suffices at sorcery timing, but not in response or on another turn',()=>{
  const s=setup('Rout');s.ai2ManaPool={W:2,C:3};
  expect(cast(s,'Rout').stack).toHaveLength(1);
  for(const changed of [{currentPhase:'end'},{activePlayer:'ai3'},{stack:[{instanceId:'other',card:card('Sol Ring','ai3'),controller:'ai3'}]}]){
   const next={...s,...changed};expect(respondableOptions(next,'ai2').spells).toEqual([]);
   expect(cast(next,'Rout').ai2Hand).toHaveLength(1);expect(cast(next,'Rout').ai2ManaPool).toEqual(s.ai2ManaPool);
  }
 });
 it('a standing flash permission removes the surcharge and its loss restores it',()=>{
  const s=setup('Rout');s.activePlayer='ai3';s.currentPhase='end';s.ai2ManaPool={W:2,C:3};s.ai2Battlefield=[card('Leyline of Anticipation','ai2')];
  expect(requiredFlashCost(s.ai2Hand[0],s,'ai2')).toBeNull();expect(cast(s,'Rout').stack).toHaveLength(1);
  s.ai2Battlefield[0]={...s.ai2Battlefield[0],phasedOut:true};expect(cast(s,'Rout').stack).toEqual([]);
 });
 it('adds flash before cost reductions, and does not add it to casting during resolution',()=>{
  const s=setup('Rout');s.activePlayer='ai3';s.currentPhase='end';
  s.ai2Battlefield=[creature('reducer',{owner:'ai2',rulesText:'Spells you cast cost {1} less to cast.'})];
  expect(totalManaCost(effectiveCost(s.ai2Hand[0],parseManaCost('{3}{W}{W}'),s,'ai2'))).toBe(6);
  s.stack=[{instanceId:'permission',card:card('Sol Ring','ai2'),controller:'ai2'}];
  s.pendingResolutionCast={controller:'ai2',sourceItemId:'permission',sourceZone:'Hand',cardIds:[s.ai2Hand[0].instanceId]};
  expect(requiredFlashCost(s.ai2Hand[0],s,'ai2')).toBeNull();
 });
 it('a free mana cost does not waive the extra flash payment',()=>{
  const s=setup('Rout');s.activePlayer='ai3';s.currentPhase='end';const spell=s.ai2Hand[0];
  expect(totalManaCost(effectiveCost(spell,parseManaCost(''),s,'ai2'))).toBe(2);
 });
});

describe('Secret Rendezvous announced opponent and draw order',()=>{
 it.each(seats)('%s casts with an opponent target and only those two players draw',side=>{
  let s=setup('Secret Rendezvous',side),target=seats.find(x=>x!==side);
  const spec=compiledSpellTargetSpec(s[side+'Hand'][0]);expect(spec).toMatchObject({zone:'players',opponentOnly:true});
  expect(zoneTargetCandidates(s,spec,side).map(c=>c.instanceId)).toEqual(seats.filter(x=>x!==side));
  expect(cast(s,'Secret Rendezvous',side,{targetCardId:side}).stack).toEqual([]);
  expect(cast(s,'Secret Rendezvous',side).stack).toEqual([]);
  s=cast(s,'Secret Rendezvous',side,{targetCardId:target});expect(s.stack[0].targetCardId).toBe(target);
  for(const seat of seats)expect(s[seat+'Hand'].length).toBe(0);
  s=resolve(s);for(const seat of seats)expect(s[seat+'Hand'].length).toBe([side,target].includes(seat)?3:0);
  expect(s[side+'Graveyard'].map(c=>c.name)).toEqual(['Secret Rendezvous']);
 });
 it.each(['protected','eliminated'])('an opponent becoming %s prevents every draw',why=>{
  let s=cast(setup('Secret Rendezvous'),'Secret Rendezvous','ai2',{targetCardId:'player'});
  if(why==='protected')s=stampPlayerProtection(s,'player',{everything:true});else s.seats.player.eliminated=true;
  s=resolve(s);for(const side of seats)expect(s[side+'Hand']).toEqual([]);expect(s.ai2Graveyard[0].name).toBe('Secret Rendezvous');
 });
 it('copied spells can choose another opponent, and countering the original prevents its draws',()=>{
  let s=cast(setup('Secret Rendezvous'),'Secret Rendezvous','ai2',{targetCardId:'player'}),original=s.stack[0];
  s.stack.push(stackCopy(original,'ai2','copy',copyTargetPatch(original,['ai3'],s)));
  s=resolve(s);s.stack[0].countered=true;s=resolve(s);expect(s.ai3Hand).toHaveLength(3);expect(s.ai2Hand).toHaveLength(3);expect(s.playerHand).toHaveLength(0);
 });
 it('draws in turn order, saving an intervening first-draw decision before finishing the spell',async()=>{
  let s=setup('Secret Rendezvous');s.seats.player.kind='human';s.playerLibrary[0]=card('Sister Repentia','player');
  s=cast(s,'Secret Rendezvous','ai2',{targetCardId:'player'});s.activePlayer='player';s=resolve(s);
  expect(s.pendingResolutionChoice?.resumeKey).toBe('firstDrawReveal');expect(s.playerHand).toHaveLength(1);expect(s.ai2Hand).toHaveLength(0);
  expect(canRestorePendingRequests(s)).toBe(true);const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);
  s=answerResolutionChoice(loaded.state,1);expect(s.playerHand).toHaveLength(3);expect(s.ai2Hand).toHaveLength(3);expect(s.ai2Graveyard[0].name).toBe('Secret Rendezvous');
 });
 it('matching activated draw abilities use the same opponent-only announcement and resolution',()=>{
  const s=setup('Secret Rendezvous'),source=creature('shared_draw',{owner:'ai2',rulesText:'{T}: You and target opponent each draw a card.'});
  const ability=compileAbilities(source)[0];expect(triggerTargetSpec(ability)).toMatchObject({zone:'players',opponentOnly:true});
  s.ai2Hand=[];s.stack=[{instanceId:'ability',controller:'ai2',targetCardId:'ai3',card:{name:'Shared draw ability',typeLine:'Activated Ability',isAbility:true,originalCard:source,ability}}];
  const done=resolve(s);expect(done.ai2Hand).toHaveLength(1);expect(done.ai3Hand).toHaveLength(1);expect(done.ai2Graveyard).toHaveLength(0);
 });
});

describe('Dispatch live metalcraft and target identity',()=>{
 it.each([0,2,3])('%i artifacts at resolution determines tap versus exile',n=>{
  let s=setup('Dispatch');s.ai3Battlefield=[creature('victim',{owner:'ai3',enteredAt:1})];
  s=cast(s,'Dispatch','ai2',{targetCardId:'victim'});s.ai2Battlefield=Array.from({length:n},(_,i)=>card('Sol Ring','ai2',{instanceId:'artifact'+i}));
  s=resolve(s);expect(s.ai3Exile.length).toBe(n>=3?1:0);if(n<3)expect(s.ai3Battlefield[0].tapped).toBe(true);
 });
 it.each(['exile','blink','hexproof'])('a target changed by %s makes the entire spell fail',why=>{
  let s=setup('Dispatch');s.ai3Battlefield=[creature('victim',{owner:'ai3',enteredAt:1})];s.ai2Battlefield=[card('Sol Ring','ai2')];
  s=cast(s,'Dispatch','ai2',{targetCardId:'victim'});
  if(why==='hexproof')s.ai3Battlefield[0].keywords=['Hexproof'];else{s=move(s,'victim','exile');if(why==='blink')s=move(s,'victim','battlefield');}
  s=resolve(s);expect(s.ai3Battlefield[0]?.tapped).toBeFalsy();expect(s.ai2Graveyard.map(c=>c.name)).toContain('Dispatch');
 });
 it('a copy choosing a new battlefield target stamps that target’s entry',()=>{
  let s=setup('Dispatch');s.ai3Battlefield=[creature('one',{owner:'ai3',enteredAt:1}),creature('two',{owner:'ai3',enteredAt:2})];
  s=cast(s,'Dispatch','ai2',{targetCardId:'one'});const original=s.stack[0];s.stack.push(stackCopy(original,'ai2','copy',copyTargetPatch(original,['two'],s)));
  s=move(move(s,'two','exile'),'two','battlefield');s=resolve(resolve(s));expect(s.ai3Battlefield.find(c=>c.instanceId==='one').tapped).toBe(true);expect(s.ai3Battlefield.find(c=>c.instanceId==='two').tapped).toBeFalsy();
 });
});
