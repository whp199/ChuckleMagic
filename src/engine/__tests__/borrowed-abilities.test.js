import {describe,it,expect,vi} from 'vitest';
import {preconCard as card,podState,seats,creature} from './precon-helpers';
import {compileAbilities,manuallyActivatedAbilities,manaCostOf,manaAbilityChoices} from '../abilities';
import {borrowedArtifactSpec,activeBorrowedAbilities} from '../borrowedAbilities';
import {copyableActivatedAbilities} from '../borrowedAbilityResolution';
import {applyMutations,enterBattlefield} from '../mutations';
import {emitEvent} from '../events';
import {resolveScriptedItem} from '../resolution';
import {chooseZoneTriggerTarget,zoneTargetCandidates} from '../zoneTargets';
import {computeStatics} from '../statics';
import {viewFor,fromView,swapAction} from '../mirror';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {generateDummyActions} from '../../services/dummyAi';
import {compileGameStatePrompt} from '../../services/gemini';
import {getManaProduction,solveManaPayment,parseManaCost} from '../../services/rules';
import {activationLifePaymentContext,validateCosts} from '../abilityCosts';
import {stripUntilEndOfTurn} from '../temporary';
import {captureState,loadStateCapture} from '../../services/stateCapture';
import {applyVanillaCreature} from '../vanilla';
import {toScenario,loadScenario} from '../../services/scenario';

vi.mock('../../services/scryfall',async importOriginal=>({
 ...await importOriginal(),fetchCardDetails:async name=>card(name)
}));
const grell='Grell Philosopher';
const artifact=(extra={})=>({instanceId:'ai3_rock',owner:'ai3',name:'Study Rock',typeLine:'Artifact',manaCost:'{3}',cmc:3,enteredAt:2,
 rulesText:'{R}, {T}: Draw a card.\n{T}: Add {C}{C}.\nFlying\nWhen this artifact enters, draw a card.',...extra});
const horror=(id='ai2_horror',extra={})=>creature(id,{name:'Horror fixture',owner:'ai2',typeLine:'Creature — Horror',enteredAt:3,...extra});
const setup=(side='ai2',donor=artifact())=>{
 let s={...podState(),entryOrdinal:10,activePlayer:side,priorityPlayer:side};
 s[side+'Battlefield']=[horror(side+'_horror',{owner:side})];
 s[side+'Library']=[card('Island',side),card('Forest',side)];
 s[donor.owner+'Battlefield']=[...s[donor.owner+'Battlefield'],donor];
 return enterBattlefield(s,card(grell,side),side);
};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{});expect(r.handled).toBe(true);return r.state;};
const grants=(s,side='ai2')=>activeBorrowedAbilities(s[side+'Battlefield'][0],computeStatics(s));
const granted=(side='ai2',donor=artifact())=>resolve(setup(side,donor));
const activate=(s,side='ai2',index=0,extra={})=>{
 const v=viewFor({...s,activePlayer:side,priorityPlayer:side},side),source=v.aiBattlefield[0],ability=activeBorrowedAbilities(source,computeStatics(v))[index];
 const action={type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:ability.id,...swapAction(extra,side,'ai')};
 expect(validateAiAction(v,action).ok).toBe(true);
 return fromView(applyAiAction(v,action).state,side);
};
const aura=(host,enteredAt=100)=>({instanceId:'player_aura',owner:'player',name:'Lignify fixture',typeLine:'Enchantment — Aura',enteredAt,
 attachedTo:host,rulesText:'Enchant creature\nEnchanted creature is a Treefolk with base power and toughness 0/4 and loses all abilities.'});

