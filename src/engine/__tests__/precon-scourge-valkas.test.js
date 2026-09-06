import { describe, it, expect } from 'vitest';
import { preconCard as card, podState, seats } from './precon-helpers';
import { enterBattlefield, applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { announcedTargetSpec, zoneTargetCandidates, chooseZoneTriggerTarget } from '../zoneTargets';
import { stampPlayerProtection } from '../playerProtection';
import { effectiveStats } from '../statics';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';

const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{});expect(r.handled).toBe(true);return r.state;};
const setup=(side='ai2')=>enterBattlefield(podState(),card('Scourge of Valkas',side),side);

describe('Scourge of Valkas entry triggers',()=>{
  it.each(seats)('%s stacks its own entry and counts Dragons when resolving',side=>{
    let s=setup(side);expect(s.stack).toHaveLength(1);expect(s.stack[0].targetCardId).toBeTruthy();
    const target=seats.find(x=>x!==side);s.stack[0].targetCardId=target;
    s[side+'Battlefield'].push(card('Savage Ventmaw',side));s=resolve(s);
    expect(s[target+'Life']).toBe(38);expect(s[side+'Life']).toBe(40);
  });
  it('announces any target before priority and respects the trigger source’s protection restrictions',()=>{
    const s=podState();s.seats.player.kind='human';s.ai3Battlefield=[card('Anger','ai3',{tempProtection:['red']}),card('Savage Ventmaw','ai3')];
    const t=enterBattlefield(s,card('Scourge of Valkas','player'),'player');expect(t.pendingZoneTarget.controller).toBe('player');
    const item=t.stack[0],spec=announcedTargetSpec(item.card.ability,item.instanceId,item.card.originalCard);
    const targets=zoneTargetCandidates(t,spec,'player');expect(targets.map(c=>c.instanceId)).toContain('ai3_Savage Ventmaw');
    expect(targets.map(c=>c.instanceId)).not.toContain('ai3_Anger');expect(targets.filter(c=>c.isPlayerTarget)).toHaveLength(4);
    const chosen=chooseZoneTriggerTarget(t,'ai3_Savage Ventmaw');expect(chosen.pendingZoneTarget).toBeNull();
    expect(chosen.ai3Battlefield[1].damageMarked||0).toBe(0);
    expect(resolve(chosen).ai3Battlefield[1].damageMarked).toBe(1);
  });
  it('another Dragon deals its own trigger’s damage, including its lifelink',()=>{
    let s=setup();s.stack=[];s=enterBattlefield(s,card('Savage Ventmaw','ai2',{lifelink:true}),'ai2');
    expect(s.stack).toHaveLength(1);s.stack[0].targetCardId='ai3';s=resolve(s);
    expect(s.ai3Life).toBe(38);expect(s.ai2Life).toBe(42);
  });
  it('a green entering Dragon’s damage can be prevented even though the red trigger could target that creature',()=>{
    let s=setup();s.stack=[];s.ai3Battlefield=[card('Bogardan Hellkite','ai3',{tempProtection:['green']})];
    s=enterBattlefield(s,card('Savage Ventmaw','ai2'),'ai2');s.stack[0].targetCardId='ai3_Bogardan Hellkite';
    expect(resolve(s).ai3Battlefield[0].damageMarked||0).toBe(0);
  });
  it('does not trigger for other players’ Dragons or its controller’s non-Dragons',()=>{
    let s=setup();s.stack=[];expect(enterBattlefield(s,card('Savage Ventmaw','ai3'),'ai3').stack).toHaveLength(0);
    expect(enterBattlefield(s,card('Anger','ai2'),'ai2').stack).toHaveLength(0);
  });
  it('changelings trigger it and count toward its damage',()=>{
    let s=setup();s.stack=[];s=enterBattlefield(s,card('Anger','ai2',{keywords:['Changeling']}),'ai2');
    expect(s.stack).toHaveLength(1);s.stack[0].targetCardId='ai3';expect(resolve(s).ai3Life).toBe(38);
  });
  it('rechecks its selected target and never substitutes another one',()=>{
    let s=setup();s.stack[0].targetCardId='ai3';s=stampPlayerProtection(s,'ai3',{everything:true});
    const done=resolve(s);expect(seats.map(x=>done[x+'Life'])).toEqual([40,40,40,40]);
  });
  it('a countered entry trigger deals no damage',()=>{
    const s=setup();s.stack[0].countered=true;expect(seats.map(x=>resolve(s)[x+'Life'])).toEqual([40,40,40,40]);
  });
  it('remembers the entering creature’s source properties if it leaves before damage',()=>{
    let s=setup();s.stack=[];s=enterBattlefield(s,card('Savage Ventmaw','ai2',{lifelink:true}),'ai2');s.stack[0].targetCardId='ai3';
    s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_Savage Ventmaw',to:'graveyard'}],'ai2');s=resolve(s);
    expect(s.ai3Life).toBe(39);expect(s.ai2Life).toBe(41);
  });
  it('damage removes loyalty from a planeswalker target',()=>{
    let s=setup();s.ai3Battlefield=[card('Daretti, Scrap Savant','ai3',{counters:{loyalty:3}})];s.stack[0].targetCardId='ai3_Daretti, Scrap Savant';
    s=resolve(s);expect(s.ai3Battlefield[0].counters.loyalty).toBe(2);
  });
  it('the red-mana activation still boosts its own power',()=>{
    let s=setup('ai');s.stack=[];s.priorityPlayer='ai';s.aiManaPool={R:1};
    const source=s.aiBattlefield[0],ability=compileAbilities(source).find(a=>a.kind==='activated');
    s=applyAiAction(s,{type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:ability.id}).state;
    expect(s.aiManaPool.R||0).toBe(0);expect(s.stack).toHaveLength(1);s=resolve(s);
    expect(effectiveStats(s,s.aiBattlefield[0]).power).toBe(5);
  });
});
