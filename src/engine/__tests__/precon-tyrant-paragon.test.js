import {describe,it,expect} from 'vitest';
import {preconCard as card,creature,podState,seats} from './precon-helpers';
import {emitEvent} from '../events';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {resolveCombatDamageStep} from '../combatDamage';
import {viewFor,fromView} from '../mirror';
import {chooseZoneTriggerTarget,announcedTriggerSpec,zoneTargetCandidates} from '../zoneTargets';
import {compileAbilities} from '../abilities';
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const artifacts=(side,count)=>Array.from({length:count},(_,i)=>card('Sol Ring',side,{instanceId:side+'_artifact_'+i}));
const hit=(side='ai2',defender='ai3')=>{
  const s=podState();s.activePlayer=side;s.currentPhase='declareBlockers';
  s[side+'Battlefield']=[card('Hellkite Tyrant',side,{attacking:true,attackingPlayer:defender})];
  s[defender+'Battlefield']=[...artifacts(defender,2),card('Anger',defender)];
  return resolveCombatDamageStep(s);
};
describe('Hellkite Tyrant',()=>{
  it.each(seats)('%s steals only the damaged player’s artifacts after priority',side=>{
    const defender=seats.find(x=>x!==side),s=hit(side,defender);
    expect(s[defender+'Life']).toBe(34);expect(s[defender+'Battlefield']).toHaveLength(3);expect(s.stack).toHaveLength(1);
    expect(fromView(viewFor(s,'ai3'),'ai3')).toEqual(s);
    const done=resolve(JSON.parse(JSON.stringify(s)));expect(done[side+'Battlefield']).toHaveLength(3);
    expect(done[defender+'Battlefield'].map(c=>c.name)).toEqual(['Anger']);
    expect(done[side+'Battlefield'].filter(c=>c.name==='Sol Ring').every(c=>c.owner===defender&&c.summoningSickness)).toBe(true);
  });
  it('checks current artifacts, ignores shroud, leaves phased cards, and survives source removal',()=>{
    let s=hit();s.ai3Battlefield[0].shroud=true;s.ai3Battlefield[1].phasedOut=true;
    s.ai3Battlefield.push(card('Arcane Signet','ai3'));s.aiBattlefield=[card('Sol Ring','ai')];
    s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_Hellkite Tyrant',to:'exile'}],'ai2');
    const done=resolve(s);expect(done.ai2Battlefield.map(c=>c.name)).toEqual(['Sol Ring','Arcane Signet']);
    expect(done.ai3Battlefield.map(c=>c.name)).toEqual(['Sol Ring','Anger']);expect(done.aiBattlefield).toHaveLength(1);
  });
  it('permanent theft ends the earlier temporary control expiry and preserves ownership',()=>{
    const s=hit();s.ai3Battlefield[0]={...s.ai3Battlefield[0],owner:'player',controlUntilEndOfTurn:true,controlSourceId:'old'};
    const done=resolve(s),taken=done.ai2Battlefield.find(c=>c.instanceId==='ai3_artifact_0');
    expect(taken.owner).toBe('player');expect(taken.controlUntilEndOfTurn).toBeUndefined();expect(taken.controlSourceId).toBeUndefined();
    const dead=applyMutations(done,[{type:'MOVE_CARD',cardId:taken.instanceId,to:'graveyard'}],'ai2');expect(dead.playerGraveyard[0].instanceId).toBe(taken.instanceId);
  });
  it('a countered combat trigger steals nothing and noncombat damage never triggers it',()=>{
    const s=hit();s.stack[0].countered=true;expect(resolve(s).ai2Battlefield).toHaveLength(1);
    const t=podState();t.ai2Battlefield=[card('Hellkite Tyrant')];
    expect(applyMutations(t,[{type:'CHANGE_LIFE',target:'ai3',amount:-6,isDamage:true,sourceCard:t.ai2Battlefield[0],sourceSide:'ai2'}],'ai2').stack).toEqual([]);
  });
  it.each(seats)('%s must control twenty artifacts both at upkeep and resolution',side=>{
    const s=podState();s[side+'Battlefield']=[card('Hellkite Tyrant',side),...artifacts(side,19)];
    expect(emitEvent(s,{type:'upkeep',controller:side}).state.stack).toEqual([]);
    s[side+'Battlefield'].push(...artifacts(side,1).map(c=>({...c,instanceId:'twentieth'})));
    const trigger=emitEvent(s,{type:'upkeep',controller:side}).state;
    expect(trigger.gameOver).toBeFalsy();expect(trigger.stack).toHaveLength(1);
    const fewer={...trigger,[side+'Battlefield']:trigger[side+'Battlefield'].filter(c=>c.instanceId!=='twentieth')};
    expect(resolve(fewer).gameOver).toBeFalsy();expect(resolve(trigger).gameOver?.winner).toBe(side);
    const countered={...trigger,stack:trigger.stack.map(i=>({...i,countered:true}))};expect(resolve(countered).gameOver).toBeFalsy();
  });
  it('counts tokens and derived artifact types, excludes phased permanents, and checks only its controller’s upkeep',()=>{
    const s=podState();s.ai2Battlefield=[card('Hellkite Tyrant'),...artifacts('ai2',19),card('The Flesh Is Weak'),creature('countered-bear',{owner:'ai2',counters:{'+1/+1':1}})];
    expect(emitEvent(s,{type:'upkeep',controller:'ai3'}).state.stack).toEqual([]);
    const ready=emitEvent(s,{type:'upkeep',controller:'ai2'}).state;expect(ready.stack).toHaveLength(1);expect(resolve(ready).gameOver?.winner).toBe('ai2');
    s.ai2Battlefield.at(-1).phasedOut=true;expect(emitEvent(s,{type:'upkeep',controller:'ai2'}).state.stack).toEqual([]);
    s.ai2Battlefield.push({instanceId:'treasure',name:'Treasure',typeLine:'Token Artifact — Treasure',isToken:true});
    expect(emitEvent(s,{type:'upkeep',controller:'ai2'}).state.stack).toHaveLength(1);
  });
});

