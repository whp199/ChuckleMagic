import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats,creature} from './precon-helpers';
import fixtures from './fixtures/haunted-one.json';
import {applyMutations,applyTapPlanSacrifices} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {collectTappedTriggers,hasHauntedOneGrant,queueTappedTriggers} from '../tappedTriggers';
import {payNonManaCosts} from '../abilityCosts';
import {activatableAbilities,compileAbilities} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {declareAttackers} from '../attackers';
import {applyManaTapPlan} from '../manaPool';
import {pushPaidSpellToStack} from '../castPayment';
import {stackCopy} from '../stackCopies';
import {viewFor,fromView} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {stripUntilEndOfTurn} from '../temporary';
import {runStateBasedActions} from '../sba';
import {answerResolutionChoice} from '../resolutionChoices';
import {staticClauseServed} from '../statics';
import {computeStatics} from '../statics';
import {solveManaPayment,parseManaCost} from '../../services/rules';
import {payManaPool} from '../manaPool';

const extra=(name,side='ai',props={})=>{
 const c=fixtures.cards.find(c=>c.name===name);
 return {name:c.name,typeLine:c.type_line,rulesText:c.oracle_text,manaCost:c.mana_cost,keywords:c.keywords,
  cmc:c.cmc,power:c.power,toughness:c.toughness,owner:side,instanceId:side+'_'+name,enteredAt:1,isCommander:true,...props};
};
const setup=(side='ai2',props={})=>{
 const s=podState();s.activePlayer=side;s.priorityPlayer=side;s.entryOrdinal=3;
 s[side+'Battlefield']=[card('Zellix, Sanity Flayer',side,{isCommander:true,enteredAt:1,summoningSickness:false,...props}),
  card('Haunted One',side,{enteredAt:2}),creature('horror',{typeLine:'Creature — Horror',owner:side}),creature('bear',{owner:side})];
 return s;
};
const triggers=s=>s.stack.filter(i=>i.card.grantedTap?.kind==='hauntedOne');
const tap=(s,side=s.activePlayer)=>applyMutations(s,[{type:'TAP_UNTAP_CARD',cardId:s[side+'Battlefield'][0].instanceId,tapped:true}],side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const tapCommander=(s,side='ai')=>s[side+'Battlefield'][0];

describe('Haunted One grants an independent commander tap ability',()=>{
 it('recognizes and serves the complete public Oracle clause',()=>{
  const c=card('Haunted One');expect(hasHauntedOneGrant(c.rulesText)).toBe(true);expect(staticClauseServed(c,c.rulesText)).toBe(true);
  expect(compileAbilities(c)[0].kind).toBe('static');
 });
 it.each(seats)('tapping the commander for %s stacks before granting the shared-type bonus',side=>{
  const s=tap(setup(side),side);expect(triggers(s)).toHaveLength(1);expect(s[side+'Battlefield'][0].undying).toBeUndefined();
  const next=resolve(s);expect(next[side+'Battlefield'].filter(c=>c.undying).map(c=>c.name)).toEqual(['Zellix, Sanity Flayer','horror']);
  expect(next[side+'Battlefield'][0].tempPower).toBe(2);expect(next[side+'Battlefield'][2].tempPower).toBe(2);
 });
 it('does not fire for an already tapped commander, an ordinary creature, or entering tapped',()=>{
  expect(triggers(tap(setup('ai',{tapped:true})))) .toHaveLength(0);
  expect(triggers(tap(setup('ai',{isCommander:false})))).toHaveLength(0);
  const before=setup('ai'),after={...before,aiBattlefield:before.aiBattlefield.map((c,i)=>i?c:{...c,tapped:true,enteredAt:4})};
  expect(collectTappedTriggers(before,after)).toEqual([]);
 });
 it('phasing out the commander or the Background prevents a new trigger',()=>{
  expect(triggers(tap(setup('ai',{phasedOut:true})))).toHaveLength(0);
  const s=setup('ai');s.aiBattlefield[1].phasedOut=true;expect(triggers(tap(s))).toHaveLength(0);
 });
 it('a stolen commander uses its owner’s Background and its controller’s other creatures',()=>{
  const s=setup('player'),commander=s.playerBattlefield.shift();s.ai3Battlefield=[commander,creature('other-horror',{typeLine:'Creature — Horror',owner:'ai3'})];
  const pending=tap(s,'ai3');expect(triggers(pending)[0].controller).toBe('ai3');
  const next=resolve(pending);expect(next.ai3Battlefield.every(c=>c.undying)).toBe(true);expect(next.playerBattlefield.every(c=>!c.undying)).toBe(true);
 });
 it('a Background controlled by someone else does not grant to the commander’s owner',()=>{
  const s=setup('ai');s.playerBattlefield=[s.aiBattlefield.splice(1,1)[0]];expect(triggers(tap(s))).toHaveLength(0);
 });
 it('losing the Background after triggering does not remove the ability',()=>{
  let s=tap(setup('ai'));s=applyMutations(s,[{type:'MOVE_CARD',cardId:s.aiBattlefield[1].instanceId,to:'graveyard'}],'ai');
  expect(resolve(s).aiBattlefield[0].undying).toBe(true);
 });
 it('the trigger survives untapping; another real tap creates another instance',()=>{
  let s=tap(setup('ai'));s=applyMutations(s,[{type:'TAP_UNTAP_CARD',cardId:s.aiBattlefield[0].instanceId,tapped:false}],'ai');
  s=tap(s);expect(triggers(s)).toHaveLength(2);s=resolve(resolve(s));
  expect(s.aiBattlefield[0].tempPower).toBe(4);expect(s.aiBattlefield[0].tempKeywordGrants).toHaveLength(2);
 });
 it('countering the trigger grants nothing',()=>{
  const s=tap(setup('ai'));const next=applyMutations(s,[{type:'COUNTER_STACK_ITEM',stackItemId:s.stack[0].instanceId}],'player');
  expect(next.aiBattlefield.every(c=>!c.undying)).toBe(true);expect(next.stack).toEqual([]);
 });
 it('recipients use current types and include creatures that entered before resolution',()=>{
  let s=tap(setup('ai'));s.aiBattlefield.push(creature('late-horror',{typeLine:'Creature — Horror'}));
  s.aiBattlefield[2]={...s.aiBattlefield[2],typeLine:'Creature — Elf'};
  s=resolve(s);expect(s.aiBattlefield.filter(c=>c.undying).map(c=>c.name)).toEqual(['Zellix, Sanity Flayer','late-horror']);
  s.aiBattlefield.push(creature('too-late',{typeLine:'Creature — Horror'}));expect(s.aiBattlefield.at(-1).undying).toBeUndefined();
 });
 it('source departure records the types it had after a later type change',()=>{
  let s=tap(setup('ai'));s=applyMutations(s,[{type:'BECOME_VANILLA_CREATURE',cardId:s.aiBattlefield[0].instanceId,color:'green',subtype:'Elk',power:3,toughness:3}],'ai');
  s.aiBattlefield.push(creature('elk',{typeLine:'Creature — Elk'}));
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:s.aiBattlefield[0].instanceId,to:'graveyard'}],'ai');
  expect(triggers(s)[0].card.grantedTap.creatureTypes).toEqual(['Elk']);s=resolve(s);
  expect(s.aiBattlefield.filter(c=>c.undying).map(c=>c.name)).toEqual(['elk']);
 });
 it('a returned source is a different object; other creatures still use the old types',()=>{
  let s=tap(setup('ai'));const id=s.aiBattlefield[0].instanceId;
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:id,to:'graveyard'},{type:'MOVE_CARD',cardId:id,to:'battlefield',controller:'ai'}],'ai');
  s=resolve(s);expect(s.aiBattlefield.find(c=>c.instanceId===id).undying).toBe(true);
  // It qualifies as another Horror, independently of the old "it" reference.
  expect(s.aiBattlefield.find(c=>c.instanceId===id).tempPower).toBe(2);
 });
 it('the same source receives its bonus after changing controller, alongside the original controller’s creatures',()=>{
  let s=tap(setup('ai'));const id=s.aiBattlefield[0].instanceId;
  s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:id,controller:'player'}],'player');s=resolve(s);
  expect(s.playerBattlefield[0].undying).toBe(true);expect(s.aiBattlefield.find(c=>c.name==='horror').undying).toBe(true);
 });
 it('a copied ability keeps the source but uses the copy controller’s creatures',()=>{
  let s=tap(setup('ai'));s.playerBattlefield=[creature('copy-horror',{typeLine:'Creature — Horror'})];
  s.stack.push(stackCopy(s.stack[0],'player','copy'));s=resolve(s);
  expect(s.playerBattlefield[0].undying).toBe(true);expect(s.aiBattlefield[0].undying).toBe(true);expect(s.aiBattlefield[2].undying).toBeUndefined();
 });
 it('printed and later-granted abilities obey ability-loss timestamps',()=>{
  let s=setup('ai');s=applyMutations(s,[{type:'BECOME_VANILLA_CREATURE',cardId:s.aiBattlefield[0].instanceId,color:'green',subtype:'Elk',power:3,toughness:3}],'ai');
  expect(triggers(tap(s))).toHaveLength(0);
  s.aiBattlefield[1]={...s.aiBattlefield[1],enteredAt:s.entryOrdinal+1};expect(triggers(tap(s))).toHaveLength(1);
 });
 it('the temporary bonus and undying both expire',()=>{
  const s=resolve(tap(setup('ai'))),clean=s.aiBattlefield.map(stripUntilEndOfTurn);
  expect(clean.every(c=>!c.undying&&!c.tempPower&&!c.tempKeywordGrants?.length)).toBe(true);
 });
 it.each(seats)('exact capture and the %s seat view preserve the pending ability',async side=>{
  const s=tap(setup(side)),capture=toScenario(s,{mode:'capture'}),loaded=await loadScenario(JSON.parse(JSON.stringify(capture)));
  expect(loaded.state).toEqual(s);expect(fromView(viewFor(s,side),side)).toEqual(s);
 });
});