describe('Grell Philosopher grants',()=>{
 it('compiles its whole effect and announces an opposing artifact before priority',()=>{
  const s=setup(),a=compileAbilities(card(grell))[0];
  expect(a.effects.map(e=>e.kind)).toEqual(['borrowArtifactAbilities']);
  expect(s.stack).toHaveLength(1);expect(s.stack[0]).toMatchObject({controller:'ai2',targetCardId:'ai3_rock',targetEnteredAt:2,zoneTargetAnnounced:true});
  expect(s.ai2Battlefield[0].tempActivatedAbilities).toBeUndefined();
 });
 it.each(seats)('%s gains both activated abilities, excluding the donor’s other abilities',side=>{
  const donor=artifact({owner:side==='ai3'?'ai':'ai3'});const s=granted(side,donor);
  expect(s[side+'Battlefield']).toHaveLength(2);
  for(const host of s[side+'Battlefield'])expect(activeBorrowedAbilities(host).map(a=>a.kind)).toEqual(['activated','mana']);
  expect(grants(s,side)[0].borrowedGrant.controller).toBe(side);
  expect(s[donor.owner+'Battlefield'][0].tempActivatedAbilities).toBeUndefined();
 });
 it('triggers only on its own entry and its controller’s upkeep',()=>{
  let s=granted();s=emitEvent(s,{type:'upkeep',controller:'ai3'}).state;expect(s.stack).toHaveLength(0);
  s=emitEvent(s,{type:'upkeep',controller:'ai2'}).state;expect(s.stack).toHaveLength(1);
  s=resolve(s);expect(grants(s)).toHaveLength(4);
  s=enterBattlefield(s,card('Aboleth Spawn','player'),'player');expect(s.stack).toHaveLength(0);
 });
 it('lets a human select from all opponents and no friendly or phased artifacts',()=>{
  let s=setup();s={...s,stack:[],seats:{...s.seats,ai2:{kind:'human'}},playerBattlefield:[artifact({owner:'player',instanceId:'player_rock'})],
   aiBattlefield:[artifact({owner:'ai',instanceId:'ai_phased',phasedOut:true})],ai2Battlefield:[...s.ai2Battlefield,artifact({owner:'ai2',instanceId:'ai2_rock'})]};
  s=emitEvent(s,{type:'upkeep',controller:'ai2'}).state;
  expect(s.pendingZoneTarget.controller).toBe('ai2');
  const a=s.stack[0].card.ability,spec=borrowedArtifactSpec(a,s.ai2Battlefield[1]);
  expect(zoneTargetCandidates(s,spec,'ai2').map(c=>c.instanceId).sort()).toEqual(['ai3_rock','player_rock']);
  s=chooseZoneTriggerTarget(s,'player_rock');expect(s.stack[0].targetCardId).toBe('player_rock');expect(grants(resolve(s))).toHaveLength(2);
 });
 it.each(['gone','blinked','hexproof','phased','type changed','control changed','countered'])('does not grant when the announced target is %s',kind=>{
  let s=setup();
  if(kind==='gone'||kind==='blinked')s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai3_rock',to:'hand'}],'ai2');
  if(kind==='blinked')s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai3_rock',to:'battlefield',controller:'ai3'}],'ai3');
  if(kind==='hexproof')s={...s,ai3Battlefield:[{...s.ai3Battlefield[0],hexproof:true}]};
  if(kind==='phased')s={...s,ai3Battlefield:[{...s.ai3Battlefield[0],phasedOut:true}]};
  if(kind==='type changed')s={...s,ai3Battlefield:[{...s.ai3Battlefield[0],typeLine:'Enchantment'}]};
  if(kind==='control changed')s={...s,ai2Battlefield:[...s.ai2Battlefield,s.ai3Battlefield[0]],ai3Battlefield:[]};
  if(kind==='countered')s={...s,stack:s.stack.map(i=>({...i,countered:true}))};
  expect(grants(resolve(s))).toHaveLength(0);
 });
 it('uses recipients, creature types and donor abilities as they stand on resolution',()=>{
  let s=setup();s={...s,ai2Battlefield:[...s.ai2Battlefield,horror('ai2_new'),horror('ai2_phased',{phasedOut:true}),
    horror('ai2_not',{typeLine:'Creature — Bear'}),horror('ai2_shroud',{shroud:true})],
    ai3Battlefield:[{...s.ai3Battlefield[0],rulesText:'{T}: Add {G}.'}]};
  s=resolve(s);expect(grants(s).map(a=>a.raw)).toEqual(['{T}: Add {G}.']);
  expect(s.ai2Battlefield.filter(c=>c.tempActivatedAbilities).map(c=>c.instanceId)).toEqual(['ai2_horror','ai2_Grell Philosopher','ai2_new','ai2_shroud']);
  s=enterBattlefield(s,horror('ai2_later'),'ai2');expect(s.ai2Battlefield.at(-1).tempActivatedAbilities).toBeUndefined();
 });
 it('keeps a resolved grant after the donor or Grell leaves and after its recipient loses the Horror type',()=>{
  let s=granted();s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai3_rock',to:'graveyard'},{type:'MOVE_CARD',cardId:'ai2_Grell Philosopher',to:'graveyard'}],'ai2');
  s={...s,ai2Battlefield:[{...s.ai2Battlefield[0],typeLine:'Creature — Bear'}]};expect(grants(s)).toHaveLength(2);
 });
 it('keeps an announced grant after Grell leaves before resolution',()=>{
  const s=resolve(applyMutations(setup(),[{type:'MOVE_CARD',cardId:'ai2_Grell Philosopher',to:'graveyard'}],'ai2'));
  expect(grants(s)).toHaveLength(2);
 });
 it('removes a grant on departure, reentry and end-of-turn cleanup',()=>{
  let s=granted();const host=s.ai2Battlefield[0];expect(activeBorrowedAbilities(stripUntilEndOfTurn(host))).toEqual([]);
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:host.instanceId,to:'graveyard'}],'ai2');expect(s.ai2Graveyard[0].tempActivatedAbilities).toBeUndefined();
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:host.instanceId,to:'battlefield',controller:'ai2'}],'ai2');expect(s.ai2Battlefield.at(-1).tempActivatedAbilities).toBeUndefined();
 });
 it('copies no removed abilities and can still target an artifact with no activated abilities',()=>{
  let s=setup('ai2',artifact({rulesText:'Flying'}));expect(grants(resolve(s))).toHaveLength(0);
  s=setup('ai2',artifact({typeLine:'Artifact Creature — Golem',power:3,toughness:3}));
  s.playerBattlefield=[aura('ai3_rock')];expect(grants(resolve(s))).toHaveLength(0);
 });
 it('applies ability-loss timestamps to old grants and lets a later grant survive',()=>{
  let s=granted();const source=s.ai2Battlefield[0];s={...s,playerBattlefield:[aura(source.instanceId)]};
  expect(grants(s)).toHaveLength(0);expect(manuallyActivatedAbilities(source,'battlefield',computeStatics(s))).toEqual([]);
  expect(validateCosts(activeBorrowedAbilities(source)[0],source,s,'ai2').ok).toBe(false);
  // A type grant can make the now-Treefolk a Horror again while its abilities remain removed.
  const loss=computeStatics(s).get(source.instanceId);expect(loss.losesAbilities).toBe(true);
  s=applyMutations(s,[{type:'GRANT_TEMP',cardIds:[source.instanceId],activatedAbilities:[{ability:compileAbilities(artifact())[0],donorName:'Study Rock',controller:'ai2'}]}],'ai2');
  expect(grants(s)).toHaveLength(1);expect(validateCosts(grants(s)[0],s.ai2Battlefield[0],s,'ai2').ok).toBe(true);
  s={...s,playerBattlefield:[]};expect(grants(s)).toHaveLength(3);
 });
 it('permanent ability removal erases prior grants while later grants remain possible',()=>{
  const s=granted(),host=applyVanillaCreature(s.ai2Battlefield[0],{color:'green',subtype:'Elk',power:3,toughness:3});
  expect(activeBorrowedAbilities(host)).toEqual([]);
 });
 it('can copy abilities that the donor itself borrowed without retaining the previous grant’s payment permission',()=>{
  let s=granted();const host={...s.ai2Battlefield[0],typeLine:'Artifact Creature — Horror'};
  const copies=copyableActivatedAbilities(host,computeStatics({...s,ai2Battlefield:[host]}));
  expect(copies).toHaveLength(2);expect(copies.every(a=>!a.borrowedGrant)).toBe(true);
 });
});

