import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-transmute.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {handActivatableAbilities,activatableAbilities,compiledSpellEffects,matchesSearchFilter} from '../abilities';
import {applyMutations} from '../mutations';
import {applyAiAction} from '../aiExecutor';
import {resolveScriptedItem} from '../resolution';
import {validateAiAction} from '../../services/aiValidation';
import {generateDummyActions} from '../../services/dummyAi';
import {buildSelectableCheck} from '../../components/librarySearchFilter';
import {viewFor,fromView,swapAction} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
const name='Muddle the Mixture';
const card=(n,side='ai2',extra={})=>({...fixture.cards.find(c=>c.name===n),owner:side,instanceId:side+'_'+n,counters:{},tapped:false,summoningSickness:false,...extra});
const setup=(side='ai2',n=name)=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Hand']:[card(n,side)],[side+'ManaPool']:{U:3,B:3,C:3},[side+'Library']:[card('Forest',side),card('Sol Ring',side),card('Grizzly Bears',side),card('Drift of Phantasms',side)]});
const action=(s,side,n=name)=>{const c=s[side+'Hand'].find(c=>c.name===n),a=handActivatableAbilities(c).find(a=>a.keyword==='transmute');return {type:'CYCLE_CARD',cardId:c.instanceId,abilityId:a.id};};
const transmute=(s,side='ai2',n=name)=>fromView(applyAiAction(viewFor(s,side),swapAction(action(s,side,n),side,'ai')).state,side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
describe('transmute and exact-value library searches',()=>{
 it.each(SEATS)('%s pays the printed transmute cost and discards the source before searching at resolution',side=>{
  let s=setup(side);const a=action(s,side);expect(validateAiAction(viewFor(s,side),swapAction(a,side,'ai')).ok).toBe(true);s=transmute(s,side);expect(s[side+'Hand']).toHaveLength(0);expect(s[side+'Graveyard'].map(c=>c.name)).toEqual([name]);expect(s.stack).toHaveLength(1);expect(Object.values(s[side+'ManaPool']).reduce((sum,n)=>sum+n,0)).toBe(6);
  s=resolve(s);expect(s[side+'Hand'].map(c=>c.name)).toEqual(['Grizzly Bears']);expect(s[side+'Library']).toHaveLength(3);expect(s.stack).toHaveLength(0);
 });
 it.each([['Dimir Infiltrator',2],['Shred Memory',2],['Drift of Phantasms',3],['Dimir House Guard',4],['Tolaria West',0]])('%s searches for its printed mana value %s', (n,mv)=>{
  const c=card(n),a=handActivatableAbilities(c).find(a=>a.keyword==='transmute');expect(a.timing).toBe('sorcery');expect(a.effects[0].filter.mvExact).toBe(mv);expect(activatableAbilities(c).some(a=>a.keyword==='transmute')).toBe(false);
  const s=resolve(transmute(setup('ai2',n),'ai2',n));expect(s.ai2Hand.every(c=>c.cmc===mv)).toBe(true);if(mv!==4)expect(s.ai2Hand).toHaveLength(1);else expect(s.ai2Hand).toHaveLength(0);
 });
 it('refuses opponent-turn, combat and stacked activations without paying or discarding',()=>{
  for(const over of [{activePlayer:'ai3'},{currentPhase:'beginCombat'},{stack:[{instanceId:'waiting',card:card('Sol Ring'),controller:'ai2'}]}]){
    const s={...setup(),...over},a=swapAction(action(s,'ai2'),'ai2','ai');expect(validateAiAction(viewFor(s,'ai2'),a).ok).toBe(false);const next=transmute(s);expect(next.ai2Hand).toEqual(s.ai2Hand);expect(next.ai2ManaPool).toEqual(s.ai2ManaPool);expect(next.stack).toEqual(s.stack);
  }
 });
 it('refuses an unaffordable activation at payment without discarding',()=>{const s={...setup(),ai2ManaPool:{U:2}},next=transmute(s);expect(next.ai2Hand).toEqual(s.ai2Hand);expect(next.ai2ManaPool).toEqual(s.ai2ManaPool);expect(next.stack).toHaveLength(0);});
 it('keeps the paid cost after countering and never repeats the discard when the ability resolves',()=>{
  const s=transmute(setup()),id=s.stack[0].instanceId;const countered=applyMutations(s,[{type:'COUNTER_STACK_ITEM',stackItemId:id}],'ai3');expect(countered.ai2Hand).toHaveLength(0);expect(countered.ai2Graveyard).toHaveLength(1);expect(countered.ai2Library).toHaveLength(4);
  const next=resolve({...s,ai2Hand:[card('Sol Ring','ai2',{instanceId:'new_hand'})]});expect(next.ai2Hand).toHaveLength(2);expect(next.ai2Graveyard).toHaveLength(1);
 });
 it('uses the same exact-value predicate in AI and human pickers, including zero, split costs and X off the stack',()=>{
  for(const n of [name,'Tolaria West']){const filter=handActivatableAbilities(card(n))[0].effects[0].filter;for(const candidate of fixture.cards)expect(buildSelectableCheck({cardFilter:filter})(candidate)).toBe(matchesSearchFilter(candidate,filter));}
  expect(matchesSearchFilter(card('Sol Ring','ai2',{cmc:2,manaCost:'{X}{2}',xValue:8}),{any:true,mvExact:2})).toBe(true);
  expect(matchesSearchFilter(card('Sol Ring','ai2',{cmc:5,manaCost:'{1}{U} // {2}{R}'}),{any:true,mvExact:2})).toBe(false);
 });
 it('preserves Muddle’s normal counterspell and does not emit cycling triggers for transmute or channel',()=>{
  expect(compiledSpellEffects(card(name)).some(a=>a.effects.some(e=>e.kind==='counterSpell'))).toBe(true);
  let s=setup();s.ai2Battlefield=[card('Astral Slide')];s=transmute(s);expect(s.stack).toHaveLength(1);expect(s.stack[0].card.ability.keyword).toBe('transmute');
  s=setup();s.ai2Hand=[card('Boseiju, Who Endures')];s.ai2ManaPool={G:2};s.ai2Battlefield=[card('Astral Slide')];s.ai3Battlefield=[card('Sol Ring','ai3')];const source=s.ai2Hand[0],ability=handActivatableAbilities(source)[0];
  s=fromView(applyAiAction(viewFor(s,'ai2'),swapAction({type:'CYCLE_CARD',cardId:source.instanceId,abilityId:ability.id,targetCardId:'ai3_Sol Ring'},'ai2','ai')).state,'ai2');expect(s.stack).toHaveLength(1);expect(s.stack[0].card.ability.keyword).toBe('channel');
 });
 it('Practice proposes a legal transmute and exact restore retains the source value after payment',async()=>{
  let s=setup('ai');const proposal=generateDummyActions(s).actions.find(a=>a.type==='CYCLE_CARD');expect(proposal?.cardId).toBe('ai_'+name);expect(validateAiAction(s,proposal).ok).toBe(true);s=applyAiAction(s,proposal).state;
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);for(const side of SEATS)expect(fromView(viewFor(loaded.state,side),side)).toEqual(loaded.state);
  s=resolve(loaded.state);expect(s.aiHand.map(c=>c.name)).toEqual(['Grizzly Bears']);
 });
});
