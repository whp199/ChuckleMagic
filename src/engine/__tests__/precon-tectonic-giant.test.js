import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats} from './precon-helpers';
import {emitEvent} from '../events';
import {observeTargetEvents} from '../targetEvents';
import {announcedTriggerSpec,zoneTargetCandidates,chooseZoneTriggerTarget} from '../zoneTargets';
import {passPriority} from '../priority';
import {resolveScriptedItem} from '../resolution';
import {resumeRequest} from '../requests';
import {applyMutations} from '../mutations';
import {stampPlayerProtection} from '../playerProtection';
import {windowExpiry} from '../phases';
import {castableFromExile} from '../abilities';
const setup=(side='ai2')=>{const s=podState();s[side+'Battlefield']=[card('Tectonic Giant',side)];s[side+'Library']=[card('Forest',side),card('Sol Ring',side),card('Swamp',side)];return s;};
const attack=(s,side='ai2')=>emitEvent(s,{type:'attack',controller:side,subject:s[side+'Battlefield'][0]}).state;
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r;};
describe('Tectonic Giant',()=>{
  it.each(seats)('%s announces its attack mode and damages every opponent',side=>{
    const s=attack(setup(side),side);expect(s.stack).toHaveLength(1);expect(s.stack[0].chosenModes).toEqual([0]);
    const next=resolve(s).state;for(const x of seats)expect(next[x+'Life']).toBe(x===side?40:37);
  });
  it('announces the human mode before priority and keeps that mode locked after a response',()=>{
    let s=setup('player');s.seats.player.kind='human';s=attack(s,'player');expect(passPriority(s).action).toBe('NONE');
    const spec=announcedTriggerSpec(s.stack[0]);expect(zoneTargetCandidates(s,spec,'player').map(c=>c.modeIndex)).toEqual([0,1]);
    s=chooseZoneTriggerTarget(s,'mode_0');expect(s.pendingZoneTarget).toBeNull();expect(s.stack[0].targetCardId).toBeFalsy();
    s=applyMutations(s,[{type:'MOVE_CARD',cardId:'player_Tectonic Giant',to:'graveyard'}],'ai2');
    expect(resolve(s).state.ai3Life).toBe(37);
  });
  it.each(['ai','ai2','ai3'])('an opponent %s targeting it with a spell triggers once',side=>{
    const s=setup('player');s.stack=[{instanceId:'removal',card:card('Terminate',side),controller:side,targetCardId:'player_Tectonic Giant'}];
    const next=observeTargetEvents(s);expect(next.stack).toHaveLength(2);expect(observeTargetEvents(next).stack).toHaveLength(2);expect(resolve(next).state[side+'Life']).toBe(37);
  });
  it('does not react to abilities, its controller’s spells, or spells targeting another creature',()=>{
    for(const [controller,isAbility,id] of [['ai3',true,'ai2_Tectonic Giant'],['ai2',false,'ai2_Tectonic Giant'],['ai3',false,'ai2_Sol Ring']]){
      const s=setup();s.ai2Battlefield.push(card('Sol Ring','ai2'));s.stack=[{instanceId:'source',card:card('Terminate',controller,{isAbility}),controller,targetCardId:id}];
      expect(observeTargetEvents(s).stack).toHaveLength(1);
    }
  });
  it('the card mode exiles two, grants play permission to exactly one, and leaves the other exiled',()=>{
    let s=setup('player');s.seats.player.kind='human';s=chooseZoneTriggerTarget(attack(s,'player'),'mode_1');
    const r=resolve(s);expect(r.state.playerExile.map(c=>c.name)).toEqual(['Forest','Sol Ring']);expect(r.requests[0].labels).toEqual(['Forest','Sol Ring']);
    const next=resumeRequest(r.state,JSON.parse(JSON.stringify(r.requests[0])),0).state;
    expect(next.stack).toHaveLength(0);expect(next.playerLibrary.map(c=>c.name)).toEqual(['Swamp']);
    expect(next.playerExile[0].castPermission).toMatchObject({by:'player',includeLands:true,free:false,expiresAfterTurn:windowExpiry(s,'player','endOfNextTurn')});
    expect(next.playerExile[1].castPermission).toBeUndefined();expect(castableFromExile(next.playerExile[0],next,'player')).toBe(true);
  });
  it('uses the library at resolution and handles fewer than two cards without a failed draw',()=>{
    const s=attack(setup());s.stack[0].chosenModes=[1];s.ai2Library=[card('Forest','ai2')];
    const next=resolve(s).state;expect(next.ai2Exile).toHaveLength(1);expect(next.ai2Exile[0].castPermission).toBeTruthy();expect(next.failedDraw).toBeUndefined();
    s.ai2Library=[];const empty=resolve(s).state;expect(empty.stack).toHaveLength(0);expect(empty.ai2Exile).toHaveLength(0);
  });
  it('countering its trigger exiles nothing',()=>{
    const s=attack(setup());s.stack[0].chosenModes=[1];const next=applyMutations(s,[{type:'COUNTER_STACK_ITEM',stackItemId:s.stack[0].instanceId}],'ai3');
    expect(next.stack).toHaveLength(0);expect(next.ai2Library).toHaveLength(3);expect(next.ai2Exile).toHaveLength(0);
  });
  it('damage respects protection and the source’s last known lifelink',()=>{
    let s=setup();s.ai2Battlefield[0].lifelink=true;s=attack(s);s=stampPlayerProtection(s,'ai3',{everything:true});
    s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_Tectonic Giant',to:'graveyard'}],'ai2');const next=resolve(s).state;
    expect(next.ai3Life).toBe(40);expect(next.ai2Life).toBe(46);
  });
});