describe('borrowed activation and mana',()=>{
 it.each(seats)('%s pays a red tap cost with blue, then draws on resolution',side=>{
  let s=granted(side,artifact({owner:side==='ai3'?'ai':'ai3'}));s[side+'ManaPool']={U:2};
  s=activate(s,side);expect(s[side+'Battlefield'][0].tapped).toBe(true);expect(s[side+'ManaPool'].U).toBe(1);expect(s[side+'ManaPool'].R||0).toBe(0);
  expect(s[side+'Hand']).toHaveLength(0);s=resolve(s);expect(s[side+'Hand']).toHaveLength(1);
 });
 it('resolves borrowed mana immediately and reserves a summoning-sick Horror’s tap ability',()=>{
  let s=granted();s=activate(s,'ai2',1);expect(s.stack).toHaveLength(0);expect(s.ai2ManaPool.C).toBe(2);expect(s.ai2Battlefield[0].tapped).toBe(true);
  const grellCard=s.ai2Battlefield[1],a=activeBorrowedAbilities(grellCard)[1];expect(validateCosts(a,grellCard,s,'ai2').ok).toBe(false);
 });
 it('offers borrowed tap mana to the common mana solver',()=>{
  const s=granted(),source=s.ai2Battlefield[0];
  expect(getManaProduction(source,{staticsMap:computeStatics(s)}).options[0].bundle.C).toBe(2);
  const payment=solveManaPayment(parseManaCost('{2}'),{},[source],0,{staticsMap:computeStatics(s)});expect(payment.ok).toBe(true);expect(payment.tapPlan[0].instanceId).toBe(source.instanceId);
 });
 it('pays sacrifice-self costs with the receiving Horror, leaving the donor intact',()=>{
  let s=granted('ai2',artifact({name:'Universal Solvent',rulesText:'{7}, {T}, Sacrifice Universal Solvent: Destroy target permanent.'}));
  s.ai2ManaPool={C:7};s=activate(s,'ai2',0,{targetCardId:'ai3_rock'});
  expect(s.ai2Graveyard[0].name).toBe('Horror fixture');expect(s.ai3Battlefield).toHaveLength(1);
  s=resolve(s);expect(s.ai3Battlefield).toHaveLength(0);expect(s.ai3Graveyard[0].name).toBe('Universal Solvent');
 });
 it('does not transfer the blue spending permission when a recipient changes controller',()=>{
  let s=granted();const host=s.ai2Battlefield[0];s={...s,ai2Battlefield:s.ai2Battlefield.slice(1),aiBattlefield:[host],aiManaPool:{U:1}};
  const ability=grants(s,'ai')[0];expect(activationLifePaymentContext(s,'ai',ability).blueAsAnyColor).toBeUndefined();
  expect(solveManaPayment(manaCostOf(ability),s.aiManaPool,[],0,activationLifePaymentContext(s,'ai',ability)).ok).toBe(false);
 });
 it('offers the borrowed red ability to Practice with only blue mana',()=>{
  const s=granted('ai');s.aiManaPool={U:1};s.aiBattlefield=s.aiBattlefield.slice(0,1);
  const a=generateDummyActions(s).actions.find(a=>a.type==='ACTIVATE_ABILITY');expect(a).toBeTruthy();expect(validateAiAction(s,a).ok).toBe(true);
 });
 it.each(['{W}{B}{R}{G}','{5}{R}{R}','{R/G}{B/P}','{X}{R}'])('spends real blue for %s without fabricating colored surplus',cost=>{
  const solution=solveManaPayment(parseManaCost(cost),{U:12},[],2,{blueAsAnyColor:true,life:40});
  expect(solution.ok).toBe(true);expect(Object.values(solution.leftover).reduce((a,b)=>a+b,0)).toBe(0);
  for(const color of ['W','B','R','G','C'])expect(solution.poolSpend[color]||0).toBe(0);
  expect(solution.lifePaid).toBe(0);
 });
 it('never spends blue as colorless or spends another color through the blue permission',()=>{
  expect(solveManaPayment(parseManaCost('{C}'),{U:5},[],0,{blueAsAnyColor:true}).ok).toBe(false);
  expect(solveManaPayment(parseManaCost('{R}'),{G:5},[],0,{blueAsAnyColor:true}).ok).toBe(false);
  expect(solveManaPayment(parseManaCost('{R}'),{U:5},[],0,{}).ok).toBe(false);
 });
 it('prefers an available printed color and preserves excess production in its actual color',()=>{
  expect(solveManaPayment(parseManaCost('{R}'),{U:1,R:1},[],0,{blueAsAnyColor:true}).poolSpend.R).toBe(1);
  const source=artifact({rulesText:'{T}: Add {U}{U}{U}.'});
  const payment=solveManaPayment(parseManaCost('{R}'),{},[source],0,{blueAsAnyColor:true});expect(payment.ok).toBe(true);
  expect(payment.leftover).toMatchObject({U:2,R:0});expect(payment.tapPlan[0].produces).toMatchObject({U:3,R:0});
 });
 it('preserves grants, permission controllers and a paid activation through exact capture and seat views',()=>{
  let s=granted();s.ai2ManaPool={U:1};
  for(const side of seats)expect(fromView(viewFor(s,side),side)).toEqual(s);
  const capture=captureState(s);const loaded=loadStateCapture(capture);
  s=activate(loaded.state);const paid=captureState(s);s=loadStateCapture(paid).state;
  expect(resolve(s).ai2Hand).toHaveLength(1);
 });
 it('lists the grant’s blue payment permission in the model prompt',()=>{
  const s=granted('ai');s.aiManaPool={U:1};
  expect(compileGameStatePrompt(s)).toContain('blue mana as mana of any color');
 });
 it('preserves granted abilities in named scenarios',async()=>{
  const s=granted('ai2',card('Sol Ring','ai3'));s.ai2Battlefield[0]={...card('Aboleth Spawn','ai2'),tempActivatedAbilities:s.ai2Battlefield[0].tempActivatedAbilities};
  const spec=toScenario(s,{name:'borrowed',mode:'named'});
  const restored=await loadScenario(spec);expect(grants(restored.state)).toHaveLength(1);
 });
});


