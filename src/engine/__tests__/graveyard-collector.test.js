import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats,creature} from './precon-helpers';
import {applyMutations,completeAsEntersChoice,beginPhaseTriggers,applyCloneOnto} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {resolveCombatDamageStep} from '../combatDamage';
import {runStateBasedActions} from '../sba';
import {effectiveTypeLine} from '../replacements';
import {computeStatics} from '../statics';
import {suspendFromHand} from '../suspendAction';
import {answerResolutionChoice} from '../resolutionChoices';
import {progressPhase} from '../../services/gameEngine';
import {compileAbilities,decisionServedTrigger} from '../abilities';
import {isEliminated} from '../seats';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {captureState,loadStateCapture} from '../../services/stateCapture';
import {compileGameStatePrompt} from '../../services/gemini';
import {deathDestination} from '../deathDestination';

const lorcan='Lorcan, Warlock Collector';
const setup=(side='ai2')=>{const s=podState();s.activePlayer=side;s.priorityPlayer=side;s[side+'Battlefield']=[card(lorcan,side)];return s;};
const victim=(owner='ai3',extra={})=>creature('victim',{owner,manaCost:'{3}{G}',cmc:4,...extra});
const collect=(s,owner='ai3')=>{s={...s,[owner+'Library']:[victim(owner)]};return applyMutations(s,[{type:'MILL',controller:owner,amount:1}],owner);};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const collected=s=>s.stack.filter(i=>i.card.graveyardCollection);

