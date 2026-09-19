import {describe,it,expect,vi,afterEach} from 'vitest';
import fixture from './fixtures/edhrec-roll-tokens.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {compileAbilities,soleInlineDiceShape,parseEffectAtoms} from '../abilities';
import {emitDamageEvents} from '../damageEvents';
import {emitEvent} from '../events';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {viewFor,fromView} from '../mirror';
import * as gameEngine from '../../services/gameEngine';
const name='Ancient Copper Dragon';
const card=(name,side='ai2',extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name,owner:side,counters:{},tapped:false,summoningSickness:false,...extra});
const setup=(side='ai2')=>fourSeatState({activePlayer:side,[side+'Battlefield']:[card(name,side)]});
const hit=(s,extra={})=>{
 const source=s[s.activePlayer+'Battlefield'][0],defender=SEATS.find(p=>p!==s.activePlayer);
 if('step' in extra||extra.targetKind==='permanent')return emitDamageEvents(s,[{source,sourceSide:s.activePlayer,targetKind:'player',targetSide:defender,amount:6,step:'normal',...extra}],{forceStackTriggers:true});
 return emitEvent(s,{type:'combatDamageToPlayer',controller:s.activePlayer,subject:source,payload:{defender,damage:6}},{forceStackTriggers:true}).state;
};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
afterEach(()=>vi.restoreAllMocks());
describe('dice-result token creation',()=>{
 it('recognizes a complete roll-and-token chain without borrowing an unrelated die',()=>{
  const a=compileAbilities(card(name)).find(a=>a.kind==='triggered');expect(soleInlineDiceShape(a)).toMatchObject({sides:20,consumers:[{kind:'resultTokens',fromResult:'rolled'}]});
  for(const text of ['Create a number of Treasure tokens equal to the result.','Roll a d20. Create a number of Treasure tokens equal to the other result.','Roll a d20. You create a number of Treasure tokens equal to the result. Then do something unknown.'])expect(soleInlineDiceShape({effects:parseEffectAtoms(text)})).toBeNull();
 });
 it.each(SEATS)('%s rolls exactly once and creates that many Treasures under its own control',side=>{
  const roll=vi.spyOn(gameEngine,'rollDice').mockReturnValue([7]);let s=hit(setup(side));expect(s.stack).toHaveLength(1);s=resolve(s);
  expect(roll).toHaveBeenCalledTimes(1);expect(roll).toHaveBeenCalledWith(1,20);
  expect(s[side+'Battlefield'].filter(c=>c.isToken&&/Treasure/.test(c.typeLine))).toHaveLength(7);
  for(const other of SEATS.filter(p=>p!==side))expect(s[other+'Battlefield']).toEqual([]);
  expect(s.logHistory.some(l=>l.includes('[Dice]')&&l.includes('7'))).toBe(true);
 });
 it('does not trigger for noncombat damage or damage to a permanent',()=>{
  expect(hit(setup(),{step:undefined}).stack).toEqual([]);expect(hit(setup(),{targetKind:'permanent',targetId:'other'}).stack).toEqual([]);
 });
 it('honors roll replacements, token doublers, and dice observers',()=>{
  const roll=vi.spyOn(gameEngine,'rollDice').mockReturnValue([2,8]);let s=setup();
  s.ai2Battlefield.push(card('Barbarian Class','ai2',{classLevel:1}),card('Doubling Season'),card('Vrondiss, Rage of Ancients'));
  s=resolve(hit(s));expect(roll).toHaveBeenCalledWith(2,20);expect(s.ai2Battlefield.filter(c=>c.isToken&&/Treasure/.test(c.typeLine))).toHaveLength(16);
  expect(s.stack.some(i=>i.card.originalCard?.name==='Vrondiss, Rage of Ancients')).toBe(true);
 });
 it('resolves after its source leaves, preserving the trigger through JSON and all seat views',()=>{
  vi.spyOn(gameEngine,'rollDice').mockReturnValue([1]);let s=hit(setup());
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:s.ai2Battlefield[0].instanceId,to:'exile'}],'ai2');
  s=JSON.parse(JSON.stringify(s));for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);
  s=resolve(s);expect(s.ai2Battlefield.filter(c=>c.isToken)).toHaveLength(1);
 });
 it('a countered trigger neither rolls nor creates tokens',()=>{
  const roll=vi.spyOn(gameEngine,'rollDice');let s=hit(setup());s.stack=[{...s.stack[0],countered:true}];s=resolve(s);
  expect(roll).not.toHaveBeenCalled();expect(s.ai2Battlefield).toHaveLength(1);
 });
});
