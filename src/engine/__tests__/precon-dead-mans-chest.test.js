import {describe,it,expect} from 'vitest';
import {preconCard as card,creature,podState,seats} from './precon-helpers';
import {compileAbilities,soleHostDeathImpulse,decisionServedTrigger,compiledSpellEffects,toMutations,castableFromExile,castCostUnderPermission} from '../abilities';
import {compiledTriggerMutations,matchTriggeredAbilities} from '../abilityTriggers';
import {applyMutations} from '../mutations';
import {emitEvent,triggerReachable} from '../events';
import {resolveScriptedItem} from '../resolution';
import {effectiveStats} from '../statics';
import {parseManaCost,solveManaPayment} from '../../services/rules';
import {viewFor,fromView} from '../mirror';
import {stackCopy} from '../stackCopies';
import {stampPlayerProtection} from '../playerProtection';
import {runStateBasedActions} from '../sba';
import {resumeRequest} from '../requests';
import {concedeSeat} from '../elimination';

const name="Dead Man's Chest";
const setup=(controller='player',hostSide='ai',owner=hostSide)=>{
 const s=podState();s.activePlayer=controller;s.entryOrdinal=10;
 s[hostSide+'Battlefield']=[creature('host',{owner,enteredAt:1})];
 s[controller+'Battlefield'].push(card(name,controller,{attachedTo:'host',enteredAt:2}));
 for(const side of seats)s[side+'Library']=Array.from({length:12},(_,i)=>card(i===1?'Forest':'Sol Ring',side,{instanceId:side+'_top_'+i}));
 return s;
};
const kill=s=>applyMutations(s,[{type:'MOVE_CARD',cardId:'host',to:'graveyard'}],'player');
const resolve=s=>{const result=resolveScriptedItem(s,s.stack.at(-1),{});expect(result.handled).toBe(true);return result.state;};
const chestTriggers=s=>s.stack.filter(i=>i.card.originalCard?.name===name);
const song=host=>({instanceId:'song_'+host,name:'Song of the Dryads',typeLine:'Enchantment — Aura',owner:'ai3',enteredAt:3,
 rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.',attachedTo:host});

describe("Dead Man's Chest death and exile permission",()=>{
 it('compiles only the complete host death shape as a reachable stacked trigger',()=>{
  const c=card(name),ability=compileAbilities(c).find(a=>a.kind==='triggered');
  expect(ability.effects.map(e=>e.kind)).toEqual(['exileTopSubjectPower','castExiledUnboundedAnyType']);
  expect(soleHostDeathImpulse(ability)).toEqual({free:false,includeLands:false,anyColor:true,anyType:true});
  expect(decisionServedTrigger(ability)).toBe(true);expect(triggerReachable(c,ability)).toBe(true);
  expect(toMutations(ability,{controller:'player',state:setup()})).toEqual([]);
  expect(compiledTriggerMutations({...c,attachedTo:'host'},'dies',{controller:'player',subjectController:'ai',subject:creature('host'),state:setup()})).toEqual([]);
 });
 it.each([' Draw a card.',' For the rest of the game, draw cards instead.'])('refuses an unserved trailing instruction: %s',tail=>{
  const c=card(name,'player',{rulesText:card(name).rulesText+tail}),a=compileAbilities(c).find(a=>a.kind==='triggered');
  expect(soleHostDeathImpulse(a)).toBeNull();expect(decisionServedTrigger(a)).toBe(false);
 });
 it.each(['When this enchantment dies','Whenever a creature dies','When enchanted creature attacks'])('does not serve the same effect with the wrong trigger %s',trigger=>{
  const c=card(name,'player',{rulesText:card(name).rulesText.replace('When enchanted creature dies',trigger)});
  expect(soleHostDeathImpulse(compileAbilities(c).find(a=>a.kind==='triggered'))).toBeNull();
 });
 it('never delivers the death-only effect as a spell',()=>{
  const text=card(name).rulesText.split(', ').slice(1).join(', ');
  expect(compiledSpellEffects({name:'Unserved ritual',typeLine:'Sorcery',rulesText:text})).toEqual([]);
 });
 it.each(seats)('%s gets one counterable trigger before any cards are exiled',controller=>{
  const hostSide=seats.find(side=>side!==controller),s=kill(setup(controller,hostSide));
  expect(chestTriggers(s)).toHaveLength(1);expect(s[hostSide+'Exile']).toHaveLength(0);
  expect(s.stack[0].triggerContext).toMatchObject({eventType:'dies',subjectController:hostSide,subject:{instanceId:'host',lastKnownPower:3,owner:hostSide}});
  const done=resolve(s);expect(done.stack).toHaveLength(0);expect(done[hostSide+'Exile']).toHaveLength(3);
  expect(done[hostSide+'Exile'].filter(c=>c.castPermission).every(c=>c.castPermission.by===controller)).toBe(true);
  expect(done[controller+'Graveyard'].some(c=>c.name===name)).toBe(true);
 });
 it.each(seats)('exiles from owner %s even when a different opponent controlled the host',owner=>{
  const s=resolve(kill(setup('player','ai',owner)));
  for(const side of seats)expect(s[side+'Exile']).toHaveLength(side===owner?3:0);
  expect(s[owner+'Exile'][0].castPermission.by).toBe('player');
 });
 it.each([false,true])('the host and Aura dying simultaneously still trigger (Aura first: %s)',auraFirst=>{
  const s=setup(auraFirst?'player':'ai2','ai');
  const pending=applyMutations(s,[{type:'DESTROY_ALL',filter:{types:['permanent']}}],'player');
  expect(chestTriggers(pending)).toHaveLength(1);expect(pending.stack[0].triggerContext.subject.lastKnownPower).toBe(3);
  expect(resolve(pending).aiExile).toHaveLength(3);
 });
 it('reads counters, temporary modifiers and an anthem from before the entire simultaneous wipe',()=>{
  const s=setup();s.aiBattlefield[0]={...s.aiBattlefield[0],counters:{'+1/+1':2},tempPower:1};
  s.aiBattlefield.push(creature('lord',{owner:'ai',rulesText:'Other creatures you control get +2/+2.'}));
  expect(effectiveStats(s,s.aiBattlefield[0]).power).toBe(8);
  const pending=applyMutations(s,[{type:'DESTROY_ALL',filter:{types:['permanent']}}],'player');
  expect(pending.stack[0].triggerContext.subject.lastKnownPower).toBe(8);expect(resolve(pending).aiExile).toHaveLength(8);
 });
 it('captures a characteristic-defined power before its battlefield count changes',()=>{
  const s=setup();s.aiBattlefield[0]=card('Sewer Nemesis','ai',{instanceId:'host',chosenPlayer:'ai2',enteredAt:1});
  s.ai2Graveyard=Array.from({length:5},(_,i)=>card('Forest','ai2',{instanceId:'grave_'+i}));
  const pending=kill(s);expect(pending.stack[0].triggerContext.subject.lastKnownPower).toBe(5);
  pending.ai2Graveyard=[];expect(resolve(pending).aiExile).toHaveLength(5);
 });
 it('state-based death after lethal damage preserves the effective power',()=>{
  const s=setup();s.aiBattlefield[0].tempPower=2;
  const pending=applyMutations(s,[{type:'DAMAGE_CREATURE',cardId:'host',amount:3}],'player');
  expect(chestTriggers(pending)).toHaveLength(1);expect(pending.stack[0].triggerContext.subject.lastKnownPower).toBe(5);
  expect(resolve(pending).aiExile).toHaveLength(5);
 });
 it('a legend-rule casualty retains its predeparture power, owner and attached Aura',()=>{
  const s=setup();s.aiBattlefield=[card('Feldon of the Third Path','ai2',{instanceId:'host',isToken:true,enteredAt:1,counters:{'+1/+1':2},tempPower:1}),
   card('Feldon of the Third Path','ai',{instanceId:'keeper',enteredAt:2}),
   creature('lord',{owner:'ai',rulesText:'Other creatures you control get +2/+2.'})];
  const power=effectiveStats(s,s.aiBattlefield[0]).power,pending=runStateBasedActions(s);
  expect(chestTriggers(pending)).toHaveLength(1);expect(pending.stack[0].triggerContext.subject.lastKnownPower).toBe(power);
  expect(pending.ai2Graveyard).toHaveLength(0);expect(resolve(pending).ai2Exile).toHaveLength(power);
 });
 it('a human legend choice records power at the chosen creature’s actual departure',()=>{
  const s=setup();s.seats.ai.kind='human';s.aiBattlefield=[card('Feldon of the Third Path','ai',{instanceId:'host',enteredAt:1,tempPower:2}),
   card('Feldon of the Third Path','ai',{instanceId:'keeper',enteredAt:2})];
  let pending=runStateBasedActions(s);expect(pending.pendingCardPick.action).toBe('keepLegend');expect(chestTriggers(pending)).toHaveLength(0);
  pending=resumeRequest(pending,pending.pendingCardPick,'keeper',{}).state;
  expect(chestTriggers(pending)).toHaveLength(1);expect(pending.stack[0].triggerContext.subject.lastKnownPower).toBe(4);
  expect(resolve(pending).aiExile).toHaveLength(4);
 });
 it('the final vanishing counter is removed before the sacrificed host’s power is recorded',()=>{
  const s=setup('player','ai','ai2');s.aiBattlefield[0]={...s.aiBattlefield[0],rulesText:'Vanishing 1',counters:{time:1,'+1/+1':2},tempPower:1};
  s.aiBattlefield.push(creature('lord',{owner:'ai',rulesText:'Other creatures you control get +2/+2.'}));
  const pending=emitEvent(s,{type:'upkeep',controller:'ai'}).state;
  expect(chestTriggers(pending)).toHaveLength(1);expect(pending.stack[0].triggerContext.subject).toMatchObject({lastKnownPower:8,counters:{'+1/+1':2}});
  expect(pending.stack[0].triggerContext.subject.counters.time).toBeUndefined();
  expect(pending.ai2Graveyard.some(c=>c.instanceId==='host')).toBe(true);expect(pending.aiGraveyard).toHaveLength(0);
  expect(resolve(pending).ai2Exile).toHaveLength(8);
 });
 it('a vanishing animated artifact uses its creature type at death',()=>{
  let s=setup();s.aiBattlefield=[card('Sol Ring','ai',{instanceId:'host',rulesText:'Vanishing 1',counters:{time:1},enteredAt:1})];
  s=applyMutations(s,[{type:'ANIMATE_PERMANENT',cardIds:['host'],power:5,toughness:5,subtypes:['Golem']}],'ai');
  const pending=emitEvent(s,{type:'upkeep',controller:'ai'}).state;
  expect(chestTriggers(pending)).toHaveLength(1);expect(resolve(pending).aiExile).toHaveLength(5);
 });
 it('leaving the game sends the host out of the game without a death trigger',()=>{
  const s=concedeSeat(setup(),'ai');expect(chestTriggers(s)).toHaveLength(0);expect(s.aiExile).toHaveLength(0);
 });
 it('an animated artifact dies with its effective power and creature type before its printed form is restored',()=>{
  let s=setup();s.aiBattlefield=[card('Sol Ring','ai',{instanceId:'host',enteredAt:1})];
  s=applyMutations(s,[{type:'ANIMATE_PERMANENT',cardIds:['host'],power:5,toughness:5,subtypes:['Golem']}],'ai');
  const pending=kill(s);expect(pending.stack[0].triggerContext.subject.lastKnownTypeLine).toMatch(/creature/i);
  expect(pending.aiGraveyard.find(c=>c.instanceId==='host').typeLine).toBe('Artifact');expect(resolve(pending).aiExile).toHaveLength(5);
 });
 it.each([0,-3])('power %s exiles nothing without drawing or losing',power=>{
  const s=setup();s.aiBattlefield[0].power=String(power);const pending=kill(s);
  expect(pending.stack[0].triggerContext.subject.lastKnownPower).toBe(power);const done=resolve(pending);
  expect(done.aiExile).toHaveLength(0);expect(done.aiLibrary).toHaveLength(12);expect(done.seats.ai.eliminated).toBeFalsy();
 });
 it('a short library is entirely exiled without a failed draw',()=>{
  const s=setup();s.aiLibrary=s.aiLibrary.slice(0,1);const done=resolve(kill(s));
  expect(done.aiExile).toHaveLength(1);expect(done.aiLibrary).toHaveLength(0);expect(done.seats.ai.eliminated).toBeFalsy();
 });
 it('a token uses its creator’s owner stamp and vanishes without losing its death snapshot',()=>{
  const s=setup('player','ai','ai2');s.aiBattlefield[0].isToken=true;
  const pending=kill(s);expect(pending.ai2Graveyard).toHaveLength(0);expect(resolve(pending).ai2Exile).toHaveLength(3);
 });
 it('countering the trigger prevents the exile and all permissions',()=>{
  const s=kill(setup());s.stack[0].countered=true;const done=resolve(s);
  expect(done.aiExile).toHaveLength(0);expect(done.aiLibrary).toHaveLength(12);expect(done.stack).toHaveLength(0);
 });
 it.each(['gone','phased','silenced'])('the source being %s before death prevents the trigger',mode=>{
  let s=setup();const id=s.playerBattlefield[0].instanceId;
  if(mode==='gone')s=applyMutations(s,[{type:'MOVE_CARD',cardId:id,to:'exile'}],'player');
  if(mode==='phased')s.playerBattlefield[0].phasedOut=true;
  if(mode==='silenced')s.ai3Battlefield.push(song(id));
  expect(chestTriggers(kill(s))).toHaveLength(0);
 });
 it('losing the ability and dying in the same wipe does not restore the trigger prematurely',()=>{
  const s=setup();s.ai3Battlefield.push(song(s.playerBattlefield[0].instanceId));
  expect(chestTriggers(applyMutations(s,[{type:'DESTROY_ALL',filter:{types:['permanent']}}],'player'))).toHaveLength(0);
 });
 it.each(['phased','silenced','control changed','new attachment'])('a source %s after the trigger is stacked cannot alter its owner or power',mode=>{
  const pending=kill(setup());const original=pending.stack[0].card.originalCard;
  if(mode==='phased')pending.ai2Battlefield.push({...original,phasedOut:true});
  if(mode==='silenced')pending.ai2Battlefield.push({...original,rulesText:'',keywords:[]});
  if(mode==='control changed')pending.ai2Battlefield.push({...original});
  if(mode==='new attachment')pending.ai2Battlefield.push({...original,attachedTo:'other',enteredAt:30},creature('other',{owner:'ai2',power:'9'}));
  const done=resolve(pending);expect(done.aiExile).toHaveLength(3);expect(done.aiExile[0].castPermission.by).toBe('player');
 });
 it('a returned host is a new object and cannot change the captured power',()=>{
  let pending=kill(setup());pending=applyMutations(pending,[{type:'MOVE_CARD',cardId:'host',to:'battlefield',controller:'ai'}],'ai');
  pending.aiBattlefield[0].power='10';expect(resolve(pending).aiExile).toHaveLength(3);
 });
 it('the Aura’s current controller receives the trigger while its original owner receives the Aura',()=>{
  let s=setup();s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:s.playerBattlefield[0].instanceId,controller:'ai2'}],'ai2');
  const pending=kill(s);expect(pending.stack[0].controller).toBe('ai2');expect(pending.playerGraveyard.some(c=>c.name===name)).toBe(true);
  expect(resolve(pending).aiExile[0].castPermission.by).toBe('ai2');
 });
 it('moving the host to another opponent preserves the Aura and still reads the original owner’s library',()=>{
  let s=setup();s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'host',controller:'ai2'}],'ai2');
  const pending=kill(s);expect(pending.stack[0].triggerContext.subjectController).toBe('ai2');
  const done=resolve(pending);expect(done.aiExile).toHaveLength(3);expect(done.ai2Exile).toHaveLength(0);
 });
 it('gaining control of the host sheds the Aura before a later death can trigger it',()=>{
  let s=setup();s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'host',controller:'player'}],'player');
  expect(s.playerGraveyard.some(c=>c.name===name)).toBe(true);expect(chestTriggers(kill(s))).toHaveLength(0);
 });
 it('host binding excludes bystanders and an unattached source',()=>{
  let s=setup();s.aiBattlefield.push(creature('other',{owner:'ai'}));
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:'other',to:'graveyard'}],'ai');expect(chestTriggers(s)).toHaveLength(0);
  delete s.playerBattlefield[0].attachedTo;expect(chestTriggers(kill(s))).toHaveLength(0);
 });
 it('a host that was no longer a creature does not die for the Aura trigger',()=>{
  const s=setup();s.ai3Battlefield.push(song('host'));
  expect(chestTriggers(kill(s))).toHaveLength(0);
  const subject={...s.aiBattlefield[0],lastKnownTypeLine:'Land — Forest'};
  expect(matchTriggeredAbilities(s.playerBattlefield[0],'dies',{controller:'player',subjectController:'ai',subject,state:s})).toEqual([]);
 });
 it('a phased host cannot produce a host death trigger',()=>{
  const s=setup();s.aiBattlefield[0].phasedOut=true;
  expect(chestTriggers(emitEvent(s,{type:'dies',controller:'ai',subject:s.aiBattlefield[0]}).state)).toHaveLength(0);
 });
 it('two Aura controllers get independent triggers and separate cast permissions',()=>{
  const s=setup();s.ai2Battlefield.push(card(name,'ai2',{attachedTo:'host',enteredAt:3}));
  const pending=kill(s);expect(chestTriggers(pending)).toHaveLength(2);const firstController=pending.stack.at(-1).controller;
  const once=resolve(pending),done=resolve(once);expect(done.aiExile).toHaveLength(6);
  expect(done.aiExile[0].castPermission.by).toBe(firstController);expect(done.aiExile[3].castPermission.by).not.toBe(firstController);
 });
 it('a copied trigger uses the same deceased host and grants its own controller the permission',()=>{
  const s=kill(setup());s.stack.push(stackCopy(s.stack[0],'ai3','chest_copy'));
  const once=resolve(s);expect(once.aiExile[0].castPermission.by).toBe('ai3');
  const done=resolve(once);expect(done.aiExile[3].castPermission.by).toBe('player');
 });
 it.each(seats)('death snapshots and ownership resolve through JSON and the %s seat view',viewer=>{
  const s=kill(setup('ai2','ai3','player'));const round=fromView(JSON.parse(JSON.stringify(viewFor(s,viewer))),viewer);
  expect(round.stack[0].triggerContext.subject).toMatchObject({lastKnownPower:3,owner:'player',instanceId:'host'});
  expect(resolve(round).playerExile[0].castPermission.by).toBe('ai2');
 });
 it('permission is indefinite, paid and only for nonlands, independent of player protection',()=>{
  let s=setup();s=stampPlayerProtection(s,'ai',{everything:true});s=resolve(kill(s));
  const spell=s.aiExile[0],land=s.aiExile[1];
  expect(spell.castPermission).toEqual({by:'player',maxMv:null,free:false,includeLands:false,anyColor:true,anyType:true,sourceName:name});
  expect(land.castPermission).toBeUndefined();expect(castableFromExile(spell,s,'player')).toBe(true);
  expect(castableFromExile(spell,s,'ai')).toBe(false);s.turnNumber+=10;expect(castableFromExile(spell,s,'player')).toBe(true);
 });
 it('mana of any type can pay colored and explicit colorless pips, without making a spell free',()=>{
  const s=resolve(kill(setup())),spell=s.aiExile[0];const cost=castCostUnderPermission(spell,s,'player',parseManaCost('{2}{B}{C}'));
  expect(cost.generic).toBe(4);expect(cost.pips.B).toBe(0);expect(cost.pips.C).toBe(0);
  expect(solveManaPayment(cost,{R:4},[]).ok).toBe(true);expect(solveManaPayment(cost,{R:3},[]).ok).toBe(false);
 });
 it('the permission ends when the exiled object leaves and does not follow it back',()=>{
  let s=resolve(kill(setup()));const id=s.aiExile[0].instanceId;
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:id,to:'hand'},{type:'MOVE_CARD',cardId:id,to:'exile'}],'player');
  const returned=s.aiExile.find(c=>c.instanceId===id);expect(returned.castPermission).toBeUndefined();expect(castableFromExile(returned,s,'player')).toBe(false);
 });
 it('an owner who leaves before resolution has no library to exile',()=>{
  const s=kill(setup());s.seats.ai.eliminated=true;const done=resolve(s);expect(done.aiExile).toHaveLength(0);
 });
});
