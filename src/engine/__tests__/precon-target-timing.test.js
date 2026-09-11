import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats,creature} from './precon-helpers';
import {emitEvent} from '../events';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {chooseZoneTriggerTarget,announcedTriggerSpec,zoneTargetCandidates,rememberGraveyardTarget} from '../zoneTargets';
import {declareAttackers} from '../attackers';
import {answerResolutionChoice} from '../resolutionChoices';
import {viewFor,fromView} from '../mirror';
import {passPriority} from '../priority';
import {loadScenario,toScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {stackCopy} from '../stackCopies';
import {copyTargetPatch,copyTargetSlots,copyTargetCandidates} from '../copyTargets';

const alibou='Alibou, Ancient Witness',trawler='Scrap Trawler',gargoyle='Sanctum Gargoyle';
const setup=(name,side='player',human=true)=>{
 const s=podState();s.activePlayer=side;s.priorityPlayer=side;s.entryOrdinal=10;s.seats[side].kind=human?'human':'ai';
 s[side+'Battlefield']=[card(name,side,{enteredAt:1})];
 s[side+'Library']=Array.from({length:10},(_,i)=>card('Mountain',side,{instanceId:side+'_library_'+i}));return s;
};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const move=(s,id,to)=>applyMutations(s,[{type:'MOVE_CARD',cardId:id,to}],s.activePlayer);
const trigger=(s,type,subject=s[s.activePlayer+'Battlefield'][0])=>emitEvent(s,{type,controller:s.activePlayer,subject}).state;
const candidates=s=>zoneTargetCandidates(s,announcedTriggerSpec(s.stack.at(-1)),s.activePlayer).map(c=>c.instanceId);
const restore=async s=>{expect(canRestorePendingRequests(s)).toBe(true);const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);return loaded.state;};
const trawlerSetup=(side='player',human=true)=>{
 const s=setup(trawler,side,human);s[side+'Graveyard']=[card('Sol Ring',side),card('Mind Stone',side),card('Mountain',side)];
 s[side+'Battlefield'].push(card('Hedron Archive',side));return s;
};
const killArchive=s=>move(s,s.activePlayer+'_Hedron Archive','graveyard');