describe('Lorcan collects opposing graveyard arrivals',()=>{
 it('compiles the whole collector clause as one served triggered ability',()=>{
  const ability=compileAbilities(card(lorcan)).find(a=>a.graveyardCollector);
  expect(ability).toBeTruthy();expect(decisionServedTrigger(ability)).toBe(true);
 });
 it.each(seats)('%s pays life, returns the card under its control, and grants Warlock until it leaves',side=>{
  const owner=seats.find(x=>x!==side);let s=collect(setup(side),owner);
  expect(collected(s)).toHaveLength(1);expect(s[side+'Life']).toBe(40);s=resolve(s);
  expect(s[side+'Life']).toBe(36);expect(s[owner+'Graveyard']).toEqual([]);
  const c=s[side+'Battlefield'].find(c=>c.instanceId==='victim');expect(c.owner).toBe(owner);expect(c.summoningSickness).toBe(true);
  expect(effectiveTypeLine(c,computeStatics(s))).toContain('Warlock');
  s={...s,currentPhase:'cleanup'};s=progressPhase(s);expect(s[side+'Battlefield'].find(c=>c.instanceId==='victim').permanentAddedTypes).toEqual(['Warlock']);
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:'victim',to:'hand'}],side);
  expect(s[owner+'Hand'][0].permanentAddedTypes).toBeUndefined();
 });
 it.each(['mill','discard','countered creature','damage','wipe','zero toughness','combat'])('observes %s once',kind=>{
  let s=setup();
  if(kind==='mill')s=collect(s);
  if(kind==='discard'){s.ai3Hand=[victim()];s=applyMutations(s,[{type:'DISCARD',controller:'ai3',amount:1}],'ai3');}
  if(kind==='countered creature'){s.stack=[{instanceId:'spell',controller:'ai3',card:victim(),countered:true}];s=resolve(s);}
  if(['damage','wipe','zero toughness'].includes(kind)){
   s.ai3Battlefield=[victim('ai3',kind==='zero toughness'?{toughness:'0'}:{})];
   s=kind==='zero toughness'?runStateBasedActions(s):applyMutations(s,[kind==='damage'?{type:'DAMAGE_CREATURE',cardId:'victim',amount:3}:
    {type:'DESTROY_ALL',filter:{side:'ai3',types:['creature']}}],'ai2');
  }
  if(kind==='combat'){
   s.currentPhase='declareBlockers';s.ai2Battlefield.push(creature('attacker',{owner:'ai2',attacking:true,attackingPlayer:'ai3',blockedBy:['victim']}));
   s.ai3Battlefield=[victim('ai3',{blocking:'attacker'})];s=resolveCombatDamageStep(s);
  }
  expect(collected(s)).toHaveLength(1);
 });
 it('counts cards by their graveyard owner, excluding its own cards, tokens and noncreatures',()=>{
  let s=setup();s.ai3Battlefield=[victim('ai2'),victim('ai3',{instanceId:'token',isToken:true})];s.ai2Battlefield.push(victim('ai3',{instanceId:'stolen'}));
  s=applyMutations(s,[{type:'DESTROY_ALL',filter:{cardIds:['victim','token','stolen']}}],'ai');
  expect(collected(s)).toHaveLength(1);expect(collected(s)[0].card.graveyardCollection.cardId).toBe('stolen');
  s.ai3Hand=[card('Explore','ai3')];s=applyMutations(s,[{type:'DISCARD',controller:'ai3',amount:1}],'ai3');expect(collected(s)).toHaveLength(1);
 });
 it.each(['animation','temporary copy','permanent copy','vanilla'])('ignores a noncreature printed card that died as a creature through %s',kind=>{
  const original={name:'Test artifact',typeLine:'Artifact',manaCost:'{2}',cmc:2};let changed=victim('ai3',{name:original.name});
  if(kind==='animation')changed={...changed,originalTypeLine:'Artifact'};
  if(kind==='temporary copy')changed={...changed,temporaryCopy:true,originalTypeLine:'Artifact',originalName:original.name};
  if(kind==='permanent copy')changed={...changed,copyOriginal:original};
  if(kind==='vanilla')changed={...changed,vanillaOf:{typeLine:'Artifact',name:original.name}};
  let s=setup();s.ai3Battlefield=[changed];s=applyMutations(s,[{type:'MOVE_CARD',cardId:'victim',to:'graveyard'}],'ai3');
  expect(collected(s)).toHaveLength(0);
 });
 it('does not observe when Lorcan leaves in the same event, but its already-triggered ability survives departure',()=>{
  let s=setup();s.ai3Battlefield=[victim()];s=applyMutations(s,[{type:'DESTROY_ALL',filter:{types:['creature']}}],'ai');expect(collected(s)).toHaveLength(0);
  s=collect(setup());s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_'+lorcan,to:'hand'}],'ai2');s=resolve(s);
  expect(s.ai2Life).toBe(36);expect(s.ai2Battlefield[0].instanceId).toBe('victim');
 });
 it.each(['insufficient life','life locked','phased','abilities lost'])('does not collect through %s',kind=>{
  let s=setup();
  if(kind==='insufficient life')s.ai2Life=3;if(kind==='life locked')s.playerProtection={ai2:{lifeLocked:true}};
  if(kind==='phased')s.ai2Battlefield[0].phasedOut=true;
  if(kind==='abilities lost')s.ai2Battlefield[0].controlEffects=[{id:'lock',controller:'ai2',lockAbilitiesAndCombat:true}];
  s=collect(s);if(s.stack.length)s=resolve(s);
  expect(s.ai2Battlefield.some(c=>c.instanceId==='victim')).toBe(false);expect(s.ai2Life).toBe(kind==='insufficient life'?3:40);
 });
 it('a human may pay exactly their life total, or decline without moving the card',()=>{
  let s=setup('player');s.seats.player.kind='human';s.playerLife=4;s=resolve(collect(s));
  const no=answerResolutionChoice(s,1);expect(no.playerLife).toBe(4);expect(no.ai3Graveyard).toHaveLength(1);
  const yes=answerResolutionChoice(s,0);expect(yes.playerLife).toBe(0);expect(isEliminated(yes,'player')||yes.gameOver).toBeTruthy();
 });
 it('a stale graveyard visit cannot return a card that left and came back',()=>{
  let s=collect(setup());const old=s.stack[0];s=applyMutations(s,[{type:'MOVE_CARD',cardId:'victim',to:'hand'},{type:'MOVE_CARD',cardId:'victim',to:'graveyard'}],'ai3');
  s={...s,stack:[old]};s=resolve(s);expect(s.ai2Life).toBe(40);expect(s.ai3Graveyard).toHaveLength(1);
 });
 it('restores the optional payment and refuses malformed capture continuations',()=>{
  let s=setup('player');s.seats.player.kind='human';s=resolve(collect(s));expect(canRestorePendingRequests(s)).toBe(true);
  s=loadStateCapture(captureState(s)).state;expect(answerResolutionChoice(s,0).playerLife).toBe(36);
  for(const change of [{who:'ai'},{controller:'ai'},{audience:'ai'},{labels:[]},{answers:[{answer:0}]}]){
   expect(canRestorePendingRequests({...s,pendingResolutionChoice:{...s.pendingResolutionChoice,...change}})).toBe(false);
  }
  expect(canRestorePendingRequests({...s,stack:[]})).toBe(false);
 });
 it('a zero-mana creature can be collected for zero life while life totals are locked',()=>{
  let s=setup();s.playerProtection={ai2:{lifeLocked:true}};s.ai3Hand=[victim('ai3',{manaCost:'{X}',cmc:0})];
  s=resolve(applyMutations(s,[{type:'DISCARD',controller:'ai3',amount:1}],'ai3'));
  expect(s.ai2Life).toBe(40);expect(s.ai2Battlefield.some(c=>c.instanceId==='victim')).toBe(true);
 });
 it('collects a creature that was a noncreature permanent on the battlefield',()=>{
  let s=setup();s.ai3Battlefield=[victim('ai3',{typeLine:'Artifact',originalTypeLine:'Creature — Bear'})];
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:'victim',to:'graveyard'}],'ai3');expect(collected(s)).toHaveLength(1);
 });
 it('uses the old controller after Lorcan changes control with a trigger pending',()=>{
  let s=collect(setup());s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'ai2_'+lorcan,controller:'ai3'}],'ai3');s=resolve(s);
  expect(s.ai2Life).toBe(36);expect(s.ai2Battlefield[0].instanceId).toBe('victim');expect(s.ai3Life).toBe(40);
 });
 it('doubles the collector trigger through Roaming Throne but never returns or pays twice',()=>{
  let s=setup();s.ai2Battlefield.push(creature('throne',{chosenType:'Devil',rulesText:'If a triggered ability of another creature you control of the chosen type triggers, it triggers an additional time.'}));
  s=collect(s);expect(collected(s)).toHaveLength(2);s=resolve(s);s=resolve(s);expect(s.ai2Life).toBe(36);
  expect(s.ai2Battlefield.filter(c=>c.instanceId==='victim')).toHaveLength(1);
 });
 it.each(['alive','dies too','phased','abilities lost','mill'])('uses the post-event Teysa for a from-anywhere trigger: %s',kind=>{
  let s=setup();s.ai2Battlefield.push(creature('teysa',{owner:'ai2',rulesText:'If a creature dying causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time.',
   ...(kind==='phased'?{phasedOut:true}:kind==='abilities lost'?{controlEffects:[{id:'lock',controller:'ai2',lockAbilitiesAndCombat:true}]}:{})}));
  if(kind==='mill')s=collect(s);
  else {s.ai3Battlefield=[victim()];s=applyMutations(s,[{type:'DESTROY_ALL',filter:{cardIds:kind==='dies too'?['victim','teysa']:['victim']}}],'ai');}
  expect(collected(s)).toHaveLength(kind==='alive'?2:1);
 });
 it('a human may still pay for a card that has already left the graveyard',()=>{
  let s=setup('player');s.seats.player.kind='human';s=collect(s);
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:'victim',to:'hand'}],'ai3');s=resolve(s);
  expect(s.pendingResolutionChoice.choiceNote).toContain('has left the graveyard');
  s=answerResolutionChoice(s,0);expect(s.playerLife).toBe(36);expect(s.ai3Hand).toHaveLength(1);expect(s.playerBattlefield).toHaveLength(1);
 });
 it('survives capture during a returned Revoker’s naming choice without paying life twice',()=>{
  let s=setup('player');s.seats.player.kind='human';s.ai3Hand=[card('Phyrexian Revoker','ai3')];s.aiBattlefield=[card('Sol Ring','ai')];
  s=resolve(applyMutations(s,[{type:'DISCARD',controller:'ai3',amount:1}],'ai3'));s=answerResolutionChoice(s,0);
  expect(s.pendingAsEntersChoice.kind).toBe('cardName');expect(s.playerLife).toBe(40);expect(canRestorePendingRequests(s)).toBe(true);
  s=loadStateCapture(captureState(s)).state;s=completeAsEntersChoice(s,'Sol Ring');
  expect(s.playerLife).toBe(38);expect(s.playerBattlefield.find(c=>c.name==='Phyrexian Revoker')).toMatchObject({chosenCardName:'Sol Ring',permanentAddedTypes:['Warlock']});
  expect(completeAsEntersChoice(s,'Sol Ring').playerLife).toBe(38);
 });
 it('does not lose the game in the middle of completing a paid entry choice',()=>{
  let s=setup('player');s.seats.player.kind='human';s.playerLife=2;s.ai3Hand=[card('Phyrexian Revoker','ai3')];s.aiBattlefield=[card('Sol Ring','ai')];
  s=answerResolutionChoice(resolve(applyMutations(s,[{type:'DISCARD',controller:'ai3',amount:1}],'ai3')),0);
  expect(isEliminated(s,'player')).toBe(false);expect(s.playerLife).toBe(2);
  s=completeAsEntersChoice(s,'Sol Ring');expect(s.playerLife).toBe(0);expect(isEliminated(s,'player')).toBe(true);
 });
});

