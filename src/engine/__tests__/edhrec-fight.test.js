import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-fight.json';
import {fourSeatState,twoSeatState,SEATS,bear,basic,human,lifeOf} from './deckd.fixture';
import {compileAbilities,activatableAbilities,compiledSpellEffects,compiledSpellTargetSpec,sequencedSpellTargetSpecs,soleFight,fightSpellShape,targetPowerSweepShape,triggerTargetSpec,decisionServedActivated,toMutations} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {generateDummyActions} from '../../services/dummyAi';
import {resolveScriptedItem} from '../resolution';
import {resolveCombatDamageStep} from '../combatDamage';
import {applyMutations} from '../mutations';
import {resumeRequest} from '../requests';
import {viewFor,fromView,swapAction} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {computeStatics} from '../statics';
import {getStats} from '../../services/rules';
import {aiFightTarget,aiPolicyTargetsFor} from '../sequencedTargets';
import {aiFightSpellTargets,aiPowerSweepTarget,sequencedSpellSelection} from '../fight';
const ctx={forceStackTriggers:true};
const card=(name,side,extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name.replace(/[^A-Za-z]/g,''),owner:side,enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const taunter=(side,extra)=>card('Brash Taunter',side,extra);
const lands=(side,n,name='Mountain',colour='R')=>Array.from({length:n},(_,i)=>basic(side,`${name.toLowerCase()}${i}`,name,colour));
const board=(side,cards,over={})=>fourSeatState({activePlayer:side,priorityPlayer:side,currentPhase:'main1',[side+'Battlefield']:cards,...over});
const abilities=(s,c)=>activatableAbilities(c,computeStatics(s));
const act=(s,side,c,extra={})=>fromView(applyAiAction(viewFor(s,side),swapAction({type:'ACTIVATE_ABILITY',cardId:c.instanceId,abilityId:abilities(s,c)[0]?.id,...extra},side,'ai'),ctx).state,side);
const cast=(s,side,c,extra={})=>fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:c.instanceId,...extra},side,'ai'),ctx).state,side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),ctx);expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const find=(s,seat,id)=>s[seat+'Battlefield'].find(c=>c.instanceId===id);
const mutate=(s,ms)=>applyMutations(s,ms,s.activePlayer,ctx);
const capture=async s=>(await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))))).state;
const others=side=>SEATS.filter(s=>s!==side);
const drained=(before,after,seats)=>seats.filter(seat=>after[seat+'Life']<before[seat+'Life']);

