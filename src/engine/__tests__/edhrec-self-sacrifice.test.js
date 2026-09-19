import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-self-sacrifice.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {emitEvent} from '../events';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {viewFor,fromView} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
const breach='Underworld Breach';
const card=(n,side='ai2',extra={})=>({...fixture.cards.find(c=>c.name===n),instanceId:side+'_'+n,owner:side,enteredAt:1,counters:{},tapped:false,...extra});
const setup=(side='ai2')=>fourSeatState({[side+'Battlefield']:[card(breach,side)]});
const end=(s,side='ai3')=>emitEvent({...s,activePlayer:side,currentPhase:'end'},{type:'endStep',controller:side}).state;
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
describe('self-sacrifice triggers use the stack and preserve object identity',()=>{
 it.each(SEATS)('%s sacrifices Underworld Breach at any player’s end step, after a response window',side=>{
  let s=end(setup(side),SEATS.find(p=>p!==side));expect(s.stack).toHaveLength(1);expect(s[side+'Battlefield']).toHaveLength(1);
  expect(s.stack[0].card.ability.effects[0].kind).toBe('sacrificeSelf');s=resolve(s);expect(s[side+'Battlefield']).toHaveLength(0);expect(s[side+'Graveyard'][0].name).toBe(breach);
 });
 it('countering the trigger preserves the permanent until a later end step',()=>{
  let s=end(setup());s.stack[0].countered=true;s=resolve(s);expect(s.ai2Battlefield).toHaveLength(1);
  s=end(s,'player');expect(s.stack).toHaveLength(1);s=resolve(s);expect(s.ai2Battlefield).toHaveLength(0);
 });
 it('cannot sacrifice a source that blinked, phased out, or changed controller',()=>{
  for(const why of ['blink','phase','control']){let s=end(setup());const id='ai2_'+breach;
   if(why==='blink')s=applyMutations(s,[{type:'MOVE_CARD',cardId:id,to:'exile'},{type:'MOVE_CARD',cardId:id,to:'battlefield',controller:'ai2'}],'ai2');
   if(why==='phase')s.ai2Battlefield[0].phasedOut=true;
   if(why==='control')s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:id,controller:'ai3'}],'ai2');
   s=resolve(s);expect(s.ai2Graveyard).toHaveLength(0);expect([...s.ai2Battlefield,...s.ai3Battlefield]).toHaveLength(1);
  }
 });
 it('losing abilities after triggering does not erase the obligation',()=>{
  const aura=card('Song of the Dryads','ai3',{attachedTo:'ai2_'+breach});
  expect(end({...setup(),ai3Battlefield:[aura]}).stack).toHaveLength(0);
  let s=end(setup());s.ai3Battlefield=[aura];
  s=resolve(s);expect(s.ai2Graveyard[0].name).toBe(breach);
 });
 it('copies resolve separately and exact captures preserve the source snapshot through every seat view',async()=>{
  let s=end(setup());s.stack.push({...s.stack[0],instanceId:'copied_trigger'});
  s=(await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))))).state;
  for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);
  s=resolve(s);s=resolve(s);expect(s.ai2Graveyard).toHaveLength(1);expect(s.stack).toHaveLength(0);
 });
});
