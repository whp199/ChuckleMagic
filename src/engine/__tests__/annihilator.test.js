import {describe,it,expect,vi} from 'vitest';
import {podState,seats,creature,preconCard as card} from './precon-helpers';
import {compileAbilities,decisionServedTrigger} from '../abilities';
import {emitEvent,triggerReachable} from '../events';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice} from '../resolutionChoices';
import {passPriority} from '../priority';
import {stackCopy} from '../stackCopies';
import {viewFor,fromView} from '../mirror';
import {loadScenario,toScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
const eldrazi=side=>creature('eldrazi',{owner:side,name:'It That Betrays',enteredAt:1,power:'11',toughness:'11',cmc:12,
 rulesText:'Annihilator 2 (Whenever this creature attacks, defending player sacrifices two permanents.)\nWhenever an opponent sacrifices a nontoken permanent, put that card onto the battlefield under your control.'});
vi.mock('../../services/scryfall',()=>({fetchCardDetails:async name=>name==='It That Betrays'?eldrazi('ai'):
 name==='bear'?creature('bear',{name,cmc:2}):card(name)}));
const setup=(defender='player',human=true)=>{
 const s=podState();s.seats[defender].kind=human?'human':'ai';s.activePlayer=seats.find(c=>c!==defender);s.priorityPlayer=s.activePlayer;s.currentPhase='declareAttackers';
 s[s.activePlayer+'Battlefield']=[eldrazi(s.activePlayer)];s[defender+'Battlefield']=[card('Island',defender),card('Sol Ring',defender),creature('bear',{owner:defender,cmc:2,enteredAt:2})];
 return s;
};
const attack=(s,defender='player')=>emitEvent(s,{type:'attack',controller:s.activePlayer,subject:s[s.activePlayer+'Battlefield'][0],payload:{defender}}).state;
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const restore=async s=>{expect(canRestorePendingRequests(s)).toBe(true);const r=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(r.warnings).toEqual([]);return r.state;};

describe('printed Annihilator',()=>{
 it.each(['Annihilator 2','Annihilator 2 (Whenever this creature attacks, defending player sacrifices two permanents.)','Flying, trample, annihilator 2'])('compiles and stacks exactly one real keyword trigger: %s',rulesText=>{
  let s=setup();s.aiBattlefield[0]={...s.aiBattlefield[0],rulesText};const c=s.aiBattlefield[0],a=compileAbilities(c).find(a=>a.keyword==='annihilator');
  expect(decisionServedTrigger(a)).toBe(true);expect(triggerReachable(c,a)).toBe(true);s=attack(s);expect(s.stack).toHaveLength(1);expect(s.stack[0].card.ability.keyword).toBe('annihilator');
 });
 it.each(seats)('%s chooses exactly two owned-or-controlled permanents before blocking, with no targeting',defender=>{
  let s=attack(setup(defender),defender);expect(s.stack).toHaveLength(1);expect(s.pendingZoneTarget).toBeFalsy();expect(s[defender+'Battlefield']).toHaveLength(3);
  s=resolve(s);expect(s.pendingResolutionChoice).toMatchObject({who:defender,audience:defender,min:2,max:2,resumeKey:'annihilator'});
  expect(passPriority(s).action).toBe('NONE');for(const side of seats)expect(fromView(viewFor(s,side),side)).toEqual(s);
  expect(answerResolutionChoice(s,[defender+'_Island'])).toBe(s);
  s=answerResolutionChoice(s,[defender+'_Island','bear']);expect(s[defender+'Battlefield'].map(c=>c.name)).toEqual(['Sol Ring']);
  expect(s[defender+'Graveyard']).toHaveLength(2);expect(s.stack).toEqual([]);expect(s.currentPhase).toBe('declareAttackers');
 });
 it.each(seats)('%s Practice makes a legal mandatory sacrifice choice',defender=>{
  const s=resolve(attack(setup(defender,false),defender));expect(s[defender+'Battlefield']).toHaveLength(1);expect(s[defender+'Graveyard']).toHaveLength(2);expect(s.stack).toEqual([]);
 });
 it.each([0,1,2])('sacrifices as many as possible with only %s permanents',count=>{
  let s=setup();s.playerBattlefield=s.playerBattlefield.slice(0,count);s=resolve(attack(s));
  if(count)s=answerResolutionChoice(s,s.pendingResolutionChoice.cards.map(c=>c.instanceId));expect(s.playerBattlefield).toEqual([]);expect(s.playerGraveyard).toHaveLength(count);expect(s.stack).toEqual([]);
 });
 it('ignores phasing, shroud and player protection for their respective domains, and sacrifice bypasses indestructible',()=>{
  let s=setup();s.playerProtection={player:{everything:true}};s.playerBattlefield=[creature('protected',{owner:'ai3',keywords:['Shroud','Indestructible']}),
   creature('token',{owner:'player',isToken:true}),creature('phased',{owner:'player',phasedOut:true})];s=resolve(attack(s));
  expect(s.pendingResolutionChoice.cards.map(c=>c.instanceId)).toEqual(['protected','token']);s=answerResolutionChoice(s,['protected','token']);
  expect(s.playerBattlefield.map(c=>c.instanceId)).toEqual(['phased']);expect(s.ai3Graveyard[0].instanceId).toBe('protected');expect(s.playerGraveyard).toEqual([]);
 });
 it('source removal does not change the original defending player',()=>{
  let s=attack(setup());s=applyMutations(s,[{type:'MOVE_CARD',cardId:'eldrazi',to:'hand'}],'ai');s=resolve(s);
  s=answerResolutionChoice(s,['player_Island','bear']);expect(s.playerGraveyard).toHaveLength(2);expect(s.ai3Graveyard).toEqual([]);
 });
 it('countering annihilator sacrifices nothing',()=>{
  let s=attack(setup());s.stack[0].countered=true;s=resolve(s);expect(s.playerBattlefield).toHaveLength(3);expect(s.pendingResolutionChoice).toBeFalsy();
 });
 it('copies preserve the defending player even under a different controller',()=>{
  let s=attack(setup('ai3',false),'ai3');s.stack.push(stackCopy(s.stack[0],'ai2','copy'));s=resolve(resolve(s));expect(s.ai3Battlefield).toEqual([]);expect(s.ai3Graveyard).toHaveLength(3);
 });
 it('multiple printed instances and trigger doublers produce separate triggers',()=>{
  let s=setup();s.aiBattlefield[0]={...s.aiBattlefield[0],rulesText:'Annihilator 1\nAnnihilator 2'};s=attack(s);expect(s.stack).toHaveLength(2);
  s=setup();s.aiBattlefield.push({instanceId:'panharmonicon',name:'Panharmonicon',owner:'ai',typeLine:'Artifact',rulesText:'If an artifact or creature entering causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time.'});expect(attack(s).stack).toHaveLength(1);
  s=setup();s.aiBattlefield.push(creature('throne',{name:'Roaming Throne',owner:'ai',chosenType:'Eldrazi',rulesText:'If a triggered ability of another creature you control of the chosen type triggers, it triggers an additional time.'}));s.aiBattlefield[0].typeLine='Creature — Eldrazi';expect(attack(s).stack).toHaveLength(2);
 });
 it('captured stack and opposing-player sacrifice choices restore without an early sacrifice',async()=>{
  let s=await restore(attack(setup()));s=await restore(resolve(s));expect(s.playerGraveyard).toEqual([]);s=answerResolutionChoice(s,['player_Island','bear']);expect(s.playerGraveyard).toHaveLength(2);
 });
 it('an eliminated defender cannot be replaced by another opponent',()=>{
  let s=attack(setup());s.seats.player.eliminated=true;s=resolve(s);expect(s.pendingResolutionChoice).toBeFalsy();expect(s.stack).toEqual([]);expect(s.playerBattlefield).toHaveLength(3);
 });
 it('a named scenario preserves the keyword and defending player',async()=>{
  let s=attack(setup('ai3',false),'ai3');const loaded=await loadScenario(toScenario(s));expect(loaded.warnings).toEqual([]);
  s=resolve(loaded.state);expect(s.ai3Battlefield).toHaveLength(1);expect(s.ai3Graveyard).toHaveLength(2);
 });
 it('Guiltfeeder has no declaration-time trigger, while an unrelated real attack ability still fires',()=>{
  let s=setup();s.aiBattlefield=[card('Guiltfeeder','ai')];expect(attack(s).stack).toEqual([]);
  s.aiBattlefield=[{...card('Guiltfeeder','ai'),rulesText:card('Guiltfeeder','ai').rulesText+'\nWhenever this creature attacks, you gain 2 life.'}];s=attack(s);expect(s.aiLife).toBe(42);expect(s.stack).toEqual([]);
 });
});