describe('Alibou announced damage and scry',()=>{
 it.each(seats)('%s announces before priority and counts tapped artifacts at resolution',side=>{
  let s=setup(alibou,side);s[side+'Battlefield'][0].tapped=true;
  s=trigger(s,'attack');expect(s.pendingZoneTarget?.controller).toBe(side);expect(passPriority(s).action).toBe('NONE');
  const recipient=seats.find(x=>x!==side);s=chooseZoneTriggerTarget(s,recipient);
  expect(s[recipient+'Life']).toBe(40);expect(s.pendingZoneTarget).toBeNull();
  s[side+'Battlefield'].push(card('Sol Ring',side,{tapped:true}),card('Mind Stone',side,{tapped:true,phasedOut:true}));
  for(const view of seats)expect(fromView(viewFor(s,view),view)).toEqual(s);
  s=resolve(JSON.parse(JSON.stringify(s)));expect(s[recipient+'Life']).toBe(38);
  expect(s.pendingResolutionChoice).toMatchObject({resumeKey:'scryOrder',who:side,max:2});
 });
 it('requires a target even with X=0, and does nothing when X stays zero',()=>{
  let s=trigger(setup(alibou),'attack');expect(s.pendingZoneTarget).toBeTruthy();
  s=resolve(chooseZoneTriggerTarget(s,'ai3'));expect(s.ai3Life).toBe(40);expect(s.pendingResolutionChoice).toBeFalsy();
 });
 it.each(['exile','blink','hexproof','phased out'])('losing its only target to %s prevents both damage and scry',reason=>{
  let s=setup(alibou);s.playerBattlefield[0].tapped=true;s.ai3Battlefield=[creature('victim',{owner:'ai3',enteredAt:1})];
  s=chooseZoneTriggerTarget(trigger(s,'attack'),'victim');
  if(reason==='exile'||reason==='blink'){s=move(s,'victim','exile');if(reason==='blink')s=move(s,'victim','battlefield');}
  else s.ai3Battlefield=s.ai3Battlefield.map(c=>({...c,...(reason==='hexproof'?{keywords:['Hexproof']}:{phasedOut:true})}));
  s=resolve(s);expect(s.pendingResolutionChoice).toBeFalsy();expect(s.stack).toEqual([]);expect(s.ai3Battlefield[0]?.damageMarked||0).toBe(0);
 });
 it('keeps its last battlefield damage abilities after its source leaves',()=>{
  let s=setup(alibou);s.playerBattlefield[0].keywords=['Lifelink'];s.playerBattlefield.push(card('Sol Ring','player',{tapped:true}));
  s=chooseZoneTriggerTarget(trigger(s,'attack'),'ai3');s=move(s,'player_'+alibou,'exile');
  s=resolve(s);expect(s.ai3Life).toBe(39);expect(s.playerLife).toBe(41);expect(s.pendingResolutionChoice.cards).toHaveLength(1);
 });
 it('a copied trigger can target a new permanent and retains that permanent’s entry identity',()=>{
  let s=setup(alibou,'ai2',false);s.ai2Battlefield[0].tapped=true;s.ai3Battlefield=[creature('victim',{owner:'ai3',enteredAt:2})];
  s=trigger(s,'attack');const original=s.stack[0];expect(copyTargetSlots(original)[0].spec.zone).toBe('damageTargets');
  s.stack.push(stackCopy(original,'ai2','copy',copyTargetPatch(original,['victim'],s)));
  s=move(move(s,'victim','exile'),'victim','battlefield');s=resolve(s);
  expect(s.ai3Battlefield[0].damageMarked||0).toBe(0);expect(s.stack).toHaveLength(1);
 });
 it('restores a pending target announcement and the resulting scry',async()=>{
  let s=setup(alibou);s.playerBattlefield[0].tapped=true;s=await restore(trigger(s,'attack'));
  s=resolve(chooseZoneTriggerTarget(s,'ai3'));s=await restore(s);expect(s.ai3Life).toBe(39);expect(s.pendingResolutionChoice.cards).toHaveLength(1);
 });
 it.each(seats)('%s triggers once for a mixed attack when the first attacker is not an artifact',side=>{
  const s=setup(alibou,side,false);s.currentPhase='declareAttackers';s[side+'Battlefield'].unshift(creature('bear',{owner:side,enteredAt:1}));
  s[side+'Battlefield'].push(card('Myr Battlesphere',side,{enteredAt:1}));
  const defender=seats.find(x=>x!==side),entries=s[side+'Battlefield'].map(c=>({cardId:c.instanceId,defender}));
  const done=declareAttackers(s,side,entries);expect(done.refused).toEqual([]);
  expect(done.state.stack.filter(i=>i.card.originalCard?.name===alibou)).toHaveLength(1);
 });
 it('does not trigger for nonartifact creatures or an opponent’s artifact creature',()=>{
  const s=setup(alibou);const bear=creature('bear',{owner:'player'});s.playerBattlefield.push(bear);
  expect(trigger(s,'attack',bear).stack).toEqual([]);
  expect(emitEvent(s,{type:'attack',controller:'ai3',subject:card('Myr Battlesphere','ai3')}).state.stack.filter(i=>i.card.originalCard?.name===alibou)).toEqual([]);
 });
 it('looks at the full scry group, orders both piles, and resumes every choice without repeating damage',async()=>{
  let s=setup(alibou);s.playerBattlefield[0].tapped=true;
  s.playerBattlefield.push(...['Sol Ring','Mind Stone','Hedron Archive'].map(name=>card(name,'player',{tapped:true})));
  s=resolve(chooseZoneTriggerTarget(trigger(s,'attack'),'ai3'));
  const ids=s.playerLibrary.map(c=>c.instanceId);expect(s.pendingResolutionChoice.cards.map(c=>c.instanceId)).toEqual(ids.slice(0,4));
  expect(s.ai3Life).toBe(36);expect(passPriority(s).action).toBe('NONE');
  s=answerResolutionChoice(await restore(s),[ids[0],ids[2]]);
  expect(s.pendingResolutionChoice.payload.stage).toBe('top');
  s=answerResolutionChoice(await restore(s),[ids[3]]);
  expect(s.pendingResolutionChoice.payload.stage).toBe('bottom');
  s=answerResolutionChoice(await restore(s),[ids[2]]);
  expect(s.playerLibrary.map(c=>c.instanceId)).toEqual([ids[3],ids[1],...ids.slice(4),ids[2],ids[0]]);
  expect(s.stack).toEqual([]);expect(s.pendingResolutionChoice).toBeFalsy();expect(s.ai3Life).toBe(36);
  expect(answerResolutionChoice(s,[ids[1]])).toBe(s);
 });
 it('declining to bottom keeps all cards and still allows top order; a short or empty library is valid',()=>{
  let s=setup(alibou);s.playerBattlefield[0].tapped=true;s.playerLibrary=[];
  s=resolve(chooseZoneTriggerTarget(trigger(s,'attack'),'ai3'));expect(s.stack).toEqual([]);expect(s.ai3Life).toBe(39);
  s=setup(alibou);s.playerBattlefield[0].tapped=true;s.playerBattlefield.push(card('Sol Ring','player',{tapped:true}));s.playerLibrary=s.playerLibrary.slice(0,1);
  s=answerResolutionChoice(resolve(chooseZoneTriggerTarget(trigger(s,'attack'),'ai3')),[]);
  expect(s.playerLibrary).toHaveLength(1);expect(s.stack).toEqual([]);expect(s.ai3Life).toBe(38);
 });
 it.each(['looked group','controller','order','cards'])('rejects an inconsistent saved scry %s',reason=>{
  let s=setup(alibou);s.playerBattlefield[0].tapped=true;s=resolve(chooseZoneTriggerTarget(trigger(s,'attack'),'ai3'));
  const req=s.pendingResolutionChoice;
  if(reason==='looked group')req.payload.lookedIds=['missing'];
  if(reason==='controller')req.controller='ai3';
  if(reason==='order')req.payload.topOrder=req.payload.lookedIds;
  if(reason==='cards')req.cards=[];
  expect(canRestorePendingRequests(s)).toBe(false);
 });
});

