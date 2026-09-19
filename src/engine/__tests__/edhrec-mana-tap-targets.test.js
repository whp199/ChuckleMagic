import {stampPlayerProtection} from '../playerProtection';
import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-mana-tap-targets.json';
import {fourSeatState,SEATS,human} from './deckd.fixture';
import {applyAiAction} from '../aiExecutor';
import {applyMutations,applyTapPlanSacrifices} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {chooseZoneTriggerTarget,zoneTargetCandidates,announcedTriggerSpec} from '../zoneTargets';
import {compileAbilities} from '../abilities';
import {getManaProduction} from '../../services/rules';
import {computeStatics} from '../statics';
import {validateAiAction} from '../../services/aiValidation';
import {viewFor,fromView,swapAction} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {triggerReachable} from '../events';
import {collectTappedTriggers} from '../tappedTriggers';
import {payNonManaCosts} from '../abilityCosts';
const orchard='Forbidden Orchard';
const card=(n,side='ai2',extra={})=>{const c=fixture.cards.find(c=>c.name===n);expect(c,n).toBeTruthy();return {...c,owner:side,instanceId:side+'_'+n,enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra};};
const setup=(side='ai2')=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Battlefield']:[card(orchard,side),card('Forest',side)],[side+'Hand']:[card('Grizzly Bears',side)]});
const perform=(s,a,side=s.activePlayer)=>fromView(applyAiAction(viewFor(s,side),swapAction(a,side,'ai')).state,side);
const cast=(s,side=s.activePlayer)=>perform(s,{type:'CAST_SPELL',cardId:side+'_Grizzly Bears'},side);
const float=(s,side=s.activePlayer)=>perform(s,{type:'TAP_CARD',cardId:side+'_'+orchard,addMana:'G'},side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const spirits=s=>SEATS.flatMap(side=>(s[side+'Battlefield']||[]).filter(c=>c.isToken&&/Spirit/.test(c.typeLine)).map(c=>({side,card:c})));
describe('targeted mana-tap triggers',()=>{
 it.each(SEATS)('%s pays for its spell before stacking the Orchard target, then the token resolves first',side=>{
  let s=setup(side);expect(validateAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:side+'_Grizzly Bears'},side,'ai')).ok).toBe(true);s=cast(s);expect(s.stack).toHaveLength(2);expect(s.stack[0].card.name).toBe('Grizzly Bears');expect(s.stack[1].card.originalCard.name).toBe(orchard);expect(s.stack[1].targetCardId).not.toBe(side);expect(s[side+'Battlefield'].every(c=>c.tapped)).toBe(true);expect(spirits(s)).toHaveLength(0);expect(s.pendingPlayerChoice).toBeFalsy();s=resolve(s);expect(spirits(s)).toHaveLength(1);expect(s.stack).toHaveLength(1);s=resolve(s);expect(s[side+'Battlefield'].some(c=>c.name==='Grizzly Bears')).toBe(true);
 });
 it.each(SEATS)('%s floating produces mana immediately and stacks exactly one token trigger',side=>{
  let s=float(setup(side));expect(s[side+'ManaPool'].G).toBe(1);expect(s.stack).toHaveLength(1);expect(spirits(s)).toHaveLength(0);s=resolve(s);expect(spirits(s)).toHaveLength(1);s=cast(s);expect(s.stack).toHaveLength(1);expect(s.stack[0].card.name).toBe('Grizzly Bears');s=resolve(s);expect(spirits(s)).toHaveLength(1);
 });
 it('tapping without mana, tapping for another permanent’s ability, phasing and ability loss do not trigger Orchard',()=>{
  let s=setup();s=perform(s,{type:'TAP_CARD',cardId:'ai2_'+orchard});expect(s.stack).toHaveLength(0);const before=setup(),after={...before,ai2Battlefield:before.ai2Battlefield.map(c=>({...c,tapped:true}))};expect(collectTappedTriggers(before,after)).toEqual([]);
  s=setup();s.ai2Battlefield.push(card('Urza, Lord High Artificer'));s=applyMutations(s,[{type:'SET_TEMP_CHARACTERISTICS',cardIds:['ai2_'+orchard],addTypes:['Artifact']}],'ai2');const urza=s.ai2Battlefield.at(-1),ability=compileAbilities(urza).find(a=>a.kind==='mana');const paid=payNonManaCosts(s,ability,urza,'ai2',{0:['ai2_'+orchard]});expect(paid.state.pendingTappedTriggers).toBeFalsy();
  s=setup();s.ai2Battlefield[0].phasedOut=true;expect(applyTapPlanSacrifices(s,[{instanceId:'ai2_'+orchard}], 'ai2').stack).toHaveLength(0);
  s=setup();s.ai3Battlefield=[card('Song of the Dryads','ai3',{attachedTo:'ai2_'+orchard})];expect(float(s).stack).toHaveLength(0);
 });
 it('the paid mana remains when the token trigger is countered, and losing Orchard cannot remove an already stacked trigger',()=>{
  let s=float(setup());s=applyMutations(s,[{type:'COUNTER_STACK_ITEM',stackItemId:s.stack[0].instanceId}],'ai2');expect(s.stack).toHaveLength(0);expect(s.ai2ManaPool.G).toBe(1);expect(spirits(s)).toHaveLength(0);
  s=float(setup());s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_'+orchard,to:'graveyard'}],'ai2');s=resolve(s);expect(spirits(s)).toHaveLength(1);expect(s.ai2ManaPool.G).toBe(1);
 });
 it('a human announces an opponent after payment, with hexproof and exact capture applying before priority',async()=>{
  let s;const original=stampPlayerProtection(setup('player'),'ai3',{hexproof:true,source:'Dawn’s Truce'});original.playerBattlefield=original.playerBattlefield.map(c=>({...c,tapped:true}));s=applyTapPlanSacrifices(human(original,'player'),[{instanceId:'player_'+orchard}], 'player');expect(s.pendingZoneTarget).toBeTruthy();expect(s.pendingPlayerChoice).toBeFalsy();expect(zoneTargetCandidates(s,announcedTriggerSpec(s.stack[0]),'player').map(c=>c.instanceId)).toEqual(['ai','ai2']);expect(chooseZoneTriggerTarget(s,'player')).toBe(s);expect(chooseZoneTriggerTarget(s,'ai3')).toBe(s);expect(canRestorePendingRequests(s)).toBe(true);const saved=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(saved.warnings).toEqual([]);s=saved.state;for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);s=chooseZoneTriggerTarget(s,'ai2');expect(s.stack[0].targetCardId).toBe('ai2');s=resolve(s);expect(spirits(s)[0].side).toBe('ai2');
 });
 it('a target that gains hexproof before resolution receives no token; no legal opponents means no token trigger survives',()=>{
  let s=float(setup());const who=s.stack[0].targetCardId;s=stampPlayerProtection(s,who,{hexproof:true,source:'Dawn’s Truce'});s=resolve(s);expect(spirits(s)).toHaveLength(0);expect(s.ai2ManaPool.G).toBe(1);
  s=setup();for(const side of SEATS.filter(side=>side!=='ai2'))s=stampPlayerProtection(s,side,{hexproof:true,source:'Dawn’s Truce'});s=float(s);expect(s.stack).toHaveLength(0);expect(s.ai2ManaPool.G).toBe(1);
 });
 it('tokens belong to the targeted player and use that player’s token replacement',()=>{
  let s=setup('player');s.ai2Battlefield=[card('Doubling Season','ai2')];s.playerBattlefield[0].tapped=true;s=applyTapPlanSacrifices(human(s,'player'),[{instanceId:'player_'+orchard}], 'player');s=chooseZoneTriggerTarget(s,'ai2');s=resolve(s);expect(spirits(s)).toHaveLength(2);expect(spirits(s).every(r=>r.side==='ai2'&&r.card.owner==='ai2')).toBe(true);
 });
 it('a source’s explicit mana activation also queues its trigger and a stale legacy rider cannot duplicate it',()=>{
  let s=setup();const source=s.ai2Battlefield[0],ability=compileAbilities(source).find(a=>a.kind==='mana');const paid=payNonManaCosts(s,ability,source,'ai2');expect(paid.state.pendingTappedTriggers).toHaveLength(1);
  s=applyTapPlanSacrifices(s,[{instanceId:source.instanceId,riders:[{kind:'opponentToken',text:'1/1 colorless Spirit creature token'}]}],'ai2');expect(s.stack).toHaveLength(1);expect(spirits(s)).toHaveLength(0);s=resolve(s);expect(spirits(s)).toHaveLength(1);
 });
 it('the compiler and coverage ask the actual tap-trigger owner, and mana options no longer contain token creation',()=>{
  const c=card(orchard),ability=compileAbilities(c).find(a=>a.kind==='triggered');expect(triggerReachable(c,ability)).toBe(true);expect(getManaProduction(c,{staticsMap:computeStatics(setup())}).options.every(o=>!o.riders)).toBe(true);
 });
});
