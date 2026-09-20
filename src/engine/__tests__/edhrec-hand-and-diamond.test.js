// EDHREC cluster 106 — the hand as the resource: Last March of the Ents (a
// draw sized by the greatest toughness among your creatures, then any number
// of creature cards from that hand onto the battlefield) and Lion's Eye
// Diamond (discard your hand and sacrifice it for three mana of one colour,
// whose "Activate only as an instant" line restricts nothing).
import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-hand-and-diamond.json';
import {fourSeatState,SEATS,human} from './deckd.fixture';
import {compileAbilities,compiledSpellEffects,drawThenPutShape,manaAbilityProduction,manaAbilityChoices} from '../abilities';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';

const ctx={forceStackTriggers:true};
const card=(name,side='player',extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name.replace(/\W+/g,'_'),owner:side,
 enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const bear=(side,id)=>card('Grizzly Bears',side,{instanceId:side+'_'+id});
const wall=(side,id='wall')=>card('Wall of Stone',side,{instanceId:side+'_'+id});
const forest=(side,id)=>card('Forest',side,{instanceId:side+'_'+id});
const library=(side)=>[bear(side,'lib_bear1'),forest(side,'lib_forest1'),bear(side,'lib_bear2'),forest(side,'lib_forest2'),bear(side,'lib_bear3'),
 forest(side,'lib_forest3'),forest(side,'lib_forest4'),forest(side,'lib_forest5'),bear(side,'lib_bear4'),forest(side,'lib_forest6'),forest(side,'lib_forest7')];

describe('Last March of the Ents',()=>{
 const march=card('Last March of the Ents');
 it('compiles whole: uncounterable, a toughness-sized draw, then any number of creature cards from hand',()=>{
  expect(compileAbilities(march).some(a=>a.confidence==='unparsed')).toBe(false);
  const spell=compiledSpellEffects(march);
  expect(spell).toHaveLength(1);
  expect(spell[0].effects).toEqual([
   expect.objectContaining({kind:'draw',who:'you',variable:'greatestToughness'}),
   expect.objectContaining({kind:'putFromHand',types:['creature'],count:'any'})
  ]);
  expect(drawThenPutShape(spell[0])).toBeTruthy();
  expect(drawThenPutShape({kind:'spell',effects:[spell[0].effects[1]]})).toBeNull();
 });
 it.each(SEATS.filter(s=>s!=='player'))('%s draws eight off its Wall and puts every creature card it holds',side=>{
  let s=fourSeatState({[side+'Battlefield']:[wall(side),bear(side,'bear0')],[side+'Hand']:[bear(side,'hand_bear'),forest(side,'hand_forest')],[side+'Library']:library(side)});
  const item={instanceId:'stack_march',card:card('Last March of the Ents',side),controller:side,targetCardId:null,countered:false};
  const r=resolveScriptedItem({...s,stack:[item]},item,ctx);expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();
  s=r.state;
  // Eight drawn off the 0/8 Wall: the hand held a bear and a forest, gained
  // three bears and five forests, then every creature card was put.
  expect(s[side+'Library']).toHaveLength(3);
  expect(s[side+'Hand'].map(c=>c.name)).toEqual(['Forest','Forest','Forest','Forest','Forest','Forest']);
  expect(s[side+'Battlefield'].filter(c=>c.name==='Grizzly Bears')).toHaveLength(5);
  expect(s[side+'Graveyard'].some(c=>c.name==='Last March of the Ents')).toBe(true);
  expect(s.logHistory.some(l=>/draws 8 cards and puts/.test(l))).toBe(true);
 });
 it('the human is asked over the DRAWN hand: the draw rides the pick as its pre-atoms, any number from none up',()=>{
  const s=human(fourSeatState({playerBattlefield:[wall('player')],playerHand:[forest('player','hand_forest')],playerLibrary:library('player')}),'player');
  const item={instanceId:'stack_march',card:card('Last March of the Ents','player'),controller:'player',targetCardId:null,countered:false};
  const r=resolveScriptedItem({...s,stack:[item]},item,ctx);
  expect(r.handled).toBe(true);
  // Three bears among the eight drawn, none in hand before: any number of the three.
  expect(r.requests[0]).toMatchObject({type:'cardPick',zone:'playerHand',filterTypes:['creature'],action:'putToBattlefield',min:0,count:3,tapped:false});
  expect(r.requests[0].preMutations).toEqual([{type:'DRAW_CARDS',controller:'player',amount:8}]);
  // What the table does with the answer: the pre-atoms land, then the picked cards enter.
  const after=applyMutations({...s,stack:[]},r.requests[0].preMutations,'player',ctx);
  expect(after.playerHand).toHaveLength(9);
 });
 it('with no creature to size the draw, nothing is drawn and nothing is put',()=>{
  const s=fourSeatState({ai2Hand:[bear('ai2','hand_bear')],ai2Library:library('ai2')});
  const item={instanceId:'stack_march',card:card('Last March of the Ents','ai2'),controller:'ai2',targetCardId:null,countered:false};
  const r=resolveScriptedItem({...s,stack:[item]},item,ctx);expect(r.handled).toBe(true);
  expect(r.state.ai2Library).toHaveLength(11);
  // Toughness 0 draws nothing; the creature already in hand still goes down.
  expect(r.state.ai2Battlefield.map(c=>c.name)).toEqual(['Grizzly Bears']);
 });
});

describe("Lion's Eye Diamond",()=>{
 const led=card("Lion's Eye Diamond");
 it('compiles whole: discard your hand and sacrifice it for three mana of one colour; the instant-timing line restricts nothing',()=>{
  const abilities=compileAbilities(led);
  expect(abilities.some(a=>a.confidence==='unparsed')).toBe(false);
  const mana=abilities.find(a=>a.kind==='mana'||a.effects?.some(e=>e.kind==='mana'));
  expect(mana.costs).toEqual([{kind:'discard',amount:'hand'},expect.objectContaining({kind:'sacrifice',self:true})]);
  expect(mana.activationTurn).toBeUndefined();expect(mana.activationStep).toBeUndefined();
  const context={source:led,state:fourSeatState({playerBattlefield:[led]}),side:'player'};
  const produced=manaAbilityProduction(mana,context);
  expect(produced?.anyColor).toBe(true);
  const choices=manaAbilityChoices(mana,context);
  expect(choices.map(c=>c.key).sort()).toEqual(['B','G','R','U','W']);
  expect(choices.find(c=>c.key==='G').mana).toEqual({G:3});
 });
});