describe('Scrap Trawler announced graveyard target',()=>{
 it.each(seats)('%s Practice selects its highest eligible card before resolution',side=>{
  let s=killArchive(trawlerSetup(side,false));expect(s.stack).toHaveLength(1);
  expect(s.stack[0].targetCardId).toBe(side+'_Mind Stone');expect(s.stack[0].targetGraveyardObjectId).toBeTruthy();
  s=resolve(s);expect(s[side+'Hand'].map(c=>c.name)).toEqual(['Mind Stone']);
 });
 it('a human announces a mandatory strictly lesser artifact target before priority',()=>{
  let s=killArchive(trawlerSetup());expect(passPriority(s).action).toBe('NONE');
  expect(candidates(s)).toEqual(['player_Sol Ring','player_Mind Stone']);expect(chooseZoneTriggerTarget(s,[])).toBe(s);
  s=resolve(chooseZoneTriggerTarget(s,'player_Sol Ring'));expect(s.playerHand.map(c=>c.name)).toEqual(['Sol Ring']);
 });
 it('no target removes the trigger; equal mana value and other graveyards do not qualify',()=>{
  const s=trawlerSetup();s.playerGraveyard=[];s.ai3Graveyard=[card('Sol Ring','ai3')];
  expect(killArchive(s).stack).toEqual([]);
 });
 it.each(['exile','left and returned','mana value changed','type changed'])('does not repick after its target is %s',reason=>{
  let s=killArchive(trawlerSetup('ai2',false));const id=s.stack[0].targetCardId;
  if(reason==='exile'||reason==='left and returned'){s=move(s,id,'exile');if(reason==='left and returned')s=move(s,id,'graveyard');}
  else s.ai2Graveyard=s.ai2Graveyard.map(c=>c.instanceId===id?{...c,...(reason==='type changed'?{typeLine:'Creature'}:{cmc:4})}:c);
  s=resolve(s);expect(s.ai2Hand).toEqual([]);expect(s.pendingCardPick).toBeFalsy();
 });
 it('compares the dying copy’s battlefield mana value to its restored graveyard card',()=>{
  const s=trawlerSetup();const printed=card('Cursed Mirror','player');
  const copy={...card('Hedron Archive','player'),instanceId:printed.instanceId,copyOriginal:printed};
  s.playerBattlefield=[s.playerBattlefield[0],copy];s.playerGraveyard=[];
  const dying=move(s,copy.instanceId,'graveyard');expect(dying.playerGraveyard[0].name).toBe('Cursed Mirror');
  expect(candidates(dying)).toEqual([copy.instanceId]);
  const done=resolve(chooseZoneTriggerTarget(dying,copy.instanceId));expect(done.playerHand[0].name).toBe('Cursed Mirror');
 });
 it('keeps the original death’s mana value when the artifact returns and leaves again before resolution',()=>{
  let s=trawlerSetup();const printed=card("Commander's Sphere",'player');
  const copy={...card('Hedron Archive','player'),instanceId:printed.instanceId,copyOriginal:printed};
  s.playerBattlefield=[s.playerBattlefield[0],copy];s.playerGraveyard=[card('Burnished Hart','player')];
  s=chooseZoneTriggerTarget(move(s,copy.instanceId,'graveyard'),'player_Burnished Hart');
  s=move(move(s,copy.instanceId,'battlefield'),copy.instanceId,'exile');
  s=resolve(s);expect(s.playerHand.map(c=>c.name)).toEqual(['Burnished Hart']);
 });
 it('a simultaneous wipe triggers for Trawler and the larger artifact and lets both target the graveyard',()=>{
  const s=trawlerSetup('ai2',false);s.ai2Battlefield.push(card('Sol Ring','ai2',{instanceId:'extra_ring'}));
  const done=applyMutations(s,[{type:'DESTROY_ALL',filter:{types:['artifact']}}],'ai2');
  expect(done.stack.filter(i=>i.card.originalCard?.name===trawler)).toHaveLength(2);
  expect(done.stack.every(i=>i.targetCardId&&i.targetGraveyardObjectId)).toBe(true);
 });
 it('copies keep the subject’s limit and independently stamp new graveyard targets',()=>{
  let s=killArchive(trawlerSetup('ai2',false));const original=s.stack[0],slot=copyTargetSlots(original)[0];
  expect(copyTargetCandidates(s,original,'ai2',slot).map(c=>c.name)).toEqual(['Sol Ring','Mind Stone']);
  s=rememberGraveyardTarget(s,'ai2_Sol Ring','copy').state;
  s.stack.push(stackCopy(original,'ai2','copy',copyTargetPatch(original,['ai2_Sol Ring'],s)));
  s=resolve(resolve(s));expect(s.ai2Hand.map(c=>c.name)).toEqual(['Sol Ring','Mind Stone']);
 });
 it('restores target announcement after the source dies and preserves all seat views',async()=>{
  let s=killArchive(trawlerSetup());s=await restore(s);s=chooseZoneTriggerTarget(s,'player_Mind Stone');
  s=move(s,'player_'+trawler,'exile');for(const side of seats)expect(fromView(viewFor(s,side),side)).toEqual(s);
  s=resolve(await restore(s));expect(s.playerHand.map(c=>c.name)).toEqual(['Mind Stone']);
 });
});

