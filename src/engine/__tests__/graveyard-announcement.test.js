import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats} from './precon-helpers';
import {emitEvent} from '../events';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {chooseZoneTriggerTarget,announcedTriggerSpec,zoneTargetCandidates} from '../zoneTargets';
import {answerResolutionChoice} from '../resolutionChoices';
import {viewFor,fromView} from '../mirror';
import {passPriority} from '../priority';
import {loadScenario,toScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {stackCopy} from '../stackCopies';
import {copyTargetPatch} from '../copyTargets';
import {rememberGraveyardTarget} from '../zoneTargets';

const setup=(side='player',human=true,name='Sun Titan')=>{
 const s=podState();s.activePlayer=side;s.priorityPlayer=side;s.seats[side].kind=human?'human':'ai';
 s[side+'Battlefield']=[card(name,side)];s[side+'Graveyard']=[card('Sol Ring',side),card('Mountain',side)];return s;
};
const trigger=(s,side=s.activePlayer,type='attack')=>emitEvent(s,{type,controller:side,subject:s[side+'Battlefield'][0]}).state;
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const move=(s,id,to,side=s.activePlayer)=>applyMutations(s,[{type:'MOVE_CARD',cardId:id,to}],side);
const restore=async s=>{expect(canRestorePendingRequests(s)).toBe(true);const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);return loaded.state;};

