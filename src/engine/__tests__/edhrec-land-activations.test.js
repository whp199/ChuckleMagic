import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-land-activations.json';
import {applyMutations,enterBattlefield} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {applyAiAction} from '../aiExecutor';
import {activatableAbilities,compileAbilities} from '../abilities';
import {validateCosts,activationLifePaymentContext} from '../abilityCosts';
import {viewFor,fromView,swapAction} from '../mirror';
import {answerResolutionChoice} from '../resolutionChoices';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {fourSeatState,bear,basic,perm,human} from './deckd.fixture';
const city='City of Brass',war='War Room',castle='Castle Locthwain',coliseum='Cephalid Coliseum';
const card=(name,owner='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner,instanceId:owner+'_'+name,enteredAt:1,counters:{},tapped:false,...over});
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{forceStackTriggers:true});expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const mutate=(s,muts)=>applyMutations(s,muts,s.activePlayer,{forceStackTriggers:true});
const act=(s,side,action)=>fromView(applyAiAction(viewFor(s,side),swapAction(action,side,'ai'),{}).state,side);
const activate=(s,c,target)=>act(s,c.owner,{type:'ACTIVATE_ABILITY',cardId:c.instanceId,abilityId:activatableAbilities(c).find(a=>!a.isManaAbility).id,...(target?{targetCardId:target}:{})});
const tap=(s,c)=>mutate(s,[{type:'TAP_UNTAP_CARD',cardId:c.instanceId,tapped:true}]);
const cards=(seat,n)=>Array.from({length:n},(_,i)=>basic(seat,'forest'+i,'Forest','G'));
const grave=n=>cards('ai2',n).map(c=>({...c,instanceId:c.instanceId+'_grave'}));
const setup=(c,over={})=>fourSeatState({activePlayer:c.owner,priorityPlayer:c.owner,[c.owner+'Battlefield']:[c],
 [c.owner+'Library']:cards(c.owner,6),[c.owner+'ManaPool']:{C:3,B:2,U:1},...over});
const restore=async s=>{expect(canRestorePendingRequests(s)).toBe(true);const result=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(result.warnings).toEqual([]);return result.state;};

