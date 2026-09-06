import {describe,it,expect} from 'vitest';
import {preconCard as card,creature,podState,seats} from './precon-helpers';
import {compileAbilities,castableFromExile} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {viewFor,fromView,swapAction} from '../mirror';
import {graveyardTargetSpec,zoneTargetCandidates,chooseZoneTriggerTarget,linkedExileKey} from '../zoneTargets';
import {beginGraveyardResolutionCast,finishResolutionCast} from '../resolutionCast';
import {resolutionCastAllowed} from '../resolutionCastPermission';
import {passPriority} from '../priority';
import {generateDummyActions} from '../../services/dummyAi';
import {eliminateSeat} from '../elimination';
import {validateAiAction} from '../../services/aiValidation';

const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{});expect(r.handled).toBe(true);return r.state;};
const action=(s,side,a)=>fromView(applyAiAction(viewFor(s,side),swapAction(a,side,'ai')).state,side);
const activate=(s,side,name,kind,extra={})=>{
 const c=s[side+'Battlefield'].find(c=>c.name===name);
 const ability=compileAbilities(c).find(a=>a.kind==='activated'&&a.effects?.[0]?.kind===kind);
 return action(s,side,{type:'ACTIVATE_ABILITY',cardId:c.instanceId,abilityId:ability.id,...extra});
};
const spell=(s,side,name,targetCardId)=>action(s,side,{type:'CAST_SPELL',cardId:side+'_'+name,targetCardId});

describe('Dark-Dweller Oracle',()=>{
 it.each(seats)('%s pays one and sacrifices before exiling a card with a this-turn play window',side=>{
  let s=podState();s.activePlayer=side;s.priorityPlayer=side;s[side+'ManaPool']={C:1};
  s[side+'Battlefield']=[card('Dark-Dweller Oracle',side),creature('cost',{owner:side})];s[side+'Library']=[card('Forest',side)];
  s=activate(s,side,'Dark-Dweller Oracle','exileTopSelf',{costChoices:{0:['cost']}});
  expect(s[side+'Graveyard'].some(c=>c.instanceId==='cost')).toBe(true);expect(s[side+'Exile']).toEqual([]);
  s=resolve(s);const ex=s[side+'Exile'][0];expect(ex.name).toBe('Forest');expect(ex.castPermission.includeLands).toBe(true);
  expect(castableFromExile(ex,s,side)).toBe(true);expect(castableFromExile(ex,{...s,turnNumber:s.turnNumber+1},side)).toBe(false);
 });
});

