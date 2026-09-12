import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-return-transformed.json';
import {fourSeatState,SEATS,bear} from './deckd.fixture';
import {compiledSpellTargetSpec} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {viewFor,fromView,swapAction} from '../mirror';
import {resolveScriptedItem} from '../resolution';
import {transformPermanent} from '../transform';
const card=(name,side='ai2')=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,enteredAt:1});
const spell=side=>card('Go for the Throat',side),ojer=side=>card(fixture.cards[0].name,side);
const setup=(side='ai2',target=ojer(side))=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Hand']:[spell(side)],[side+'ManaPool']:{C:1,B:1},[side+'Battlefield']:[target]});
const cast=s=>{const side=s.activePlayer,view=viewFor(s,side),action=swapAction({type:'CAST_SPELL',cardId:s[side+'Hand'][0].instanceId,targetCardId:s[side+'Battlefield'][0].instanceId},side,'ai'),checked=validateAiAction(view,action);return checked.ok?fromView(applyAiAction(view,checked.action).state,side):s;};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{forceStackTriggers:true});expect(r.handled).toBe(true);return r.state;};
describe('negative type requirements agree at casting and resolution',()=>{
 it.each(SEATS)('%s pays for Go for the Throat, destroys Ojer, and creates its actual death-return trigger',side=>{
  const paid=cast(setup(side));expect(paid.stack).toHaveLength(1);expect(paid[side+'ManaPool'].B).toBe(0);const killed=resolve(paid);expect(killed[side+'Battlefield']).toEqual([]);expect(killed[side+'Graveyard'].some(c=>c.name===ojer(side).name)).toBe(true);expect(killed.stack).toHaveLength(1);expect(resolve(killed)[side+'Battlefield'][0].name).toBe('Temple of Civilization');
 });
 it('rejects an artifact creature, including a token, without paying',()=>{
  const target=bear('ai2','artifact',{isToken:true,typeLine:'Token Artifact Creature — Bear'}),s=setup('ai2',target);expect(compiledSpellTargetSpec(spell()).legal(target)).toBe(false);const done=cast(s);expect(done.stack).toEqual([]);expect(done.ai2ManaPool).toEqual(s.ai2ManaPool);
 });
 it('rechecks a creature that becomes an artifact or transforms into a land before resolution',()=>{
  for(const change of [c=>({...c,typeLine:'Artifact Creature — God'}),transformPermanent]){const paid=cast(setup()),done=resolve({...paid,ai2Battlefield:paid.ai2Battlefield.map(change)});expect(done.ai2Battlefield).toHaveLength(1);expect(done.stack).toEqual([]);expect(done.ai2Graveyard.map(c=>c.name)).toEqual(['Go for the Throat']);}
 });
 it('keeps type conjunctions, disjunctions, and nonland exclusions distinct',()=>{
  const artifact=bear('ai2','artifact',{typeLine:'Artifact Creature — Construct'}),creature=bear('ai2'),land=card('Forest');
  const legal=text=>compiledSpellTargetSpec({...spell(),rulesText:text}).legal;
  expect(legal('Destroy target nonartifact creature.')(creature)).toBe(true);expect(legal('Destroy target nonartifact creature.')(artifact)).toBe(false);
  expect(legal('Destroy target artifact creature.')(creature)).toBe(false);expect(legal('Destroy target artifact creature.')(artifact)).toBe(true);
  expect(legal('Destroy target artifact or creature.')(creature)).toBe(true);expect(legal('Destroy target nonland permanent.')(land)).toBe(false);
 });
});