const paragon=(side='ai2',human=false)=>{
  const s=podState();if(human)s.seats[side].kind='human';s.currentPhase='declareAttackers';
  s[side+'Battlefield']=[card('Grey Knight Paragon',side)];
  const other=seats.find(x=>x!==side);s[other+'Battlefield']=[creature('demon',{owner:other,typeLine:'Creature — Demon',attacking:true}),creature('bear',{owner:other,attacking:true}),creature('idle',{owner:other})];
  return emitEvent(s,{type:'etb',controller:side,subject:s[side+'Battlefield'][0]}).state;
};
describe('Grey Knight Paragon',()=>{
  it.each(seats)('%s announces its attacking-creature target before the trigger resolves',side=>{
    const s=paragon(side);expect(s.stack).toHaveLength(1);expect(s.stack[0].targetCardId).toBeTruthy();
    const done=resolve(s);expect(seats.flatMap(who=>done[who+'Exile']).map(c=>c.instanceId)).toEqual(['demon']);
  });
  it('human choices refuse nonattackers and protected creatures',()=>{
    const s=paragon('player',true);expect(s.pendingZoneTarget).toBeTruthy();
    expect(chooseZoneTriggerTarget(s,'idle')).toBe(s);s.aiBattlefield[0].shroud=true;
    expect(chooseZoneTriggerTarget(s,'demon')).toBe(s);
    const done=resolve(chooseZoneTriggerTarget(s,'bear'));expect(done.aiGraveyard.map(c=>c.instanceId)).toEqual(['bear']);expect(done.aiExile).toEqual([]);
  });
  it.each(['not attacking','shroud','phased','leaves'])('fizzles when the announced target %s',change=>{
    let s=chooseZoneTriggerTarget(paragon('player',true),'demon');
    if(change==='not attacking')s.aiBattlefield[0].attacking=false;
    if(change==='shroud')s.aiBattlefield[0].shroud=true;
    if(change==='phased')s.aiBattlefield[0].phasedOut=true;
    if(change==='leaves')s=applyMutations(s,[{type:'MOVE_CARD',cardId:'demon',to:'hand'}],'ai');
    const done=resolve(s);expect(done.aiExile).toEqual([]);expect(done.aiGraveyard).toEqual([]);expect(done.stack).toEqual([]);
  });
  it('exiles indestructible Demons and changelings; destroys other creatures with normal protection from destruction',()=>{
    for(const [kind,exiles] of [['demon',true],['changeling',true],['bear',false]]){
      const s=chooseZoneTriggerTarget(paragon('player',true),'demon');
      s.aiBattlefield[0]={...s.aiBattlefield[0],typeLine:kind==='demon'?'Creature — Demon':'Creature — Shapeshifter',rulesText:kind==='changeling'?'Changeling':'',indestructible:true};
      const done=resolve(s);expect(done.aiExile.length).toBe(exiles?1:0);expect(done.aiGraveyard).toEqual([]);
    }
  });
  it('rechecks current creature types and resolves after the Paragon leaves',()=>{
    let s=chooseZoneTriggerTarget(paragon('player',true),'bear');s.aiBattlefield[1].typeLine='Creature — Demon';
    s=applyMutations(s,[{type:'MOVE_CARD',cardId:'player_Grey Knight Paragon',to:'hand'}],'player');
    const done=resolve(s);expect(done.aiExile.map(c=>c.instanceId)).toEqual(['bear']);
  });
  it('has no trigger left on the stack when no attacking creature can be targeted',()=>{
    const s=podState();s.ai2Battlefield=[card('Grey Knight Paragon')];
    const entered=emitEvent(s,{type:'etb',controller:'ai2',subject:s.ai2Battlefield[0]}).state;expect(entered.stack).toEqual([]);
    const ability=compileAbilities(s.ai2Battlefield[0]).find(a=>a.kind==='triggered');
    expect(zoneTargetCandidates(s,announcedTriggerSpec({card:{ability,originalCard:s.ai2Battlefield[0]}}),'ai2')).toEqual([]);
  });
});