describe('Izzet Chemister',()=>{
 it.each(seats)('%s links a graveyard spell, then sacrifices Chemister and casts it during resolution',side=>{
  let s=podState();s.activePlayer=side;s.priorityPlayer=side;s[side+'ManaPool']={R:3,C:1};
  s[side+'Battlefield']=[card('Izzet Chemister',side,{enteredAt:20})];s[side+'Graveyard']=[card('Explore',side)];
  s[side+'Library']=[card('Forest',side),card('Swamp',side),card('Mountain',side)];
  s=activate(s,side,'Izzet Chemister','graveyardSpell',{targetCardId:side+'_Explore'});
  expect(s[side+'Battlefield'][0].tapped).toBe(true);expect(s[side+'Graveyard']).toHaveLength(1);
  s=resolve(s);expect(s[side+'Exile'][0].linkedExile).toBe(linkedExileKey(s[side+'Battlefield'][0]));
  s[side+'Battlefield']=s[side+'Battlefield'].map(c=>({...c,tapped:false}));s.priorityPlayer=side;
  s=activate(s,side,'Izzet Chemister','castLinkedExile');
  expect(s[side+'Battlefield']).toEqual([]);expect(s[side+'Graveyard'].some(c=>c.name==='Izzet Chemister')).toBe(true);
  s=resolve(s);expect(s.stack.at(-1).card.name).toBe('Explore');expect(s.stack.at(-1).castFrom).toBe('exile');
  expect(s[side+'Exile']).toEqual([]);expect(s.stack.at(-1).card.linkedExile).toBeUndefined();
 });
 it('refuses wrong-zone and opposing graveyard targets before mana or tap costs',()=>{
  const s=podState();s.aiBattlefield=[card('Izzet Chemister','ai')];s.aiManaPool={R:1};s.ai3Graveyard=[card('Explore','ai3')];
  const done=activate(s,'ai','Izzet Chemister','graveyardSpell',{targetCardId:'ai3_Explore'});
  expect(done.aiBattlefield[0].tapped).toBeUndefined();expect(done.aiManaPool.R).toBe(1);expect(done.stack).toEqual([]);
 });
 it('does not link another Chemister’s cards or cards linked before its reentry',()=>{
  let s=podState();s.aiBattlefield=[card('Izzet Chemister','ai',{enteredAt:30})];s.aiManaPool={R:1,C:1};
  s.aiExile=[card('Explore','ai',{linkedExile:'ai_Izzet Chemister:20'})];
  s=resolve(activate(s,'ai','Izzet Chemister','castLinkedExile'));
  expect(s.stack).toEqual([]);expect(s.aiExile[0].castPermission).toBeUndefined();
 });
 it('clears the link when a linked card leaves exile',()=>{
  const s=podState();s.aiExile=[card('Explore','ai',{linkedExile:'old'})];
  const done=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai_Explore',to:'hand'}],'ai');
  expect(done.aiHand[0].linkedExile).toBeUndefined();
 });
});

describe('Dire Fleet Daredevil',()=>{
 it.each(seats)('%s announces an opponent’s spell before priority and grants a paid any-type cast',side=>{
  let s=podState();const opponent=seats.find(x=>x!==side);s.activePlayer=side;s.priorityPlayer=side;
  s[side+'Hand']=[card('Dire Fleet Daredevil',side)];s[side+'ManaPool']={R:1,C:4};
  s[opponent+'Graveyard']=[card('Explore',opponent)];
  s=resolve(spell(s,side,'Dire Fleet Daredevil'));
  expect(s.stack).toHaveLength(1);expect(s.stack[0].targetCardId).toBe(opponent+'_Explore');
  s=resolve(s);const target=s[opponent+'Exile'][0];expect(target.castPermission).toMatchObject({by:side,anyType:true,free:false,exileOnResolve:true});
  expect(castableFromExile(target,s,side)).toBe(true);
  expect(castableFromExile(target,{...s,turnNumber:s.turnNumber+1},side)).toBe(false);
  s.priorityPlayer=side;s=action(s,side,{type:'CAST_SPELL',cardId:target.instanceId});
  expect(s.stack.at(-1)).toMatchObject({controller:side,castFrom:'exile',exileOnResolve:true});
  s.stack.at(-1).countered=true;s=resolve(s);
  expect(s[opponent+'Exile'][0].name).toBe('Explore');expect(s[opponent+'Exile'][0].castPermission).toBeUndefined();
 });
 it('parks a mandatory human target announcement before priority, and rechecks the target on resolution',()=>{
  let s=podState();s.seats.player.kind='human';s.playerHand=[card('Dire Fleet Daredevil','player')];s.ai3Graveyard=[card('Explore','ai3')];
  s.stack=[{instanceId:'cast',card:s.playerHand[0],controller:'player'}];s.playerHand=[];
  s=resolve(s);expect(s.pendingZoneTarget.controller).toBe('player');expect(passPriority(s).action).toBe('NONE');
  expect(resolve(s)).toBe(s);
  expect(validateAiAction(s,{type:'PASS_PHASE'}).ok).toBe(false);
  const spec=graveyardTargetSpec(s.stack[0].card.ability);expect(zoneTargetCandidates(s,spec,'player')[0].name).toBe('Explore');
  s=chooseZoneTriggerTarget(s,'ai3_Explore');expect(s.pendingZoneTarget).toBeNull();
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai3_Explore',to:'hand'}],'ai3');
  s=resolve(s);expect(s.ai3Exile).toEqual([]);expect(s.ai3Hand[0].name).toBe('Explore');
 });
 it('does not put an unfulfillable targeted trigger on the stack',()=>{
  const s=podState();s.stack=[{instanceId:'cast',card:card('Dire Fleet Daredevil','ai2'),controller:'ai2'}];
  expect(resolve(s).stack).toEqual([]);
 });
 it('removes an unfulfillable announcement when its only candidate’s owner leaves',()=>{
  let s=podState();s.seats.player.kind='human';s.ai3Graveyard=[card('Explore','ai3')];
  s.stack=[{instanceId:'cast',card:card('Dire Fleet Daredevil','player'),controller:'player'}];
  s=resolve(s);expect(s.pendingZoneTarget).toBeTruthy();s=eliminateSeat(s,'ai3','concede');
  expect(s.pendingZoneTarget).toBeNull();expect(s.stack).toEqual([]);
 });
 it('still exiles and grants permission after Daredevil leaves, but countering its trigger does neither',()=>{
  let s=podState();s.ai3Graveyard=[card('Explore','ai3')];
  s.stack=[{instanceId:'cast',card:card('Dire Fleet Daredevil','ai2'),controller:'ai2'}];
  s=resolve(s);s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_Dire Fleet Daredevil',to:'graveyard'}],'ai2');
  const countered=resolve({...s,stack:s.stack.map(i=>({...i,countered:true}))});
  expect(countered.ai3Graveyard).toHaveLength(1);expect(countered.ai3Exile).toEqual([]);
  expect(resolve(s).ai3Exile[0].castPermission.by).toBe('ai2');
 });
});