describe('Sanctum Gargoyle optional return to hand',()=>{
 it.each(seats)('%s can decline or accept after announcing the artifact target',side=>{
  let s=setup(gargoyle,side);s[side+'Graveyard']=[card('Sol Ring',side),card('Mountain',side)];
  s=trigger(s,'etb');expect(candidates(s)).toEqual([side+'_Sol Ring']);s=chooseZoneTriggerTarget(s,side+'_Sol Ring');
  const choice=resolve(s);expect(choice.pendingResolutionChoice?.who).toBe(side);expect(passPriority(choice).action).toBe('NONE');
  expect(answerResolutionChoice(choice,1)[side+'Hand']).toEqual([]);
  const done=answerResolutionChoice(choice,0);expect(done[side+'Hand'].map(c=>c.name)).toEqual(['Sol Ring']);
  expect(done[side+'Battlefield']).toHaveLength(1);expect(answerResolutionChoice(done,0)).toBe(done);
 });
 it('removes a trigger with no target even though the return is optional',()=>{
  expect(trigger(setup(gargoyle),'etb').stack).toEqual([]);
 });
 it('Practice returns to hand and a second copy with the same target does nothing',()=>{
  let s=setup(gargoyle,'ai2',false);s.ai2Graveyard=[card('Sol Ring','ai2')];s=trigger(s,'etb');
  s.stack.push(stackCopy(s.stack[0],'ai2','copy'));s=resolve(resolve(s));expect(s.ai2Hand).toHaveLength(1);expect(s.stack).toEqual([]);
 });
 it('restores the optional return and rejects a graveyard card that left and returned',async()=>{
  let s=setup(gargoyle);s.playerGraveyard=[card('Sol Ring','player')];s=resolve(chooseZoneTriggerTarget(trigger(s,'etb'),'player_Sol Ring'));
  s=await restore(s);s=move(move(s,'player_Sol Ring','exile'),'player_Sol Ring','graveyard');
  s=answerResolutionChoice(s,0);expect(s.playerHand).toEqual([]);expect(s.stack).toEqual([]);
 });
});
