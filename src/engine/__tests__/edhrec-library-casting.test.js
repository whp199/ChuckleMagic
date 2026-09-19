import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-library-casting.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {canCastFromTop} from '../libraryCasting';
import {libraryCastingOf} from '../libraryCastingShape';
import {compileAbilities,ghostHandEntries,soleExileTop,decisionServedActivated} from '../abilities';
import {staticClauseServed} from '../statics';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {viewFor,fromView,swapAction} from '../mirror';
import {generateDummyActions} from '../../services/dummyAi';
import {respondableOptions} from '../priority';
import {canCastNow} from '../../services/rules';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
const card=(name,side='ai2',extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name,owner:side,counters:{},tapped:false,summoningSickness:false,...extra});
const setup=(side='ai2',top='Sol Ring',source='Mystic Forge')=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Battlefield']:[card(source,side,{chosenType:'Bear'})],[side+'Library']:[card(top,side),card('Forest',side)],[side+'ManaPool']:{C:1}});
const cast=(s,side=s.activePlayer)=>fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:s[side+'Library'][0].instanceId},side,'ai')).state,side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
describe('library-top casting permissions',()=>{
 it.each(['Mystic Forge','Realmwalker','Elven Chorus',"Garruk's Horde"])('claims %s only through an executable whole permission',name=>{
  const c=card(name),line=c.rulesText.split('\n').find(l=>l.startsWith('You may cast'));expect(libraryCastingOf(line)).toBeTruthy();expect(staticClauseServed(c,line)).toBe(true);
  expect(compileAbilities(c).find(a=>a.raw===line||a.text===line)?.kind || compileAbilities({...c,rulesText:line})[0].kind).toBe('static');
 });
 it('refuses an unimplemented alternative cost or restriction rather than claiming part',()=>{
  expect(libraryCastingOf('You may cast creature spells from the top of your library. Pay 3 life rather than their mana costs.')).toBeNull();
 });
 it.each(SEATS)('%s casts and pays for the actual top card, revealing the next one',side=>{
  let s=setup(side);expect(ghostHandEntries(s,side).map(e=>[e.card.name,e.zone])).toEqual([['Sol Ring','library']]);
  const v=viewFor(s,side);expect(validateAiAction(v,{type:'CAST_SPELL',cardId:v.aiLibrary[0].instanceId}).ok).toBe(true);
  s=cast(s);expect(s.stack).toHaveLength(1);expect(s.stack[0]).toMatchObject({castFrom:'library',manaSpent:true});expect(s[side+'Library'].map(c=>c.name)).toEqual(['Forest']);expect(s[side+'ManaPool'].C).toBe(0);
  s=resolve(s);expect(s[side+'Battlefield'].map(c=>c.name)).toContain('Sol Ring');expect(ghostHandEntries(s,side)).toEqual([]);
 });
 it('refuses a lower card, a foreign library, a missing grant, and an unpaid cast',()=>{
  const s=setup();s.ai2Library.unshift(card('Forest','ai2',{instanceId:'top'}));const v=viewFor(s,'ai2');
  expect(validateAiAction(v,{type:'CAST_SPELL',cardId:v.aiLibrary[1].instanceId}).ok).toBe(false);
  expect(canCastFromTop(s,s.ai2Library[1],'ai3')).toBe(false);
  for(const over of [{ai2Battlefield:[]},{ai2ManaPool:{}}]){const base={...setup(),...over};expect(cast(base).ai2Library).toEqual(base.ai2Library);expect(cast(base).stack).toEqual([]);}
 });
 it('admits colored artifacts and colorless nonartifacts, but never a colored nonartifact or a land',()=>{
  for(const [name,extra,ok] of [['Sol Ring',{colors:['U']},true],['Lightning Bolt',{colors:[]},true],['Lightning Bolt',{},false],['Forest',{},false]]){
   const s=setup('ai2',name);s.ai2Library[0]={...s.ai2Library[0],...extra};expect(canCastFromTop(s,s.ai2Library[0],'ai2')).toBe(ok);
  }
 });
 it('uses Realmwalker’s chosen creature type, including changeling, and loses permission with its source',()=>{
  const s=setup('ai2','Grizzly Bears','Realmwalker');expect(canCastFromTop(s,s.ai2Library[0],'ai2')).toBe(true);
  s.ai2Battlefield[0].chosenType='Elf';expect(canCastFromTop(s,s.ai2Library[0],'ai2')).toBe(false);
  s.ai2Library[0]=card('Realmwalker');expect(canCastFromTop(s,s.ai2Library[0],'ai2')).toBe(true);
  for(const over of [{phasedOut:true},{chosenType:null}])expect(canCastFromTop({...s,ai2Battlefield:[{...s.ai2Battlefield[0],...over}]},s.ai2Library[0],'ai2')).toBe(false);
  const blanked={...s,aiBattlefield:[card('Darksteel Mutation','ai',{attachedTo:s.ai2Battlefield[0].instanceId})]};expect(canCastFromTop(blanked,s.ai2Library[0],'ai2')).toBe(false);
 });
 it('normal creature grants ignore subtype and keep ordinary timing and payment',()=>{
  for(const name of ['Elven Chorus',"Garruk's Horde"]){const s=setup('ai2','Grizzly Bears',name);expect(canCastFromTop(s,s.ai2Library[0],'ai2')).toBe(true);expect(canCastNow(s.ai2Library[0],{...s,activePlayer:'ai3'},'ai2').ok).toBe(false);}
 });
 it('offers a legal top instant for priority and a top permanent to Practice',()=>{
  const s=setup();expect(generateDummyActions(viewFor(s,'ai2')).actions.some(a=>a.type==='CAST_SPELL'&&a.cardId===viewFor(s,'ai2').aiLibrary[0].instanceId)).toBe(true);
  const instant={...card('Lightning Bolt'),colors:[]};s.ai2Library=[instant];s.ai2ManaPool={R:1};s.activePlayer='ai3';s.priorityPlayer='ai2';expect(respondableOptions(s,'ai2').spells.some(e=>e.card.instanceId===instant.instanceId)).toBe(true);
 });
 it('Mystic Forge pays life and taps, then exiles the live top on resolution without a cast permission',()=>{
  let s=setup(),v=viewFor(s,'ai2'),source=v.aiBattlefield[0],ability=compileAbilities(source).find(a=>a.kind==='activated');
  expect(soleExileTop(ability)).toMatchObject({amount:1});expect(decisionServedActivated(ability)).toBe(true);
  v=applyAiAction(v,{type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:ability.id}).state;s=fromView(v,'ai2');expect(s.ai2Life).toBe(39);expect(s.ai2Battlefield[0].tapped).toBe(true);expect(s.ai2Exile).toEqual([]);
  s=applyMutations(s,[{type:'DRAW_CARDS',controller:'ai2',amount:1}],'ai2');s=resolve(s);expect(s.ai2Exile.map(c=>c.name)).toEqual(['Forest']);expect(s.ai2Exile[0].castPermission).toBeUndefined();
  expect(ghostHandEntries(s,'ai2')).toEqual([]);
 });
 it('top permissions derive identically after JSON restore and every seat view',()=>{
  const s=JSON.parse(JSON.stringify(setup()));for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);
  expect(canCastFromTop(s,s.ai2Library[0],'ai2')).toBe(true);
 });
});
