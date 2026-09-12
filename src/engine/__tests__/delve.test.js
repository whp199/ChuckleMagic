import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-library-selection.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {parseManaCost,solveManaPayment} from '../../services/rules';
import {delvePaymentProblem,hasDelve} from '../delve';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {resolveScriptedItem} from '../resolution';
import {compiledSpellEffects,castCostUnderPermission} from '../abilities';
import {effectiveCost} from '../statics';
import {canRespond} from '../priority';
import {generateDummyActions} from '../../services/dummyAi';
import {validateAiAction} from '../../services/aiValidation';
import {toScenario,loadScenario} from '../../services/scenario';
const card=(name,side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,...over});
const grave=(side='ai2',n=6)=>Array.from({length:n},(_,i)=>card('Forest',side,{instanceId:side+'_grave_'+i,graveyardObjectId:'visit_'+i}));
const spell=()=>card('Dig Through Time');
const solve=(cost='{6}{U}{U}',pool={U:2},extra={})=>solveManaPayment(parseManaCost(cost),pool,[],extra.x||0,{spell:spell(),graveyard:grave(),...extra});
const setup=(side='ai2',name='Dig Through Time',over={})=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Hand']:[card(name,side)],[side+'Graveyard']:grave(side),[side+'ManaPool']:{U:2},
 [side+'Library']:Array.from({length:10},(_,i)=>card('Forest',side,{instanceId:side+'_library_'+i})),...over});