describe('borrowed ability variants and payment accounting',()=>{
 it('can activate equip on a non-Equipment, but cannot attach that creature',()=>{
  let s=granted('ai2',artifact({rulesText:'Equip {2}'}));s.ai2ManaPool={C:2};
  s=activate(s,'ai2',0,{targetCardId:s.ai2Battlefield[1].instanceId});expect(s.stack).toHaveLength(1);
  s=resolve(s);expect(s.ai2Battlefield[0].attachedTo).toBeUndefined();expect(s.ai2ManaPool.C).toBe(0);
 });
 it('can pay a borrowed crew cost with a summoning-sick creature',()=>{
  let s=granted('ai2',artifact({typeLine:'Artifact — Vehicle',power:4,toughness:4,rulesText:'Crew 1'}));
  s=activate(s,'ai2',0,{costChoices:{0:[s.ai2Battlefield[1].instanceId]}});expect(s.ai2Battlefield[1].tapped).toBe(true);
  s=resolve(s);expect(s.ai2Battlefield[0].typeLine).toContain('Artifact Creature');
 });
 it('untaps the receiving Horror through a borrowed self reference',()=>{
  let s=granted('ai2',artifact({rulesText:'{3}: Untap this artifact.'}));s.ai2Battlefield[0].tapped=true;s.ai2ManaPool={C:3};
  s=resolve(activate(s));expect(s.ai2Battlefield[0].tapped).toBe(false);expect(s.ai3Battlefield[0].tapped).not.toBe(true);
 });
 it.each(seats)('%s can activate a borrowed loyalty ability on a creature once per turn',side=>{
  const donor=artifact({owner:side==='ai3'?'ai':'ai3',typeLine:'Artifact Planeswalker — Fixture',loyalty:3,counters:{loyalty:3},rulesText:'+1: Draw a card.'});
  let s=granted(side,donor);s=activate(s,side);expect(s[side+'Battlefield'][0].counters.loyalty).toBe(1);s=resolve(s);expect(s[side+'Hand']).toHaveLength(1);
  const view=viewFor(s,side),source=view.aiBattlefield[0];expect(validateAiAction(view,{type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:activeBorrowedAbilities(source)[0].id}).ok).toBe(false);
 });
 it('keeps multiple instances of an activation and their once-per-turn limits distinct',()=>{
  let s=granted('ai2',artifact({rulesText:'{0}: Draw a card. Activate only once each turn.'}));
  s=resolve(emitEvent(s,{type:'upkeep',controller:'ai2'}).state);expect(new Set(grants(s).map(a=>a.id)).size).toBe(2);
  s=resolve(activate(s));s=resolve(activate(s,'ai2',1));expect(s.ai2Hand).toHaveLength(2);
 });
 it('rejects a stale grant after cleanup or a blink even when handed the old card object',()=>{
  let s=granted();const old=s.ai2Battlefield[0],ability=grants(s)[0];
  s={...s,ai2Battlefield:s.ai2Battlefield.map(stripUntilEndOfTurn)};expect(validateCosts(ability,old,s,'ai2').ok).toBe(false);
  s=granted();s=applyMutations(s,[{type:'MOVE_CARD',cardId:old.instanceId,to:'hand'},{type:'MOVE_CARD',cardId:old.instanceId,to:'battlefield',controller:'ai2'}],'ai2');
  expect(validateCosts(ability,old,s,'ai2').ok).toBe(false);
 });
 it('honors mana multipliers for a manually activated borrowed mana ability',()=>{
  let s=granted();s.ai2Battlefield.push({instanceId:'ai2_multiplier',name:'Multiplier fixture',typeLine:'Enchantment',rulesText:'If you tap a permanent for mana, it produces twice as much of that mana instead.'});
  s=activate(s,'ai2',1);expect(s.ai2ManaPool.C).toBe(4);
 });
 it('can pay a colored cost with blue for a mana ability whose cost the automatic tapper cannot pay',()=>{
  let s=granted('ai2',artifact({rulesText:'{R}, {T}: Add {G}{G}.'}));s.ai2ManaPool={U:1};
  s=activate(s);expect(s.stack).toHaveLength(0);expect(s.ai2ManaPool).toMatchObject({U:0,G:2});
 });
 it('preserves spending restrictions on mana from a borrowed ability',()=>{
  let s=granted('ai2',artifact({rulesText:'{T}: Add {G}{G}. Spend this mana only to cast creature spells.'}));
  s=activate(s);expect(s.ai2ManaPool.G).toBe(2);expect(s.ai2ManaPool.lots).toHaveLength(1);
  const ctx={spell:card('Return to Nature','ai2')};expect(solveManaPayment(parseManaCost('{1}{G}'),s.ai2ManaPool,[],0,ctx).ok).toBe(false);
 });
 it('uses the receiving controller’s commander colors for a borrowed Command Tower ability',()=>{
  let s=granted('ai2',card('Command Tower','ai3',{typeLine:'Artifact Land'}));s.ai2CommandZone={commander:card('Zellix, Sanity Flayer','ai2'),inZone:true,taxCount:0};
  s=activate(s);expect(s.ai2ManaPool.U).toBe(1);expect(s.ai2ManaPool.B||0).toBe(0);
 });
 it('includes intrinsic basic-land mana when the donor is an artifact land with a basic land type',()=>{
  const s=granted('ai2',artifact({rulesText:'',typeLine:'Artifact Land — Forest'}));expect(grants(s)).toHaveLength(1);expect(grants(s)[0].effects[0].produces).toBe('{G}');
 });
 it('spends restricted blue lots only for an eligible activation and accounts for remaining mana',()=>{
  const pool={U:3,lots:[{id:'restricted',mana:{U:2},restriction:{dragonSpellsOrAbilities:true}}]};
  const cost=parseManaCost('{R}{R}');
  expect(solveManaPayment(cost,pool,[],0,{blueAsAnyColor:true,abilitySource:horror()}).ok).toBe(false);
  const dragon=horror('dragon',{typeLine:'Creature — Dragon Horror'});
  const payment=solveManaPayment(cost,pool,[],0,{blueAsAnyColor:true,abilitySource:dragon,battlefield:[dragon]});
  expect(payment.ok).toBe(true);expect(payment.poolSpend.U).toBe(2);expect(payment.lotSpend.restricted.U).toBe(2);expect(payment.leftover.U).toBe(0);
 });
 it('can sequence a Signet payment while reserving blue for the borrowed colored cost',()=>{
  const signet=artifact({rulesText:'{1}, {T}: Add {B}{R}.'});
  const payment=solveManaPayment(parseManaCost('{W}{B}'),{U:2},[signet],0,{blueAsAnyColor:true});
  expect(payment.ok).toBe(true);expect(payment.poolSpend.U).toBe(2);expect(payment.leftover.R).toBe(1);
 });
 it('still offers Phyrexian life payment when blue is insufficient',()=>{
  const payment=solveManaPayment(parseManaCost('{R}{B/P}'),{U:1},[],0,{blueAsAnyColor:true,life:40});
  expect(payment.ok).toBe(true);expect(payment.poolSpend.U).toBe(1);expect(payment.lifePaid).toBe(2);
 });
});