describe('tap delivery through costs, combat and regeneration',()=>{
 it('declaring a nonvigilant attacker taps it and creates its own response window',()=>{
  const s=setup('ai');s.currentPhase='declareAttackers';
  const next=declareAttackers(s,'ai',[{cardId:s.aiBattlefield[0].instanceId,defender:'player'}]).state;
  expect(triggers(next)).toHaveLength(1);expect(next.aiBattlefield[0].attacking).toBe(true);expect(next.aiBattlefield[0].undying).toBeUndefined();
 });
 it('vigilance does not become tapped by attacking',()=>{
  const s=setup('ai',{vigilance:true});s.currentPhase='declareAttackers';
  expect(triggers(declareAttackers(s,'ai',[{cardId:s.aiBattlefield[0].instanceId,defender:'player'}]).state)).toHaveLength(0);
 });
 it('activation records a tap before a sacrifice cost and stacks it above the activated ability',()=>{
  const s=setup('ai');s.aiBattlefield[0]=extra('Sivriss, Nightmare Speaker');s.aiManaPool={B:3};
  const commander=s.aiBattlefield[0],ability=activatableAbilities(commander)[0];
  s.aiBattlefield.push(creature('sacrifice-snake',{typeLine:'Creature — Snake',owner:'ai'}));
  const paid=payNonManaCosts(s,ability,commander,'ai',{0:['sacrifice-snake']});
  expect(paid.state.pendingTappedTriggers).toHaveLength(1);expect(paid.state.stack).toEqual([]);
  const item={instanceId:'ability',controller:'ai',card:{name:'Sivriss ability',isAbility:true,originalCard:commander,ability}};
  let next=applyMutations({...paid.state,stack:[item]},paid.mutations,'ai');
  expect(next.aiGraveyard.some(c=>c.instanceId==='sacrifice-snake')).toBe(true);expect(next.stack.map(i=>i.instanceId)[0]).toBe('ability');
  expect(triggers(next)).toHaveLength(1);expect(next.aiGraveyard[0].undying).toBeUndefined();
  next=resolve(next);expect(next.aiBattlefield[0].undying).toBe(true);expect(next.aiGraveyard[0].undying).toBeUndefined();
 });
 it('automatic mana payment stacks the tap trigger above the fully paid spell',()=>{
  const s=setup('ai');s.aiBattlefield[0]=extra('Marwyn, the Nurturer');
  const plan=[{instanceId:tapCommander(s).instanceId,name:tapCommander(s).name,produces:{G:1}}];
  const item={instanceId:'spell',controller:'ai',card:card('Sol Ring','ai')};
  const next=pushPaidSpellToStack({...s,aiBattlefield:applyManaTapPlan(s.aiBattlefield,plan)},item,{manaTapPlan:plan}).state;
  expect(next.stack[0].instanceId).toBe('spell');expect(triggers(next)).toHaveLength(1);
 });
 it('a human cast with only a recorded mana tap still flushes its trigger above the spell',()=>{
  const s=setup('player');s.playerBattlefield[0]=extra('Marwyn, the Nurturer','player');
  const paid={...s,playerBattlefield:s.playerBattlefield.map((c,i)=>i?c:{...c,tapped:true})};
  const pending=queueTappedTriggers(paid,collectTappedTriggers(s,paid));
  const next=pushPaidSpellToStack(pending,{instanceId:'spell',controller:'player',card:card('Sol Ring','player')}).state;
  expect(next.stack[0].instanceId).toBe('spell');expect(triggers(next)).toHaveLength(1);expect(next.pendingTappedTriggers).toBeUndefined();
 });
 it('spending previously floated mana does not tap or trigger again',()=>{
  const s=setup('ai');s.aiBattlefield[0]=extra('Marwyn, the Nurturer','ai',{tapped:true});
  const plan=[{instanceId:s.aiBattlefield[0].instanceId,preFloated:true}];
  expect(triggers(applyTapPlanSacrifices(s,plan,'ai'))).toHaveLength(0);
 });
 it.each([1,3])('floated mana keeps its original amount %s after Marwyn’s power changes',amount=>{
  const s=setup('ai');s.aiBattlefield[0]=extra('Marwyn, the Nurturer','ai',{power:amount===1?3:1,tapped:true,floatingFrom:{G:amount}});
  s.aiManaPool={G:amount};const payment=solveManaPayment(parseManaCost('{1}'),s.aiManaPool,s.aiBattlefield,0,{battlefield:s.aiBattlefield,staticsMap:computeStatics(s)});
  expect(payment.ok).toBe(true);expect(payManaPool(s.aiManaPool,payment).G).toBe(amount-1);
  expect(triggers(applyTapPlanSacrifices({...s,aiBattlefield:applyManaTapPlan(s.aiBattlefield,payment.tapPlan)},payment.tapPlan,'ai'))).toHaveLength(0);
 });
 it('spending old mana after an untap does not tap Marwyn again or grant another bonus',()=>{
  const s=setup('ai');s.aiBattlefield[0]=extra('Marwyn, the Nurturer','ai',{tapped:false,floatingFrom:{G:1}});s.aiManaPool={G:1};
  const payment=solveManaPayment(parseManaCost('{1}'),s.aiManaPool,s.aiBattlefield,0,{battlefield:s.aiBattlefield,staticsMap:computeStatics(s)});
  const field=applyManaTapPlan(s.aiBattlefield,payment.tapPlan);expect(field[0].tapped).toBe(false);
  expect(triggers(applyTapPlanSacrifices({...s,aiBattlefield:field},payment.tapPlan,'ai'))).toHaveLength(0);
 });
 it('Practice’s manual mana tap creates one trigger',()=>{
  const s=setup('ai');s.aiBattlefield[0]=extra('Marwyn, the Nurturer');
  const next=applyAiAction(s,{type:'TAP_CARD',cardId:s.aiBattlefield[0].instanceId,addMana:'G'}).state;
  expect(triggers(next)).toHaveLength(1);expect(next.aiManaPool.G).toBe(1);
 });
 it('regeneration from a destroy effect taps the commander and triggers',()=>{
  const s=setup('ai',{regenerationShields:1});const next=applyMutations(s,[{type:'MOVE_CARD',cardId:s.aiBattlefield[0].instanceId,to:'graveyard',destroy:true}],'player');
  expect(next.aiBattlefield[0].tapped).toBe(true);expect(triggers(next)).toHaveLength(1);
 });
 it('regeneration during state actions also delivers the tap trigger',()=>{
  const s=setup('ai',{regenerationShields:1,damageMarked:3});const next=runStateBasedActions(s);
  expect(next.aiBattlefield[0].tapped).toBe(true);expect(triggers(next)).toHaveLength(1);
 });
 it('Haunted One’s granted undying returns the creature once with its counter',()=>{
  let s=resolve(tap(setup('ai')));const id=s.aiBattlefield[0].instanceId;
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:id,to:'graveyard'}],'ai');
  expect(s.stack.at(-1).card.keywordReturn.kind).toBe('undying');s=resolve(s);
  expect(s.aiBattlefield.find(c=>c.instanceId===id).counters['+1/+1']).toBe(1);
  expect(s.aiBattlefield.find(c=>c.instanceId===id).undying).toBeUndefined();
 });
 it('Roaming Throne doubles the commander’s granted ability',()=>{
  const s=setup('ai');s.aiBattlefield.push({...creature('throne'),name:'Roaming Throne',typeLine:'Artifact Creature — Golem',chosenType:'Horror',
   rulesText:'If a triggered ability of another creature you control of the chosen type triggers, it triggers an additional time.'});
  expect(triggers(tap(s))).toHaveLength(2);
 });
 it('two independent Background effects grant two independent abilities',()=>{
  const s=setup('ai');s.aiBattlefield.push({...s.aiBattlefield[1],name:'Background copy',instanceId:'background-copy'});
  const next=tap(s);expect(triggers(next)).toHaveLength(2);expect(resolve(resolve(next)).aiBattlefield[0].tempPower).toBe(4);
 });
 it('a commander with no creature type still grants itself the bonus',()=>{
  const s=resolve(tap(setup('ai',{typeLine:'Legendary Creature'})));
  expect(s.aiBattlefield.filter(c=>c.undying).map(c=>c.name)).toEqual(['Zellix, Sanity Flayer']);
 });
 it('changelings share the commander’s type',()=>{
  const s=setup('ai');s.aiBattlefield.push(creature('changeling',{changeling:true}));
  expect(resolve(tap(s)).aiBattlefield.at(-1).undying).toBe(true);
 });
 it('an Aura that removes abilities suppresses the grant until a later Background arrives',()=>{
  const s=setup('ai');s.aiBattlefield.push({instanceId:'lignify',name:'Lignify',typeLine:'Enchantment — Aura',enteredAt:4,
   attachedTo:s.aiBattlefield[0].instanceId,rulesText:'Enchant creature\nEnchanted creature is a Treefolk with base power and toughness 0/4 and loses all abilities.'});
  expect(triggers(tap(s))).toHaveLength(0);
  const later={...s,aiBattlefield:s.aiBattlefield.map((c,i)=>i===1?{...c,enteredAt:5}:c)};
  expect(triggers(tap(later))).toHaveLength(1);
 });
 it('turning the commander into a noncreature prevents a new trigger',()=>{
  const s=setup('ai');s.aiBattlefield.push({instanceId:'song',name:'Song of the Dryads',typeLine:'Enchantment — Aura',enteredAt:4,
   attachedTo:s.aiBattlefield[0].instanceId,rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.'});
  expect(triggers(tap(s))).toHaveLength(0);
 });
 it('phasing after a type change retains the last known types without receiving the bonus',()=>{
  let s=tap(setup('ai'));const id=s.aiBattlefield[0].instanceId;
  s=applyMutations(s,[{type:'BECOME_VANILLA_CREATURE',cardId:id,color:'green',subtype:'Elk',power:3,toughness:3}],'ai');
  s={...s,aiBattlefield:[...s.aiBattlefield,creature('elk',{typeLine:'Creature — Elk'})]};
  s=applyMutations(s,[{type:'PHASE_OUT',cardId:id}],'ai');s=resolve(s);
  expect(s.aiBattlefield.filter(c=>c.undying).map(c=>c.name)).toEqual(['elk']);expect(s.aiPhasedOut[0].undying).toBeUndefined();
 });
 it('a tap-and-sacrifice-self cost keeps the trigger even though its source is gone',()=>{
  const s=setup('ai'),source=s.aiBattlefield[0],ability={id:'tap-sacrifice-fixture',costs:[{kind:'tap'},{kind:'sacrifice',self:true}]};
  const paid=payNonManaCosts(s,ability,source,'ai');let next=applyMutations(paid.state,paid.mutations,'ai');
  expect(triggers(next)).toHaveLength(1);next=resolve(next);expect(next.aiBattlefield.find(c=>c.name==='horror').undying).toBe(true);
 });
 it.each(['crew','tapOther'])('tapping the commander for a %s cost grants its ability',kind=>{
  const s=setup('ai'),source=s.aiBattlefield[3],ability={id:'other-tap-cost',costs:[{kind,amount:1}]};
  const paid=payNonManaCosts(s,ability,source,'ai',{0:[s.aiBattlefield[0].instanceId]});
  expect(triggers(applyMutations(paid.state,paid.mutations,'ai'))).toHaveLength(1);
 });
 it('Practice pays Zellix’s activation before stacking the tap trigger above it',()=>{
  const s=setup('ai');s.aiManaPool={C:1};const source=s.aiBattlefield[0],ability=activatableAbilities(source)[0];
  const next=applyAiAction(s,{type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:ability.id,targetCardId:'player'}).state;
  expect(next.aiManaPool.C).toBe(0);expect(next.stack[0].card.isAbility).toBe(true);expect(triggers(next)).toHaveLength(1);
 });
 it('Practice’s automatic casting payment keeps ordinary mana taps in its trigger delivery',()=>{
  const s=setup('ai');s.aiBattlefield[0]=extra('Marwyn, the Nurturer');s.aiHand=[card('Sol Ring','ai')];
  const next=applyAiAction(s,{type:'CAST_SPELL',cardId:s.aiHand[0].instanceId}).state;
  expect(next.stack[0].card.name).toBe('Sol Ring');expect(triggers(next)).toHaveLength(1);
 });
 it('mana tapped to pay another permanent’s activation waits until that ability is on the stack',()=>{
  const s=setup('ai',{isCommander:false});s.aiBattlefield.push(extra('Marwyn, the Nurturer'));
  const source=s.aiBattlefield[0],ability=activatableAbilities(source)[0];
  const next=applyAiAction(s,{type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:ability.id,targetCardId:'player'}).state;
  expect(next.stack[0].card.originalCard.instanceId).toBe(source.instanceId);
  expect(next.stack.at(-1).card.grantedTap.sourceId).toBe(s.aiBattlefield.at(-1).instanceId);
 });
 it('a human orders a tap trigger with a sacrificed creature’s death trigger after activation',()=>{
  const s=setup('ai');s.seats.ai.kind='human';s.aiBattlefield[0]=extra('Sivriss, Nightmare Speaker');
  s.aiBattlefield.push(card('Solemn Simulacrum','ai'));const source=s.aiBattlefield[0],ability=activatableAbilities(source)[0];
  const next=applyAiAction(s,{type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:ability.id,
   costChoices:{0:[s.aiBattlefield.at(-1).instanceId]}}).state;
  expect(triggers(next)).toHaveLength(1);expect(next.pendingResolutionChoice?.resumeKey).toBe('triggerOrder');
  expect(next.pendingResolutionChoice.payload.targetCardIds).toHaveLength(2);
 });
 it('a human orders the commander’s tap trigger with its simultaneous attack trigger',()=>{
  const s=setup('player');s.seats.player.kind='human';s.currentPhase='declareAttackers';
  // A commander that has copied Sun Titan retains the commander designation.
  s.playerBattlefield[0]=card('Sun Titan','player',{isCommander:true,enteredAt:1,keywords:[],rulesText:card('Sun Titan').rulesText.replace('Vigilance\n','')});
  s.playerGraveyard=[card('Forest','player')];
  let next=declareAttackers(s,'player',[{cardId:s.playerBattlefield[0].instanceId,defender:'ai'}]).state;
  expect(triggers(next)).toHaveLength(1);expect(next.pendingResolutionChoice?.resumeKey).toBe('triggerOrder');
  const id=triggers(next)[0].instanceId;next=answerResolutionChoice(next,[id]);
  expect(next.stack.at(-1).instanceId).toBe(id);
 });
 it('simultaneous taps across seats use APNAP order',()=>{
  const s=setup('ai2');for(const side of ['player','ai','ai3'])s[side+'Battlefield']=setup(side)[side+'Battlefield'].slice(0,2);
  const ids=seats.map(side=>s[side+'Battlefield'][0].instanceId);
  const next=applyMutations(s,ids.map(cardId=>({type:'TAP_UNTAP_CARD',cardId,tapped:true})),'ai2');
  expect(triggers(next).map(i=>i.controller)).toEqual(['ai2','ai3','player','ai']);
 });
});
