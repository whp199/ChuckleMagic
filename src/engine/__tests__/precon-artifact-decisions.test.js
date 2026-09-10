import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats,creature} from './precon-helpers';
import {emitEvent} from '../events';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {chooseZoneTriggerTarget,announcedTriggerSpec,zoneTargetCandidates} from '../zoneTargets';
import {declareAttackers} from '../attackers';
import {answerResolutionChoice} from '../resolutionChoices';
import {viewFor,fromView} from '../mirror';
import {passPriority} from '../priority';
import {loadScenario,toScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {stackCopy} from '../stackCopies';
import {copyTargetPatch,copyTargetSlots} from '../copyTargets';
import {stampPlayerProtection} from '../playerProtection';

const gear='Combustible Gearhulk',sphere='Myr Battlesphere';
const setup=(name,side='player',human=true)=>{
 const s=podState();s.activePlayer=side;s.priorityPlayer=side;s.entryOrdinal=10;s.seats[side].kind=human?'human':'ai';
 s[side+'Battlefield']=[card(name,side,{enteredAt:1})];
 s[side+'Library']=Array.from({length:10},(_,i)=>card('Mountain',side,{instanceId:side+'_library_'+i}));return s;
};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const move=(s,id,to)=>applyMutations(s,[{type:'MOVE_CARD',cardId:id,to}],s.activePlayer);
const etb=s=>emitEvent(s,{type:'etb',controller:s.activePlayer,subject:s[s.activePlayer+'Battlefield'][0]}).state;
const restore=async s=>{expect(canRestorePendingRequests(s)).toBe(true);const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);return loaded.state;};
const gearStack=()=>{
 let s=setup(gear,'ai2',false);s.seats.player.kind='human';
 s.ai2Library=[card('Sol Ring','ai2'),card('Hedron Archive','ai2'),card('Mountain','ai2'),...s.ai2Library];
 return etb(s);
};
const myr=(id,extra={})=>creature(id,{typeLine:'Artifact Creature — Myr',owner:'player',power:'1',toughness:'1',...extra});
const attack=(s,defender='ai3',walker=null)=>{
 s.currentPhase='declareAttackers';s[s.activePlayer+'Battlefield'].push(myr('myr1',{owner:s.activePlayer,summoningSick:true}),myr('myr2',{owner:s.activePlayer}));
 const result=declareAttackers(s,s.activePlayer,[{cardId:s[s.activePlayer+'Battlefield'][0].instanceId,defender,...(walker?{walkerId:walker}: {})}]);
 expect(result.refused).toEqual([]);return result.state;
};

