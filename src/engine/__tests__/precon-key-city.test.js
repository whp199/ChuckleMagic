import {describe,it,expect} from 'vitest';
import {preconCard as card,creature,podState,seats} from './precon-helpers';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {generateDummyActions} from '../../services/dummyAi';
import {resolveScriptedItem} from '../resolution';
import {applyMutations,beginPhaseTriggers} from '../mutations';
import {progressPhase} from '../../services/gameEngine';
import {viewFor,fromView,swapAction} from '../mirror';
import {stripUntilEndOfTurn} from '../temporary';
import {hasKeywordWithStatics} from '../../services/rules';
import {computeStatics} from '../statics';
import {passPriority} from '../priority';

const setup=(side='ai2')=>{
  const s=podState();s.activePlayer=side;s.priorityPlayer=side;
  s[side+'Battlefield']=[card('Key to the City',side),creature('bear',{owner:side}),card('Sol Ring',side)];
  s[side+'Hand']=[card('Forest',side)];s[side+'Library']=[card('Anger',side)];return s;
};
const activate=(s,side='ai2',targetCardId='bear')=>fromView(applyAiAction(viewFor(s,side),swapAction({type:'ACTIVATE_ABILITY',cardId:side+'_Key to the City',targetCardId},side,'ai')).state,side);
const result=s=>resolveScriptedItem(s,s.stack.at(-1));
const resolve=s=>{const r=result(s);expect(r.handled).toBe(true);return r.state;};
const untap=(s,side='ai2')=>applyMutations(s,[{type:'TAP_UNTAP_CARD',cardId:side+'_Key to the City',tapped:false}],side);

describe('Key to the City optional target and discard cost',()=>{
  it.each(seats)('%s pays its tap/discard cost and grants unblockable after priority',side=>{
    const s=activate(setup(side),side);expect(s.stack).toHaveLength(1);expect(s[side+'Hand']).toEqual([]);
    expect(s[side+'Graveyard'][0].name).toBe('Forest');expect(s[side+'Battlefield'][0].tapped).toBe(true);
    const done=resolve(s),bear=done[side+'Battlefield'][1];expect(hasKeywordWithStatics(bear,'unblockable',computeStatics(done))).toBe(true);
    expect(hasKeywordWithStatics(stripUntilEndOfTurn(bear),'unblockable',computeStatics(done))).toBe(false);
  });
  it('can discard with zero targets even when there are creatures on the battlefield',()=>{
    const s=setup('ai');expect(validateAiAction(s,{type:'ACTIVATE_ABILITY',cardId:'ai_Key to the City'}).ok).toBe(true);
    const paid=activate(s,'ai',null);expect(paid.stack).toHaveLength(1);
    const done=resolve(paid);expect(done.aiHand).toEqual([]);expect(done.aiBattlefield[1].unblockable).toBeFalsy();
  });
  it('refuses an illegal target or unpaid discard without tapping the Key',()=>{
    for(const reason of ['artifact','shroud','empty hand']){
      const s=setup('ai');if(reason==='shroud')s.aiBattlefield[1].shroud=true;if(reason==='empty hand')s.aiHand=[];
      const target=reason==='artifact'?'ai_Sol Ring':'bear';
      expect(validateAiAction(s,{type:'ACTIVATE_ABILITY',cardId:'ai_Key to the City',targetCardId:target}).ok).toBe(false);
      const done=activate(s,'ai',target);expect(done.stack).toEqual([]);expect(done.aiBattlefield[0].tapped).toBeFalsy();
    }
  });
  it.each(['countered','target left','target protected'])('keeps costs paid when %s',reason=>{
    const s=activate(setup());if(reason==='countered')s.stack[0].countered=true;
    if(reason==='target left')s.ai2Battlefield=s.ai2Battlefield.filter(c=>c.instanceId!=='bear');
    if(reason==='target protected')s.ai2Battlefield[1].shroud=true;
    const done=resolve(s);expect(done.ai2Graveyard[0].name).toBe('Forest');expect(done.ai2Battlefield[0].tapped).toBe(true);
    expect(done.ai2Battlefield.every(c=>!c.unblockable)).toBe(true);
  });
  it('practice AI uses the Key on its own creature',()=>{
    const s=setup('ai');s.aiManaPool={};s.landsPlayedThisTurn=1;
    const a=generateDummyActions(s).actions.find(a=>a.type==='ACTIVATE_ABILITY');expect(a?.cardId).toBe('ai_Key to the City');expect(a.targetCardId).toBe('bear');
    expect(validateAiAction(s,a).ok).toBe(true);
  });
  it('does not discard the land it just played to activate the Key',()=>{
    const s=setup('ai');s.aiManaPool={};
    const actions=generateDummyActions(s).actions;
    expect(actions).toEqual([{type:'PLAY_LAND',cardId:'ai_Forest'}]);
    const next=applyAiAction(s,actions[0]).state;
    expect(next.aiHand).toEqual([]);
    expect(generateDummyActions(next).actions.some(a=>a.type==='ACTIVATE_ABILITY')).toBe(false);
    expect(next.aiBattlefield.find(c=>c.name==='Key to the City').tapped).toBeFalsy();
  });
});