describe('Lorcan replaces Warlock deaths',()=>{
 it.each(['destroy','sacrifice','damage','wipe','zero toughness','combat'])('exiles a Warlock for %s without a death or graveyard-arrival trigger',kind=>{
  let s=setup();s.ai2Battlefield.push(victim('ai3',{typeLine:'Creature — Warlock',rulesText:'When this creature dies, draw a card.'}));s.ai2Library=[card('Island','ai2')];
  if(kind==='zero toughness'){s.ai2Battlefield[1].toughness='0';s=runStateBasedActions(s);}
  else if(kind==='combat'){
   s.currentPhase='declareBlockers';s.ai2Battlefield[1]={...s.ai2Battlefield[1],attacking:true,attackingPlayer:'ai3',blockedBy:['blocker']};
   s.ai3Battlefield=[creature('blocker',{owner:'ai3',power:'4',toughness:'4',blocking:'victim'})];s=resolveCombatDamageStep(s);
  }else s=applyMutations(s,[kind==='wipe'?{type:'DESTROY_ALL',filter:{types:['creature']}}:kind==='damage'?{type:'DAMAGE_CREATURE',cardId:'victim',amount:3}:
   {type:'MOVE_CARD',cardId:'victim',to:'graveyard',destroy:kind==='destroy'}],'ai');
  expect(s.ai3Exile.some(c=>c.instanceId==='victim')).toBe(true);expect(s.ai3Graveyard.some(c=>c.instanceId==='victim')).toBe(false);
  expect(s.ai2Hand).toEqual([]);expect(collected(s)).toHaveLength(0);expect(s.stack.some(i=>i.card.originalCard?.instanceId==='victim')).toBe(false);
 });
 it('a collected Warlock follows its new controller and retains the type until it leaves',()=>{
  let s=resolve(collect(setup()));s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'victim',controller:'ai3'},{type:'MOVE_CARD',cardId:'victim',to:'graveyard'}],'ai3');
  expect(s.ai3Exile).toEqual([]);expect(s.ai3Graveyard[0].permanentAddedTypes).toBeUndefined();
  expect(collected(s)).toHaveLength(1);
 });
 it('combat casualties also wake a suspended Nihilith exactly once',()=>{
  let s=podState();s.ai2Hand=[card('Nihilith','ai2')];s.ai2ManaPool={B:1,C:1};s=suspendFromHand(s,'ai2_Nihilith','ai2').state;
  s.currentPhase='declareBlockers';s.ai2Battlefield=[creature('attacker',{owner:'ai2',attacking:true,attackingPlayer:'ai3',blockedBy:['victim']})];s.ai3Battlefield=[victim('ai3',{blocking:'attacker'})];
  s=resolveCombatDamageStep(s);expect(s.stack.filter(i=>i.card.suspend?.action==='graveyard')).toHaveLength(1);
 });
 it.each(['changeling','granted type','native type'])('recognizes a Warlock through %s',kind=>{
  const s=setup();const c=victim('ai2',kind==='changeling'?{keywords:['Changeling']}:kind==='granted type'?{permanentAddedTypes:['Warlock']}:{typeLine:'Creature — Warlock'});
  s.ai2Battlefield.push(c);expect(deathDestination(s,c,'ai2')).toBe('Exile');
 });
 it.each(['phased','abilities lost','changed controller'])('does not replace a death when Lorcan is %s',kind=>{
  let s=setup();s.ai2Battlefield.push(victim('ai2',{typeLine:'Creature — Warlock'}));
  if(kind==='phased')s.ai2Battlefield[0].phasedOut=true;
  if(kind==='abilities lost')s.ai2Battlefield[0].controlEffects=[{id:'lock',controller:'ai2',lockAbilitiesAndCombat:true}];
  if(kind==='changed controller')s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'ai2_'+lorcan,controller:'ai3'}],'ai3');
  expect(deathDestination(s,s.ai2Battlefield.find(c=>c.instanceId==='victim'),'ai2')).toBe('Graveyard');
 });
 it('replaces Lorcan’s own death when it has become a Warlock',()=>{
  let s=setup();s.ai2Battlefield[0].permanentAddedTypes=['Warlock'];s=applyMutations(s,[{type:'DESTROY_ALL',filter:{types:['creature']}}],'ai');
  expect(s.ai2Graveyard).toEqual([]);expect(s.ai2Exile[0].name).toBe(lorcan);expect(s.ai2Exile[0].permanentAddedTypes).toBeUndefined();
 });
 it('the legend rule and vanishing sacrifice also use the death replacement',()=>{
  let s=setup();s.ai2Battlefield.push(victim('ai2',{name:'Legend',typeLine:'Legendary Creature — Warlock'}),victim('ai2',{instanceId:'duplicate',name:'Legend',typeLine:'Legendary Creature — Warlock'}));
  s=runStateBasedActions(s);expect(s.ai2Exile).toHaveLength(1);expect(s.ai2Graveyard).toEqual([]);
  s=setup();s.currentPhase='upkeep';s.ai2Battlefield.push(victim('ai2',{typeLine:'Creature — Warlock',rulesText:'Vanishing 1',counters:{time:1}}));
  s=beginPhaseTriggers(s);expect(s.ai2Exile.some(c=>c.instanceId==='victim')).toBe(true);
 });
 it('preserves regeneration and indestructible before replacing an actual death',()=>{
  for(const protection of [{keywords:['Indestructible']},{regenerationShields:1}]){
   let s=setup();s.ai2Battlefield.push(victim('ai2',{typeLine:'Creature — Warlock',...protection}));
   s=applyMutations(s,[{type:'MOVE_CARD',cardId:'victim',to:'graveyard',destroy:true}],'ai3');
   expect(s.ai2Battlefield.some(c=>c.instanceId==='victim')).toBe(true);expect(s.ai2Exile).toEqual([]);
  }
 });
 it('does not copy the granted type, and a later type-setting effect removes it',()=>{
  let s=resolve(collect(setup()));const c=s.ai2Battlefield.find(c=>c.instanceId==='victim');
  const copy=applyCloneOnto(creature('copy'),c,{});expect(copy.permanentAddedTypes).toBeUndefined();expect(effectiveTypeLine(copy)).not.toContain('Warlock');
  expect(compileGameStatePrompt(s)).toContain('Creature — Bear Warlock');
  s=applyMutations(s,[{type:'BECOME_VANILLA_CREATURE',cardId:c.instanceId,color:'green',subtype:'Elk',power:3,toughness:3}],'ai');
  expect(deathDestination(s,s.ai2Battlefield.find(c=>c.instanceId==='victim'),'ai2')).toBe('Graveyard');
 });
});
