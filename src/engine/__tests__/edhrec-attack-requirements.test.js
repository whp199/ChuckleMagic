import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-attack-requirements.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {compileAbilities} from '../abilities';
import {applyMutations,enterBattlefield} from '../mutations';
import {applyAiAction} from '../aiExecutor';
import {resolveScriptedItem} from '../resolution';
import {attackOptionsFor,declareAttackers} from '../attackers';
import {goadersOf} from '../goad';
import {stackCopy} from '../stackCopies';
import {viewFor,fromView,swapAction} from '../mirror';
import {clearCleanupEffects,progressPhase} from '../../services/gameEngine';
import {toScenario,loadScenario} from '../../services/scenario';
const bident='Bident of Thassa',kardur='Kardur, Doomscourge';
const card=(name,side='ai2',extra={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const activate=(s,side)=>{const c=s[side+'Battlefield'].find(c=>c.name===bident),ability=compileAbilities(c).find(a=>a.kind==='activated');return fromView(applyAiAction(viewFor(s,side),swapAction({type:'ACTIVATE_ABILITY',cardId:c.instanceId,abilityId:ability.id},side,'ai')).state,side);};
const requireKardur=(side='ai2')=>resolve(enterBattlefield(fourSeatState({activePlayer:side,priorityPlayer:side}),card(kardur,side),side));
const combat=(s,side='ai3',cards=[card('Grizzly Bears',side)])=>({...s,activePlayer:side,currentPhase:'declareAttackers',[side+'Battlefield']:cards});
describe('continuous attack requirements',()=>{
 it.each(SEATS)('%s pays Bident’s activation and compels opposing creatures through cleanup',side=>{
  const other=SEATS.find(p=>p!==side);let s=fourSeatState({activePlayer:other,priorityPlayer:side,[side+'Battlefield']:[card(bident,side),card('Island',side),card('Forest',side)]});s=activate(s,side);expect(s.stack).toHaveLength(1);expect(s[side+'Battlefield'].every(c=>c.tapped)).toBe(true);expect(s.attackRequirements).toBeUndefined();s=resolve(s);
  s=combat(s,other);const done=declareAttackers(s,other,[]);expect(done.declared).toHaveLength(1);expect(done.state[other+'Battlefield'][0].attacking).toBe(true);expect(goadersOf(done.state,done.state[other+'Battlefield'][0])).toEqual([]);
  expect(declareAttackers(combat(clearCleanupEffects(s),other),other,[]).declared).toHaveLength(0);
 });
 it('Kardur’s entry trigger uses the stack, then applies to later creatures without making them goaded',()=>{
  let s=enterBattlefield(fourSeatState(),card(kardur),'ai2');expect(s.stack).toHaveLength(1);expect(s.attackRequirements).toBeUndefined();s=resolve(s);s=combat(s);const bear=s.ai3Battlefield[0];
  expect(attackOptionsFor(s,'ai3',bear).every(o=>o.defender!=='ai2'&&!o.walkerId)).toBe(true);expect(goadersOf(s,bear)).toEqual([]);const done=declareAttackers(s,'ai3',[{cardId:bear.instanceId,defender:'ai2'}]);expect(done.declared).toHaveLength(1);expect(done.state.ai3Battlefield[0].attackingPlayer).not.toBe('ai2');
 });
 it('a countered trigger imposes no rule, while a copied trigger imposes its controller’s rule',()=>{
  const initial=enterBattlefield(fourSeatState(),card(kardur),'ai2'),id=initial.stack.at(-1).instanceId;
  let s=applyMutations(initial,[{type:'COUNTER_STACK_ITEM',stackItemId:id}],'ai3');expect(s.stack).toHaveLength(0);expect(s.attackRequirements).toBeUndefined();
  s={...initial,stack:[...initial.stack,stackCopy(initial.stack[0],'ai3','requirement_copy')]};expect(s.stack).toHaveLength(2);s=resolve(s);expect(s.attackRequirements).toEqual([{controller:'ai3',duration:'untilNextTurn',otherPlayer:true}]);
 });
 it('persists after source removal or control change, reads a creature’s current controller and survives creature ability loss',()=>{
  let s=requireKardur();s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_'+kardur,to:'exile'}],'ai2');s=combat(s);s.aiBattlefield=[card('Lignify','ai',{attachedTo:'ai3_Grizzly Bears'})];expect(declareAttackers(s,'ai3',[]).declared).toHaveLength(1);
  s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'ai3_Grizzly Bears',controller:'ai2'}],'ai2');s={...s,activePlayer:'ai2',ai2Battlefield:s.ai2Battlefield.map(c=>({...c,summoningSickness:false}))};expect(declareAttackers(s,'ai2',[]).declared).toHaveLength(0);
 });
 it('does not compel tapped, summoning-sick or phased creatures',()=>{
  const s=combat(requireKardur(),'ai3',[card('Grizzly Bears','ai3',{instanceId:'tapped',tapped:true}),card('Grizzly Bears','ai3',{instanceId:'sick',summoningSickness:true}),card('Grizzly Bears','ai3',{instanceId:'phased',phasedOut:true})]);expect(declareAttackers(s,'ai3',[]).declared).toHaveLength(0);
 });
 it('never forces payment of attack taxes, but can compel a free planeswalker attack',()=>{
  let s=combat(requireKardur());s.aiBattlefield=[card('Propaganda','ai')];s.playerBattlefield=[card('Propaganda','player')];const options=attackOptionsFor(s,'ai3',s.ai3Battlefield[0]);expect(options.some(o=>o.defender==='ai2')).toBe(true);
  s.ai2Battlefield.push(card('Propaganda'));expect(declareAttackers(s,'ai3',[]).declared).toHaveLength(0);
  s.playerBattlefield.push(card("Elspeth, Sun's Champion",'player',{counters:{loyalty:4}}));const done=declareAttackers(s,'ai3',[]);expect(done.declared).toHaveLength(1);expect(done.state.ai3Battlefield[0].attackingWalkerId).toBe("player_Elspeth, Sun's Champion");
 });
 it('maximizes competing player requirements from separate effects and actual goad',()=>{
  let s=requireKardur('ai2');s=resolve(enterBattlefield(s,card(kardur,'player'),'player'));s=combat(s);expect(attackOptionsFor(s,'ai3',s.ai3Battlefield[0]).map(o=>o.defender)).toEqual(['ai']);
  s=applyMutations(s,[{type:'GOAD',cardIds:['ai3_Grizzly Bears'],controller:'ai'}],'ai');expect(new Set(attackOptionsFor(s,'ai3',s.ai3Battlefield[0]).map(o=>o.defender))).toEqual(new Set(['player','ai','ai2']));expect(goadersOf(s,s.ai3Battlefield[0])).toEqual(['ai']);
 });
 it('expires at the start of the controller’s next turn, including a skipped departed seat',()=>{
  let s=requireKardur();s=clearCleanupEffects(s);expect(s.attackRequirements).toHaveLength(1);
  for(const side of ['ai2','ai3','player']){s=progressPhase({...s,activePlayer:side,currentPhase:'cleanup'});expect(s.attackRequirements).toHaveLength(1);}
  s=progressPhase({...s,activePlayer:'ai',currentPhase:'cleanup'});expect(s.activePlayer).toBe('ai2');expect(s.attackRequirements).toHaveLength(0);
  s=requireKardur();s.seats={...s.seats,ai2:{...s.seats.ai2,eliminated:true}};s=progressPhase({...s,activePlayer:'ai',currentPhase:'cleanup'});expect(s.activePlayer).toBe('ai3');expect(s.attackRequirements).toHaveLength(0);
 });
 it('preserves two-seat mirror semantics and allows the only opponent as a defender',()=>{
  let s=fourSeatState({activePlayer:'player',priorityPlayer:'player'});delete s.turnOrder;delete s.seats;s=resolve(enterBattlefield(s,card(kardur,'player'),'player'));s=combat(s,'ai');expect(attackOptionsFor(s,'ai',s.aiBattlefield[0]).map(o=>o.defender)).toEqual(['player']);expect(fromView(viewFor(s,'player'),'player')).toEqual(s);expect(declareAttackers(s,'ai',[]).declared).toHaveLength(1);
  s=progressPhase({...s,currentPhase:'cleanup'});expect(s.activePlayer).toBe('player');expect(s.attackRequirements).toHaveLength(0);
 });
 it('captures both the unresolved trigger and its lasting rule without storing a fixed creature group',async()=>{
  let s=enterBattlefield(fourSeatState(),card(kardur),'ai2');for(let i=0;i<2;i++){const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);s=loaded.state;for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);if(i===0)s=resolve(s);}
  s=combat(s);expect(declareAttackers(s,'ai3',[]).declared).toHaveLength(1);
 });
});
