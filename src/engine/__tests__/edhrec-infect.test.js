import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-infect.json';
import {fourSeatState,SEATS,bear,piru} from './deckd.fixture';
import {resolveScriptedItem} from '../resolution';
import {resolveCombatDamageStep} from '../combatDamage';
import {resolveCombatSide} from '../../services/combat';
import {applyMutations} from '../mutations';
import {runStateBasedActions} from '../sba';
import {playerCountersOf} from '../playerCounters';
import {getStats} from '../../services/rules';
import {toScenario,loadScenario} from '../../services/scenario';
import {viewFor,fromView} from '../mirror';
const ctx={forceStackTriggers:true};
const card=(name,side='ai2',extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name,owner:side,enteredAt:1,counters:{},summoningSickness:false,...extra});
const elf=(side='ai2',extra={})=>card('Glistener Elf',side,extra);
const setup=(side='ai2',defender='ai3',attacker=elf(side),blocker=null,extra={})=>fourSeatState({activePlayer:side,priorityPlayer:side,currentPhase:'combatDamage',
 attackersDeclared:true,blocksDeclared:true,blockTriggersFired:true,blocksDeclaredBy:Object.fromEntries(SEATS.map(s=>[s,true])),
 [side+'Battlefield']:[{...attacker,attacking:true,attackingPlayer:defender,blockedBy:blocker?[blocker.instanceId]:[]}],
 [defender+'Battlefield']:blocker?[{...blocker,blocking:attacker.instanceId}]:[],...extra});
const damage=s=>resolveCombatDamageStep(s,{},ctx);
const mutate=(s,ms)=>applyMutations(s,ms,s.activePlayer,ctx);
const hit=(s,source,target,amount=1)=>mutate(s,[{type:'DAMAGE_CREATURE',cardId:target.instanceId,sourceCard:source,sourceName:source.name,amount}]);
const poison=(s,seat='ai3')=>playerCountersOf(s,seat).poison||0;
const alive=(s,seat,id)=>s[seat+'Battlefield'].find(c=>c.instanceId===id);