describe('Memory Plunder',()=>{
 it.each(seats)('%s casts an opponent’s sorcery from the graveyard during resolution without mana',side=>{
  let s=podState();const opponent=seats.find(x=>x!==side);s.activePlayer=opponent;s.priorityPlayer=side;s.currentPhase='end';
  s[side+'Hand']=[card('Memory Plunder',side)];s[side+'ManaPool']={B:4};s[opponent+'Graveyard']=[card('Explore',opponent)];
  s[side+'Library']=[card('Forest',side),card('Swamp',side),card('Mountain',side)];
  s=spell(s,side,'Memory Plunder',opponent+'_Explore');expect(s.stack.at(-1).targetCardId).toBe(opponent+'_Explore');
  s=resolve(s);expect(s[opponent+'Graveyard']).toEqual([]);expect(s.stack.at(-1)).toMatchObject({controller:side,castFrom:'graveyard'});
  expect(s[side+'Graveyard'].map(c=>c.name)).toEqual(['Memory Plunder']);
  s.stack.at(-1).countered=true;s=resolve(s);expect(s[opponent+'Graveyard'].map(c=>c.name)).toEqual(['Explore']);
 });
 it('permits declining without moving the target, and ends the temporary casting permission',()=>{
  const s=podState(),target=card('Explore','ai3'),item={instanceId:'plunder',controller:'player',card:card('Memory Plunder','player')};
  s.stack=[item];s.ai3Graveyard=[target];
  const pending=beginGraveyardResolutionCast(s,item,[target]);expect(resolutionCastAllowed(pending,target,'player')).toBe(true);
  const done=finishResolutionCast(pending);expect(done.ai3Graveyard).toEqual([target]);expect(resolutionCastAllowed(done,target,'player')).toBe(false);
  expect(done.playerGraveyard[0].name).toBe('Memory Plunder');
 });
 it('practice mode announces a legal graveyard target for its spell',()=>{
  const s=podState();s.activePlayer='ai';s.priorityPlayer='ai';s.aiHand=[card('Memory Plunder','ai')];s.aiManaPool={B:4};s.ai3Graveyard=[card('Explore','ai3')];
  expect(generateDummyActions(s).actions.find(a=>a.type==='CAST_SPELL')).toMatchObject({targetCardId:'ai3_Explore'});
 });
});
