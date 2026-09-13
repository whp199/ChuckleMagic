import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-attached-damage.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {attachedDamageAbility,attachedDamageAbilities} from '../attachedDamageAbility';
import {activatableAbilities} from '../abilities';
import {computeStatics,ownsStaticGrant,unclaimedStaticRestriction} from '../statics';
import {activationAbilityExists} from '../borrowedAbilities';
import {validateCosts} from '../abilityCosts';
import {applyMutations} from '../mutations';
import {applyAiAction} from '../aiExecutor';
import {resolveScriptedItem} from '../resolution';
import {viewFor,fromView,swapAction} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
const names=['Viridian Longbow','Hermetic Study','Psionic Gift','Power of Fire','Fire Whip'];
const ctx={forceStackTriggers:true};
const card=(name,side,extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name,owner:side,enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const setup=(side='ai2',name=names[0],donorSide=side)=>{const host=card('Flensermite',side),donor=card(name,donorSide,{attachedTo:host.instanceId,enteredAt:2,attachedAt:2});const s=fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Battlefield']:[host]});s[donorSide+'Battlefield'].push(donor);return {s,host,donor};};
const abilities=(s,c)=>activatableAbilities(c,computeStatics(s));
const act=(s,side,c,extra={})=>fromView(applyAiAction(viewFor(s,side),swapAction({type:'ACTIVATE_ABILITY',cardId:c.instanceId,abilityId:abilities(s,c)[0]?.id,...extra},side,'ai'),ctx).state,side);
const resolve=s=>{const result=resolveScriptedItem(s,s.stack.at(-1),ctx);expect(result.handled).toBe(true);return result.state;};
const mutate=(s,ms)=>applyMutations(s,ms,s.activePlayer,ctx);
const capture=async s=>(await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))))).state;

