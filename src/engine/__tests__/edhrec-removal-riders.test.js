// EDHREC cluster 105 — the removal riders: Tear Asunder's kicked target
// ("If this spell was kicked, exile target nonland permanent instead") and
// Sundering Eruption's block lock ("Creatures without flying can't block this
// turn") riding its land destruction and its victim's basic-land search.
import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-removal-riders.json';
import {fourSeatState,SEATS,human} from './deckd.fixture';
import {compileAbilities,compiledSpellEffects,compiledSpellTargetSpec,toMutations} from '../abilities';
import {resolveScriptedItem} from '../resolution';
import {computeStatics} from '../statics';
import {blockPairError} from '../../services/combat';

const ctx={forceStackTriggers:true};
const card=(name,side='player',extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name.replace(/\W+/g,'_'),owner:side,
 enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const bear=(side,id='bear',extra={})=>card('Grizzly Bears',side,{instanceId:side+'_'+id,...extra});
const flyer=(side,id='angel')=>bear(side,id,{name:'Serra Angel',typeLine:'Creature — Angel',rulesText:'Flying, vigilance',keywords:['Flying','Vigilance'],power:'4',toughness:'4'});
const relic=(side,id='relic')=>bear(side,id,{name:'Sol Ring',typeLine:'Artifact',rulesText:'{T}: Add {C}{C}.',keywords:[],power:null,toughness:null});

describe('Tear Asunder — the kicked target',()=>{
 const tear=card('Tear Asunder');
 it('compiles whole: the exile atom carries the kicked target, nothing is left unparsed',()=>{
  const spell=compiledSpellEffects(tear);
  expect(spell).toHaveLength(1);
  expect(spell[0].effects).toEqual([expect.objectContaining({kind:'exileTarget',target:'artifact or enchantment',kickedTarget:'nonland permanent'})]);
  expect(compileAbilities(tear).some(a=>a.confidence==='unparsed')).toBe(false);
 });
 it('aims at an artifact or enchantment unkicked, and at any nonland permanent kicked',()=>{
  const statics=computeStatics(fourSeatState());
  const printed=compiledSpellTargetSpec(tear),kicked=compiledSpellTargetSpec({...tear,isKicked:true});
  expect(printed.hint).toBe('artifact or enchantment');expect(kicked.hint).toBe('nonland permanent');
  expect(printed.legal(relic('ai'),statics)).toBe(true);expect(printed.legal(bear('ai'),statics)).toBe(false);
  expect(kicked.legal(relic('ai'),statics)).toBe(true);expect(kicked.legal(bear('ai'),statics)).toBe(true);
  expect(kicked.legal(card('Forest','ai'),statics)).toBe(false);
 });
 it.each(SEATS)('%s: the kicked cast exiles the creature it was aimed at; the printed cast exiles the artifact',side=>{
  const other=SEATS.find(s=>s!==side);
  let s=fourSeatState({[other+'Battlefield']:[bear(other),relic(other)]});
  const cast=(isKicked,targetCardId)=>{
   const item={instanceId:'stack_tear',card:{...card('Tear Asunder',side),isKicked},controller:side,targetCardId,countered:false};
   const r=resolveScriptedItem({...s,stack:[item]},item,ctx);expect(r.handled).toBe(true);return r.state;
  };
  const kicked=cast(true,other+'_bear');
  expect(kicked[other+'Exile'].map(c=>c.name)).toEqual(['Grizzly Bears']);expect(kicked[other+'Battlefield'].map(c=>c.name)).toEqual(['Sol Ring']);
  const printed=cast(false,other+'_relic');
  expect(printed[other+'Exile'].map(c=>c.name)).toEqual(['Sol Ring']);
 });
});

describe('Sundering Eruption — the block lock rides the land destruction',()=>{
 const eruption=card('Sundering Eruption // Volcanic Fissure');
 it('compiles whole: destroy, the victim\'s optional basic-land search, and a table-wide can\'t-block grant for the creatures without flying',()=>{
  const spell=compiledSpellEffects(eruption);
  expect(spell).toHaveLength(1);
  expect(spell[0].effects.map(e=>e.kind)).toEqual(['destroy','search','massGrant']);
  expect(spell[0].effects[2]).toMatchObject({kind:'massGrant',keywords:['cantBlock'],audience:'all',without:'flying'});
  expect(compileAbilities(eruption).filter(a=>a.kind==='spell').some(a=>a.confidence==='unparsed')).toBe(false);
 });
 it('the grant reaches every seat\'s creatures without flying, and none with it',()=>{
  const s=fourSeatState({playerBattlefield:[bear('player'),flyer('player')],aiBattlefield:[bear('ai')],ai3Battlefield:[flyer('ai3','angel3'),bear('ai3','bear3')]});
  const grant=compiledSpellEffects(eruption)[0].effects[2];
  const out=toMutations({effects:[grant]},{controller:'ai2',sourceCard:eruption,targetId:null,state:s});
  const temp=out.find(m=>m.type==='GRANT_TEMP');
  expect(temp.flags).toEqual(['cantBlock']);
  expect([...temp.cardIds].sort()).toEqual(['ai3_bear3','ai_bear','player_bear']);
 });
 it.each(SEATS)('%s casts it at another seat\'s land: the land dies, that seat fetches a tapped basic, and the ground can\'t block this turn',side=>{
  const victim=SEATS.find(s=>s!==side);
  const forest=card('Forest',victim,{instanceId:victim+'_forest'});
  let s=fourSeatState({[victim+'Battlefield']:[forest,bear(victim)],[victim+'Library']:[card('Plains',victim,{instanceId:victim+'_plains'})],
   [side+'Battlefield']:[bear(side),flyer(side)]});
  const item={instanceId:'stack_eruption',card:card('Sundering Eruption // Volcanic Fissure',side),controller:side,targetCardId:victim+'_forest',countered:false};
  const r=resolveScriptedItem({...s,stack:[item]},item,ctx);expect(r.handled).toBe(true);
  if(r.requests){
   // A human victim answers the search itself; the destruction and the lock precede the question.
   expect(r.requests[0]).toMatchObject({type:'search',cardFilter:expect.objectContaining({basicOnly:true})});
   return;
  }
  s=r.state;
  expect(s[victim+'Graveyard'].some(c=>c.name==='Forest')).toBe(true);
  expect(s[victim+'Battlefield'].find(c=>c.name==='Plains')?.tapped).toBe(true);
  const statics=computeStatics(s);
  const attacker=s[side+'Battlefield'].find(c=>c.name==='Grizzly Bears');
  expect(blockPairError(attacker,s[victim+'Battlefield'].find(c=>c.name==='Grizzly Bears'),statics)).toMatch(/can't block/);
  expect(blockPairError(attacker,s[side+'Battlefield'].find(c=>c.name==='Serra Angel'),statics)).toBeNull();
 });
 it('the human victim is asked to search, after the land is gone and the lock is on',()=>{
  const s=human(fourSeatState({playerBattlefield:[card('Forest','player',{instanceId:'player_forest'}),bear('player')],playerLibrary:[card('Plains','player',{instanceId:'player_plains'})]}),'player');
  const item={instanceId:'stack_eruption',card:card('Sundering Eruption // Volcanic Fissure','ai2'),controller:'ai2',targetCardId:'player_forest',countered:false};
  const r=resolveScriptedItem({...s,stack:[item]},item,ctx);
  expect(r.handled).toBe(true);expect(r.requests?.[0]).toMatchObject({type:'search',who:'player',optional:true});
  const pre=r.requests[0].preMutations||[];
  expect(pre.some(m=>m.type==='DESTROY'||m.type==='MOVE_CARD')).toBe(true);
  expect(pre.some(m=>m.type==='GRANT_TEMP'&&m.flags?.includes('cantBlock'))).toBe(true);
 });
});