describe('Combustible Gearhulk opponent choice and damage',()=>{
 it.each(seats)('%s announces an opposing player before priority',side=>{
  let s=etb(setup(gear,side));expect(s.pendingZoneTarget?.controller).toBe(side);expect(passPriority(s).action).toBe('NONE');
  expect(zoneTargetCandidates(s,announcedTriggerSpec(s.stack[0]),side).map(c=>c.instanceId)).toEqual(seats.filter(x=>x!==side));
  expect(chooseZoneTriggerTarget(s,side)).toBe(s);s=chooseZoneTriggerTarget(s,seats.find(x=>x!==side));
  expect(s.pendingZoneTarget).toBeNull();expect(s.stack[0].zoneTargetAnnounced).toBe(true);
 });
 it('asks the targeted human, hides the library, and restores the saved decision',async()=>{
  let s=resolve(gearStack());expect(s.pendingResolutionChoice).toMatchObject({controller:'ai2',who:'player',audience:'player',resumeKey:'millDamageChoice'});
  expect(JSON.stringify(s.pendingResolutionChoice)).not.toMatch(/Sol Ring|Hedron Archive/);
  expect(passPriority(s).action).toBe('NONE');
  for(const seat of seats)expect(fromView(viewFor(s,seat),seat)).toEqual(s);
  s=answerResolutionChoice(await restore(s),0);expect(s.ai2Hand.map(c=>c.name)).toEqual(['Sol Ring','Hedron Archive','Mountain']);
  expect(s.ai2Graveyard).toEqual([]);expect(s.playerLife).toBe(40);expect(s.stack).toEqual([]);
  expect(answerResolutionChoice(s,1)).toBe(s);
 });
 it('milling uses the actual card mana values and deals damage with last-known lifelink',async()=>{
  let s=gearStack();s.ai2Battlefield[0].keywords=['Lifelink'];
  s=move(s,'ai2_'+gear,'exile');s=answerResolutionChoice(await restore(resolve(s)),1);
  expect(s.ai2Graveyard.map(c=>c.name)).toEqual(['Sol Ring','Hedron Archive','Mountain']);
  expect(s.playerLife).toBe(35);expect(s.ai2Life).toBe(45);expect(s.aiLife).toBe(40);expect(s.ai3Life).toBe(40);
 });
 it('protection makes the target illegal, while X contributes zero to an unprotected result',()=>{
  let s=gearStack();s.ai2Library=[{...card('Sol Ring','ai2'),manaCost:'{X}{X}{R}',cmc:1,xValue:9}];
  const done=answerResolutionChoice(resolve(stampPlayerProtection(s,'player',{everything:true})),1);
  // Protection also makes the target illegal; in that case neither instruction happens.
  expect(done.ai2Graveyard).toEqual([]);expect(done.playerLife).toBe(40);
  s=answerResolutionChoice(resolve(s),1);expect(s.playerLife).toBe(39);expect(s.ai2Graveyard).toHaveLength(1);
 });
 it.each(['eliminated','protected'])('an opponent becoming %s does not move the target to another seat',why=>{
  let s=gearStack();if(why==='eliminated')s.seats.player.eliminated=true;else s=stampPlayerProtection(s,'player',{everything:true});
  s=resolve(s);expect(s.pendingResolutionChoice).toBeFalsy();expect(s.ai2Library).toHaveLength(13);
  expect(seats.map(side=>s[side+'Life'])).toEqual([40,40,40,40]);expect(s.stack).toEqual([]);
 });
 it('a short library can be milled without losing; allowing a short draw loses normally',()=>{
  let s=gearStack();s.ai2Library=[card('Sol Ring','ai2')];
  expect(answerResolutionChoice(resolve(s),1).seats.ai2.eliminated).toBeFalsy();
  expect(answerResolutionChoice(resolve(s),0).seats.ai2.eliminated).toMatchObject({reason:'decking'});
 });
 it('copied triggers announce independent opponent targets',()=>{
  let s=gearStack();const original=s.stack[0];expect(copyTargetSlots(original)[0].spec.zone).toBe('players');
  s.stack.push(stackCopy(original,'ai2','copy',copyTargetPatch(original,['ai3'],s)));
  s=resolve(s);expect(s.ai3Life).toBe(35);expect(s.playerLife).toBe(40);expect(s.stack).toHaveLength(1);
 });
 it.each(['controller','audience','target','item'])('rejects a mismatched saved %s',field=>{
  const s=resolve(gearStack()),req=s.pendingResolutionChoice;
  if(field==='item')req.payload.itemId='missing';else if(field==='target')s.stack[0].targetCardId='ai3';else req[field]='ai3';
  expect(canRestorePendingRequests(s)).toBe(false);
 });
});