const cast=(s,extra={})=>{const side=s.activePlayer;return fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:s[side+'Hand'][0].instanceId,...extra},side,'ai')).state,side);};
describe('Delve is payment, not mana or a reduction',()=>{
 it('recognizes the printed keyword and lets both fixed-corpus spells compile',()=>{for(const name of ['Dig Through Time','Treasure Cruise']){expect(hasDelve(card(name))).toBe(true);expect(compiledSpellEffects(card(name))).toHaveLength(1);}});
 it('exiles six graveyard cards to cover six generic, while paying both blue pips',()=>{
  const p=solve();expect(p.ok).toBe(true);expect(p.delve).toHaveLength(6);expect(p.poolSpend.U).toBe(2);expect(p.tapPlan).toEqual([]);expect(Object.values(p.leftover||{}).reduce((n,v)=>n+(typeof v==='number'?v:0),0)).toBe(0);
 });
 it.each(['{U}','{C}','{W/U}'])('graveyard cards cannot pay a required %s pip',cost=>expect(solve(cost,{}, {graveyard:grave('ai2',100)}).ok).toBe(false));
 it.each([false,true])('spending permissions change mana, never allow Delve to pay colored pips (anyType=%s)',anyType=>{
  const c={...spell(),castPermission:{by:'ai2',anyColor:true,anyType}},s=setup('ai2','Dig Through Time',{ai2Hand:[],ai2Exile:[c]}),cost=castCostUnderPermission(c,s,'ai2',parseManaCost(c.manaCost)),ctx={spell:c,graveyard:grave('ai2',8)};
  expect(cost.generic).toBe(6);expect(solveManaPayment(cost,{},[],0,ctx).ok).toBe(false);
  const paid=solveManaPayment(cost,{R:2},[],0,ctx);expect(paid.ok).toBe(true);expect(paid.delve).toHaveLength(6);expect(paid.poolSpend.R).toBe(2);
  expect(solveManaPayment(cost,{R:1},[],0,ctx).ok).toBe(false);
 });
 it('preserves both Delve and convoke assignments before any-color mana spending',()=>{
  const c={...spell(),keywords:['Delve','Convoke'],castPermission:{by:'ai2',anyColor:true}},s=setup('ai2','Dig Through Time',{ai2Exile:[c]}),cost=castCostUnderPermission(c,s,'ai2',parseManaCost('{1}{U}')),body=card('Grizzly Bears','ai2',{colors:['G']}),ctx={spell:c,graveyard:grave(),battlefield:[body]};
  expect(solveManaPayment(cost,{},[],0,ctx).ok).toBe(false);expect(solveManaPayment(cost,{G:1},[],0,ctx).ok).toBe(true);
 });
 it('never exiles extra cards to overpay a spell',()=>expect(solve('{1}{U}',{U:1},{delveIds:grave().slice(0,2).map(c=>c.instanceId)}).ok).toBe(false));
 it.each([['missing'],['ai2_grave_0','ai2_grave_0']])('rejects missing or duplicate selections %s',delveIds=>expect(solve('{2}{U}',{U:1},{delveIds}).ok).toBe(false));
 it('lets a player explicitly decline Delve or choose exact cards even when mana could pay',()=>{
  expect(solve(undefined,{U:2},{delveIds:[]}).ok).toBe(false);expect(solve('{1}{U}',{U:1,C:1},{delveIds:[]}).delve).toEqual([]);expect(solve('{1}{U}',{U:1,C:1},{delveIds:['ai2_grave_4']}).delve[0].instanceId).toBe('ai2_grave_4');
 });
 it('automatic payment preserves graveyard cards unless needed',()=>{
  expect(solve(undefined,{U:2,C:6}).delve).toEqual([]);expect(solve(undefined,{U:2,C:4}).delve).toHaveLength(2);
 });
 it('cannot reuse the casting card or a graveyard card reserved for another cost',()=>{
  const c=spell(),s=solve('{2}{U}',{U:1},{graveyard:[c,...grave().slice(0,1)]});expect(s.ok).toBe(false);expect(solve(undefined,{U:2},{reservedExileIds:['ai2_grave_0']}).ok).toBe(false);
 });
 it('rejects a graveyard object that left and returned before human payment commits',()=>{
  const p=solve();expect(delvePaymentProblem(spell(),p,{graveyard:grave()})).toBeNull();expect(delvePaymentProblem(spell(),p,{graveyard:grave().map(c=>({...c,graveyardObjectId:'new'}))})).toBeTruthy();
 });
 it('uses the generic part of a chosen X and remains compatible with convoke',()=>{
  expect(solve('{X}{U}',{U:1},{x:3}).delve).toHaveLength(3);const body=card('Grizzly Bears','ai2',{colors:['U'],summoningSickness:true});const s=solveManaPayment(parseManaCost('{2}{U}'),{},[body],0,{spell:{...spell(),keywords:['Delve','Convoke']},graveyard:grave(),battlefield:[body]});expect(s.ok).toBe(true);expect(s.convoke).toHaveLength(1);expect(s.delve).toHaveLength(2);
 });
 it('uses the final cost after reductions and taxes',()=>{
  const c=spell(),state=setup('ai2','Dig Through Time',{ai2Battlefield:[card('Sapphire Medallion')],ai3Battlefield:[card('Sapphire Medallion','ai3',{name:'Tax fixture',rulesText:'Spells cost {1} more to cast.'})]}),cost=effectiveCost(c,parseManaCost(c.manaCost),state,'ai2');expect(cost.generic).toBe(6);expect(solveManaPayment(cost,{U:2},[],0,{spell:c,graveyard:grave()}).delve).toHaveLength(6);
 });
 it.each(SEATS)('%s exiles as costs before priority, retains the payment when countered, and restores it once',async side=>{
  const s=setup(side),paid=cast(s);expect(paid.stack).toHaveLength(1);expect(paid[side+'Graveyard']).toEqual([]);expect(paid[side+'Exile']).toHaveLength(6);expect(paid[side+'ManaPool'].U).toBe(0);expect(paid.stack[0].card.cmc).toBe(8);
  const restored=(await loadScenario(JSON.parse(JSON.stringify(toScenario(paid,{mode:'capture'}))))).state;for(const seat of SEATS)expect(fromView(viewFor(restored,seat),seat)).toEqual(restored);
  const r=resolveScriptedItem({...restored,stack:restored.stack.map(i=>({...i,countered:true}))},{...restored.stack[0],countered:true});expect(r.handled).toBe(true);expect(r.state[side+'Exile']).toHaveLength(6);expect(r.state[side+'Graveyard'].map(c=>c.name)).toEqual(['Dig Through Time']);expect(r.state[side+'Hand']).toEqual([]);
 });
 it('a refused explicit selection leaves all costs, zones and mana intact',()=>{
  const s=setup(),done=cast(s,{delveIds:['ai2_grave_0','ai2_grave_0']});expect(done.ai2Hand).toEqual(s.ai2Hand);expect(done.ai2Graveyard).toEqual(s.ai2Graveyard);expect(done.ai2ManaPool).toEqual(s.ai2ManaPool);expect(done.stack).toEqual([]);
 });
 it('an instant with Delve is an available priority response at its real payable cost',()=>expect(canRespond(setup(),'ai2')).toBe(true));
 it('Practice plans and executes Treasure Cruise with one blue and seven graveyard cards',()=>{
  const s=setup('ai2','Treasure Cruise',{ai2ManaPool:{U:1},ai2Graveyard:grave('ai2',7)}),view=viewFor(s,'ai2'),action=generateDummyActions(view).actions.find(a=>a.type==='CAST_SPELL');expect(action).toBeTruthy();expect(validateAiAction(view,action).ok).toBe(true);const paid=applyAiAction(view,action).state;expect(paid.aiExile).toHaveLength(7);expect(paid.stack).toHaveLength(1);const done=resolveScriptedItem(paid,paid.stack[0]).state;expect(done.aiHand).toHaveLength(3);
 });
});