describe('land activation costs and tap triggers',()=>{
 for(const side of ['player','ai','ai2','ai3'])it(side+' gets City mana immediately and damage on the stack',()=>{
  const c=card(city,side),s=act(setup(c,{[side+'ManaPool']:{}}),side,{type:'TAP_CARD',cardId:c.instanceId,addMana:'G'});
  expect(s[side+'ManaPool'].G).toBe(1);expect(s[side+'Life']).toBe(40);expect(s.stack).toHaveLength(1);
  expect(resolve(s)[side+'Life']).toBe(39);
 });
 it('City triggers from a non-mana tap, survives departure, and can be countered',()=>{
  const c=card(city),s=tap(setup(c),c);expect(s.stack).toHaveLength(1);
  const left=mutate(s,[{type:'MOVE_CARD',cardId:c.instanceId,to:'graveyard'}]);expect(resolve(left).ai2Life).toBe(39);
  const countered=mutate(s,[{type:'COUNTER_STACK_ITEM',stackItemId:s.stack[0].instanceId}]);expect(countered.ai2Life).toBe(40);expect(countered.stack).toEqual([]);
 });
 it('City does not trigger again while tapped or when entering tapped, phased, or stripped of abilities',()=>{
  const c=card(city);expect(tap(tap(setup(c),c),c).stack).toHaveLength(1);
  expect(enterBattlefield(fourSeatState(),{...c,tapped:true},'ai2',{forceStackTriggers:true}).stack).toEqual([]);
  expect(tap(setup({...c,phasedOut:true}),c).stack).toEqual([]);
  const song=perm('ai2','song','Song of the Dryads','Enchantment — Aura',{attachedTo:c.instanceId,rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.'});
  expect(tap(setup(c,{ai2Battlefield:[c,song]}),c).stack).toEqual([]);
 });
 it('automatic payment puts the City trigger above the spell and never deals damage twice',()=>{
  const c=card(city),ring=perm('ai2','ring','Sol Ring','Artifact',{manaCost:'{1}',rulesText:'{T}: Add {C}{C}.'});
  const s=act(setup(c,{ai2Hand:[ring],ai2ManaPool:{}}),'ai2',{type:'CAST_SPELL',cardId:ring.instanceId});
  expect(s.stack).toHaveLength(2);expect(s.stack[0].card.name).toBe('Sol Ring');expect(s.ai2Life).toBe(40);
  const damage=resolve(s);expect(damage.ai2Life).toBe(39);expect(resolve(damage).ai2Life).toBe(39);
 });
 it('City damage goes to the controller when it triggered, even after changing control',async()=>{
  const c=card(city),s=mutate(tap(setup(c),c),[{type:'GAIN_CONTROL',cardId:c.instanceId,controller:'ai3'}]);
  const done=resolve(await restore(s));expect(done.ai2Life).toBe(39);expect(done.ai3Life).toBe(40);
 });
 for(const side of ['player','ai','ai2','ai3'])it(side+' pays War Room life from both commanders’ combined identity',()=>{
  const c=card(war,side),s=setup(c,{[side+'CommandZone']:{commander:bear(side,'first',{colorIdentity:['W','U']}),inZone:false,taxCount:2,
   additional:[{commander:bear(side,'second',{colorIdentity:['U','B']}),inZone:true,taxCount:4}]}});
  const paid=activate(s,c);expect(paid.stack).toHaveLength(1);expect(paid[side+'Life']).toBe(37);expect(paid[side+'Battlefield'][0].tapped).toBe(true);
  expect(resolve(paid)[side+'Hand']).toHaveLength(1);
 });
 it('War Room with a colorless commander costs zero life and locked life blocks only a positive cost',()=>{
  const c=card(war),s=setup(c),ability=compileAbilities(c).find(a=>a.kind==='activated');
  expect(activate(s,c).ai2Life).toBe(40);
  const colors={...s,ai2CommandZone:{commander:bear('ai2','cmd',{colorIdentity:['B','G']}),inZone:true},ai2Life:2};
  expect(validateCosts(ability,c,colors,'ai2').ok).toBe(false);expect(activate(colors,c).stack).toEqual([]);
  expect(activationLifePaymentContext({...colors,ai2Life:10},'ai2',ability).life).toBe(8);
 });
 it('Castle Locthwain loses life for the hand after drawing, with response changes included',()=>{
  const c=card(castle),paid=activate(setup(c,{ai2Hand:[bear('ai2')]}),c);expect(paid.ai2Life).toBe(40);
  const response=mutate(paid,[{type:'DRAW_CARDS',controller:'ai2',amount:1}]),done=resolve(response);
  expect(done.ai2Hand).toHaveLength(3);expect(done.ai2Life).toBe(37);expect(done.stack).toEqual([]);
 });
 it('Cephalid Coliseum checks threshold before payment and targets any legal player',()=>{
  const c=card(coliseum),s=setup(c,{ai2Graveyard:grave(6),ai3Library:cards('ai3',5)});
  expect(activate(s,c,'ai3').stack).toEqual([]);
  const paid=activate({...s,ai2Graveyard:grave(7)},c,'ai3');expect(paid.stack).toHaveLength(1);expect(paid.ai2Battlefield).toEqual([]);expect(paid.ai2Graveyard).toHaveLength(8);
  const done=resolve(paid);expect(done.ai3Library).toHaveLength(2);expect(done.ai3Hand).toEqual([]);expect(done.ai3Graveyard).toHaveLength(3);expect(done.ai2Life).toBe(40);
 });
 it('Cephalid Coliseum draws before the human’s discard choice and restores without drawing twice',async()=>{
  const c=card(coliseum),paid=activate(human(setup(c,{ai2Graveyard:grave(7),playerHand:[bear('player')],playerLibrary:cards('player',5)}),'player'),c,'player');
  const parked=resolve(paid);expect(parked.playerHand).toHaveLength(4);expect(parked.playerLibrary).toHaveLength(2);expect(parked.pendingResolutionChoice.resumeKey).toBe('drawAfterDiscard');
  const done=answerResolutionChoice(await restore(parked),parked.playerHand.slice(1).map(c=>c.instanceId));
  expect(done.playerHand.map(c=>c.instanceId)).toEqual(['player_bear']);expect(done.playerLibrary).toHaveLength(2);expect(done.playerGraveyard).toHaveLength(3);expect(done.stack).toEqual([]);
 });
 it('a draw reveal pauses Castle life loss and resumes it after the first card arrives',async()=>{
  const c=card(castle,'player'),miracle=perm('player','miracle','Terminus','Sorcery',{manaCost:'{4}{W}{W}',rulesText:'Put all creatures on the bottom of their owners’ libraries.\nMiracle {W}'});
  const paid=activate(human(setup(c,{playerLibrary:[miracle],drawsThisTurn:{player:0}}),'player'),c);
  const parked=resolve(paid);expect(parked.pendingResolutionChoice.resumeKey).toBe('firstDrawReveal');expect(parked.playerLife).toBe(40);
  const done=answerResolutionChoice(await restore(parked),1);expect(done.playerHand).toHaveLength(1);expect(done.playerLife).toBe(39);expect(done.stack).toEqual([]);
 });
 it('the targeted draw and discard waits through a reveal and then asks for the completed hand',async()=>{
  const c=card(coliseum),miracle=perm('player','miracle','Terminus','Sorcery',{manaCost:'{4}{W}{W}',rulesText:'Put all creatures on the bottom of their owners’ libraries.\nMiracle {W}'});
  const paid=activate(human(setup(c,{ai2Graveyard:grave(7),playerHand:[bear('player')],playerLibrary:[miracle,...cards('player',4)],drawsThisTurn:{player:0}}),'player'),c,'player');
  const parked=resolve(paid);expect(parked.pendingResolutionChoice.resumeKey).toBe('firstDrawReveal');
  const afterReveal=answerResolutionChoice(await restore(parked),1);expect(afterReveal.playerHand).toHaveLength(4);expect(afterReveal.pendingResolutionChoice.resumeKey).toBe('drawAfterDiscard');
  const done=answerResolutionChoice(afterReveal,afterReveal.playerHand.slice(1).map(c=>c.instanceId));expect(done.playerHand).toHaveLength(1);expect(done.stack).toEqual([]);
 });
});