describe('infect and wither damage results',()=>{
 it.each(SEATS)('%s gives poison instead of life loss while recording actual combat damage',side=>{
  const defender=SEATS.find(s=>s!==side),s=damage(setup(side,defender));
  expect(s[defender+'Life']).toBe(40);expect(poison(s,defender)).toBe(1);expect(s.damageToPlayersThisTurn[defender]).toBe(1);expect(s.lifeLostThisTurn[defender]).toBe(0);expect(s.stack).toEqual([]);
 });
 it('keeps ordinary damage separate when infect and normal attackers hit together',()=>{
  const a=elf(),b=bear('ai2','ordinary'),s=damage(setup('ai2','ai3',a,null,{ai2Battlefield:[a,b].map(c=>({...c,attacking:true,attackingPlayer:'ai3'}))}));
  expect(s.ai3Life).toBe(38);expect(poison(s)).toBe(1);expect(s.damageToPlayersThisTurn.ai3).toBe(3);expect(s.lifeLostThisTurn.ai3).toBe(2);
 });
 it('credits lifelink and commander damage from infect without life loss',()=>{
  const a=card('Flensermite','ai2',{isCommander:true}),s=damage(setup('ai2','ai3',a));
  expect(s.ai2Life).toBe(41);expect(s.lifeGainedThisTurn.ai2).toBe(1);expect(s.ai3Life).toBe(40);expect(poison(s)).toBe(1);expect(s.commanderDamage.ai3[a.instanceId]).toBe(1);
 });
 it('puts counters on a surviving blocker while both creatures deal their simultaneous damage',()=>{
  const a=elf(),b=bear('ai3','blocker'),s=damage(setup('ai2','ai3',a,b));
  expect(alive(s,'ai2',a.instanceId)).toBeUndefined();const survivor=alive(s,'ai3',b.instanceId);
  expect(getStats(survivor)).toMatchObject({power:1,toughness:1});expect(survivor.damageMarked||0).toBe(0);expect(survivor.counters['-1/-1']).toBe(1);
 });
 it('wither weakens creatures but still causes ordinary life loss to players',()=>{
  const a=card('Boggart Ram-Gang'),b=bear('ai3','blocker',{power:5,toughness:5});
  const s=damage(setup('ai2','ai3',a,b));expect(getStats(alive(s,'ai3',b.instanceId))).toMatchObject({power:2,toughness:2});
  const unblocked=damage(setup('ai2','ai3',a));expect(unblocked.ai3Life).toBe(37);expect(poison(unblocked)).toBe(0);
 });
 it('trample assigns lethal damage before turning that damage into counters and poison',()=>{
  const a=card('Blightsteel Colossus'),b=bear('ai3','blocker'),s=damage(setup('ai2','ai3',a,b));
  expect(s.ai3Life).toBe(40);expect(poison(s)).toBe(9);expect(alive(s,'ai3',b.instanceId)).toBeUndefined();expect(alive(s,'ai2',a.instanceId).damageMarked).toBe(2);
 });
 it('zero toughness kills indestructible and cannot be regenerated, while surviving counters persist',()=>{
  const a=elf('ai2',{power:2,toughness:2}),b=bear('ai3','blocker',{indestructible:true,regenerationShields:1});
  expect(alive(damage(setup('ai2','ai3',a,b)),'ai3',b.instanceId)).toBeUndefined();
 });
 it('deathtouch remains lethal with no marked damage, including after indestructible ends',()=>{
  const a=elf('ai2',{deathtouch:true}),b=bear('ai3','blocker',{power:0,toughness:10});
  expect(alive(damage(setup('ai2','ai3',a,b)),'ai3',b.instanceId)).toBeUndefined();
  const s=damage(setup('ai2','ai3',a,{...b,indestructible:true}));expect(alive(s,'ai3',b.instanceId).damageDeathtouch).toBe(true);
  const next=runStateBasedActions({...s,ai3Battlefield:s.ai3Battlefield.map(c=>({...c,indestructible:false}))});expect(alive(next,'ai3',b.instanceId)).toBeUndefined();
 });
 it('uses reduced power in regular damage after first-strike counters, including the standalone resolver',()=>{
  const a=elf('ai2',{power:3,toughness:3,keywords:['Infect','Double strike']}),b=bear('ai3','blocker',{power:7,toughness:7});
  let s=damage(setup('ai2','ai3',a,b));expect(s.pendingCombatDamage).toBeTruthy();expect(getStats(alive(s,'ai3',b.instanceId)).power).toBe(4);expect(alive(s,'ai2',a.instanceId).damageMarked||0).toBe(0);
  s=damage(s);expect(alive(s,'ai2',a.instanceId)).toBeUndefined();expect(getStats(alive(s,'ai3',b.instanceId))).toMatchObject({power:1,toughness:1});
  const result=resolveCombatSide({attackers:[{...a,blockedBy:[b.instanceId]}],defenders:[b]});expect(result.marked.find(m=>m.instanceId===a.instanceId).total).toBe(4);expect(result.counterDamage[0].amount).toBe(6);
 });
 it('first-strike infect eliminates a player before regular damage and leaves other defenders in the pod',()=>{
  const a=elf('ai2',{power:10,keywords:['Infect','Double strike']}),s=damage(setup('ai2','ai3',a));
  expect(s.seats.ai3.eliminated.reason).toBe('poison');expect(s.ai3Life).toBe(40);expect(poison(damage(s))).toBe(10);
 });
 it('applies prevention before poison; a life lock alone does not prevent infect damage',()=>{
  for(const protection of [{everything:true},{lifeLocked:true}]){const s=damage(setup('ai2','ai3',elf(),null,{playerProtection:{ai3:protection}}));expect(s.ai3Life).toBe(40);expect(poison(s)).toBe(protection.everything?0:1);}
 });
 it('uses granted infect and honors loss of the source’s abilities',()=>{
  const a=bear('ai2','wearer'),eq=card('Grafted Exoskeleton','ai2',{attachedTo:a.instanceId}),base=setup('ai2','ai3',a);base.ai2Battlefield.push(eq);
  let s=damage(base);expect(poison(s)).toBe(4);expect(s.ai3Life).toBe(40);
  const stripped=setup();stripped.ai2Battlefield[0].tempPower=3;stripped.ai3Battlefield.push(card('Darksteel Mutation','ai3',{attachedTo:stripped.ai2Battlefield[0].instanceId}));s=damage(stripped);expect(poison(s)).toBe(0);expect(s.ai3Life).toBe(37);
 });
 it('noncombat infect affects players, wither does not, and nondamage life loss stays life loss',()=>{
  for(const infect of [true,false]){const a=infect?elf():card('Boggart Ram-Gang'),base=setup('ai2','ai3',a);
   const s=mutate(base,[{type:'CHANGE_LIFE',target:'ai3',amount:-3,isDamage:true,sourceCard:a}]);expect(s.ai3Life).toBe(infect?40:37);expect(poison(s)).toBe(infect?3:0);expect(s.damageToPlayersThisTurn.ai3).toBe(3);
   expect(mutate(base,[{type:'CHANGE_LIFE',target:'ai3',amount:-3,sourceCard:a}]).ai3Life).toBe(37);
  }
 });
 it('noncombat infect/wither gives persistent creature counters and retains deathtouch/lifelink',()=>{
  for(const name of ['Glistener Elf','Boggart Ram-Gang']){const a=card(name,'ai2',{lifelink:true}),b=bear('ai3','victim',{toughness:4}),s=hit(setup('ai2','ai3',a,b),a,b,2);expect(alive(s,'ai3',b.instanceId).counters['-1/-1']).toBe(2);expect(alive(s,'ai3',b.instanceId).damageMarked||0).toBe(0);expect(s.ai2Life).toBe(42);}
  const a=elf('ai2',{deathtouch:true}),b=bear('ai3','victim',{toughness:8});expect(alive(hit(setup('ai2','ai3',a,b),a,b),'ai3',b.instanceId)).toBeUndefined();
 });
 it('uses last known infect after the source leaves and does not resurrect a keyword lost before departure',()=>{
  for(const infect of [true,false]){const a={...elf(),lastKnownDamageKeywords:{lifelink:true,deathtouch:false,infect,wither:false}},s=mutate(fourSeatState({activePlayer:'ai2'}),[{type:'CHANGE_LIFE',target:'ai3',amount:-2,isDamage:true,sourceCard:a}]);expect(s.ai3Life).toBe(infect?40:38);expect(poison(s)).toBe(infect?2:0);expect(s.ai2Life).toBe(42);}
 });
 it('carries granted infect through an actual death trigger after its Equipment detaches',()=>{
  const a=piru('ai2'),eq=card('Grafted Exoskeleton','ai2',{attachedTo:a.instanceId}),b=bear('ai3','survivor',{power:9,toughness:9});
  let s=mutate(fourSeatState({activePlayer:'ai2',ai2Battlefield:[a,eq],ai3Battlefield:[b]}),[{type:'MOVE_CARD',cardId:a.instanceId,to:'graveyard',sacrifice:true}]);
  const item=s.stack.find(i=>i.card.originalCard?.name==='Piru, the Volatile');expect(item).toBeTruthy();expect(item.card.originalCard.lastKnownDamageKeywords.infect).toBe(true);
  s=resolveScriptedItem(s,item,ctx).state;expect(alive(s,'ai3',b.instanceId).counters['-1/-1']).toBe(7);expect(alive(s,'ai3',b.instanceId).damageMarked||0).toBe(0);expect(s.ai2Life).toBe(47);
 });
 it('infect damage to planeswalkers removes loyalty without giving player poison',()=>{
  const a=elf(),walker=card('Chandra, Torch of Defiance','ai3',{counters:{loyalty:4}}),base=setup('ai2','ai3',a,null,{ai3Battlefield:[walker]});base.ai2Battlefield[0].attackingWalkerId=walker.instanceId;
  const s=damage(base);expect(alive(s,'ai3',walker.instanceId).counters.loyalty).toBe(3);expect(poison(s)).toBe(0);expect(s.ai3Life).toBe(40);
  expect(alive(hit(base,a,walker),'ai3',walker.instanceId).counters.loyalty).toBe(3);
 });
 it('Doubling Season distinguishes ordinary combat counters from counters caused by a resolving effect',()=>{
  const a=elf(),b=bear('ai3','blocker',{power:0,toughness:8}),season=card('Doubling Season','ai3'),base=setup('ai2','ai3',a,b);base.ai3Battlefield.push(season);
  expect(alive(damage(base),'ai3',b.instanceId).counters['-1/-1']).toBe(1);
  expect(alive(hit(base,a,b),'ai3',b.instanceId).counters['-1/-1']).toBe(2);
  const amp={instanceId:'amp',name:'Gratuitous Violence',owner:'ai2',typeLine:'Enchantment',rulesText:'If a creature you control would deal damage to a permanent or player, it deals double that damage instead.'};base.ai2Battlefield.push(amp);
  expect(alive(damage(base),'ai3',b.instanceId).counters['-1/-1']).toBe(4);
 });
 it('captures poison and surviving -1/-1 counters between combat damage steps and preserves seat views',async()=>{
  const a=elf('ai2',{keywords:['Infect','Double strike']}),b=bear('ai3','blocker',{power:0,toughness:4});let s=damage(setup('ai2','ai3',a,b,{playerCounters:{ai:{poison:3}}}));
  s=(await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))))).state;
  for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);
  s=damage(s);expect(alive(s,'ai3',b.instanceId).counters['-1/-1']).toBe(2);expect(poison(s,'ai')).toBe(3);
 });
});
