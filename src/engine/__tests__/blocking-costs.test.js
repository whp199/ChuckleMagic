import {describe,it,expect} from 'vitest';
import corpus from './fixtures/war-cadence.json';
import {preconCard,podState,seats,creature} from './precon-helpers';
import {compileAbilities,toMutations} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {turnOrdinal} from '../phases';
import {blockTaxFor,blockPaymentFor} from '../blockCosts';
import {blockPlanProblem,requiredBlockPlan} from '../blockRequirements';
import {beginChosenBlocks,confirmBlockPlan} from '../blockChoices';
import {answerResolutionChoice as answer} from '../resolutionChoices';
import {parseManaRestriction} from '../../services/rules';
import {blockWindowOf} from '../../services/tableSeats';
import {captureState,loadStateCapture} from '../../services/stateCapture';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {eliminateSeat} from '../elimination';
const war=side=>({...corpus.cards[0],owner:side,instanceId:side+'_cadence'});
const taxed=(s,amount=2)=>({...s,blockTaxes:[{controller:s.activePlayer,sourceName:'War Cadence',amount,untilTurn:turnOrdinal(s)}]});
const combat=(defender='ai',amount=2)=>{
 const s=podState(),attacker=seats.find(p=>p!==defender);s.activePlayer=attacker;s.priorityPlayer=attacker;s.currentPhase='declareBlockers';
 s[attacker+'Battlefield']=[creature('attack',{owner:attacker,attacking:true,attackingPlayer:defender})];
 s[defender+'Battlefield']=[creature('block',{owner:defender,mustBlockThisTurn:1})];s[defender+'ManaPool']={C:4};return taxed(s,amount);
};
const plan=[{blockerId:'block',attackerId:'attack'}];
const human=s=>({...s,seats:{...s.seats,player:{kind:'human'}}});
const total=pool=>['W','U','B','R','G','C'].reduce((n,c)=>n+(pool[c]||0),0);
const activate=(s,side,xValue)=>{const c=s[side+'Battlefield'].find(c=>c.name==='War Cadence');
 const a=compileAbilities(c).find(a=>a.kind==='activated');
 return fromView(applyAiAction(viewFor(s,side),swapAction({type:'ACTIVATE_ABILITY',cardId:c.instanceId,abilityId:a.id,xValue},side,'ai')).state,side);
};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};

