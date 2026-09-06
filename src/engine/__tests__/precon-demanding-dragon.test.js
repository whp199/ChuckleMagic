import { describe, it, expect } from 'vitest';
import { preconCard as card, podState, seats } from './precon-helpers';
import { enterBattlefield, applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { resumeRequest } from '../requests';
import { announceZoneTargets, chooseZoneTriggerTarget, zoneTargetCandidates, announcedTargetSpec } from '../zoneTargets';
import { stampPlayerProtection } from '../playerProtection';
import { eliminateSeat } from '../elimination';
import { viewFor, fromView } from '../mirror';

const setup=(controller='ai2',target='ai3')=>{
  const s=enterBattlefield(podState(),card('Demanding Dragon',controller),controller);
  expect(s.stack).toHaveLength(1);s.stack[0].targetCardId=target;return s;
};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{});expect(r.handled).toBe(true);return r;};

describe('Demanding Dragon',()=>{
  it.each(seats)('%s targets only one opponent, who takes damage when no creature can be sacrificed',controller=>{
    const target=seats.find(s=>s!==controller);const s=setup(controller,target);
    expect(fromView(viewFor(s,'ai3'),'ai3')).toEqual(s);
    const done=resolve(s).state;expect(done[target+'Life']).toBe(35);
    for(const side of seats.filter(s=>s!==target))expect(done[side+'Life']).toBe(40);
    expect(done[controller+'Battlefield'][0].name).toBe('Demanding Dragon');expect(done.stack).toHaveLength(0);
    expect(done.damageToPlayersThisTurn[target]).toBe(5);
  });
  it('announces the human controller’s opponent target before priority; a protected opponent is excluded',()=>{
    let s=setup('player');s.stack[0].targetCardId=null;s.stack[0].zoneTargetAnnounced=false;s.seats.player.kind='human';s=stampPlayerProtection(s,'ai3',{everything:true});
    s=announceZoneTargets(s);expect(s.pendingZoneTarget.controller).toBe('player');
    const item=s.stack[0],spec=announcedTargetSpec(item.card.ability);
    expect(zoneTargetCandidates(s,spec,'player').map(c=>c.instanceId)).toEqual(['ai','ai2']);
    expect(chooseZoneTriggerTarget(s,'player')).toBe(s);expect(chooseZoneTriggerTarget(s,'ai3')).toBe(s);
    s=chooseZoneTriggerTarget(s,'ai2');expect(s.pendingZoneTarget).toBeNull();expect(s.ai2Life).toBe(40);
    expect(resolve(s).state.ai2Life).toBe(35);expect(s.logHistory.at(-1)).not.toContain('graveyard');
  });
  it('the AI controller announces its target before resolution too',()=>{
    let s=setup();s.stack[0].targetCardId=null;s.stack[0].zoneTargetAnnounced=false;s=announceZoneTargets(s);
    expect(s.stack[0].targetCardId).toBeTruthy();expect(s.stack[0].targetCardId).not.toBe('ai2');
    expect(s.stack[0].zoneTargetAnnounced).toBe(true);
  });
  it.each(['protected','departed','self','countered'])('does nothing for a %s target/trigger',kind=>{
    let s=setup();s.ai3Battlefield=[card('Anger','ai3')];
    if(kind==='protected')s=stampPlayerProtection(s,'ai3',{everything:true});
    if(kind==='departed')s=eliminateSeat(s,'ai3');
    if(kind==='self')s.stack[0].targetCardId='ai2';
    if(kind==='countered')s.stack[0].countered=true;
    const before=s.ai3Graveyard.length;const done=resolve(s).state;
    expect(done.ai3Life).toBe(40);expect(done.ai2Life).toBe(40);expect(done.ai3Graveyard).toHaveLength(before);
  });
  it('the targeted human may take the damage while keeping their creature',()=>{
    const s=setup('ai2','player');s.seats.player.kind='human';s.playerBattlefield=[card('Anger','player')];
    const req=resolve(s).requests[0];expect(req.audience).toBe('player');expect(req.labels).toEqual(['Sacrifice Anger','Take 5 damage']);
    expect(s.playerLife).toBe(40);expect(s.playerBattlefield).toHaveLength(1);
    const done=resumeRequest(s,JSON.parse(JSON.stringify(req)),1).state;
    expect(done.playerLife).toBe(35);expect(done.playerBattlefield).toHaveLength(1);expect(done.stack).toHaveLength(0);
  });
  it('sacrificing is not targeting or destruction, and uses the chosen creature’s owner',()=>{
    const s=setup('ai2','player');s.seats.player.kind='human';
    s.playerBattlefield=[card('Anger','ai3',{shroud:true,indestructible:true,regenerationShields:1})];
    const req=resolve(s).requests[0];const done=resumeRequest(s,req,0).state;
    expect(done.playerBattlefield).toHaveLength(0);expect(done.ai3Graveyard[0].name).toBe('Anger');expect(done.playerLife).toBe(40);
  });
  it('phased-out creatures cannot be sacrificed; cheap creatures are sacrificed by the AI',()=>{
    const s=setup();s.ai3Battlefield=[card('Anger','ai3',{phasedOut:true}),card('Dragonmaster Outcast','ai3')];
    const done=resolve(s).state;expect(done.ai3Life).toBe(40);expect(done.ai3Graveyard[0].name).toBe('Dragonmaster Outcast');
    expect(done.ai3Battlefield[0].phasedOut).toBe(true);
  });
  it('the AI may keep a valuable creature and take damage, but sacrifices it to survive',()=>{
    const s=setup();s.ai3Battlefield=[card('Bogardan Hellkite','ai3')];
    expect(resolve(s).state.ai3Life).toBe(35);s.ai3Life=5;
    const done=resolve(s).state;expect(done.ai3Life).toBe(5);expect(done.ai3Graveyard[0].name).toBe('Bogardan Hellkite');
  });
  it.each([false,true])('damage uses the source’s current or last controller for lifelink (left=%s)',left=>{
    let s=setup('ai2','ai');const dragon={...s.ai2Battlefield[0],lifelink:true};s.ai2Battlefield=[];s.ai3Battlefield=[dragon];
    if(left)s=applyMutations(s,[{type:'MOVE_CARD',cardId:dragon.instanceId,to:'graveyard'}],'ai3');
    const done=resolve(s).state;expect(done.aiLife).toBe(35);expect(done.ai3Life).toBe(45);expect(done.ai2Life).toBe(40);
  });
  it('sacrificing a creature emits its death trigger after the Dragon’s ability has finished',()=>{
    const s=setup('ai2','player');s.seats.player.kind='human';s.playerBattlefield=[card('Triplicate Titan','player')];
    const done=resumeRequest(s,resolve(s).requests[0],0).state;
    expect(done.playerLife).toBe(40);expect(done.stack).toHaveLength(1);expect(done.stack[0].card.originalCard.name).toBe('Triplicate Titan');
    expect(done.playerBattlefield).toHaveLength(0);
  });
  it('remembers equipment-granted lifelink when its source dies before the trigger resolves',()=>{
    let s=setup();const dragon=s.ai2Battlefield[0];
    s.ai2Battlefield.push({name:'Lifelink Equipment fixture',instanceId:'ai2_equipment',owner:'ai2',typeLine:'Artifact — Equipment',
      rulesText:'Equipped creature has lifelink.',attachedTo:dragon.instanceId});
    s=applyMutations(s,[{type:'MOVE_CARD',cardId:dragon.instanceId,to:'graveyard'}],'ai2');
    const item=s.stack.find(i=>i.card.originalCard?.name==='Demanding Dragon');s.stack=[item];
    const done=resolve(s).state;expect(done.ai3Life).toBe(35);expect(done.ai2Life).toBe(45);
  });
});
