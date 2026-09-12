import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-ritual-mana.json';
import {compileAbilities,toMutations} from '../abilities';
import {resolveScriptedItem} from '../resolution';
import {computeStatics} from '../statics';
import {getManaProduction} from '../../services/rules';
import {progressPhase} from '../../services/gameEngine';
import {fourSeatState,perm,basic,bear,spellItem} from './deckd.fixture';
const card=(name,seat='ai2',extra={})=>({...fixture.cards.find(c=>c.name===name),owner:seat,instanceId:seat+'_'+name,...extra});
const resolve=(state,spell)=>{const item=spellItem(spell,spell.owner);const r=resolveScriptedItem({...state,stack:[item]},item,{});expect(r.handled).toBe(true);return r.state;};
const mana=(state,land)=>getManaProduction(land,{staticsMap:computeStatics(state),battlefield:state[land.owner+'Battlefield']}).options.map(o=>Object.fromEntries(Object.entries(o.bundle).filter(([,n])=>n)));
const grave=(seat,n)=>Array.from({length:n},(_,i)=>bear(seat,'dead'+i));

describe('ritual counts',()=>{
 for(const seat of ['player','ai','ai2','ai3'])it('Mana Geyser counts every other live seat’s tapped lands for '+seat,()=>{
  const state=fourSeatState();for(const side of state.turnOrder)state[side+'Battlefield']=[basic(side,'tapped','Forest','G'),basic(side,'ready','Forest','G'),bear(side,'tappedCreature',{tapped:true}),{...basic(side,'phased','Forest','G'),tapped:true,phasedOut:true}];
  for(const side of state.turnOrder)state[side+'Battlefield'][0].tapped=true;
  const after=resolve(state,card('Mana Geyser',seat));expect(after[seat+'ManaPool'].R).toBe(3);
  expect(after[seat+'Graveyard'].map(c=>c.name)).toContain('Mana Geyser');
 });
 it('Mana Geyser resolves at zero and excludes a departed opponent',()=>{
  const zero=resolve(fourSeatState(),card('Mana Geyser'));expect(zero.ai2ManaPool.R).toBe(0);
  const state=fourSeatState({aiBattlefield:[{...basic('ai','land','Forest','G'),tapped:true}]});state.seats.ai.eliminated={reason:'life'};
  expect(resolve(state,card('Mana Geyser')).ai2ManaPool.R).toBe(0);
 });
 it('Rite of Flame includes matching names across graveyards but does not count itself on the stack',()=>{
  const spell=card('Rite of Flame'),state=fourSeatState({playerGraveyard:[card('Rite of Flame','player'),bear('player','other')],ai3Graveyard:[card('Rite of Flame','ai3')],ai2Graveyard:[card('Rite of Flame','ai2',{instanceId:'ai2_old'})]});
  const after=resolve(state,spell);expect(after.ai2ManaPool.R).toBe(5);expect(after.ai2Graveyard).toHaveLength(2);
 });
 for(const n of [0,6,7,8])it('Cabal Ritual produces the replacement amount with '+n+' graveyard cards',()=>{
  const after=resolve(fourSeatState({ai2Graveyard:grave('ai2',n),playerGraveyard:grave('player',10)}),card('Cabal Ritual'));
  expect(after.ai2ManaPool.B).toBe(n>=7?5:3);expect(after.ai2Graveyard).toHaveLength(n+1);
 });
 it('unreadable count qualifiers refuse the whole ritual',()=>{
  const bad=card('Rite of Flame','ai2',{rulesText:'Add {R}{R}, then add {R} for each card named Rite of Flame in a mysterious place.'});
  expect(compileAbilities(bad).some(a=>a.effects.some(e=>e.kind==='unparsed'))).toBe(true);
  expect(toMutations({effects:[{kind:'mana',produces:'{R}'},{kind:'mana',produces:'{R}',variable:'unknown'}]},{state:fourSeatState()})).toEqual([]);
 });
});

describe('turn-wide mana triggers',()=>{
 it('High Tide applies to all four seats, later Islands, and effective Island types',()=>{
  const state=fourSeatState();for(const side of state.turnOrder)state[side+'Battlefield']=[basic(side,'island','Island','U'),basic(side,'forest','Forest','G')];
  const after=resolve(state,card('High Tide'));
  for(const side of state.turnOrder){expect(mana(after,after[side+'Battlefield'][0])).toContainEqual({U:2});expect(mana(after,after[side+'Battlefield'][1])).toContainEqual({G:1});}
  const late=basic('ai3','late','Island','U'),dual=perm('ai3','dual','Dual land','Land — Forest Island',{rulesText:'{T}: Add {G} or {U}.'});
  const later={...after,ai3Battlefield:[...after.ai3Battlefield,late,dual]};expect(mana(later,late)).toContainEqual({U:2});expect(mana(later,dual)).toContainEqual({G:1,U:1});
 });
 it('multiple High Tides add independently and their bonus is not multiplied with a land’s mana',()=>{
  const land=basic('ai2','island','Island','U');const multiplier=perm('ai2','multiplier','Mana multiplier','Enchantment',{rulesText:'If you tap a permanent for mana, it produces twice as much of that mana instead.'});
  const state=fourSeatState({ai2Battlefield:[land,multiplier]});const once=resolve(state,card('High Tide'));const twice=resolve(once,card('High Tide','ai2',{instanceId:'ai2_second'}));
  expect(mana(twice,land)).toContainEqual({U:4});
 });
 it('mana bonuses survive save/reload and expire at the turn boundary',()=>{
  const land=basic('ai2','island','Island','U');const state=resolve(fourSeatState({ai2Battlefield:[land]}),card('High Tide'));
  expect(mana(JSON.parse(JSON.stringify(state)),land)).toContainEqual({U:2});
  const after=progressPhase({...state,currentPhase:'end'});expect(after.temporaryManaBonuses).toBeUndefined();expect(mana(after,land)).toContainEqual({U:1});
 });
});
