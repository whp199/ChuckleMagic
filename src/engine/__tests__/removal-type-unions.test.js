import {describe,it,expect} from 'vitest';
import {getEffectTargetSpec} from '../effects';
import {computeStatics} from '../statics';
import {fourSeatState,bear,perm} from './deckd.fixture';
const spell=rulesText=>({name:'Removal',typeLine:'Instant',rulesText});
const target=typeLine=>({typeLine,power:'2',toughness:'2',cmc:2});
describe('removal type alternatives and conjunctions',()=>{
 it.each(['Destroy','Exile'])('%s permits either side of an artifact-or-enchantment filter',verb=>{
  const spec=getEffectTargetSpec(spell(`${verb} target artifact or enchantment. Its controller gains 4 life.`));
  for(const type of ['Artifact','Enchantment','Artifact Enchantment','Enchantment Creature — God'])expect(spec.legal(target(type))).toBe(true);
  for(const type of ['Creature — Bear','Land','Planeswalker'])expect(spec.legal(target(type))).toBe(false);
 });
 it('requires both types for an artifact creature, even with an or-less power qualifier',()=>{
  const spec=getEffectTargetSpec(spell('Destroy target artifact creature with power 3 or greater.'));
  expect(spec.legal({...target('Artifact Creature'),power:'4'})).toBe(true);
  expect(spec.legal({...target('Artifact'),power:'4'})).toBe(false);expect(spec.legal({...target('Creature'),power:'4'})).toBe(false);
  expect(spec.legal(target('Artifact Creature'))).toBe(false);
 });
 it('keeps mana value and nonland restrictions beside a type alternative',()=>{
  const spec=getEffectTargetSpec(spell('Exile target creature or planeswalker with mana value 3 or less.'));
  for(const type of ['Creature','Planeswalker']){expect(spec.legal(target(type))).toBe(true);expect(spec.legal({...target(type),cmc:4})).toBe(false);}
  const nonland=getEffectTargetSpec(spell('Destroy target nonland permanent.'));expect(nonland.legal(target('Enchantment'))).toBe(true);expect(nonland.legal(target('Artifact Land'))).toBe(false);
 });
 it('uses current permanent types in the targeting UI',()=>{
  const b=bear('ai2'),song=perm('ai2','song','Song of the Dryads','Enchantment — Aura',{attachedTo:b.instanceId,rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.'});
  const s=fourSeatState({ai2Battlefield:[b,song]}),spec=getEffectTargetSpec(spell('Destroy target creature or enchantment.'));
  expect(spec.legal(b,computeStatics(s))).toBe(false);expect(spec.legal(song,computeStatics(s))).toBe(true);
 });
});
