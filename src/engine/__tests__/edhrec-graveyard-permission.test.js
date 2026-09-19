import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-graveyard-permission.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {generateDummyActions} from '../../services/dummyAi';
import {viewFor,fromView,swapAction} from '../mirror';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {ghostHandEntries,graveyardCastOption} from '../abilities';
import {conditionalGraveyardCastOf,canCastSelfFromGraveyard} from '../graveyardCasting';
import {toScenario,loadScenario} from '../../services/scenario';
const name='Gravecrawler';
const card=(n,side='ai2',extra={})=>({...fixture.cards.find(c=>c.name===n),instanceId:side+'_'+n,owner:side,counters:{},tapped:false,summoningSickness:false,...extra});
const setup=(side='ai2')=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Graveyard']:[card(name,side)],[side+'Battlefield']:[card('Carrion Feeder',side)],[side+'ManaPool']:{B:1}});
const cast=(s,side=s.activePlayer)=>fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:side+'_'+name},side,'ai')).state,side);
const valid=(s,side=s.activePlayer)=>validateAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:side+'_'+name},side,'ai')).ok;
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
describe('conditional self graveyard casting',()=>{
 it.each(SEATS)('%s casts Gravecrawler from its own graveyard with normal mana and timing',side=>{
  let s=setup(side);expect(valid(s,side)).toBe(true);expect(ghostHandEntries(s,side).some(e=>e.card.name===name)).toBe(true);
  s=cast(s,side);expect(s[side+'ManaPool'].B).toBe(0);expect(s[side+'Graveyard']).toHaveLength(0);expect(s.stack[0].castFrom).toBe('graveyard');expect(s.stack[0].exileOnResolve).toBeFalsy();
  s=resolve(s);expect(s[side+'Battlefield'].some(c=>c.name===name&&c.summoningSickness)).toBe(true);
 });
 it('requires a live qualifying permanent controlled by the caster, including changeling and Kindred',()=>{
  for(const creature of [card('Carrion Feeder'),card('Mirror Entity'),card('Carrion Feeder','ai2',{typeLine:'Kindred Enchantment — Zombie'})]){
   const s={...setup(),ai2Battlefield:[creature]};expect(canCastSelfFromGraveyard(s,s.ai2Graveyard[0],'ai2')).toBe(true);
  }
  for(const why of ['missing','opponent','phased','changedType']){
   const s=setup();if(why==='missing')s.ai2Battlefield=[];
   if(why==='opponent'){s.ai3Battlefield=s.ai2Battlefield;s.ai2Battlefield=[];}
   if(why==='phased')s.ai2Battlefield[0].phasedOut=true;
   if(why==='changedType')s.ai3Battlefield=[card('Darksteel Mutation','ai3',{attachedTo:s.ai2Battlefield[0].instanceId})];
   expect(valid(s)).toBe(false);expect(ghostHandEntries(s,'ai2')).toHaveLength(0);expect(cast(s).ai2Graveyard).toHaveLength(1);
  }
 });
 it('does not confer a permission on an opponent’s graveyard or let a card in hand use it',()=>{
  const s=setup(),c=s.ai2Graveyard[0];s.ai3Graveyard=[c];s.ai2Graveyard=[];
  expect(canCastSelfFromGraveyard(s,c,'ai2')).toBe(false);expect(valid(s)).toBe(false);
  s.ai3Graveyard=[];s.ai2Hand=[c];expect(graveyardCastOption(c,s,'ai2')).toBeNull();expect(valid(s)).toBe(true);
 });
 it('preserves sorcery timing and mana payment, and Practice proposes the cast only with the condition',()=>{
  const s=setup('ai');expect(generateDummyActions(s).actions.some(a=>a.type==='CAST_SPELL'&&a.cardId==='ai_'+name)).toBe(true);
  expect(generateDummyActions({...s,aiBattlefield:[]}).actions.some(a=>a.type==='CAST_SPELL'&&a.cardId==='ai_'+name)).toBe(false);
  expect(valid({...s,currentPhase:'end'},'ai')).toBe(false);expect(valid({...s,activePlayer:'ai3'},'ai')).toBe(false);
  expect(cast({...s,aiManaPool:{}},'ai').aiGraveyard).toHaveLength(1);
 });
 it('can be countered into the graveyard and cast again; losing the Zombie after casting does not undo the cast',()=>{
  let s=cast(setup());s.stack[0].countered=true;s=resolve(s);expect(s.ai2Graveyard[0].name).toBe(name);expect(s.ai2Exile).toHaveLength(0);
  s=cast({...s,ai2ManaPool:{B:1}});s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_Carrion Feeder',to:'graveyard'}],'ai2');s=resolve(s);expect(s.ai2Battlefield[0].name).toBe(name);
 });
 it('exact captures and all seat views retain the live permission without a cached grant',async()=>{
  const s=(await loadScenario(JSON.parse(JSON.stringify(toScenario(setup(),{mode:'capture'}))))).state;
  for(const side of SEATS){const v=viewFor(s,side),caster=side==='ai2'?'ai':side==='ai'?'ai2':'ai2';expect(fromView(v,side)).toEqual(s);expect(canCastSelfFromGraveyard(v,v[caster+'Graveyard'][0],caster)).toBe(true);}
  const gone=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'ai2_Carrion Feeder',controller:'ai3'}],'ai2');expect(valid(gone)).toBe(false);
 });
 it('recognizes only a complete conditional permission for a known subtype',()=>{
  const line=card(name).rulesText.split('\n').at(-1);expect(conditionalGraveyardCastOf(line)).toBe('Zombie');
  expect(conditionalGraveyardCastOf(line.replace('Zombie','desert'))).toBeNull();expect(conditionalGraveyardCastOf(line+' Draw a card.')).toBeNull();
 });
});