describe('Aura and Equipment tap-damage grants',()=>{
 it.each(names)('%s exposes its supported quotation on the host and credits the whole grant',name=>{
  const {s,host,donor}=setup('ai2',name);expect(attachedDamageAbilities(donor)).toHaveLength(1);expect(ownsStaticGrant(donor)).toBe(true);expect(unclaimedStaticRestriction(donor)).toBeNull();
  const a=abilities(s,host);expect(a).toHaveLength(1);expect(a[0].costs).toEqual(expect.arrayContaining([expect.objectContaining({kind:'tap'})]));expect(a[0].effects[0]).toMatchObject({kind:'damage',amount:1,target:'any target'});
  expect(activatableAbilities(host)).toEqual([]);expect(abilities(s,donor).some(a=>a.attachmentGrant)).toBe(false);
 });
 it.each(SEATS)('%s pays with the host and resolves its infect/lifelink damage through a real activation',side=>{
  const {s,host}=setup(side),other=SEATS.find(x=>x!==side),victim=card('Grizzly Bears',other);s[other+'Battlefield'].push(victim);
  let pending=act(s,side,host,{targetCardId:victim.instanceId});expect(pending.stack).toHaveLength(1);expect(pending[side+'Battlefield'][0].tapped).toBe(true);expect(pending[side+'Battlefield'][1].tapped).toBe(false);
  const done=resolve(pending);expect(done[other+'Battlefield'].find(c=>c.instanceId===victim.instanceId).counters['-1/-1']).toBe(1);expect(done[side+'Life']).toBe(41);
 });
 it('gives the ability to the host controller when an opponent controls its Aura',()=>{
  const {s,host,donor}=setup('ai2','Psionic Gift','ai3'),victim=card('Grizzly Bears','ai');s.aiBattlefield=[victim];const done=resolve(act(s,'ai2',host,{targetCardId:victim.instanceId}));
  expect(done.ai2Life).toBe(41);expect(done.ai3Life).toBe(40);expect(done.ai3Battlefield.find(c=>c.instanceId===donor.instanceId).tapped).toBe(false);
 });
 it('rejects tapped and summoning-sick hosts and keeps the Aura’s own sacrifice ability separate',()=>{
  for(const extra of [{tapped:true},{summoningSickness:true}]){const {s,host}=setup();Object.assign(host,extra);expect(validateCosts(abilities(s,host)[0],host,s,'ai2').ok).toBe(false);}
  const {s,donor}=setup('ai2','Fire Whip');expect(abilities(s,donor)).toHaveLength(1);expect(abilities(s,donor)[0].costs.some(c=>c.kind==='sacrifice')).toBe(true);
 });
 it('removes the offer on detach, source loss, phasing or a new host object, and rejects a stale payment',()=>{
  for(const change of ['detach','sourceLeave','phaseSource','phaseHost','newHost']){const {s,host,donor}=setup(),a=abilities(s,host)[0];let next={...s,ai2Battlefield:s.ai2Battlefield.map(c=>({...c}))};
   if(change==='detach')delete next.ai2Battlefield[1].attachedTo;
   if(change==='sourceLeave')next.ai2Battlefield=next.ai2Battlefield.filter(c=>c.instanceId!==donor.instanceId);
   if(change==='phaseSource')next.ai2Battlefield[1].phasedOut=true;
   if(change==='phaseHost')next.ai2Battlefield[0].phasedOut=true;
   if(change==='newHost')next.ai2Battlefield[0].enteredAt=50;
   expect(activationAbilityExists(host,a,computeStatics(next),next)).toBe(false);
   if(change!=='newHost')expect(abilities(next,next.ai2Battlefield[0])).toEqual([]);
  }
 });
 it('keeps distinct grant identities when one of two attachments leaves',()=>{
  const {s,host,donor}=setup();s.ai2Battlefield.push(card('Psionic Gift','ai2',{attachedTo:host.instanceId,enteredAt:3}));
  const before=abilities(s,host);expect(before).toHaveLength(2);expect(new Set(before.map(a=>a.id)).size).toBe(2);
  const next={...s,ai2Battlefield:s.ai2Battlefield.filter(c=>c.instanceId!==donor.instanceId)};
  expect(abilities(next,host)[0].id).toBe(before[1].id);expect(activationAbilityExists(host,before[0],computeStatics(next),next)).toBe(false);
 });
 it('refuses an illegal artifact damage target without spending the tap cost',()=>{
  const {s,host,donor}=setup(),done=act(s,'ai2',host,{targetCardId:donor.instanceId});expect(done.stack).toEqual([]);expect(done.ai2Battlefield[0].tapped).toBe(false);
 });
 it('uses timestamps to suppress an older grant and allow a grant attached after ability loss',()=>{
  const {s,host}=setup();const loss=card('Darksteel Mutation','ai3',{attachedTo:host.instanceId,attachedAt:5});s.ai3Battlefield=[loss];expect(abilities(s,host)).toEqual([]);
  const late={...s,ai2Battlefield:s.ai2Battlefield.map(c=>c.attachedTo?{...c,attachedAt:6}:c)};expect(abilities(late,host)).toHaveLength(1);expect(validateCosts(abilities(late,host)[0],host,late,'ai2').ok).toBe(true);
 });
 it('retains a paid ability after its Equipment leaves, and Stifle retains the cost but stops damage',()=>{
  for(const countered of [false,true]){const {s,host,donor}=setup(),victim=card('Grizzly Bears','ai3');s.ai3Battlefield=[victim];let pending=act(s,'ai2',host,{targetCardId:victim.instanceId});pending=mutate(pending,[{type:'MOVE_CARD',cardId:donor.instanceId,to:'graveyard'}]);
   pending.stack=pending.stack.map(i=>({...i,countered}));const done=resolve(pending);expect(done.ai2Battlefield[0].tapped).toBe(true);expect(done.ai3Battlefield[0].counters['-1/-1']||0).toBe(countered?0:1);
  }
 });
 it('captures pending granted activations, preserves all seat views, and does not copy the grant onto the host',async()=>{
  const {s,host}=setup(),victim=card('Grizzly Bears','ai3');s.ai3Battlefield=[victim];const pending=await capture(act(s,'ai2',host,{targetCardId:victim.instanceId}));
  for(const side of SEATS)expect(fromView(viewFor(pending,side),side)).toEqual(pending);
  expect(resolve(pending).ai3Battlefield[0].counters['-1/-1']).toBe(1);expect(activatableAbilities(pending.ai2Battlefield[0])).toEqual([]);
 });
 it('refuses conditional grants, additional instructions, other recipients and unrelated quotations',()=>{
  const good='Equipped creature has "{T}: This creature deals 1 damage to any target."';
  for(const text of ['As long as you control an Island, '+good,good+' Activate only during your turn.',good.replace('any target.','any target. Draw a card.'),good.replace('Equipped creature','Creatures you control'),good.replace('deals 1 damage to any target','draws a card')])expect(attachedDamageAbility(text)).toBeNull();
 });
});