describe('Myr Battlesphere saved tap choices and combat identity',()=>{
 it.each(seats)('%s may choose any number of its untapped Myr, including summoning-sick ones',side=>{
  let s=attack(setup(sphere,side),seats.find(x=>x!==side));s[side+'Battlefield'].push(myr('tapped',{owner:side,tapped:true}),myr('phased',{owner:side,phasedOut:true}));
  s=resolve(s);expect(s.pendingResolutionChoice.cards.map(c=>c.instanceId)).toEqual(['myr1','myr2']);
  expect(passPriority(s).action).toBe('NONE');
  for(const seat of seats)expect(fromView(viewFor(s,seat),seat)).toEqual(s);
  s=answerResolutionChoice(s,['myr1']);expect(s[side+'Battlefield'][0].tempPower).toBe(1);
  expect(s[seats.find(x=>x!==side)+'Life']).toBe(39);expect(s[side+'Battlefield'].find(c=>c.instanceId==='myr2').tapped).toBeFalsy();
 });
 it('can decline and includes a vigilant source and changelings in the choice',async()=>{
  let s=setup(sphere);s.playerBattlefield[0].keywords=['Vigilance'];s.playerBattlefield.push(creature('changeling',{owner:'player',keywords:['Changeling']}));
  s=await restore(resolve(attack(s)));expect(s.pendingResolutionChoice.cards.map(c=>c.instanceId)).toEqual(['player_'+sphere,'changeling','myr1','myr2']);
  const done=answerResolutionChoice(s,[]);expect(done.ai3Life).toBe(40);expect(done.playerBattlefield.every(c=>!c.tapped)).toBe(true);expect(done.stack).toEqual([]);
 });
 it.each(['exile','blink'])('a source that was %s still damages its defender without pumping a new object',why=>{
  let s=attack(setup(sphere));s.playerBattlefield[0].keywords=['Lifelink'];s=move(s,'player_'+sphere,'exile');
  if(why==='blink'){s=move(s,'player_'+sphere,'battlefield');s.playerBattlefield.find(c=>c.name===sphere).keywords=[];}
  // Ignore the fresh entry's token trigger while resolving the original attack.
  s.stack=s.stack.filter(i=>i.card.ability.trigger?.includes('attacks'));
  s=answerResolutionChoice(resolve(s),['myr1','myr2']);expect(s.ai3Life).toBe(38);expect(s.playerLife).toBe(42);
  expect(s.playerBattlefield.find(c=>c.name===sphere)?.tempPower||0).toBe(0);
 });
 it('a source removed from combat on the battlefield gets the bonus without damaging its old defender',()=>{
  let s=attack(setup(sphere));s.playerBattlefield[0].attacking=false;
  s=answerResolutionChoice(resolve(s),['myr1']);expect(s.playerBattlefield[0].tempPower).toBe(1);expect(s.ai3Life).toBe(40);
 });
 it.each(['stays','leaves','blinks'])('planeswalker damage retains the attacked battlefield object when it %s',why=>{
  let s=setup(sphere);s.ai3Battlefield=[{instanceId:'walker',name:'Walker',owner:'ai3',enteredAt:2,typeLine:'Legendary Planeswalker — Test',loyalty:5,counters:{loyalty:5}}];
  s=attack(s,'ai3','walker');expect(s.playerBattlefield[0].attackingWalkerId).toBe('walker');
  if(why!=='stays')s=move(s,'walker','exile');if(why==='blinks')s=move(s,'walker','battlefield');
  s=answerResolutionChoice(resolve(s),['myr1','myr2']);expect(s.ai3Life).toBe(40);
  if(why==='stays')expect(s.ai3Battlefield[0].counters.loyalty).toBe(3);
  if(why==='blinks')expect(s.ai3Battlefield[0].counters.loyalty).toBe(5);
 });
 it('damage prevention on the defender keeps the taps and pump',()=>{
  let s=stampPlayerProtection(attack(setup(sphere)),'ai3',{everything:true});
  s=answerResolutionChoice(resolve(s),['myr1']);expect(s.ai3Life).toBe(40);expect(s.playerBattlefield[0].tempPower).toBe(1);
 });
 it('restores a pending choice and lets copies make independent choices',async()=>{
  let s=attack(setup(sphere));s.stack.push(stackCopy(s.stack[0],'player','copy'));
  s=answerResolutionChoice(await restore(resolve(s)),['myr1']);s=resolve(s);
  expect(s.pendingResolutionChoice.cards.map(c=>c.instanceId)).toEqual(['myr2']);
  s=answerResolutionChoice(await restore(s),['myr2']);expect(s.ai3Life).toBe(38);expect(s.playerBattlefield[0].tempPower).toBe(2);
  expect(answerResolutionChoice(s,['myr2'])).toBe(s);
 });
 it.each(['stale card','foreign card','controller','item'])('rejects a saved choice with %s',why=>{
  let s=resolve(attack(setup(sphere))),req=s.pendingResolutionChoice;
  if(why==='stale card')s=move(move(s,'myr1','exile'),'myr1','battlefield');
  if(why==='foreign card')req.cards.push(myr('foreign',{owner:'ai3'}));
  if(why==='controller')req.controller='ai3';if(why==='item')req.payload.itemId='missing';
  expect(canRestorePendingRequests(s)).toBe(false);
 });
});
