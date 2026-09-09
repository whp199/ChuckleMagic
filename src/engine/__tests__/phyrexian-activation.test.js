import {describe,it,expect} from 'vitest';
import corpus from './fixtures/phyrexian-activation.json';
import {podState,seats,preconCard} from './precon-helpers';
import {compileAbilities,describeCost} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {resolveScriptedItem} from '../resolution';
import {effectiveStats} from '../statics';
import {respondableOptions} from '../priority';
import {generateDummyActions} from '../../services/dummyAi';
import {activationLifePaymentContext} from '../abilityCosts';
import {parseManaCost,solveManaPayment} from '../../services/rules';

const card=(name,side='ai2',extra={})=>({...corpus.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,...extra});
const setup=(side='ai2',life=40,mana={},locked=false)=>{
 const s=podState();s.activePlayer=side;s.priorityPlayer=side;s[side+'Life']=life;s[side+'ManaPool']=mana;
 s[side+'Battlefield']=[card('Immolating Souleater',side)];if(locked)s.playerProtection={[side]:{lifeLocked:true}};return s;
};
const activate=(s,side=s.activePlayer)=>{
 const c=s[side+'Battlefield'][0],ability=compileAbilities(c).find(a=>a.kind==='activated');
 return fromView(applyAiAction(viewFor(s,side),swapAction({type:'ACTIVATE_ABILITY',cardId:c.instanceId,abilityId:ability.id},side,'ai')).state,side);
};
const practiceFixture=s=>({...s,[s.activePlayer+'Battlefield']:[{...s[s.activePlayer+'Battlefield'][0],name:'Phyrexian draw fixture',rulesText:'{R/P}: Draw a card.'}],
 [s.activePlayer+'Library']:[preconCard('Forest',s.activePlayer)]});
const actions=s=>generateDummyActions(viewFor(practiceFixture(s),s.activePlayer)).actions;

describe('Phyrexian activated costs',()=>{
 it.each([['Immolating Souleater','{R/P}'],['Moltensteel Dragon','{R/P}'],['Lashwrithe','{B/P}{B/P}']])('%s shows every Phyrexian symbol in its ability cost', (name,cost)=>{
  const a=compileAbilities(card(name)).find(a=>a.kind==='activated');expect(describeCost(a)).toBe(cost);
 });
 it.each(seats)('%s pays two life exactly once, then resolves its pump',side=>{
  let s=activate(setup(side,3));expect(s[side+'Life']).toBe(1);expect(s.stack).toHaveLength(1);
  expect(effectiveStats(s,s[side+'Battlefield'][0]).power).toBe(1);
  s=resolveScriptedItem(s,s.stack[0]).state;expect(effectiveStats(s,s[side+'Battlefield'][0]).power).toBe(2);expect(s[side+'Life']).toBe(1);
 });
 it.each(seats)('%s spends red mana while life is locked',side=>{
  const s=activate(setup(side,1,{R:1},true));expect(s[side+'Life']).toBe(1);expect(s[side+'ManaPool'].R||0).toBe(0);expect(s.stack).toHaveLength(1);
 });
 it.each(seats.flatMap(side=>[1,2].map(life=>[side,life])))('%s will not automatically spend its last %s life', (side,life)=>{
  const s=activate(setup(side,life));expect(s.stack).toEqual([]);expect(s[side+'Life']).toBe(life);
 });
 it.each(seats)('%s cannot turn a locked-life payment into a free activation',side=>{
  const s=activate(setup(side,40,{},true));expect(s.stack).toEqual([]);expect(s[side+'Life']).toBe(40);
 });
 it.each([1,2,3])('Practice plans a Phyrexian draw fixture only when %s life can safely pay for it',life=>{
  const s=setup('ai2',life);expect(actions(s).some(a=>a.type==='ACTIVATE_ABILITY')).toBe(life===3);
 });
 it('Practice does not plan a free activation while life is locked',()=>{
  expect(actions(setup('ai2',40,{},true)).some(a=>a.type==='ACTIVATE_ABILITY')).toBe(false);
 });
 it('priority checks accept a payable ability and exclude an unpaid locked-life ability',()=>{
  for(const locked of [false,true]){
   const s=setup('player',40,{},locked);s.seats.player.kind='human';
   expect(respondableOptions(s,'player').abilities.map(x=>x.card.name)).toEqual(locked?[]:['Immolating Souleater']);
  }
 });
 it('a real land pays the colored alternative while life is locked',()=>{
  const s=setup('ai2',1,{},true);s.ai2Battlefield.push(preconCard('Mountain','ai2'));
  const next=activate(s);expect(next.stack).toHaveLength(1);expect(next.ai2Battlefield[1].tapped).toBe(true);
 });
 it.each([4,5,6])('reserves three life for a separate activated cost with %s life available',life=>{
  const s=setup('ai2',life);s.ai2Battlefield[0]={...s.ai2Battlefield[0],name:'Combined life costs fixture',
   rulesText:'{R/P}, Pay 3 life: This creature gets +1/+0 until end of turn.'};
  const done=activate(s);expect(done.stack).toHaveLength(life===6?1:0);expect(done.ai2Life).toBe(life===6?1:life);
 });
 it('human priority retains a legal last-life payment while automatic activation declines it',()=>{
  const s=setup('player',2);s.seats.player.kind='human';expect(respondableOptions(s,'player').abilities).toHaveLength(1);
  expect(activate(s,'player').stack).toHaveLength(0);
  s.playerLife=1;expect(respondableOptions(s,'player').abilities).toHaveLength(0);
 });
 it('explicit payment can use the last two life after reserving another cost',()=>{
  const s=setup('player',5),ability={costs:[{kind:'life',amount:3}]},ctx=activationLifePaymentContext(s,'player',ability),cost=parseManaCost('{R/P}');
  expect(ctx.life).toBe(2);expect(solveManaPayment(cost,{},[],0,ctx).ok).toBe(false);
  expect(solveManaPayment(cost,{},[],0,{...ctx,phyrexianChoices:['life']})).toMatchObject({ok:true,lifePaid:2});
 });
 it('availability can find a mixed mana/life payment without granting more life than exists',()=>{
  const cost=parseManaCost('{B/P}{B/P}');
  expect(solveManaPayment(cost,{B:1},[],0,{life:2,allowLethalLifePayment:true})).toMatchObject({ok:true,lifePaid:2});
  expect(solveManaPayment(cost,{},[],0,{life:2,allowLethalLifePayment:true}).ok).toBe(false);
  expect(solveManaPayment(cost,{B:1},[],0,{life:2,allowLethalLifePayment:true,lifeLocked:true}).ok).toBe(false);
 });
});