describe('War Cadence and blocking costs',()=>{
 it.each(seats)('%s pays the chosen X and resolves one turn-wide tax',side=>{
  let s=podState();s.activePlayer=side;s.priorityPlayer=side;s[side+'Battlefield']=[war(side)];s[side+'ManaPool']={R:1,C:3};
  s=activate(s,side,3);expect(s.stack).toHaveLength(1);expect(total(s[side+'ManaPool'])).toBe(0);expect(blockTaxFor(s)).toBe(0);
  s=resolve(s);expect(blockTaxFor(s)).toBe(3);
 });
 it('countering the activated ability prevents the tax but does not refund X',()=>{
  let s=podState();s.ai2Battlefield=[war('ai2')];s.ai2ManaPool={R:1,C:3};s=activate(s,'ai2',3);
  s={...s,stack:s.stack.map(i=>({...i,countered:true}))};s=resolve(s);expect(blockTaxFor(s)).toBe(0);expect(total(s.ai2ManaPool)).toBe(0);
 });
 it('zero X is a real zero tax and stacked resolutions add their amounts',()=>{
  let s=podState();s.ai2Battlefield=[war('ai2')];s.ai2ManaPool={R:6};s=resolve(activate(s,'ai2',0));expect(blockTaxFor(s)).toBe(0);
  s=resolve(activate(s,'ai2',1));s=resolve(activate(s,'ai2',2));expect(blockTaxFor(s)).toBe(3);
 });
 it('refuses a missing X binding instead of silently charging zero',()=>{
  const c=war('ai2'),a=compileAbilities(c)[0];expect(toMutations(a,{state:podState(),controller:'ai2',sourceCard:c})).toEqual([]);
 });
 it('the resolved tax survives its source leaving and applies to future creatures',()=>{
  let s=combat();s.ai2Battlefield=[war('ai2')];s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_cadence',to:'graveyard'}],'ai2');
  s.aiBattlefield.push(creature('later',{owner:'ai'}));s=confirmBlockPlan(s,'ai',[...plan,{blockerId:'later',attackerId:'attack'}]);
  expect(total(s.aiManaPool)).toBe(0);expect(s.aiBattlefield.every(c=>c.blocking==='attack')).toBe(true);
 });
 it('expires on the next turn and keeps an expired tax out of current costs',()=>{
  const s=combat();expect(blockTaxFor({...s,turnNumber:s.turnNumber+1})).toBe(0);
 });
 it('does not oblige a required creature or a menace helper to pay',()=>{
  const s=combat();s.playerBattlefield[0].rulesText='Menace';s.aiBattlefield.push(creature('helper',{owner:'ai'}));
  expect(requiredBlockPlan(s,'ai')).toEqual({score:0,assignments:[]});expect(blockPlanProblem(s,'ai',[])).toBeNull();
 });
 it.each(seats)('charges defender %s rather than the Frenzy chooser or creature owner',defender=>{
  let s=combat(defender);s[defender+'Battlefield'][0].owner=s.activePlayer;
  s.blockChooser={controller:s.activePlayer,sourceName:"Berserker's Frenzy",untilTurn:turnOrdinal(s)};
  s[s.activePlayer+'ManaPool']={R:8};s=confirmBlockPlan(s,defender,plan);
  expect(total(s[defender+'ManaPool'])).toBe(2);expect(s[s.activePlayer+'ManaPool']).toEqual({R:8});expect(s.blocksDeclaredBy[defender]).toBe(true);
 });
 it('lets the human decline and then propose no blocks despite a requirement',()=>{
  let s=human(combat('player'));s=confirmBlockPlan(s,'player',plan);expect(s.pendingResolutionChoice.resumeKey).toBe('chosenBlocksTax');
  expect(s.playerBattlefield[0].blocking).toBeNull();expect(s.blocksDeclared).toBeFalsy();s=answer(s,1);
  expect(s.pendingResolutionChoice.resumeKey).toBe('chosenBlocks');expect(s.pendingResolutionChoice.choiceNote).toContain('declined');
  s=answer(s,2);expect(s.blocksDeclared).toBe(true);expect(s.aiBattlefield[0].blockedBy).toEqual([]);expect(total(s.playerManaPool)).toBe(4);
 });
 it('asks a human defender for payment even when another player chooses the blocks',()=>{
  let s=human(combat('player'));s.blockChooser={controller:'ai2',sourceName:"Berserker's Frenzy",untilTurn:turnOrdinal(s)};
  s=confirmBlockPlan(s,'player',plan);expect(s.pendingResolutionChoice.controller).toBe('player');expect(s.pendingResolutionChoice.payload.controller).toBe('ai2');
  s=answer(s,0);expect(s.playerBattlefield[0].blocking).toBe('attack');expect(total(s.playerManaPool)).toBe(2);
 });
 it('returns a declined proposal to the other chooser, who proposes free blocks',()=>{
  let s=human(combat('player'));s.blockChooser={controller:'ai2',sourceName:"Berserker's Frenzy",untilTurn:turnOrdinal(s)};
  s=answer(confirmBlockPlan(s,'player',plan),1);expect(s.blocksDeclared).toBe(true);expect(s.aiBattlefield[0].blockedBy).toEqual([]);expect(total(s.playerManaPool)).toBe(4);
 });
 it('AI inability to pay returns the human chooser to a fresh proposal',()=>{
  let s=human(combat());s.aiManaPool={};s.blockChooser={controller:'player',sourceName:"Berserker's Frenzy",untilTurn:turnOrdinal(s)};
  s=confirmBlockPlan(s,'ai',plan);expect(s.pendingResolutionChoice.controller).toBe('player');expect(s.pendingResolutionChoice.choiceNote).toContain('cannot pay');
  s=answer(s,2);expect(s.blocksDeclared).toBe(true);expect(s.playerBattlefield[0].blockedBy).toEqual([]);
 });
 it('normal AI defenders never get free blocks from an unaffordable tax',()=>{
  const s=combat();s.aiManaPool={};const next=beginChosenBlocks(s,'ai');expect(next.blocksDeclared).toBe(true);expect(next.playerBattlefield[0].blockedBy).toEqual([]);
 });
 it('checks affordability again when the human confirms payment',()=>{
  let s=human(combat('player'));s=confirmBlockPlan(s,'player',plan);s={...s,playerManaPool:{}};s=answer(s,0);
  expect(s.blocksDeclared).toBeFalsy();expect(s.playerBattlefield[0].blocking).toBeNull();expect(s.pendingResolutionChoice.choiceNote).toContain('cannot pay');
 });
 it('a blocker can tap its own mana ability while paying and stays blocking',()=>{
  let s=combat('ai',1);s.aiManaPool={};s.aiBattlefield[0].rulesText='{T}: Add {G}.';
  s=confirmBlockPlan(s,'ai',plan);expect(s.aiBattlefield[0].tapped).toBe(true);expect(s.aiBattlefield[0].blocking).toBe('attack');expect(total(s.aiManaPool)).toBe(0);
 });
 it('a summoning-sick mana creature cannot tap to pay',()=>{
  const s=combat('ai',1);s.aiManaPool={};s.aiBattlefield[0].rulesText='{T}: Add {G}.';s.aiBattlefield[0].summoningSickness=true;
  expect(blockPaymentFor(s,'ai',plan).ok).toBe(false);
 });
 it('preserves mana-source overproduction',()=>{
  let s=combat('ai',1);s.aiManaPool={};s.aiBattlefield.push(preconCard('Sol Ring','ai'));
  s=confirmBlockPlan(s,'ai',plan);expect(s.aiBattlefield.find(c=>c.name==='Sol Ring').tapped).toBe(true);expect(total(s.aiManaPool)).toBe(1);
 });
 it('consumes a Treasure and preserves the block after paying',()=>{
  let s=combat('ai',1);s.aiManaPool={};s.aiBattlefield.push({name:'Treasure',instanceId:'treasure',owner:'ai',isToken:true,typeLine:'Token Artifact — Treasure',rulesText:'{T}, Sacrifice this artifact: Add one mana of any color.'});
  s=confirmBlockPlan(s,'ai',plan);expect(s.aiBattlefield.some(c=>c.instanceId==='treasure')).toBe(false);expect(s.aiBattlefield[0].blocking).toBe('attack');expect(total(s.aiManaPool)).toBe(0);
 });
 it('consumes an already-floated creature source marker without tapping it again',()=>{
  let s=combat('ai',1);s.aiManaPool={G:1};s.aiBattlefield[0]={...s.aiBattlefield[0],rulesText:'{T}: Add {G}.',floatingFrom:{G:1},tapped:false};
  s=confirmBlockPlan(s,'ai',plan);expect(s.aiBattlefield[0].tapped).toBe(false);expect(s.aiBattlefield[0].floatingFrom).toBeUndefined();expect(total(s.aiManaPool)).toBe(0);
 });
 it('pays a mana-source damage rider after the blocks have been declared',()=>{
  let s=combat('ai',1);s.aiManaPool={};s.aiBattlefield.push({name:'Pain mana source',instanceId:'pain-mana',typeLine:'Artifact',owner:'ai'});
  // A generic blocking cost can use colorless mana without the optional pain.
  s.aiBattlefield[s.aiBattlefield.length-1].rulesText='{T}: Add {U}. This artifact deals 1 damage to you.';
  s=confirmBlockPlan(s,'ai',plan);expect(s.aiLife).toBe(39);expect(s.blocksDeclared).toBe(true);expect(s.aiBattlefield[0].blocking).toBe('attack');
 });
 it('a blocker sacrificed for mana still leaves its attacker blocked',()=>{
  let s=combat('ai',1);s.aiManaPool={};s.aiBattlefield[0]={...s.aiBattlefield[0],isToken:true,typeLine:'Artifact Creature — Treasure',rulesText:'{T}, Sacrifice this artifact: Add one mana of any color.'};
  s=confirmBlockPlan(s,'ai',plan);expect(s.aiBattlefield).toEqual([]);expect(s.playerBattlefield[0].blockedBy).toEqual(['block']);expect(s.blocksDeclared).toBe(true);
 });
 it('cannot spend spell-only mana on blocking costs',()=>{
  const s=combat();s.aiManaPool={C:2,lots:[{id:'spell-mana',mana:{C:2},restriction:parseManaRestriction('Spend this mana only to cast creature spells.')}]};
  expect(blockPaymentFor(s,'ai',plan).ok).toBe(false);
 });
 it('restores the payer and uncommitted proposal exactly from a capture',()=>{
  let s=human(combat('player'));s.blockChooser={controller:'ai2',sourceName:"Berserker's Frenzy",untilTurn:turnOrdinal(s)};s=confirmBlockPlan(s,'player',plan);
  expect(canRestorePendingRequests(s)).toBe(true);s=loadStateCapture(captureState(s)).state;expect(fromView(viewFor(s,'ai3'),'ai3')).toEqual(s);
  s=answer(s,0);expect(s.blocksDeclared).toBe(true);expect(total(s.playerManaPool)).toBe(2);
 });
 it.each(['payer','cost','foreign blocker','expired'])('refuses a corrupted payment capture: %s',change=>{
  let s=human(combat('player'));s=confirmBlockPlan(s,'player',plan);const q=s.pendingResolutionChoice;
  if(change==='payer')q.controller='ai';if(change==='cost')q.labels[0]='Pay {0} and block';if(change==='foreign blocker')q.payload.plan=[{blockerId:'foreign',attackerId:'attack'}];if(change==='expired')s.turnNumber++;
  expect(canRestorePendingRequests(s)).toBe(false);
 });
 it('a departing payer clears the parked payment without charging another seat',()=>{
  let s=human(combat('player'));s=confirmBlockPlan(s,'player',plan);s=eliminateSeat(s,'player','concede');expect(s.pendingResolutionChoice).toBeFalsy();
 });
 it('does not repeat a confirmed payment or preempt the next defender’s window',()=>{
  let s=combat();s.playerBattlefield.push(creature('other',{owner:'player',attacking:true,attackingPlayer:'ai2'}));
  s=confirmBlockPlan(s,'ai',plan);const paid=s.aiManaPool;expect(blockWindowOf(s).pendingSeat).toBe('ai2');s=confirmBlockPlan(s,'ai',plan);expect(s.aiManaPool).toEqual(paid);
 });
});
