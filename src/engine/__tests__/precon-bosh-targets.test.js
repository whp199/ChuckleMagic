import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats,creature} from './precon-helpers';
import {compileAbilities,triggerTargetSpec} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {answerResolutionChoice} from '../resolutionChoices';
import {viewFor,fromView,swapAction} from '../mirror';
import {zoneTargetCandidates} from '../zoneTargets';
import {validateAiAction} from '../../services/aiValidation';
import {generateDummyActions} from '../../services/dummyAi';
import {stampPlayerProtection} from '../playerProtection';
const name='Bosh, Iron Golem';
const setup=(side='ai2')=>{const s=podState();s.activePlayer=side;s.priorityPlayer=side;s[side+'Battlefield']=[card(name,side),card('Sol Ring',side)];s[side+'ManaPool']={C:3,R:1};return s;};
const action=(s,side,target,cost=side+'_Sol Ring')=>({type:'ACTIVATE_ABILITY',cardId:side+'_'+name,abilityId:compileAbilities(s[side+'Battlefield'][0]).find(a=>a.kind==='activated').id,targetCardId:target,costChoices:{0:[cost]}});
const act=(s,side='ai2',target='ai3',cost)=>fromView(applyAiAction(viewFor(s,side),swapAction(action(s,side,target,cost),side,'ai')).state,side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
describe('Bosh announces any-target damage during activation',()=>{
 it.each(seats)('%s pays its sacrifice and mana only after announcing a target, then damages that player',side=>{
  const target=seats.find(x=>x!==side);let s=act(setup(side),side,target);expect(s.stack[0]).toMatchObject({announcedDamageTarget:true,targetCardId:target});expect(s[side+'Graveyard'][0].name).toBe('Sol Ring');expect(s[target+'Life']).toBe(40);s=resolve(s);expect(s[target+'Life']).toBe(39);expect(s[side+'ManaPool']).toMatchObject({C:0,R:0});
 });
 it.each(['missing','shroud','land','protected player','phased'])('refuses a %s target without paying costs',reason=>{
  let s=setup(),target='victim';s.playerBattlefield=[creature(target)];
  if(reason==='missing')target=null;if(reason==='shroud')s.playerBattlefield[0].shroud=true;
  if(reason==='land')s.playerBattlefield[0].typeLine='Land';if(reason==='phased')s.playerBattlefield[0].phasedOut=true;
  if(reason==='protected player'){target='ai3';s=stampPlayerProtection(s,'ai3',{everything:true});}
  const a=action(s,'ai2',target);expect(validateAiAction(viewFor(s,'ai2'),swapAction(a,'ai2','ai')).ok).toBe(false);
  const done=act(s,'ai2',target);expect(done.stack).toEqual([]);expect(done.ai2Battlefield).toHaveLength(2);expect(done.ai2ManaPool).toEqual(s.ai2ManaPool);
 });
 it('can target itself or any live player, creature, or planeswalker',()=>{
  const s=setup();s.ai3Battlefield=[creature('bear'),card('Daretti, Scrap Savant','ai3',{counters:{loyalty:5}}),card('Forest','ai3')];
  const source=s.ai2Battlefield[0],spec=triggerTargetSpec(compileAbilities(source).find(a=>a.kind==='activated'),source);
  expect(zoneTargetCandidates(s,spec,'ai2').map(c=>c.instanceId)).toEqual([...seats,'ai2_'+name,'bear','ai3_Daretti, Scrap Savant']);
 });
 it('damage to a planeswalker removes loyalty and never damages its controller',()=>{
  const s=setup();s.ai3Battlefield=[card('Daretti, Scrap Savant','ai3',{counters:{loyalty:5}})];const done=resolve(act(s,'ai2','ai3_Daretti, Scrap Savant'));expect(done.ai3Battlefield[0].counters.loyalty).toBe(4);expect(done.ai3Life).toBe(40);
 });
 it.each(['removed','shroud','type changed','player protection'])('keeps the paid cost but fizzles when its target is %s in response',reason=>{
  const s=setup();s.ai3Battlefield=[creature('target',{owner:'ai3'})];let done=act(s,'ai2',reason==='player protection'?'ai3':'target');
  if(reason==='removed')done=applyMutations(done,[{type:'MOVE_CARD',cardId:'target',to:'exile'}],'ai3');
  if(reason==='shroud')done.ai3Battlefield[0].shroud=true;if(reason==='type changed')done.ai3Battlefield[0].typeLine='Artifact';
  if(reason==='player protection')done=stampPlayerProtection(done,'ai3',{everything:true});done=resolve(done);
  expect(done.stack).toEqual([]);expect(done.ai3Life).toBe(40);expect(done.ai2Graveyard.map(c=>c.name)).toEqual(['Sol Ring']);expect(done.logHistory.at(-1)).toContain('no legal damage target');
 });
 it('sacrificing Bosh uses its mana value and resolves after the source has left',()=>{
  const s=resolve(act(setup(),'ai2','ai3','ai2_'+name));expect(s.ai3Life).toBe(32);expect(s.ai2Battlefield.map(c=>c.name)).toEqual(['Sol Ring']);
 });
 it('zero-mana sacrifice resolves without opening a target prompt or dealing damage',()=>{
  const s=setup();s.ai2Battlefield[1]={...s.ai2Battlefield[1],cmc:0};const done=resolve(act(s));expect(done.stack).toEqual([]);expect(done.ai3Life).toBe(40);
 });
 it('source control changes give lifelink to the source’s current controller',()=>{
  const s=setup();s.ai2Battlefield[0].keywords=['Trample','Lifelink'];let done=act(s);done=applyMutations(done,[{type:'GAIN_CONTROL',cardId:'ai2_'+name,controller:'player'}],'player');done=resolve(done);expect(done.ai3Life).toBe(39);expect(done.playerLife).toBe(41);expect(done.ai2Life).toBe(40);
 });
 it('ward triggers on the activation, and declining it does not refund the sacrifice',()=>{
  const s=setup();s.ai3Battlefield=[creature('ward',{owner:'ai3',rulesText:'Ward {2}',keywords:['Ward']})];let done=act(s,'ai2','ward');expect(done.stack.at(-1).ward).toMatchObject({who:'ai2',cost:2});done=resolve(done);expect(done.stack).toEqual([]);expect(done.ai2Graveyard[0].name).toBe('Sol Ring');
 });
 it('Bracers copies the announced damage target and allows a different player target',()=>{
  const s=setup('player');s.playerManaPool.C=4;s.playerBattlefield.push(card("Battlemage's Bracers",'player',{attachedTo:'player_'+name}));
  let done=act(s,'player','ai');done.seats.player.kind='human';done=resolve(done);done=answerResolutionChoice(done,0);
  const index=done.pendingResolutionChoice.labels.findIndex(l=>l==='Target AI3 (AI3)');expect(index).toBeGreaterThan(-1);done=answerResolutionChoice(JSON.parse(JSON.stringify(done)),index);
  expect(done.stack.map(i=>i.targetCardId)).toEqual(['ai','ai3']);done=resolve(resolve(done));expect(done.aiLife).toBe(39);expect(done.ai3Life).toBe(39);expect(done.playerGraveyard.map(c=>c.name)).toEqual(['Sol Ring']);
 });
 it('practice AI includes a legal announced target in its damage activation',()=>{
  const s=setup('ai');const a=generateDummyActions(s).actions.find(a=>a.type==='ACTIVATE_ABILITY');expect(a?.targetCardId).toBeTruthy();expect(validateAiAction(s,a).ok).toBe(true);
 });
});