describe('borrowed grant capture validation',()=>{
 it.each(['missing ability','invalid controller','invalid timestamp','non-array'])('rejects a %s grant before loading it',kind=>{
  const s=granted(),host=s.ai2Battlefield[0];
  if(kind==='missing ability')delete host.tempActivatedAbilities[0].ability;
  if(kind==='invalid controller')host.tempActivatedAbilities[0].controller='outside';
  if(kind==='invalid timestamp')host.tempActivatedAbilities[0].timestamp=-1;
  if(kind==='non-array')host.tempActivatedAbilities={};
  expect(()=>captureState(s)).toThrow(/activated-ability grants|must be an array/);
 });
});

describe('borrowed mana edge cases',()=>{
 it('a borrowed Command Tower makes no mana with a colorless commander',()=>{
  let s=granted('ai2',card('Command Tower','ai3',{typeLine:'Artifact Land'}));
  s.ai2CommandZone={commander:{...card('Zellix, Sanity Flayer','ai2'),colorIdentity:[]},inZone:true,taxCount:0};
  s=activate(s);expect(Object.values(s.ai2ManaPool).reduce((n,v)=>n+(typeof v==='number'?v:0),0)).toBe(0);
  expect(s.ai2Battlefield[0].tapped).toBe(true);expect(s.stack).toHaveLength(0);
 });
 it('does not let a Horror spend blue on its own printed red activation',()=>{
  let s=granted();s.ai2Battlefield[0]={...s.ai2Battlefield[0],rulesText:'{R}: Draw a card.'};s.ai2ManaPool={U:1};
  const v=viewFor(s,'ai2'),source=v.aiBattlefield[0],ability=manuallyActivatedAbilities(source)[0];
  const next=applyAiAction(v,{type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:ability.id}).state;
  expect(next.aiManaPool.U).toBe(1);expect(next.stack).toHaveLength(0);
 });
});

it('keeps a spending restriction on every offered any-color mana choice',()=>{
 const a=compileAbilities(artifact({rulesText:'Sacrifice this artifact: Add one mana of any color. Spend this mana only to cast creature spells.'}))[0];
 const choices=manaAbilityChoices(a);expect(choices).toHaveLength(5);
 expect(choices.every(choice=>choice.restriction?.types?.includes('creature'))).toBe(true);
});
