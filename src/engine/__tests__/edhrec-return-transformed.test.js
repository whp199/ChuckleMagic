import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-return-transformed.json';
import {fourSeatState,SEATS,bear} from './deckd.fixture';
import {applyMutations,applyCloneOnto} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {compileAbilities,manuallyActivatedAbilities} from '../abilities';
import {departureReturnShape} from '../departureReturnShape';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {declareAttackers} from '../attackers';
import {transformFace} from '../transform';
import {validateCosts} from '../abilityCosts';
import {toScenario,loadScenario} from '../../services/scenario';
import {generateDummyActions} from '../../services/dummyAi';
const name=fixture.cards[0].name,temple='Temple of Civilization';
const card=(n=name,side='ai2',over={})=>{const c=fixture.cards.find(c=>c.name===n);if(!c)throw Error(n);return {...c,owner:side,instanceId:side+'_'+n,enteredAt:1,tapped:false,counters:{},...over};};
const setup=(side='ai2',over={})=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Battlefield']:[card(name,side)],...over});
const mutate=(s,ms)=>applyMutations(s,ms,s.activePlayer,{forceStackTriggers:true});
const move=(s,id,to='graveyard')=>mutate(s,[{type:'MOVE_CARD',cardId:id,to}]);
const die=s=>move(s,s[s.activePlayer+'Battlefield'][0].instanceId);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{forceStackTriggers:true});expect(r.handled).toBe(true);return r.state;};
const capture=async s=>(await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))))).state;
const act=(s,action,side=s.activePlayer)=>fromView(applyAiAction(viewFor(s,side),swapAction(action,side,'ai')).state,side);
const activation=c=>manuallyActivatedAbilities(c).find(a=>a.effects?.[0]?.kind==='transformSelf');
const activate=(s,side=s.activePlayer)=>{const c=s[side+'Battlefield'].find(c=>c.name===temple);return act(s,{type:'ACTIVATE_ABILITY',cardId:c.instanceId,abilityId:activation(c).id},side);};
const token=(s,side=s.activePlayer)=>mutate(s,[{type:'CREATE_TOKEN',controller:side,name:'Bear Token',typeLine:'Token Creature — Bear',power:2,toughness:2,amount:1,custom:true}]);
const afterCombat=(s,side=s.activePlayer,n=3)=>{
 const army=Array.from({length:n},(_,i)=>bear(side,'attacker'+i));
 const next=declareAttackers({...s,currentPhase:'declareAttackers',[side+'Battlefield']:[...s[side+'Battlefield'],...army]},side,army.map(c=>({cardId:c.instanceId,defender:SEATS.find(x=>x!==side)})));
 expect(next.error).toBeUndefined();return {...(next.state||next),currentPhase:'main2',priorityPlayer:side};
};

