import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-target-life-206.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { additionalCastCosts, validateAdditionalCastPayment } from '../abilities';
import { targetLifeCostFor, staticClauseServed } from '../statics';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
let seq=0;
const card=(name,owner,extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:`${owner}_life_${++seq}`,owner,...extra});
const setup=who=>{const s=fourSeatState({activePlayer:who});const other=SEATS.find(x=>x!==who);s[other+'Battlefield']=[card('Terror of the Peaks',other)];s[who+'Hand']=[card('Lightning Bolt',who)];s[who+'ManaPool']={R:3,C:10};return {s,other};};
const cast=(s,who,id)=>fromView(applyAiAction(viewFor(s,who),swapAction({type:'CAST_SPELL',cardId:s[who+'Hand'][0].instanceId,targetCardId:id},who,'ai')).state,who);
describe('target-dependent additional life costs',()=>{
 it.each(SEATS)('%s pays life when casting, before the spell can be countered',who=>{
  const {s,other}=setup(who);const target=s[other+'Battlefield'][0];const done=cast(s,who,target.instanceId);
  expect(done.stack).toHaveLength(1);expect(done[who+'Life']).toBe(37);expect(done[who+'Hand']).toHaveLength(0);
  const clause=target.rulesText.split('\n').find(l=>l.includes('additional 3 life'));expect(staticClauseServed(target,clause)).toBe(true);
 });
 it('counts each opposing target once, including multi-target and modal selections',()=>{
  const {s,other}=setup('ai2');const a=s[other+'Battlefield'][0],b=card('Terror of the Peaks','ai3');s.ai3Battlefield=[b];const spell=s.ai2Hand[0];
  expect(targetLifeCostFor(spell,s,'ai2',{targetCardId:a.instanceId,targetCardIds:[a.instanceId,b.instanceId]})).toBe(6);
  expect(targetLifeCostFor({...spell,multiTargets:[a.instanceId,b.instanceId]},s,'ai2')).toBe(6);
  expect(targetLifeCostFor(spell,s,'ai2',{modeTargets:[{targetId:a.instanceId},{targetId:b.instanceId}]})).toBe(6);
  expect(targetLifeCostFor(card('Sol Ring','ai2'),s,'ai2',{targetCardId:a.instanceId})).toBe(0);
  expect(targetLifeCostFor({...spell,isAbility:true},s,'ai2',{targetCardId:a.instanceId})).toBe(0);
  expect(targetLifeCostFor({...spell,isOverloaded:true},s,'ai2',{targetCardId:a.instanceId})).toBe(0);
 });
 it('charges only an opposing live source and respects ability loss',()=>{
  const {s,other}=setup('ai2'),target=s[other+'Battlefield'][0],spell=s.ai2Hand[0];const select={targetCardId:target.instanceId};
  expect(additionalCastCosts(spell,s,other,null,select)).toEqual([]);
  target.phasedOut=true;expect(targetLifeCostFor(spell,{...s},'ai2',select)).toBe(0);delete target.phasedOut;
  s[other+'Battlefield'].push({name:'Lignify',instanceId:'aura',typeLine:'Enchantment — Aura',attachedTo:target.instanceId,rulesText:'Enchant creature\nEnchanted creature is a Treefolk with base power and toughness 0/4 and loses all abilities.'});expect(targetLifeCostFor(spell,{...s},'ai2',select)).toBe(0);
 });
 it('rejects insufficient or locked life atomically, including free casts',()=>{
  const {s,other}=setup('ai2');const id=s[other+'Battlefield'][0].instanceId;s.ai2Life=2;expect(cast(s,'ai2',id)).toMatchObject({ai2Life:2,ai2Hand:s.ai2Hand,ai2ManaPool:s.ai2ManaPool,stack:[]});
  s.ai2Life=40;s.playerProtection={ai2:{lifeLocked:true,until:'nextTurn'}};expect(validateAdditionalCastPayment(s.ai2Hand[0],s,'ai2',{targetCardId:id}).ok).toBe(false);
  delete s.playerProtection;s.ai2Hand[0].castPermission={controller:'ai2',free:true};expect(additionalCastCosts(s.ai2Hand[0],s,'ai2',null,{targetCardId:id})).toEqual([{kind:'life',amount:3}]);
 });
});