describe('announced graveyard returns',()=>{
 it.each(seats)('%s Practice chooses and stamps a target before returning it',side=>{
  const s=trigger(setup(side,false));expect(s.stack[0]).toMatchObject({targetCardId:side+'_Sol Ring',zoneTargetAnnounced:true});
  expect(s.stack[0].targetGraveyardObjectId).toBe(s[side+'Graveyard'][0].graveyardObjectId);
  expect(s[side+'Battlefield']).toHaveLength(1);expect(resolve(s)[side+'Battlefield'].map(c=>c.name)).toContain('Sol Ring');
 });
 it.each(['etb','attack'])('a human must announce a target on %s before deciding whether to return it',type=>{
  let s=trigger(setup(),'player',type);expect(s.pendingZoneTarget?.controller).toBe('player');expect(passPriority(s).action).toBe('NONE');
  expect(chooseZoneTriggerTarget(s,[])).toBe(s);
  s=chooseZoneTriggerTarget(s,'player_Mountain');expect(s.pendingZoneTarget).toBeNull();expect(s.pendingResolutionChoice).toBeFalsy();
  expect(s.playerGraveyard).toHaveLength(2);s=resolve(s);expect(s.pendingResolutionChoice.labels).toEqual(['Return Mountain','Do not return']);
  expect(passPriority(s).action).toBe('NONE');s=answerResolutionChoice(s,1);expect(s.stack).toEqual([]);expect(s.playerGraveyard).toHaveLength(2);
 });
 it('offers only eligible cards in the controller’s graveyard, including lands and Battle permanents',()=>{
  const before=setup();before.playerGraveyard.push(card('Solemn Simulacrum','player'),card('Chaos Warp','player'),
   {...card('Sol Ring','player'),name:'Battle fixture',instanceId:'battle',typeLine:'Battle — Siege',cmc:2});before.aiGraveyard=[card('Sol Ring','ai')];
  const s=trigger(before);expect(zoneTargetCandidates(s,announcedTriggerSpec(s.stack[0]),'player').map(c=>c.name)).toEqual(['Sol Ring','Mountain','Battle fixture']);
  expect(chooseZoneTriggerTarget(s,'ai_Sol Ring')).toBe(s);
 });
 it('removes a required-target trigger with no legal targets even though its return is optional',()=>{
  const s=setup();s.playerGraveyard=[];const done=trigger(s);expect(done.stack).toEqual([]);expect(done.pendingZoneTarget).toBeFalsy();
 });
 it.each(['exile','left and returned','characteristics changed','countered'])('does not return or repick when the target is %s',reason=>{
  let s=trigger(setup('ai2',false));const id=s.stack[0].targetCardId;
  if(reason==='countered')s.stack=[{...s.stack[0],countered:true}];
  else if(reason==='characteristics changed')s.ai2Graveyard=s.ai2Graveyard.map(c=>c.instanceId===id?{...c,cmc:8}:c);
  else{s=move(s,id,'exile');if(reason==='left and returned')s=move(s,id,'graveyard');}
  s=resolve(s);expect(s.ai2Battlefield).toHaveLength(1);expect(s.pendingCardPick).toBeFalsy();expect(s.pendingResolutionChoice).toBeFalsy();
 });
 it.each(seats)('%s keeps its confirmed target through JSON and seat views after Sun Titan leaves',side=>{
  let s=chooseZoneTriggerTarget(trigger(setup(side)),side+'_Sol Ring');s=move(s,side+'_Sun Titan','exile');
  for(const view of seats)expect(fromView(viewFor(s,view),view)).toEqual(s);
  s=resolve(JSON.parse(JSON.stringify(s)));expect(s.pendingResolutionChoice?.who).toBe(side);
  s=answerResolutionChoice(s,0);expect(s[side+'Battlefield'].map(c=>c.name)).toEqual(['Sol Ring']);
  expect(answerResolutionChoice(s,0)).toBe(s);
 });
 it('restores both target announcement and the optional return without replaying either',async()=>{
  let s=await restore(trigger(setup()));s=chooseZoneTriggerTarget(s,'player_Sol Ring');s=await restore(resolve(s));
  const done=answerResolutionChoice(s,0);expect(done.playerBattlefield.map(c=>c.name)).toEqual(['Sun Titan','Sol Ring']);expect(done.playerGraveyard).toHaveLength(1);
 });
 it('rechecks a restored optional return against a new graveyard object',async()=>{
  let s=resolve(chooseZoneTriggerTarget(trigger(setup()),'player_Sol Ring'));
  s=move(move(s,'player_Sol Ring','exile'),'player_Sol Ring','graveyard');s=await restore(s);
  s=answerResolutionChoice(s,0);expect(s.playerBattlefield).toHaveLength(1);expect(s.stack).toEqual([]);
 });
 it('Celestine chooses using life already gained, then rechecks the limit on resolution',()=>{
  const s=setup('player',true,'Celestine, the Living Saint');s.lifeGainedThisTurn={player:3};
  s.playerGraveyard=[card("Pilgrim's Eye",'player'),card('Anger','player')];
  let waiting=trigger(s,'player','endStep');expect(zoneTargetCandidates(waiting,announcedTriggerSpec(waiting.stack[0]),'player').map(c=>c.name)).toEqual(["Pilgrim's Eye"]);
  waiting=chooseZoneTriggerTarget(waiting,"player_Pilgrim's Eye");waiting={...waiting,lifeGainedThisTurn:{player:2}};
  const done=resolve(waiting);expect(done.playerBattlefield).toHaveLength(1);expect(done.pendingResolutionChoice).toBeFalsy();
 });
 it('life gained in response cannot supply a new target for an already removed Celestine trigger',()=>{
  const s=setup('ai2',false,'Celestine, the Living Saint');s.ai2Graveyard=[card('Anger')];
  const waiting=trigger(s,'ai2','endStep');expect(waiting.stack).toEqual([]);
  expect(applyMutations(waiting,[{type:'CHANGE_LIFE',target:'ai2',amount:4}],'ai2').stack).toEqual([]);
 });
 it('two copies with the same target return that graveyard object only once',()=>{
  let s=trigger(setup('ai2',false));s.stack.push(stackCopy(s.stack[0],'ai2','copied_trigger'));
  s=resolve(resolve(s));expect(s.ai2Battlefield.filter(c=>c.name==='Sol Ring')).toHaveLength(1);expect(s.stack).toEqual([]);
 });
 it('a copied return with a new target follows that target’s graveyard identity',()=>{
  let s=trigger(setup('ai2',false)),original=s.stack[0];s=rememberGraveyardTarget(s,'ai2_Mountain','copied_trigger').state;
  const copy=stackCopy(original,'ai2','copied_trigger',copyTargetPatch(original,['ai2_Mountain'],s));
  expect(copy.targetGraveyardObjectId).not.toBe(original.targetGraveyardObjectId);s.stack.push(copy);
  s=resolve(resolve(s));expect(s.ai2Graveyard).toEqual([]);expect(s.ai2Battlefield.map(c=>c.name)).toEqual(['Sun Titan','Mountain','Sol Ring']);
 });
 it('the shared copy-choice resolver stamps a newly chosen graveyard target',()=>{
  let s=chooseZoneTriggerTarget(trigger(setup()),'player_Sol Ring');const original=s.stack[0];
  s.stack.push({instanceId:'copy_instruction',controller:'player',card:{instanceId:'copy_card',name:'Copy trigger fixture',isAbility:true,
   copyInstruction:{kind:'copy',original}}});
  s=answerResolutionChoice(resolve(s),0);const index=s.pendingResolutionChoice.labels.findIndex(label=>label==='Target Mountain (PLAYER)');
  expect(index).toBeGreaterThanOrEqual(0);s=answerResolutionChoice(s,index);
  expect(s.stack.at(-1).targetGraveyardObjectId).toBe(s.playerGraveyard.find(c=>c.name==='Mountain').graveyardObjectId);
  s=answerResolutionChoice(resolve(s),0);expect(s.playerBattlefield.map(c=>c.name)).toContain('Mountain');
 });
 it('graveyard shroud and ward printed on the target do not act as battlefield abilities',()=>{
  const s=setup();s.playerGraveyard=[{...card('Sol Ring','player'),rulesText:'Shroud\nWard {2}',keywords:['Shroud','Ward']}];
  const waiting=chooseZoneTriggerTarget(trigger(s),'player_Sol Ring');expect(waiting.stack).toHaveLength(1);
  expect(answerResolutionChoice(resolve(waiting),0).playerGraveyard).toEqual([]);
 });
 it.each([
  ['wrong controller',r=>{r.controller='ai';}],['wrong target',r=>{r.payload.item.targetCardId='missing';}],
  ['missing identity',r=>{delete r.payload.item.targetGraveyardObjectId;}],['missing original',r=>{r.payload.item.instanceId='missing';}],
  ['unverified handler',r=>{r.resumeKey='unknown';}],['callback',r=>{r.payload.callback=()=>{};}]
 ])('refuses an unverified saved return choice: %s',(_,change)=>{
  const s=JSON.parse(JSON.stringify(resolve(chooseZoneTriggerTarget(trigger(setup()),'player_Sol Ring'))));
  change(s.pendingResolutionChoice);expect(canRestorePendingRequests(s)).toBe(false);
 });
});
