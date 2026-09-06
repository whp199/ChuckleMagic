import { describe, it, expect } from 'vitest';
import { preconCard as card, podState, seats } from './precon-helpers';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { chooseZoneTriggerTarget, announcedTriggerSpec } from '../zoneTargets';
import { compileAbilities } from '../abilities';
import { effectiveStats } from '../statics';
import { stripUntilEndOfTurn } from '../temporary';
import { stampPlayerProtection } from '../playerProtection';
const cast=(name,side='ai2',human=false)=>{
  const s=podState();s.activePlayer=side;s.priorityPlayer=side;if(human)s.seats[side].kind='human';
  s[side+'Hand']=[card(name,side)];s[side+'ManaPool']={W:5,B:5,C:10};
  for(const other of seats.filter(x=>x!==side))s[other+'Battlefield']=['Anger','Earth-Cult Elemental','Sol Ring','Black Market'].map(n=>card(n,other));
  const pending=fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:side+'_'+name},side,'ai')).state,side);
  expect(pending.stack).toHaveLength(1);return resolveScriptedItem(pending,pending.stack[0]).state;
};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
describe('Primaris Eliminator announces its mode and target',()=>{
  it.each(seats)('%s casts it, then announces a target before its destruction trigger resolves',side=>{
    const s=cast('Primaris Eliminator',side);expect(s.stack).toHaveLength(1);expect(s.stack[0].chosenModes).toEqual([0]);
    const target=s.stack[0].targetCardId;expect(target).toBeTruthy();const next=resolve(s);
    expect(seats.flatMap(who=>next[who+'Battlefield']).some(c=>c.instanceId===target)).toBe(false);
    expect(next[side+'Battlefield'][0].name).toBe('Primaris Eliminator');
  });
  it('the human chooses Hyperfrag and its player target before anyone can respond',()=>{
    let s=cast('Primaris Eliminator','player',true);expect(announcedTriggerSpec(s.stack[0]).zone).toBe('modes');
    s=chooseZoneTriggerTarget(s,'mode_1');expect(s.pendingZoneTarget).toBeTruthy();expect(announcedTriggerSpec(s.stack[0]).zone).toBe('players');
    s=chooseZoneTriggerTarget(s,'ai3');expect(s.pendingZoneTarget).toBeNull();expect(s.ai3Battlefield).toHaveLength(4);
    expect(s.stack[0].targetCardId).toBe('ai3');s=resolve(s);
    expect(s.ai3Battlefield.map(c=>c.name)).toEqual(['Earth-Cult Elemental','Sol Ring','Black Market']);
    expect(effectiveStats(s,s.ai3Battlefield[0])).toMatchObject({power:4,toughness:4});expect(s.aiBattlefield).toHaveLength(4);
    expect(stripUntilEndOfTurn(s.ai3Battlefield[0]).tempToughness).toBeUndefined();
  });
  it('the destruction mode cannot be retargeted after the chosen creature disappears',()=>{
    let s=cast('Primaris Eliminator','player',true);s=chooseZoneTriggerTarget(s,'mode_0');s=chooseZoneTriggerTarget(s,'ai3_Earth-Cult Elemental');
    s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai3_Earth-Cult Elemental',to:'hand'}],'ai3');const next=resolve(s);
    expect(next.ai3Battlefield.map(c=>c.name)).toContain('Anger');expect(next.stack).toHaveLength(0);
  });
  it('the player target becoming protected makes Hyperfrag fail, and source removal does not',()=>{
    let s=cast('Primaris Eliminator','player',true);s=chooseZoneTriggerTarget(chooseZoneTriggerTarget(s,'mode_1'),'ai3');
    const protectedState=stampPlayerProtection(s,'ai3',{everything:true});expect(resolve(protectedState).ai3Battlefield).toHaveLength(4);
    s=applyMutations(s,[{type:'MOVE_CARD',cardId:'player_Primaris Eliminator',to:'exile'}],'ai3');expect(resolve(s).ai3Battlefield).toHaveLength(3);
  });
});
describe('Angel of the Ruins announces up to two targets',()=>{
  it.each(seats)('%s can exile artifacts and enchantments controlled by different opponents',side=>{
    const s=cast('Angel of the Ruins',side);expect(s.stack).toHaveLength(1);expect(s.stack[0].targetCardIds).toHaveLength(2);
    const ids=s.stack[0].targetCardIds;const next=resolve(s);
    expect(seats.flatMap(who=>next[who+'Exile']).filter(c=>ids.includes(c.instanceId))).toHaveLength(2);
    expect(next[side+'Battlefield'][0].name).toBe('Angel of the Ruins');
  });
  it.each([0,1,2])('the human may choose exactly %s targets',count=>{
    let s=cast('Angel of the Ruins','player',true);const ids=['ai_Sol Ring','ai3_Black Market'].slice(0,count);
    s=chooseZoneTriggerTarget(s,ids);expect(s.stack[0].targetCardIds).toEqual(ids);expect(s.pendingZoneTarget).toBeNull();
    const next=resolve(s);expect(seats.flatMap(who=>next[who+'Exile'])).toHaveLength(count);expect(next.stack).toHaveLength(0);
  });
  it('refuses extra, duplicate, nonexistent, nonartifact, or protected targets',()=>{
    const s=cast('Angel of the Ruins','player',true);s.ai3Battlefield.find(c=>c.name==='Sol Ring').shroud=true;
    for(const ids of [['ai_Sol Ring','ai_Black Market','ai2_Sol Ring'],['ai_Sol Ring','ai_Sol Ring'],['missing'],['ai_Anger'],['ai3_Sol Ring']])
      expect(chooseZoneTriggerTarget(s,ids)).toBe(s);
  });
  it('resolves one surviving target after the other leaves, even if the Angel also leaves',()=>{
    let s=chooseZoneTriggerTarget(cast('Angel of the Ruins','player',true),['ai_Sol Ring','ai3_Black Market']);
    s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai_Sol Ring',to:'hand'},{type:'MOVE_CARD',cardId:'player_Angel of the Ruins',to:'exile'}],'ai');
    const next=resolve(s);expect(next.ai3Exile[0].name).toBe('Black Market');expect(next.aiHand[0].name).toBe('Sol Ring');
  });
  it('Plainscycling is paid from the hand, discards the Angel, and searches for a Plains',()=>{
    const s=podState();s.ai2Hand=[card('Angel of the Ruins','ai2')];s.ai2ManaPool={C:2};s.ai2Library=[card('Forest','ai2'),card('Plains','ai2')];
    const source=s.ai2Hand[0],ability=compileAbilities(source).find(a=>a.keyword==='landcycling');
    const pending=fromView(applyAiAction(viewFor(s,'ai2'),swapAction({type:'CYCLE_CARD',cardId:source.instanceId,abilityId:ability.id},'ai2','ai')).state,'ai2');
    expect(pending.ai2Hand).toHaveLength(0);expect(pending.ai2Graveyard[0].name).toBe('Angel of the Ruins');
    const next=resolve(pending);expect(next.ai2Hand[0].name).toBe('Plains');expect(next.ai2Library[0].name).toBe('Forest');
  });
});