describe('fight, bite and the damage-received trigger',()=>{
 it('compiles Brash Taunter as a keyword, an event-sized damage trigger and a rung-only fight',()=>{
  const t=taunter('ai'),all=compileAbilities(t);
  const trigger=all.find(a=>a.kind==='triggered'),fight=all.find(a=>a.kind==='activated');
  expect(trigger.effects).toEqual([expect.objectContaining({kind:'damage',amount:'thatMuch',target:'target opponent'})]);
  expect(fight.effects).toEqual([expect.objectContaining({kind:'fight',target:'another creature'})]);
  expect(fight.costs.map(c=>c.kind)).toEqual(expect.arrayContaining(['mana','tap']));
  expect(soleFight(fight)).toBeTruthy();expect(decisionServedActivated(fight)).toBe(true);
  const spec=triggerTargetSpec(fight,t);expect(spec.zone).toBe('battlefield');expect(spec.legal(t,null)).toBe(false);expect(spec.legal(bear('ai2'),null)).toBe(true);
  expect(toMutations(fight,{controller:'ai',sourceCard:t,targetId:'ai2_bear',state:fourSeatState()})).toEqual([]);
  const two=twoSeatState();
  expect(toMutations(trigger,{controller:'ai',sourceCard:t,state:two,damage:4})).toEqual([expect.objectContaining({type:'CHANGE_LIFE',target:'player',amount:-4,isDamage:true})]);
  expect(toMutations(trigger,{controller:'ai',sourceCard:t,state:two})).toEqual([]);
 });
 it('compiles the fight spells and the power sweep as rung-only shapes with announced targets',()=>{
  const b=card('Bridgeworks Battle // Tanglespan Bridgeworks','ai'),p=card('Prey Upon','ai'),c=card("Chandra's Ignition",'ai');
  expect(fightSpellShape(compiledSpellEffects(b))).toMatchObject({power:2,toughness:2,secondOptional:true,targets:['creature you control',"creature you don't control"]});
  expect(fightSpellShape(compiledSpellEffects(p))).toMatchObject({power:0,secondOptional:false});
  const specs=sequencedSpellTargetSpecs(b);expect(specs).toHaveLength(2);expect(specs[0].ownSideOnly).toBe(true);expect(specs[1].opponentOnly).toBe(true);expect(specs[1].min).toBe(0);
  expect(sequencedSpellTargetSpecs(p)[1].min).toBeUndefined();expect(compiledSpellTargetSpec(b)).toBeNull();
  expect(targetPowerSweepShape(compiledSpellEffects(c))).toBeTruthy();expect(compiledSpellTargetSpec(c)).toMatchObject({zone:'battlefield',ownSideOnly:true});
  expect(sequencedSpellTargetSpecs(c)).toBeNull();
 });
 it.each(SEATS)('%s pays a real activation, both creatures deal damage at once, and the trigger drains one opponent',side=>{
  const other=others(side)[0],t=taunter(side),victim=bear(other,'victim',{enteredAt:1});
  const s=board(side,[t,...lands(side,3)]);s[other+'Battlefield']=[victim];
  const pending=act(s,side,t,{targetCardId:victim.instanceId});
  expect(pending.stack).toHaveLength(1);expect(pending.stack[0].targetCardId).toBe(victim.instanceId);expect(pending.stack[0].targetEnteredAt).toBe(1);
  expect(find(pending,side,t.instanceId).tapped).toBe(true);expect(pending[side+'Battlefield'].filter(c=>/Mountain/.test(c.name)&&c.tapped)).toHaveLength(3);
  const fought=resolve(pending);
  expect(find(fought,other,victim.instanceId).damageMarked).toBe(1);expect(find(fought,side,t.instanceId).damageMarked).toBe(2);
  expect(fought.stack).toHaveLength(1);expect(fought.stack[0].triggerContext).toMatchObject({eventType:'damageReceived',payload:expect.objectContaining({damage:2})});
  const done=resolve(fought);
  const losers=drained(fought,done,SEATS);expect(losers).toHaveLength(1);expect(losers[0]).not.toBe(side);
  expect(done[losers[0]+'Life']).toBe(38);expect(done.damageToPlayersThisTurn[losers[0]]).toBe(2);expect(done.stack).toEqual([]);
 });
 it('asks a human controller which opponent takes the reflected damage',()=>{
  const t=taunter('player'),victim=bear('ai2','victim');
  const s=human(board('player',[t,...lands('player',3)]),'player');s.ai2Battlefield=[victim];
  const fought=resolve(act(s,'player',t,{targetCardId:victim.instanceId}));
  const r=resolveScriptedItem(fought,fought.stack.at(-1),ctx);expect(r.handled).toBe(true);
  const request=r.state.pendingPlayerChoice;expect(request.among).toEqual(['ai','ai2','ai3']);expect(request.sourceCardName).toBe('Brash Taunter');
  const answered=resumeRequest(r.state,request,'ai3',{});expect(answered.request).toBeNull();
  expect(lifeOf(answered.state)).toEqual({player:40,ai:40,ai2:40,ai3:38});expect(answered.state.damageToPlayersThisTurn.ai3).toBe(2);
 });
 it('an infect fighter kills the indestructible Taunter through counters while its trigger still fires from last known information',()=>{
  const t=taunter('ai2'),elf=card('Glistener Elf','ai3');
  const s=board('ai2',[t,...lands('ai2',3)]);s.ai3Battlefield=[elf];
  const fought=resolve(act(s,'ai2',t,{targetCardId:elf.instanceId}));
  expect(fought.ai2Battlefield.find(c=>c.name==='Brash Taunter')).toBeUndefined();expect(fought.ai2Graveyard.some(c=>c.name==='Brash Taunter')).toBe(true);
  expect(fought.ai3Battlefield.find(c=>c.name==='Glistener Elf')).toBeUndefined();
  expect(fought.stack).toHaveLength(1);const done=resolve(fought);
  const losers=drained(fought,done,SEATS);expect(losers).toHaveLength(1);expect(done[losers[0]+'Life']).toBe(39);
 });
 it('deals no damage when the fighter is no longer a creature on the battlefield, and fizzles when its target is gone',()=>{
  const t=taunter('ai2'),victim=bear('ai','victim');
  const s=board('ai2',[t,...lands('ai2',3)]);s.aiBattlefield=[victim];
  const pending=act(s,'ai2',t,{targetCardId:victim.instanceId});
  const bounced=mutate(pending,[{type:'MOVE_CARD',cardId:t.instanceId,to:'hand'}]);
  const done=resolve(bounced);expect(find(done,'ai',victim.instanceId).damageMarked||0).toBe(0);expect(done.stack).toEqual([]);
  expect(done.logHistory.some(l=>/no longer a creature on the battlefield/.test(l))).toBe(true);
  const gone=mutate(pending,[{type:'MOVE_CARD',cardId:victim.instanceId,to:'graveyard'}]);
  const fizzled=resolve(gone);expect(fizzled.stack).toEqual([]);expect(find(fizzled,'ai2',t.instanceId).damageMarked||0).toBe(0);
  const replaced=mutate(gone,[]);replaced.aiBattlefield=[{...victim,enteredAt:9}];
  const stale=resolve(replaced);expect(find(stale,'ai',victim.instanceId).damageMarked||0).toBe(0);
 });
 it('refuses the source as its own "another" target and accepts a legal opposing creature',()=>{
  const t=taunter('ai'),victim=bear('ai2','victim'),own=bear('ai','own');
  const s=board('ai',[t,own,...lands('ai',3)]);s.ai2Battlefield=[victim];const id=abilities(s,t)[0].id;
  expect(validateAiAction(s,{type:'ACTIVATE_ABILITY',cardId:t.instanceId,abilityId:id,targetCardId:t.instanceId}).ok).toBe(false);
  expect(validateAiAction(s,{type:'ACTIVATE_ABILITY',cardId:t.instanceId,abilityId:id,targetCardId:own.instanceId}).ok).toBe(true);
  expect(validateAiAction(s,{type:'ACTIVATE_ABILITY',cardId:t.instanceId,abilityId:id,targetCardId:victim.instanceId}).ok).toBe(true);
  expect(validateAiAction(s,{type:'ACTIVATE_ABILITY',cardId:t.instanceId,abilityId:id}).ok).toBe(false);
 });
 it('aggregates simultaneous combat damage into one trigger carrying the total',()=>{
  const t=taunter('ai2'),b1=bear('ai3','b1'),b2=bear('ai3','b2');
  const s=fourSeatState({activePlayer:'ai2',priorityPlayer:'ai2',currentPhase:'combatDamage',attackersDeclared:true,blocksDeclared:true,blockTriggersFired:true,
   blocksDeclaredBy:Object.fromEntries(SEATS.map(x=>[x,true])),ai2Battlefield:[{...t,attacking:true,attackingPlayer:'ai3',blockedBy:[b1.instanceId,b2.instanceId]}],
   ai3Battlefield:[{...b1,blocking:t.instanceId},{...b2,blocking:t.instanceId}]});
  const fought=resolveCombatDamageStep(s,{},ctx);
  expect(fought.stack).toHaveLength(1);expect(fought.stack[0].triggerContext.payload.damage).toBe(4);expect(find(fought,'ai2',t.instanceId).damageMarked).toBe(4);
  const done=resolve(fought);const losers=drained(fought,done,SEATS);expect(losers).toHaveLength(1);expect(done[losers[0]+'Life']).toBe(36);
 });
 it.each(['ai','player'])('%s casts Bridgeworks Battle: the pump lands before the fight and both hits are simultaneous',side=>{
  const other=others(side)[1],b=card('Bridgeworks Battle // Tanglespan Bridgeworks',side),mine=bear(side,'mine',{enteredAt:1}),elf=card('Glistener Elf',other);
  const s=board(side,[mine,...lands(side,3,'Forest','G')],{[side+'Hand']:[b]});s[other+'Battlefield']=[elf];
  const pending=cast(s,side,b,{targetCardIds:[mine.instanceId,elf.instanceId]});
  expect(pending.stack).toHaveLength(1);expect(pending.stack[0].targetCardIds).toEqual([mine.instanceId,elf.instanceId]);expect(pending.stack[0].sequencedTargetEnteredAt).toEqual([1,1]);
  const done=resolve(pending);
  expect(find(done,other,elf.instanceId)).toBeUndefined();const survivor=find(done,side,mine.instanceId);
  expect(getStats(survivor)).toMatchObject({power:3,toughness:3});expect(survivor.counters['-1/-1']).toBe(1);expect(survivor.damageMarked||0).toBe(0);
  expect(done[side+'Graveyard'].some(c=>c.name.startsWith('Bridgeworks Battle'))).toBe(true);
 });
 it('lets Bridgeworks Battle pump alone when the optional fight target is declined, and refuses Prey Upon without both',()=>{
  const b=card('Bridgeworks Battle // Tanglespan Bridgeworks','ai'),p=card('Prey Upon','ai'),mine=bear('ai','mine'),theirs=card('Colossal Dreadmaw','ai2');
  const s=board('ai',[mine,...lands('ai',3,'Forest','G')],{aiHand:[b,p]});s.ai2Battlefield=[theirs];
  expect(validateAiAction(s,{type:'CAST_SPELL',cardId:b.instanceId,targetCardIds:[mine.instanceId]}).ok).toBe(true);
  expect(validateAiAction(s,{type:'CAST_SPELL',cardId:b.instanceId,targetCardIds:[theirs.instanceId,mine.instanceId]}).ok).toBe(false);
  expect(validateAiAction(s,{type:'CAST_SPELL',cardId:b.instanceId}).ok).toBe(false);
  expect(validateAiAction(s,{type:'CAST_SPELL',cardId:p.instanceId,targetCardIds:[mine.instanceId]}).ok).toBe(false);
  expect(validateAiAction(s,{type:'CAST_SPELL',cardId:p.instanceId,targetCardIds:[mine.instanceId,theirs.instanceId]}).ok).toBe(true);
  expect(sequencedSpellSelection(s,b,'ai',[mine.instanceId,mine.instanceId])).toBe(false);
  const done=resolve(cast(s,'ai',b,{targetCardIds:[mine.instanceId]}));
  expect(getStats(find(done,'ai',mine.instanceId))).toMatchObject({power:4,toughness:4});expect(find(done,'ai2',theirs.instanceId).damageMarked||0).toBe(0);
 });
 it('Prey Upon: deathtouch and lifelink travel with the fighter; a 6/6 and a 2/3 both die at once',()=>{
  const p=card('Prey Upon','ai'),hawk=card('Vampire Nighthawk','ai'),maw=card('Colossal Dreadmaw','ai3');
  const s=board('ai',[hawk,...lands('ai',1,'Forest','G')],{aiHand:[p]});s.ai3Battlefield=[maw];
  const done=resolve(cast(s,'ai',p,{targetCardIds:[hawk.instanceId,maw.instanceId]}));
  expect(done.aiBattlefield.find(c=>c.name==='Vampire Nighthawk')).toBeUndefined();expect(done.ai3Battlefield.find(c=>c.name==='Colossal Dreadmaw')).toBeUndefined();
  expect(done.aiLife).toBe(42);expect(done.lifeGainedThisTurn.ai).toBe(2);
 });
 it('Bridgeworks Battle follows CR 608.2b: an illegal first target gets nothing, an illegal second leaves the pump, both gone fizzles',()=>{
  const b=card('Bridgeworks Battle // Tanglespan Bridgeworks','ai'),mine=bear('ai','mine',{enteredAt:1}),theirs=bear('ai2','theirs',{enteredAt:1});
  const setup=()=>{const s=board('ai',[mine,...lands('ai',3,'Forest','G')],{aiHand:[b]});s.ai2Battlefield=[theirs];return cast(s,'ai',b,{targetCardIds:[mine.instanceId,theirs.instanceId]});};
  const firstGone=resolve(mutate(setup(),[{type:'MOVE_CARD',cardId:mine.instanceId,to:'hand'}]));
  expect(find(firstGone,'ai2',theirs.instanceId).damageMarked||0).toBe(0);expect(firstGone.aiGraveyard.some(c=>c.name.startsWith('Bridgeworks'))).toBe(true);
  const secondGone=resolve(mutate(setup(),[{type:'MOVE_CARD',cardId:theirs.instanceId,to:'graveyard'}]));
  expect(getStats(find(secondGone,'ai',mine.instanceId))).toMatchObject({power:4,toughness:4});expect(find(secondGone,'ai',mine.instanceId).damageMarked||0).toBe(0);
  const bothGone=resolve(mutate(setup(),[{type:'MOVE_CARD',cardId:mine.instanceId,to:'hand'},{type:'MOVE_CARD',cardId:theirs.instanceId,to:'graveyard'}]));
  expect(bothGone.logHistory.some(l=>/\[Fizzle\] "Bridgeworks/.test(l))).toBe(true);expect(bothGone.stack).toEqual([]);
  const stale=setup();stale.aiBattlefield=stale.aiBattlefield.map(c=>c.instanceId===mine.instanceId?{...c,enteredAt:7}:c);
  const reentered=resolve(stale);expect(getStats(find(reentered,'ai',mine.instanceId))).toMatchObject({power:2,toughness:2});expect(find(reentered,'ai2',theirs.instanceId).damageMarked||0).toBe(0);
 });
 it.each(['ai','ai3'])("%s's Chandra's Ignition deals the target's live power to every other creature and each opponent at once",side=>{
  const c=card("Chandra's Ignition",side),big=bear(side,'big',{power:'4',toughness:'4',enteredAt:1}),small=bear(side,'small');
  const s=board(side,[big,small,...lands(side,5)],{[side+'Hand']:[c]});
  const [o1,o2,o3]=others(side);const maw=card('Colossal Dreadmaw',o1),elf=card('Glistener Elf',o2),t=taunter(o3);
  s[o1+'Battlefield']=[maw];s[o2+'Battlefield']=[elf];s[o3+'Battlefield']=[t];
  const pending=cast(s,side,c,{targetCardId:big.instanceId});expect(pending.stack[0].spellTargetEnteredAt).toBe(1);
  const done=resolve(pending);
  expect(find(done,side,big.instanceId).damageMarked||0).toBe(0);expect(find(done,side,small.instanceId)).toBeUndefined();
  expect(find(done,o1,maw.instanceId).damageMarked).toBe(4);expect(find(done,o2,elf.instanceId)).toBeUndefined();expect(find(done,o3,t.instanceId).damageMarked).toBe(4);
  for(const o of [o1,o2,o3]){expect(done[o+'Life']).toBe(36);expect(done.damageToPlayersThisTurn[o]).toBe(4);}
  expect(done[side+'Life']).toBe(40);
  expect(done.stack).toHaveLength(1);expect(done.stack[0].controller).toBe(o3);expect(done.stack[0].triggerContext.payload.damage).toBe(4);
 });
 it("Chandra's Ignition reads counters and deathtouch/lifelink off the target, refuses a gone target and deals nothing at zero power",()=>{
  const c=card("Chandra's Ignition",'ai'),hawk=card('Vampire Nighthawk','ai',{counters:{'+1/+1':1}}),maw=card('Colossal Dreadmaw','ai2'),b=bear('ai3','b');
  const s=board('ai',[hawk,...lands('ai',5)],{aiHand:[c]});s.ai2Battlefield=[maw];s.ai3Battlefield=[b];
  const done=resolve(cast(s,'ai',c,{targetCardId:hawk.instanceId}));
  expect(done.ai2Battlefield.find(x=>x.name==='Colossal Dreadmaw')).toBeUndefined();expect(done.ai3Battlefield.find(x=>x.instanceId===b.instanceId)).toBeUndefined();
  expect(done.ai2Life).toBe(37);expect(done.ai3Life).toBe(37);expect(done.playerLife).toBe(37);expect(done.aiLife).toBe(40+3*5);
  const gone=resolve(mutate(cast(s,'ai',c,{targetCardId:hawk.instanceId}),[{type:'MOVE_CARD',cardId:hawk.instanceId,to:'hand'}]));
  expect(gone.ai2Life).toBe(40);expect(gone.aiGraveyard.some(x=>x.name==="Chandra's Ignition")).toBe(true);
  const zero=board('ai',[bear('ai','zero',{power:'0',toughness:'3'}),...lands('ai',5)],{aiHand:[c]});zero.ai2Battlefield=[maw];
  const nothing=resolve(cast(zero,'ai',c,{targetCardId:'ai_zero'}));expect(nothing.ai2Life).toBe(40);expect(find(nothing,'ai2',maw.instanceId).damageMarked||0).toBe(0);
 });
 it('survives capture and Resume with the announced targets pending on the stack',async()=>{
  const t=taunter('ai2'),victim=bear('ai','victim',{enteredAt:1}),b=card('Bridgeworks Battle // Tanglespan Bridgeworks','ai3'),mine=bear('ai3','mine',{enteredAt:1});
  const s=board('ai2',[t,...lands('ai2',3)]);s.aiBattlefield=[victim];
  const restored=await capture(act(s,'ai2',t,{targetCardId:victim.instanceId}));
  expect(restored.stack).toHaveLength(1);expect(restored.stack[0].targetCardId).toBe(victim.instanceId);
  const fought=resolve(restored);expect(find(fought,'ai',victim.instanceId).damageMarked).toBe(1);expect(fought.stack).toHaveLength(1);
  const spell=board('ai3',[mine,...lands('ai3',3,'Forest','G')],{ai3Hand:[b]});spell.aiBattlefield=[victim];
  const again=await capture(cast(spell,'ai3',b,{targetCardIds:[mine.instanceId,victim.instanceId]}));
  expect(again.stack[0].targetCardIds).toEqual([mine.instanceId,victim.instanceId]);expect(again.stack[0].sequencedTargetEnteredAt).toEqual([1,1]);
  const done=resolve(again);expect(find(done,'ai',victim.instanceId)).toBeUndefined();expect(getStats(find(done,'ai3',mine.instanceId))).toMatchObject({power:4,toughness:4});expect(find(done,'ai3',mine.instanceId).damageMarked).toBe(2);
 });
 it('drains the sole opponent at two seats without asking',()=>{
  const t=taunter('ai'),victim=bear('player','victim');
  const s=twoSeatState({aiBattlefield:[t,...lands('ai',3)],playerBattlefield:[victim],currentPhase:'main1'});
  const done=resolve(resolve(act(s,'ai',t,{targetCardId:victim.instanceId})));
  expect(done.pendingPlayerChoice).toBeFalsy();expect(done.playerLife).toBe(38);expect(done.aiLife).toBe(40);
 });
 it('practice policies: an indestructible fighter picks the hardest hitter, a fragile one only a kill it survives, fight spells need a kill, the sweep needs a profit',()=>{
  const t=taunter('ai'),small=bear('ai2','small'),maw=card('Colossal Dreadmaw','ai3'),hawk=card('Vampire Nighthawk','player');
  const s=board('ai',[t,...lands('ai',3)]);s.ai2Battlefield=[small];s.ai3Battlefield=[maw];s.playerBattlefield=[hawk];
  const fight=abilities(s,t)[0];expect(aiFightTarget(s,'ai',fight,t)).toBe(maw.instanceId);expect(aiPolicyTargetsFor(s,'ai',fight,t)).toEqual({targetCardId:maw.instanceId});
  expect(generateDummyActions(s).actions.some(a=>a.type==='ACTIVATE_ABILITY'&&a.cardId===t.instanceId&&a.targetCardId===maw.instanceId)).toBe(true);
  const fragile=bear('ai','fragile',{power:'3',toughness:'3',rulesText:'{R}: This creature fights another target creature.'});
  const f=board('ai',[fragile,...lands('ai',3)]);f.ai2Battlefield=[small];f.ai3Battlefield=[maw];
  expect(aiFightTarget(f,'ai',abilities(f,fragile)[0],fragile)).toBe(small.instanceId);
  f.ai2Battlefield=[];expect(aiFightTarget(f,'ai',abilities(f,fragile)[0],fragile)).toBeNull();
  const b=card('Bridgeworks Battle // Tanglespan Bridgeworks','ai'),mine=bear('ai','mine');
  // The land drop is spent, or the practice seat plays the MDFC's land face first.
  const g=board('ai',[mine,...lands('ai',3,'Forest','G')],{aiHand:[b],landsPlayedThisTurn:1});g.ai2Battlefield=[small];g.ai3Battlefield=[maw];
  expect(aiFightSpellTargets(g,'ai',b)).toEqual([mine.instanceId,small.instanceId]);
  expect(generateDummyActions(g).actions.find(a=>a.type==='CAST_SPELL'&&a.cardId===b.instanceId)).toMatchObject({targetCardIds:[mine.instanceId,small.instanceId]});
  g.ai2Battlefield=[];expect(aiFightSpellTargets(g,'ai',b)).toBeNull();expect(generateDummyActions(g).actions.some(a=>a.type==='CAST_SPELL'&&a.cardId===b.instanceId)).toBe(false);
  const c=card("Chandra's Ignition",'ai'),big=bear('ai','big',{power:'4',toughness:'4'});
  const h=board('ai',[big,mine,...lands('ai',5)],{aiHand:[c]});h.ai2Battlefield=[small,bear('ai2','two')];h.ai3Battlefield=[maw];
  expect(aiPowerSweepTarget(h,'ai',c)).toBe(big.instanceId);
  expect(generateDummyActions(h).actions.find(a=>a.type==='CAST_SPELL'&&a.cardId===c.instanceId)).toMatchObject({targetCardId:big.instanceId});
  h.ai2Battlefield=[];expect(aiPowerSweepTarget(h,'ai',c)).toBeNull();expect(generateDummyActions(h).actions.some(a=>a.type==='CAST_SPELL'&&a.cardId===c.instanceId)).toBe(false);
 });
});