describe('Ojer Taq and Temple of Civilization',()=>{
 it.each(SEATS)('%s dies, offers a response, and returns tapped as a new land under its owner’s control',side=>{
  const s=setup(side);s[side+'Battlefield'][0].counters={'+1/+1':2};const pending=die(s);expect(pending.stack).toHaveLength(1);expect(pending[side+'Graveyard']).toHaveLength(1);expect(pending[side+'Battlefield']).toEqual([]);const done=resolve(pending),land=done[side+'Battlefield'][0];expect(land.name).toBe(temple);expect(land.typeLine).toBe('Land');expect(land.tapped).toBe(true);expect(land.cmc).toBe(6);expect(land.enteredAt).not.toBe(1);expect(land.counters).toEqual({});expect(done[side+'Graveyard']).toEqual([]);
 });
 it('returns a stolen Ojer to its owner instead of the controller of the death trigger',()=>{
  const s=setup();s.ai2Battlefield[0].owner='ai3';const pending=die(s);expect(pending.stack[0].controller).toBe('ai2');const done=resolve(pending);expect(done.ai2Battlefield).toEqual([]);expect(done.ai3Battlefield[0].name).toBe(temple);
 });
 it('does not trigger when exiled, discarded or milled',()=>{
  const c=card();expect(move(setup(),c.instanceId,'exile').stack).toEqual([]);for(const zone of ['Hand','Library'])expect(move(setup('ai2',{ai2Battlefield:[],['ai2'+zone]:[c]}),c.instanceId).stack).toEqual([]);
 });
 it('does not return a countered death trigger or a card moved away and back to its graveyard',()=>{
  const pending=die(setup()),id=card().instanceId;expect(resolve({...pending,stack:pending.stack.map(i=>({...i,countered:true}))}).ai2Battlefield).toEqual([]);const moved=move(move(pending,id,'exile'),id);expect(resolve(moved).ai2Battlefield).toEqual([]);expect(resolve(moved).ai2Graveyard).toHaveLength(1);
 });
 it('returns only once when the death trigger is copied',()=>{
  const pending=die(setup()),copy={...pending.stack[0],instanceId:'copied_return',isCopy:true},done=resolve(resolve({...pending,stack:[...pending.stack,copy]}));expect(done.ai2Battlefield).toHaveLength(1);expect(done.ai2Battlefield[0].name).toBe(temple);
 });
 it('a token or a single-faced clone dies without returning transformed',()=>{
  const c=card(),clone=applyCloneOnto({instanceId:'clone',owner:'ai2',name:'Clone',typeLine:'Creature — Shapeshifter',layout:'normal'},c,{});
  for(const body of [{...c,isToken:true},clone]){const pending=die(setup('ai2',{ai2Battlefield:[body]}));expect(pending.stack).toHaveLength(1);expect(resolve(pending).ai2Battlefield).toEqual([]);}
 });
 it('the returned land triggers landfall and has no creature-token multiplier',()=>{
  let s=setup('ai2',{ai2Battlefield:[card(),card('Lotus Cobra')]});const withGod=token(s);expect(withGod.ai2Battlefield.filter(c=>c.isToken)).toHaveLength(3);s=resolve(die(s));expect(s.ai2Battlefield.find(c=>c.name===temple)).toBeTruthy();expect(s.stack).toHaveLength(1);s=resolve(s);expect(Object.values(s.ai2ManaPool).reduce((a,n)=>a+n,0)).toBe(1);expect(token(s).ai2Battlefield.filter(c=>c.isToken)).toHaveLength(1);
 });
 it('a pending death return and the returned land both survive capture and every seat view',async()=>{
  const pending=await capture(die(setup())),done=resolve(pending),saved=await capture(done);expect(saved.ai2Battlefield).toEqual(done.ai2Battlefield);for(const side of SEATS)expect(fromView(viewFor(saved,side),side)).toEqual(saved);
 });
 it.each(SEATS)('%s actually attacks with three creatures, pays and taps Temple, then gets its token multiplier back',side=>{
  let s=resolve(die(setup(side)));s=mutate(s,[{type:'TAP_UNTAP_CARD',cardId:s[side+'Battlefield'][0].instanceId,tapped:false}]);s=afterCombat(s,side);s={...s,[side+'ManaPool']:{C:2,W:1}};const pending=activate(s);expect(pending.stack).toHaveLength(1);expect(pending[side+'ManaPool'].W).toBe(0);expect(pending[side+'Battlefield'][0].tapped).toBe(true);const done=resolve(pending);expect(done[side+'Battlefield'][0].name).toBe('Ojer Taq, Deepest Foundation // Temple of Civilization');expect(done[side+'Battlefield'][0].tapped).toBe(true);expect(token(done,side)[side+'Battlefield'].filter(c=>c.isToken)).toHaveLength(3);
 });
 it('Temple can produce white after untapping, without any attack restriction',()=>{
  let s=resolve(die(setup()));s=mutate(s,[{type:'TAP_UNTAP_CARD',cardId:card().instanceId,tapped:false}]);const done=act(s,{type:'TAP_CARD',cardId:card().instanceId,addMana:'W'});expect(done.ai2ManaPool.W).toBe(1);expect(done.stack).toEqual([]);
 });
 it('the transform activation requires three attackers, its controller’s main phase, an empty stack and a separate mana payment',()=>{
  const land=transformFace(card(),1),s=setup('ai2',{ai2Battlefield:[land],ai2ManaPool:{C:2,W:1},attackedWithThisTurn:{ai2:3}}),a=activation(land);expect(a.timing).toBe('sorcery');expect(a.activationCondition).toEqual({kind:'attackedWithAtLeast',min:3});
  for(const extra of [{attackedWithThisTurn:{ai2:2}},{currentPhase:'upkeep'},{activePlayer:'ai3'},{stack:[{instanceId:'other',card:{name:'Spell'}}]},{ai2ManaPool:{C:2}},{ai2Battlefield:[{...land,tapped:true}]}]){const done=activate({...s,...extra},'ai2');expect(done.ai2Battlefield[0].name).toBe(temple);expect(done.ai2ManaPool).toEqual(extra.ai2ManaPool||s.ai2ManaPool);}
 });
 it('does not recheck the attack condition while resolving an already-paid activation',()=>{
  const land=transformFace(card(),1),s=setup('ai2',{ai2Battlefield:[land],ai2ManaPool:{C:2,W:1},attackedWithThisTurn:{ai2:3}}),pending=activate(s);expect(resolve({...pending,attackedWithThisTurn:{ai2:0}}).ai2Battlefield[0].name).toBe('Ojer Taq, Deepest Foundation // Temple of Civilization');
 });
 it('retains mana and tapping when its transform ability is countered',()=>{
  const land=transformFace(card(),1),s=setup('ai2',{ai2Battlefield:[land],ai2ManaPool:{C:2,W:1},attackedWithThisTurn:{ai2:3}}),pending=activate(s),done=resolve({...pending,stack:pending.stack.map(i=>({...i,countered:true}))});expect(done.ai2Battlefield[0].name).toBe(temple);expect(done.ai2Battlefield[0].tapped).toBe(true);expect(done.ai2ManaPool.W).toBe(0);
 });
 it('counts distinct declared creatures across combats, retaining dead attackers and excluding tokens entering attacking',async()=>{
  let s=afterCombat(setup(),'ai2',2);const ids=s.ai2Battlefield.slice(1).map(c=>c.instanceId);s={...s,currentPhase:'declareAttackers',attackersDeclared:false,ai2Battlefield:s.ai2Battlefield.map(c=>({...c,tapped:false,attacking:false}))};s=declareAttackers(s,'ai2',ids.map(cardId=>({cardId,defender:'ai3'}))).state;expect(s.attackedWithThisTurn.ai2).toBe(2);s=await capture(s);expect(fromView(viewFor(s,'ai2'),'ai2').attackedCreatureRefsThisTurn).toEqual(s.attackedCreatureRefsThisTurn);s=move(s,ids[0]);expect(s.attackedWithThisTurn.ai2).toBe(2);
  const land=transformFace(card(),1);expect(validateCosts(activation(land),land,{...s,ai2Battlefield:[land],ai2ManaPool:{C:2,W:1},currentPhase:'main2'},'ai2').ok).toBe(false);
 });
 it('Practice activates Temple once three attackers have been recorded',()=>{
  const land=transformFace(card(),1),s=setup('ai2',{ai2Battlefield:[land],ai2ManaPool:{C:2,W:1},attackedWithThisTurn:{ai2:3}}),action=generateDummyActions(viewFor(s,'ai2')).actions.find(a=>a.type==='ACTIVATE_ABILITY');expect(action).toBeTruthy();expect(resolve(applyAiAction(viewFor(s,'ai2'),action).state).aiBattlefield[0].name).toBe('Ojer Taq, Deepest Foundation // Temple of Civilization');
 });
 it('does not credit a different creature’s death or an unparsed transformed-entry rider',()=>{
  expect(compileAbilities(card()).some(departureReturnShape)).toBe(true);for(const text of ['When another creature dies, return it to the battlefield tapped and transformed under its owner’s control.','When Ojer Taq dies, return it to the battlefield tapped and transformed under its owner’s control with three time counters on it.'])expect(compileAbilities({...card(),rulesText:text}).some(departureReturnShape)).toBe(false);
 });
});
