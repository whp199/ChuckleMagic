// EDHREC cluster 113 — Dusk // Dawn's aftermath half. A split card is cast as
// ONE face (engine/splitFaces.js): Dusk from the hand for its own cost, Dawn
// from the graveyard for its own cost and exiled afterwards; the physical card
// rides underneath the face on the stack and is what every filing restores.
import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-dusk-dawn.json';
import {fourSeatState,human} from './deckd.fixture';
import {compileAbilities,compiledSpellEffects,graveyardCastOptions,graveyardCastOption} from '../abilities';
import {castFaceOf,splitFaceCard,restoreSplitFace,aftermathFaceIndex,hasAftermathFace,physicalOf} from '../splitFaces';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {ghostHandEntries} from '../abilities';

const ctx={tokensData:[]};
let seq=0;
const card=(name,side='player',extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:`${side}_${name.replace(/\W+/g,'_')}_${++seq}`,owner:side,
 enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const spellItem=(spell,controller,extra={})=>({instanceId:'stack_'+spell.instanceId,card:spell,controller,targetCardId:null,countered:false,...extra});
const names=cards=>(cards||[]).map(c=>c.name).sort();
const log=s=>s.logHistory.join('\n');

describe('the faces of Dusk // Dawn',()=>{
 it('the aftermath half is the second face; the hand casts Dusk, the graveyard casts Dawn, each for its own cost',()=>{
  const dd=card('Dusk // Dawn');
  expect(hasAftermathFace(dd)).toBe(true);expect(aftermathFaceIndex(dd)).toBe(1);
  expect(hasAftermathFace(card('Grizzly Bears'))).toBe(false);
  const dusk=castFaceOf(dd,'hand');
  expect(dusk).toMatchObject({name:'Dusk',manaCost:'{2}{W}{W}',cmc:4,rulesText:'Destroy all creatures with power 3 or greater.',castFace:0,instanceId:dd.instanceId,owner:'player'});
  expect(dusk.cardFaces).toBeUndefined();expect(dusk.layout).toBeUndefined();
  const dawn=castFaceOf(dd,'playerGraveyard');
  expect(dawn).toMatchObject({name:'Dawn',manaCost:'{3}{W}{W}',cmc:5,castFace:1,keywords:['Aftermath']});
  expect(dawn.rulesText).toMatch(/^Aftermath .*\nReturn all creature cards with power 2 or less from your graveyard to your hand\.$/);
  expect(physicalOf(dawn)).toBe(dd);
  // A card without an aftermath half is itself; the front of Dusk // Dawn is never Dawn.
  expect(castFaceOf(card('Serra Angel'),'playerGraveyard').name).toBe('Serra Angel');
  expect(splitFaceCard(dd,2)).toBe(dd);
 });
 it('the physical card comes back whole from a face, with the face\'s identity',()=>{
  const dd=card('Dusk // Dawn');
  const back=restoreSplitFace({...castFaceOf(dd,'hand'),xValue:3});
  expect(back).toMatchObject({name:'Dusk // Dawn',layout:'split',manaCost:'{2}{W}{W} // {3}{W}{W}',instanceId:dd.instanceId,owner:'player'});
  expect(back.cardFaces).toHaveLength(2);expect(back.castFace).toBeUndefined();expect(back.splitPhysical).toBeUndefined();expect(back.xValue).toBeUndefined();
  expect(restoreSplitFace(card('Grizzly Bears')).name).toBe('Grizzly Bears');
 });
 it('Dawn compiles: the Aftermath line is a casting property, the return is the one spell effect; Dusk is the wipe',()=>{
  const dd=card('Dusk // Dawn');
  const dawn=castFaceOf(dd,'playerGraveyard');
  expect(compileAbilities(dawn).some(a=>a.kind==='property'&&a.property==='aftermath')).toBe(true);
  const spells=compiledSpellEffects(dawn);
  expect(spells).toHaveLength(1);
  expect(spells[0].effects).toEqual([expect.objectContaining({kind:'graveyardToHandAll',cardType:'creature',powerMax:2})]);
  expect(compiledSpellEffects(castFaceOf(dd,'hand'))[0].effects.map(e=>e.kind)).toEqual(['wipe']);
 });
 it('the graveyard offers the aftermath option — its own cost, exiled afterwards, naming the face — and the ghost hand lists the card',()=>{
  const dd=card('Dusk // Dawn');
  const s=human(fourSeatState({playerGraveyard:[dd]}),'player');
  const options=graveyardCastOptions(dd,s,'player');
  expect(options).toEqual([expect.objectContaining({id:'printed-aftermath',keyword:'aftermath',exileOnResolve:true,alternative:true,face:1,faceName:'Dawn'})]);
  expect(options[0].cost).toMatchObject({generic:3,pips:expect.objectContaining({W:2})});
  expect(options[0].faceText).toBe('Return all creature cards with power 2 or less from your graveyard to your hand.');
  // The option is read off the face too, so the cast sites can ask it of what they put on the stack.
  expect(graveyardCastOption(castFaceOf(dd,'playerGraveyard'),s,'player')?.keyword).toBe('aftermath');
  expect(ghostHandEntries(s,'player').map(e=>[e.card.name,e.zone,e.option?.keyword])).toEqual([['Dusk // Dawn','graveyard','aftermath']]);
  expect(graveyardCastOptions(card('Grizzly Bears'),s,'player')).toEqual([]);
 });
});

describe('Dusk // Dawn on the stack and off it',()=>{
 it('Dusk resolves as the wipe and the whole card is filed in the graveyard',()=>{
  const dd=card('Dusk // Dawn');
  const s=human(fourSeatState({playerBattlefield:[card('Grizzly Bears'),card('Serra Angel')],aiBattlefield:[card('Craterhoof Behemoth','ai'),card('Llanowar Elves','ai')],
   stack:[spellItem(castFaceOf(dd,'hand'),'player')]}),'player');
  const r=resolveScriptedItem(s,s.stack[0],ctx);
  expect(r.handled).toBe(true);
  const a=r.state;
  expect(names(a.playerBattlefield)).toEqual(['Grizzly Bears']);expect(names(a.aiBattlefield)).toEqual(['Llanowar Elves']);
  const filed=a.playerGraveyard.find(c=>c.instanceId===dd.instanceId);
  expect(filed).toMatchObject({name:'Dusk // Dawn',layout:'split'});expect(filed.cardFaces).toHaveLength(2);expect(filed.splitPhysical).toBeUndefined();
  expect(log(a)).toMatch(/"Dusk" resolves and moves to Graveyard\./);
 });
 it('Dawn resolves as the return to hand and the whole card is exiled; the Angel, the artifact and the other seat\'s cards stay',()=>{
  const dd=card('Dusk // Dawn');
  const s=human(fourSeatState({playerGraveyard:[card('Grizzly Bears'),card('Llanowar Elves'),card('Serra Angel'),card('Sol Ring')],aiGraveyard:[card('Grizzly Bears','ai')],
   stack:[spellItem(castFaceOf(dd,'playerGraveyard'),'player',{exileOnResolve:true,castFrom:'graveyard'})]}),'player');
  const a=resolveScriptedItem(s,s.stack[0],ctx).state;
  expect(names(a.playerHand)).toEqual(['Grizzly Bears','Llanowar Elves']);
  expect(names(a.playerGraveyard)).toEqual(['Serra Angel','Sol Ring']);
  expect(names(a.aiGraveyard)).toEqual(['Grizzly Bears']);
  const exiled=a.playerExile.find(c=>c.instanceId===dd.instanceId);
  expect(exiled).toMatchObject({name:'Dusk // Dawn',layout:'split'});expect(exiled.cardFaces).toHaveLength(2);
  expect(log(a)).toMatch(/"Dawn": PLAYER returns "Grizzly Bears", "Llanowar Elves" from their graveyard to their hand\./);
  expect(log(a)).toMatch(/"Dawn" resolves and is exiled by its casting permission\./);
 });
 it('nothing to return still says so and still exiles the card',()=>{
  const dd=card('Dusk // Dawn');
  const s=human(fourSeatState({playerGraveyard:[card('Serra Angel')],stack:[spellItem(castFaceOf(dd,'playerGraveyard'),'player',{exileOnResolve:true})]}),'player');
  const a=resolveScriptedItem(s,s.stack[0],ctx).state;
  expect(a.playerHand).toEqual([]);expect(names(a.playerExile)).toEqual(['Dusk // Dawn']);
  expect(log(a)).toMatch(/"Dawn": no creature card with power 2 or less in PLAYER's graveyard to return\./);
 });
 it('a countered face and a face bounced from the stack are the whole card again where they land',()=>{
  const dd=card('Dusk // Dawn');
  let s=fourSeatState({stack:[spellItem(castFaceOf(dd,'hand'),'player')]});
  let a=applyMutations(s,[{type:'COUNTER_STACK_ITEM',stackItemId:s.stack[0].instanceId}],'ai',ctx);
  expect(a.stack).toEqual([]);
  expect(a.playerGraveyard.find(c=>c.instanceId===dd.instanceId)).toMatchObject({name:'Dusk // Dawn',layout:'split'});
  s=fourSeatState({stack:[spellItem(castFaceOf(dd,'playerGraveyard'),'player',{exileOnResolve:true})]});
  a=applyMutations(s,[{type:'COUNTER_STACK_ITEM',stackItemId:s.stack[0].instanceId}],'ai',ctx);
  expect(a.playerExile.find(c=>c.instanceId===dd.instanceId)).toMatchObject({name:'Dusk // Dawn'});
  expect(a.playerGraveyard).toEqual([]);
  s=fourSeatState({stack:[spellItem(castFaceOf(dd,'hand'),'player')]});
  a=applyMutations(s,[{type:'MOVE_CARD',cardId:dd.instanceId,to:'hand'}],'player',ctx);
  expect(a.stack).toEqual([]);
  expect(a.playerHand.find(c=>c.instanceId===dd.instanceId)).toMatchObject({name:'Dusk // Dawn',manaCost:'{2}{W}{W} // {3}{W}{W}'});
 });
});
