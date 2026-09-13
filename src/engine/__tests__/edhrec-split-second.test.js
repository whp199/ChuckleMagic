import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-split-second.json';
import {fourSeatState,SEATS,spellItem} from './deckd.fixture';
import {compileAbilities,activatableAbilities} from '../abilities';
import {computeStatics} from '../statics';
import {validateCosts,payNonManaCosts} from '../abilityCosts';
import {canCastNow} from '../../services/rules';
import {printedCastTimingProblem} from '../castingTiming';
import {splitSecondProblem} from '../splitSecond';
import {applyAiAction} from '../aiExecutor';
import {resolveScriptedItem} from '../resolution';
import {viewFor,fromView,swapAction} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
const ctx={forceStackTriggers:true};
const card=(name,side='ai2',extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name,owner:side,enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const act=(s,side,action)=>fromView(applyAiAction(viewFor(s,side),swapAction(action,side,'ai'),ctx).state,side);
const cast=(s,side,name,target)=>act(s,side,{type:'CAST_SPELL',cardId:side+'_'+name,targetCardId:target});
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),ctx);expect(r.handled).toBe(true);return r.state;};
const setup=(side='ai2')=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Hand']:[card('Krosan Grip',side),card('Giant Growth',side)],[side+'ManaPool']:{G:6},[side+'Battlefield']:[card('Glistener Elf',side),card('Viridian Longbow',side,{attachedTo:side+'_Glistener Elf'}),card('Sol Ring',side),card('Llanowar Elves',side)]});
const grip=(s,side=s.activePlayer)=>cast(s,side,'Krosan Grip',side+'_Viridian Longbow');
describe('split second restricts spells and nonmana activations across the whole stack',()=>{
 it.each(['Krosan Grip','Sudden Shock','Wipe Away','Sudden Death'])('%s compiles its casting restriction independently of its resolving effect',name=>{
  const a=compileAbilities(card(name));expect(a.some(a=>a.kind==='static'&&a.keyword==='splitSecond')).toBe(true);expect(a.some(a=>a.kind==='spell'&&a.effects.length)).toBe(true);
 });
 it.each(SEATS)('%s pays for Krosan Grip, blocks a new spell without payment, and resolves the destruction',side=>{
  const pending=grip(setup(side));expect(pending.stack).toHaveLength(1);expect(pending[side+'ManaPool'].G).toBe(3);
  const blocked=cast(pending,side,'Giant Growth',side+'_Glistener Elf');expect(blocked.stack).toEqual(pending.stack);expect(blocked[side+'ManaPool']).toEqual(pending[side+'ManaPool']);expect(blocked[side+'Hand']).toEqual(pending[side+'Hand']);
  const done=resolve(blocked);expect(done[side+'Graveyard'].map(c=>c.name)).toEqual(expect.arrayContaining(['Krosan Grip','Viridian Longbow']));expect(splitSecondProblem(done)).toBeNull();
  expect(cast(done,side,'Giant Growth',side+'_Glistener Elf').stack).toHaveLength(1);
 });
 it.each(SEATS)('%s cannot cast from any zone or activate the attached damage ability, but can activate mana abilities',side=>{
  const pending=grip(setup(side)),host=pending[side+'Battlefield'][0],a=activatableAbilities(host,computeStatics(pending))[0];
  for(const seat of SEATS)for(const zone of ['hand','graveyard','exile','command']){
   const c=card('Giant Growth',seat,{castPermission:{by:seat,free:true}});expect(printedCastTimingProblem(c,pending,seat,zone)).toMatch(/split second/);expect(canCastNow(c,{...pending,priorityPlayer:seat},seat).ok).toBe(false);
  }
  expect(validateCosts(a,host,pending,side).reason).toMatch(/split second/);const paid=payNonManaCosts(pending,a,host,side);expect(paid.ok).toBe(false);expect(paid.state).toBe(pending);expect(paid.mutations).toEqual([]);
  const blocked=act(pending,side,{type:'ACTIVATE_ABILITY',cardId:host.instanceId,abilityId:a.id,targetCardId:'ai3'});expect(blocked.stack).toEqual(pending.stack);expect(blocked[side+'Battlefield'][0].tapped).toBe(false);
  for(const name of ['Sol Ring','Llanowar Elves']){const source=pending[side+'Battlefield'].find(c=>c.name===name),mana=compileAbilities(source).find(a=>a.kind==='mana');expect(validateCosts(mana,source,pending,side).ok).toBe(true);
   const next=act(pending,side,{type:'TAP_CARD',cardId:source.instanceId,addMana:name==='Sol Ring'?'C':'G'});expect(next[side+'Battlefield'].find(c=>c.name===name).tapped).toBe(true);expect(next.stack).toEqual(pending.stack);expect(next[side+'ManaPool'][name==='Sol Ring'?'C':'G']).toBe(name==='Sol Ring'?2:4);
  }
 });
 it('keeps the lock beneath a real cast trigger and lets that trigger resolve normally',()=>{
  const s=setup();s.ai2Battlefield.push(card('Guttersnipe'));let pending=grip(s);expect(pending.stack).toHaveLength(2);expect(pending.stack.at(-1).card.isTrigger).toBe(true);expect(splitSecondProblem(pending)).toMatch(/Krosan Grip/);
  pending=resolve(pending);for(const side of ['player','ai','ai3'])expect(pending[side+'Life']).toBe(38);expect(splitSecondProblem(pending)).toMatch(/split second/);expect(resolve(pending).ai2Graveyard.some(c=>c.name==='Viridian Longbow')).toBe(true);
 });
 it('does not make the spell uncounterable, and only unlocks after the last split-second spell leaves',()=>{
  let pending=grip(setup());pending.stack.push({...pending.stack[0],instanceId:'copy',card:{...pending.stack[0].card,isCopy:true}});pending.stack.at(-1).countered=true;
  pending=resolve(pending);expect(splitSecondProblem(pending)).toMatch(/split second/);pending.stack[0].countered=true;const done=resolve(pending);expect(splitSecondProblem(done)).toBeNull();expect(done.ai2Battlefield.some(c=>c.name==='Viridian Longbow')).toBe(true);
 });
 it('ignores split second outside the stack and on ability wrappers, and still enforces legal targets before payment',()=>{
  const s=setup();expect(splitSecondProblem(s)).toBeNull();const blocked=cast(s,'ai2','Krosan Grip','ai2_Glistener Elf');expect(blocked.stack).toEqual([]);expect(blocked.ai2ManaPool.G).toBe(6);
  for(const flag of ['isAbility','isTrigger'])expect(splitSecondProblem({...s,stack:[{...spellItem(card('Krosan Grip'),'ai2'),[flag]:true,card:{...card('Krosan Grip'),[flag]:true}}]})).toBeNull();
 });
 it('restores the restriction from a captured stack and preserves all seat views',async()=>{
  const pending=grip(setup()),saved=(await loadScenario(JSON.parse(JSON.stringify(toScenario(pending,{mode:'capture'}))))).state;
  for(const side of SEATS){expect(fromView(viewFor(saved,side),side)).toEqual(saved);expect(canCastNow(card('Counterspell',side),saved,side).reason).toMatch(/split second/);}
  expect(resolve(saved).ai2Graveyard.some(c=>c.name==='Viridian Longbow')).toBe(true);
 });
});