describe('becoming untapped triggers',()=>{
  it.each(seats)('%s may pay two and draw after an effect untaps the Key',side=>{
    const s=setup(side);s[side+'Battlefield'][0].tapped=true;
    const triggered=untap(s,side);expect(triggered.stack).toHaveLength(1);expect(triggered[side+'Hand']).toHaveLength(1);
    const done=resolve(triggered);expect(done[side+'Hand'].map(c=>c.name)).toEqual(['Forest','Anger']);
    expect(done[side+'Battlefield'].find(c=>c.name==='Sol Ring').tapped).toBe(true);
  });
  it('an already untapped Key, a tapped-to-tapped change, phasing, and lost abilities do not trigger',()=>{
    expect(untap(setup()).stack).toEqual([]);
    const s=setup();s.ai2Battlefield[0].tapped=true;
    expect(applyMutations(s,[{type:'TAP_UNTAP_CARD',cardId:'ai2_Key to the City',tapped:true}],'ai2').stack).toEqual([]);
    s.ai2Battlefield[0].phasedOut=true;expect(untap(s).stack).toEqual([]);
    s.ai2Battlefield[0].phasedOut=false;s.ai2Battlefield.push({instanceId:'song',name:'Song of the Dryads',typeLine:'Enchantment — Aura',rulesText:"Enchant permanent\nEnchanted permanent is a colorless Forest land.",attachedTo:'ai2_Key to the City'});
    expect(untap(s).stack).toEqual([]);
  });
  it('countering or declining the payment leaves mana and library intact',()=>{
    const s=setup();s.ai2Battlefield[0].tapped=true;let triggered=untap(s);triggered.stack[0].countered=true;
    let done=resolve(triggered);expect(done.ai2Library).toHaveLength(1);expect(done.ai2Battlefield[2].tapped).toBeFalsy();
    const poor=setup();poor.ai2Battlefield[0].tapped=true;poor.ai2Battlefield.pop();triggered=untap(poor);done=resolve(triggered);
    expect(done.ai2Library).toHaveLength(1);expect(done.stack).toEqual([]);
  });
  it('offers a human a real payment decision even after the Key leaves',()=>{
    const s=setup('player');s.seats.player.kind='human';s.playerBattlefield[0].tapped=true;
    const triggered=applyMutations(untap(s,'player'),[{type:'MOVE_CARD',cardId:'player_Key to the City',to:'exile'}],'player');
    expect(result(triggered).requests[0]).toMatchObject({type:'payGate',manaCost:'{2}',sourceCardName:'Key to the City'});
  });
  it.each(seats)('%s queues an untap-step trigger and stacks it only at upkeep, surviving JSON and seat changes',side=>{
    const s=setup(side);s[side+'Battlefield'][0].tapped=true;
    s.activePlayer=seats[(seats.indexOf(side)+3)%4];s.currentPhase='end';
    const step=progressPhase(s);expect(step.currentPhase).toBe('untap');expect(step.activePlayer).toBe(side);
    expect(step.stack).toEqual([]);expect(step.pendingUntapTriggers).toHaveLength(1);expect(passPriority(step).action).toBe('NONE');
    expect(fromView(viewFor(step,'ai3'),'ai3')).toEqual(step);
    const upkeep=beginPhaseTriggers(progressPhase(JSON.parse(JSON.stringify(step))));
    expect(upkeep.currentPhase).toBe('upkeep');expect(upkeep.pendingUntapTriggers).toEqual([]);expect(upkeep.stack).toHaveLength(1);
    expect(beginPhaseTriggers(upkeep)).toBe(upkeep);expect(resolve(upkeep)[side+'Hand']).toHaveLength(2);
  });
  it('an untap-step snapshot still triggers if its source leaves before upkeep',()=>{
    const s=setup('ai');s.aiBattlefield[0].tapped=true;s.activePlayer='player';s.currentPhase='end';
    const step=progressPhase(s);step.aiBattlefield=step.aiBattlefield.filter(c=>c.name!=='Key to the City');
    const upkeep=beginPhaseTriggers(progressPhase(step));expect(upkeep.stack).toHaveLength(1);expect(resolve(upkeep).aiHand).toHaveLength(2);
  });
  it('a skipped untap step does not emit an event, and untap triggers keep APNAP order with upkeep triggers',()=>{
    const s=setup('ai');s.aiBattlefield[0].tapped=true;s.aiBattlefield[0].skipNextUntap=true;s.activePlayer='player';s.currentPhase='end';
    const skipped=progressPhase(s);expect(skipped.pendingUntapTriggers).toBeUndefined();
    const other=card('Key to the City','ai3',{tapped:true,rulesText:card('Key to the City').rulesText+"\nUntap this artifact during each other player's untap step."});
    delete s.aiBattlefield[0].skipNextUntap;s.ai3Battlefield=[other];
    s.aiBattlefield.push(card('Skyline Despot','ai'));s.monarch='ai';
    const begun=beginPhaseTriggers(progressPhase(progressPhase(s)));
    expect(begun.stack.map(i=>i.controller)).toEqual(['ai','ai','ai3']);
  });
});
