import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-cost-completion.json';
import {compileAbilities,compiledSpellEffects,isUnreadSideLine} from '../abilities';
import {selfCostReductionFor,selfCostClauseServed,costAdjustmentFor,effectiveCost} from '../statics';
import {parseManaCost} from '../../services/rules';
import {applyAiAction} from '../aiExecutor';
import {resolveScriptedItem} from '../resolution';
import {viewFor,fromView,swapAction} from '../mirror';
import {fourSeatState,bear,basic,perm} from './deckd.fixture';
const card=(name,owner='ai2')=>({...fixture.cards.find(c=>c.name===name),owner,instanceId:owner+'_'+name});
const artifact=(owner,i,over={})=>perm(owner,'artifact'+i,'Artifact '+i,'Artifact',over);
const cast=(s,c)=>fromView(applyAiAction(viewFor(s,c.owner),swapAction({type:'CAST_SPELL',cardId:c.instanceId},c.owner,'ai'),{}).state,c.owner);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{forceStackTriggers:true});expect(r.handled).toBe(true);return r.state;};

describe('self discounts and color-based cost reductions',()=>{
 for(const seat of ['player','ai','ai2','ai3'])it(seat+' pays Thoughtcast’s affinity cost and still draws two cards',()=>{
  const spell=card('Thoughtcast',seat),s=fourSeatState({activePlayer:seat,priorityPlayer:seat,[seat+'Hand']:[spell],
   [seat+'ManaPool']:{U:1},[seat+'Battlefield']:Array.from({length:4},(_,i)=>artifact(seat,i)),[seat+'Library']:[basic(seat,'one','Forest','G'),basic(seat,'two','Forest','G')]});
  expect(compiledSpellEffects(spell)).toHaveLength(1);const paid=cast(s,spell);expect(paid.stack).toHaveLength(1);expect(paid[seat+'ManaPool'].U).toBe(0);
  const done=resolve(paid);expect(done[seat+'Hand']).toHaveLength(2);expect(done[seat+'Graveyard'][0].name).toBe('Thoughtcast');
 });
 it('affinity counts its own tokens and current types, excluding phased and opposing artifacts',()=>{
  const spell=card('Thoughtcast'),s=fourSeatState({ai2Battlefield:[artifact('ai2',1),artifact('ai2',2,{isToken:true}),artifact('ai2',3,{phasedOut:true})],ai3Battlefield:[artifact('ai3',1)]});
  expect(selfCostReductionFor(spell,s,'ai2')).toBe(-2);
  s.ai2Battlefield.push(perm('ai2','song','Song of the Dryads','Enchantment — Aura',{attachedTo:'ai2_artifact1',rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.'}));
  expect(selfCostReductionFor(spell,{...s},'ai2')).toBe(-1);
 });
 it('Vanquish the Horde discounts against all live creatures and then destroys them',()=>{
  const spell=card('Vanquish the Horde'),s=fourSeatState({ai2Hand:[spell],ai2ManaPool:{W:2}});
  for(const seat of s.turnOrder)s[seat+'Battlefield']=[bear(seat,'one'),bear(seat,'two')];
  expect(selfCostReductionFor(spell,s,'ai2')).toBe(-8);const paid=cast(s,spell);expect(paid.stack).toHaveLength(1);
  const done=resolve(paid);for(const seat of s.turnOrder)expect(done[seat+'Battlefield']).toEqual([]);
 });
 it('Vanquish cannot use phased creatures to reduce its payment',()=>{
  const spell=card('Vanquish the Horde'),s=fourSeatState({ai2Hand:[spell],ai2ManaPool:{W:2},aiBattlefield:Array.from({length:6},(_,i)=>bear('ai','b'+i,{phasedOut:true}))});
  expect(selfCostReductionFor(spell,s,'ai2')).toBe(0);expect(cast(s,spell).stack).toEqual([]);
 });
 for(const colors of [['R'],['G'],['R','G']])it('Goblin Anarchomancer reduces a '+colors.join('/')+' spell once',()=>{
  const spell=bear('ai2','spell',{manaCost:'{2}{R}{G}',colors}),s=fourSeatState({ai2Battlefield:[card('Goblin Anarchomancer')]});
  expect(costAdjustmentFor(spell,s,'ai2')).toBe(-1);expect(effectiveCost(spell,parseManaCost(spell.manaCost),s,'ai2')).toMatchObject({generic:1,pips:{R:1,G:1}});
 });
 it('Anarchomancer cannot reduce an opponent’s spell, a colorless spell, or color identity alone',()=>{
  const s=fourSeatState({ai2Battlefield:[card('Goblin Anarchomancer')]});
  for(const spell of [bear('ai2','blue',{colors:['U'],colorIdentity:['R','G','U']}),bear('ai2','colorless',{colors:[]})])expect(costAdjustmentFor(spell,s,'ai2')).toBe(0);
  expect(costAdjustmentFor(bear('ai3','green',{colors:['G']}),s,'ai3')).toBe(0);
 });
 it('color reductions stack and stop applying when the source loses abilities or phases out',()=>{
  const goblin=card('Goblin Anarchomancer'),crystal=card('The Earth Crystal'),spell=bear('ai2','spell',{colors:['G'],manaCost:'{2}{G}'});
  const s=fourSeatState({ai2Battlefield:[goblin,crystal]});expect(costAdjustmentFor(spell,s,'ai2')).toBe(-2);
  s.ai2Battlefield[0]={...goblin,phasedOut:true};expect(costAdjustmentFor(spell,s,'ai2')).toBe(-1);
  s.ai2Battlefield.push(perm('ai2','song','Song of the Dryads','Enchantment — Aura',{attachedTo:crystal.instanceId,rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.'}));
  expect(costAdjustmentFor(spell,{...s},'ai2')).toBe(0);
 });
 it('Anarchomancer makes a one-green payment sufficient to cast the Bears',()=>{
  const spell=bear('ai2'),s=fourSeatState({ai2Hand:[spell],ai2Battlefield:[card('Goblin Anarchomancer')],ai2ManaPool:{G:1}});
  const paid=cast(s,spell);expect(paid.stack).toHaveLength(1);expect(resolve(paid).ai2Battlefield).toHaveLength(2);
 });
 it('unrecognized self-discount nouns and qualifiers take nothing off, and are told as unread beside a spell that resolves',()=>{
  for(const text of ['Affinity for heroes','This spell costs {1} less to cast for each creature with flying on the battlefield.']){
   const spell={...card('Thoughtcast'),rulesText:text+'\nDraw two cards.'},s=fourSeatState({ai2Battlefield:[bear('ai2','flier',{keywords:['Flying']})]});
   expect(selfCostClauseServed(text)).toBe(false);expect(selfCostReductionFor(spell,s,'ai2')).toBe(0);
   expect(compiledSpellEffects(spell).flatMap(a=>a.effects).map(e=>e.kind)).toEqual(['draw']);expect(compileAbilities(spell).filter(isUnreadSideLine)).toHaveLength(1);
  }
 });
});
