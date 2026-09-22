// EDHREC cluster 114 — the half choice: a split card without aftermath is cast
// as either half (CR 709.3), for that half's cost, with that half's targets.
// The human is asked, an engine seat names the half on the action, the
// practice seat weighs each half; fuse is not offered.
import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-split-halves.json';
import {fourSeatState,human} from './deckd.fixture';
import {compileAbilities,compiledSpellEffects,compiledSpellTargetSpec} from '../abilities';
import {castableHalves,needsHalfChoice,castFaceOf,splitFaceCard,restoreSplitFace} from '../splitFaces';
import {resolveScriptedItem} from '../resolution';
import {validateAiAction} from '../../services/aiValidation';

const ctx={tokensData:[]};
let seq=0;
const card=(name,side='player',extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:`${side}_${name.replace(/\W+/g,'_')}_${++seq}`,owner:side,
 enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const spellItem=(spell,controller,extra={})=>({instanceId:'stack_'+spell.instanceId,card:spell,controller,targetCardId:null,countered:false,...extra});
const names=cards=>(cards||[]).map(c=>c.name).sort();
const log=s=>s.logHistory.join('\n');

describe('which halves a split card may be cast as',()=>{
 it('either half of a card without aftermath, from the hand or anywhere else; only the aftermath rule\'s halves for Dusk // Dawn; nothing for a plain card',()=>{
  const wt=card('Wear // Tear'),ab=card('Assault // Battery'),dd=card('Dusk // Dawn');
  expect(castableHalves(wt,'hand')).toEqual([0,1]);expect(castableHalves(ab,'playerGraveyard')).toEqual([0,1]);
  expect(castableHalves(dd,'hand')).toEqual([0]);expect(castableHalves(dd,'playerGraveyard')).toEqual([1]);
  expect(castableHalves(card('Sol Ring'),'hand')).toEqual([]);
  expect(needsHalfChoice(wt,'hand')).toBe(true);expect(needsHalfChoice(dd,'hand')).toBe(false);expect(needsHalfChoice(card('Sol Ring'),'hand')).toBe(false);
  expect(needsHalfChoice(splitFaceCard(wt,1),'hand')).toBe(false);
 });
 it('the chosen half is the face; no choice or an impossible one is the front; a face stays what it is',()=>{
  const wt=card('Wear // Tear');
  expect(castFaceOf(wt,'hand',1)).toMatchObject({name:'Tear',manaCost:'{W}',cmc:1,rulesText:expect.stringMatching(/^Destroy target enchantment\./),castFace:1});
  expect(castFaceOf(wt,'hand',0)).toMatchObject({name:'Wear',manaCost:'{1}{R}',cmc:2,castFace:0});
  expect(castFaceOf(wt,'hand')).toMatchObject({name:'Wear',castFace:0});
  expect(castFaceOf(wt,'hand',5)).toMatchObject({name:'Wear',castFace:0});
  expect(castFaceOf({...wt,chosenHalf:1},'hand')).toMatchObject({name:'Tear',castFace:1});
  expect(castFaceOf({...wt,chosenHalf:1},'hand').chosenHalf).toBeUndefined();
  const tear=castFaceOf(wt,'hand',1);
  expect(castFaceOf(tear,'hand',0)).toBe(tear);
  // The aftermath card ignores a chosen half its zone does not allow.
  expect(castFaceOf(card('Dusk // Dawn'),'hand',1).name).toBe('Dusk');
  expect(restoreSplitFace(tear)).toMatchObject({name:'Wear // Tear',manaCost:'{1}{R} // {W}',layout:'split'});
 });
 it('each half compiles on its own: Fuse is a casting property, Wear and Tear are single-target destroys, Assault aims anywhere, Battery makes an Elephant',()=>{
  const wt=card('Wear // Tear'),ab=card('Assault // Battery');
  expect(compileAbilities(castFaceOf(wt,'hand',0)).some(a=>a.kind==='property'&&a.property==='fuse')).toBe(true);
  expect(compiledSpellEffects(castFaceOf(wt,'hand',0))[0].effects.map(e=>e.kind)).toEqual(['destroy']);
  expect(compiledSpellTargetSpec(castFaceOf(wt,'hand',0))).toMatchObject({hint:expect.stringMatching(/artifact/i)});
  expect(compiledSpellTargetSpec(castFaceOf(wt,'hand',1))).toMatchObject({hint:expect.stringMatching(/enchantment/i)});
  expect(compiledSpellEffects(castFaceOf(ab,'hand',1))[0].effects).toEqual([expect.objectContaining({kind:'token'})]);
  expect(compiledSpellEffects(castFaceOf(ab,'hand',0))[0].effects.map(e=>e.kind)).toEqual(['damage']);
 });
});

describe('a half on the stack',()=>{
 it('Tear destroys an enchantment and the whole card is filed; the front\'s artifact target is not Tear\'s',()=>{
  const wt=card('Wear // Tear');const study=card('Rhystic Study','ai'),ring=card('Sol Ring','ai');
  const tear=castFaceOf(wt,'hand',1);
  const s=human(fourSeatState({aiBattlefield:[study,ring],stack:[spellItem(tear,'player',{targetCardId:study.instanceId})]}),'player');
  const a=resolveScriptedItem(s,s.stack[0],ctx).state;
  expect(names(a.aiBattlefield)).toEqual(['Sol Ring']);
  expect(names(a.aiGraveyard)).toEqual(['Rhystic Study']);
  expect(a.playerGraveyard.find(c=>c.instanceId===wt.instanceId)).toMatchObject({name:'Wear // Tear',layout:'split'});
  expect(log(a)).toMatch(/"Tear" resolves and moves to Graveyard\./);
 });
 it('Battery makes the Elephant and the whole card is filed',()=>{
  const ab=card('Assault // Battery');
  const s=human(fourSeatState({stack:[spellItem(castFaceOf(ab,'hand',1),'player')]}),'player');
  const a=resolveScriptedItem(s,s.stack[0],ctx).state;
  expect(a.playerBattlefield.map(c=>[c.name,Number(c.power),Number(c.toughness),!!c.isToken])).toEqual([['Elephant Token',3,3,true]]);
  expect(names(a.playerGraveyard)).toEqual(['Assault // Battery']);
 });
});

describe('an engine seat names the half',()=>{
 const table=()=>{
  const wt=card('Wear // Tear','ai');
  const s=fourSeatState({activePlayer:'ai',priorityPlayer:'ai',currentPhase:'main1',aiHand:[wt],aiManaPool:{W:1,R:1,C:1},
   playerBattlefield:[card('Rhystic Study'),card('Sol Ring')]});
  return {s,wt,study:s.playerBattlefield[0],ring:s.playerBattlefield[1]};
 };
 it('the validator reads the named half\'s targets and refuses a half the card cannot be cast as',()=>{
  const {s,wt,study,ring}=table();
  expect(validateAiAction(s,{type:'CAST_SPELL',cardId:wt.instanceId,castFace:1,targetCardId:study.instanceId}).ok).toBe(true);
  expect(validateAiAction(s,{type:'CAST_SPELL',cardId:wt.instanceId,castFace:0,targetCardId:ring.instanceId}).ok).toBe(true);
  const wrongTarget=validateAiAction(s,{type:'CAST_SPELL',cardId:wt.instanceId,castFace:1,targetCardId:ring.instanceId});
  expect(wrongTarget.ok).toBe(false);expect(wrongTarget.reason).toMatch(/enchantment/i);
  const noSuchHalf=validateAiAction(s,{type:'CAST_SPELL',cardId:wt.instanceId,castFace:2,targetCardId:study.instanceId});
  expect(noSuchHalf.ok).toBe(false);expect(noSuchHalf.reason).toMatch(/cannot be cast as half 2/);
  // Naming nothing casts the front: the artifact target is what it wants.
  expect(validateAiAction(s,{type:'CAST_SPELL',cardId:wt.instanceId,targetCardId:ring.instanceId}).ok).toBe(true);
  expect(validateAiAction(s,{type:'CAST_SPELL',cardId:wt.instanceId,targetCardId:study.instanceId}).ok).toBe(false);
 });
});
