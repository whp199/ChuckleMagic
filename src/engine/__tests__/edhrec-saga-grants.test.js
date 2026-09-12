import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-saga-grants.json';
import {fourSeatState,SEATS,human} from './deckd.fixture';
import {applyMutations,enterBattlefield,advanceSagas} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {compileAbilities,activatableAbilities,matchesSearchFilter,soleSearchSpec,decisionServedTrigger} from '../abilities';
import {getManaProduction,getStats} from '../../services/rules';
import {computeStatics} from '../statics';
import {buildSelectableCheck} from '../../components/librarySearchFilter';
import {stripUntilEndOfTurn} from '../temporary';
import {toScenario,loadScenario} from '../../services/scenario';
import {tokenCopySpec} from '../tokens';
import {activationLifePaymentContext} from '../abilityCosts';
import {activeBorrowedAbilities} from '../borrowedAbilities';
import {runStateBasedActions} from '../sba';
const SAGA="Urza's Saga";
const card=(name,side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,counters:{},...over});
const source=s=>s.ai2Battlefield.find(c=>c.name===SAGA);
const setup=(side='ai2')=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Library']:['Sol Ring','Esper Sentinel','Walking Ballista','Arcane Signet','Ornithopter','Seat of the Synod'].map(n=>card(n,side))});
const enter=(s=setup(),side='ai2')=>enterBattlefield(s,card(SAGA,side),side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const addLore=(s,side='ai2')=>applyMutations(s,[{type:'ADD_COUNTER',cardId:side+'_'+SAGA,counterType:'lore',amount:1}],side,{forceStackTriggers:true});
const act=(s,side,action)=>fromView(applyAiAction(viewFor(s,side),swapAction(action,side,'ai')).state,side);
describe('permanent activated-ability grants and Urza’s Saga',()=>{
 it('compiles both chapter grants and preserves the exact printed-cost restriction',()=>{
  const a=compileAbilities(card(SAGA));expect(a).toHaveLength(3);expect(a.slice(0,2).map(a=>a.effects[0].kind)).toEqual(['grantSelfActivated','grantSelfActivated']);
  expect(a.every(decisionServedTrigger)).toBe(true);expect(soleSearchSpec([a[2]]).filter).toMatchObject({manaCosts:['{0}','{1}']});
 });
 it.each(SEATS)('%s gains mana only after chapter I resolves, then can pay for a Construct with the granted ability',side=>{
  let s=enter(setup(side),side),c=s[side+'Battlefield'][0];expect(getManaProduction(c)).toBeNull();expect(activatableAbilities(c)).toEqual([]);
  s=resolve(s);c=s[side+'Battlefield'][0];expect(getManaProduction(c).options[0].bundle.C).toBe(1);
  s=act(s,side,{type:'TAP_CARD',cardId:c.instanceId,addMana:'C'});expect(s[side+'ManaPool'].C).toBe(1);
  s=applyMutations(s,[{type:'TAP_UNTAP_CARD',cardId:c.instanceId,tapped:false}],side);s=addLore(s,side);expect(activatableAbilities(s[side+'Battlefield'][0])).toEqual([]);s=resolve(s);
  s[side+'ManaPool']={C:2};c=s[side+'Battlefield'][0];const ability=activatableAbilities(c)[0];expect(ability.effects[0].kind).toBe('token');
  s=act(s,side,{type:'ACTIVATE_ABILITY',cardId:c.instanceId,abilityId:ability.id});expect(s[side+'ManaPool'].C).toBe(0);expect(s[side+'Battlefield'][0].tapped).toBe(true);s=resolve(s);
  const token=s[side+'Battlefield'].find(c=>c.isToken);expect(token?.name).toBe('Construct Token');expect(getStats(token,computeStatics(s).get(token.instanceId))).toMatchObject({power:1,toughness:1});
 });
 it('countered chapters grant nothing; a returning source is a new object',()=>{
  let s=enter();s.stack[0].countered=true;s=resolve(s);expect(getManaProduction(source(s))).toBeNull();
  s=enter();const old=s.stack[0];s=applyMutations(s,[{type:'MOVE_CARD',cardId:source(s).instanceId,to:'hand'},{type:'MOVE_CARD',cardId:'ai2_'+SAGA,to:'battlefield',controller:'ai2'}],'ai2',{forceStackTriggers:true});
  const newItem=s.stack.at(-1);s=resolveScriptedItem(s,old).state;expect(source(s).permanentActivatedAbilities).toBeUndefined();s=resolveScriptedItem(s,newItem).state;expect(source(s).permanentActivatedAbilities).toHaveLength(1);
 });
 it('grants persist through cleanup and control changes, but not through zone changes or copying',async()=>{
  let s=resolve(addLore(resolve(enter())));const c=source(s);expect(stripUntilEndOfTurn(c).permanentActivatedAbilities).toHaveLength(2);
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);s=loaded.state;
  for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);
  expect(tokenCopySpec(c,{controller:'ai3',amount:1}).permanentActivatedAbilities).toBeUndefined();
  s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:c.instanceId,controller:'ai3'}],'ai2');expect(s.ai3Battlefield[0].permanentActivatedAbilities).toHaveLength(2);expect(activatableAbilities(s.ai3Battlefield[0])).toHaveLength(1);
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:c.instanceId,to:'hand'}],'ai3');expect(s.ai2Hand[0].permanentActivatedAbilities).toBeUndefined();expect(getManaProduction(s.ai2Hand[0])).toBeNull();
 });
 it('later ability loss suppresses grants; removing that loss restores them',()=>{
  let s=resolve(addLore(resolve(enter()))),c=source(s);
  const aura=card('Song of the Dryads','ai3',{rulesText:'Enchant permanent\nEnchanted permanent loses all abilities.',attachedTo:c.instanceId,enteredAt:50,attachedAt:50});s.ai3Battlefield=[aura];let statics=computeStatics(s);
  expect(activatableAbilities(c,statics)).toEqual([]);expect(getManaProduction(c,{staticsMap:statics})).toBeNull();
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:aura.instanceId,to:'graveyard'}],'ai3');statics=computeStatics(s);expect(activatableAbilities(source(s),statics)).toHaveLength(1);
 });
 it('setting Saga to a Forest removes its printed chapters but preserves resolved grants',()=>{
  let s=resolve(addLore(resolve(enter()))),c=source(s);
  s.ai3Battlefield=[card('Song of the Dryads','ai3',{attachedTo:c.instanceId,enteredAt:50,attachedAt:50})];const statics=computeStatics(s);
  expect(activeBorrowedAbilities(c,statics)).toHaveLength(2);expect(activatableAbilities(c,statics)).toHaveLength(1);
  expect(getManaProduction(c,{staticsMap:statics}).options.map(o=>o.bundle)).toEqual(expect.arrayContaining([expect.objectContaining({G:1}),expect.objectContaining({C:1})]));
  s=advanceSagas(s,'ai2');expect(source(s).counters.lore).toBe(2);expect(s.stack).toHaveLength(0);
  s=applyMutations(s,[{type:'ADD_COUNTER',cardId:c.instanceId,counterType:'lore',amount:1}],'ai2');
  s=runStateBasedActions(s);expect(source(s)).toBeDefined();expect(s.stack).toHaveLength(0);
 });
 it('permanent grants do not borrow Grell’s blue-mana spending permission',()=>{
  let s=resolve(enter()),c=source(s);const ability=compileAbilities({name:'Granted ability',rulesText:'{R}, {T}: Draw a card.'})[0];
  s=applyMutations(s,[{type:'GRANT_PERMANENT_ABILITIES',cardId:c.instanceId,sourceEnteredAt:c.enteredAt,abilities:[ability]}],'ai2');
  s.ai2ManaPool={U:1};c=source(s);const granted=activatableAbilities(c)[0];
  expect(granted.borrowedGrant.duration).toBe('permanent');expect(activationLifePaymentContext(s,'ai2',granted).blueAsAnyColor).toBeUndefined();
  const action={type:'ACTIVATE_ABILITY',cardId:c.instanceId,abilityId:granted.id};
  s=act(s,'ai2',action);expect(source(s).tapped).not.toBe(true);expect(s.stack).toHaveLength(0);expect(s.ai2ManaPool.U).toBe(1);
  s.ai2ManaPool={R:1};s=act(s,'ai2',action);expect(source(s).tapped).toBe(true);expect(s.ai2ManaPool.R).toBe(0);s=resolve(s);expect(s.ai2Hand).toHaveLength(1);
 });
 it('chapter III finds only exact {0}/{1} costs, then sacrifices the Saga',()=>{
  let s=addLore(resolve(addLore(resolve(enter()))));expect(source(s)).toBeDefined();s=resolve(s);expect(source(s)).toBeUndefined();
  expect(s.ai2Battlefield.map(c=>c.name)).toEqual(['Sol Ring']);expect(s.ai2Graveyard.map(c=>c.name)).toEqual([SAGA]);
  const filter=soleSearchSpec([compileAbilities(card(SAGA))[2]]).filter,ui=buildSelectableCheck({cardFilter:filter});
  for(const name of ['Sol Ring','Ornithopter','Esper Sentinel','Walking Ballista','Arcane Signet','Seat of the Synod']){
   const expected=['Sol Ring','Ornithopter'].includes(name);expect(matchesSearchFilter(card(name),filter),name).toBe(expected);expect(ui(card(name)),name).toBe(expected);
  }
 });
 it('a human search keeps the Saga in play while choosing and carries the exact filter to the UI',()=>{
  const s=addLore(resolve(addLore(resolve(enter(human(setup(),'ai2'))))));const r=resolveScriptedItem(s,s.stack.at(-1));
  expect(r.handled).toBe(true);expect(source(s)).toBeDefined();expect(r.requests[0].cardFilter).toMatchObject({manaCosts:['{0}','{1}']});
 });
 it('does not claim an unknown granted ability or a partially read printed-cost restriction',()=>{
  const bad=compileAbilities({...card(SAGA),rulesText:'I — This Saga gains "{T}: Choose a dimension."'});expect(decisionServedTrigger(bad[0])).toBe(false);
  const search=compileAbilities({...card(SAGA),rulesText:'III — Search your library for an artifact card with mana cost {0} or a special price, put it onto the battlefield, then shuffle.'});expect(decisionServedTrigger(search[0])).toBe(false);
  const other=compileAbilities({...card(SAGA),rulesText:'I — Target creature gains "{T}: Add {C}."'});expect(decisionServedTrigger(other[0])).toBe(false);
 });
 it('older named self references grant the same abilities',()=>{
  const older={...card(SAGA),rulesText:card(SAGA).rulesText.replaceAll('This Saga gains',"Urza's Saga gains")};
  let s=enterBattlefield(setup(),older,'ai2');s=resolve(s);expect(getManaProduction(source(s)).options[0].bundle.C).toBe(1);
 });
});
