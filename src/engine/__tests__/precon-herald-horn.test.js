import { describe, it, expect } from 'vitest';
import { preconCard as card, podState, seats } from './precon-helpers';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { applyMutations, beginPhaseTriggers } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { resumeRequest } from '../requests';
import { costAdjustmentFor, effectiveCost } from '../statics';
import { parseManaCost } from '../../services/rules';
const setup=(side='ai2',top='Phyrexian Rager')=>{
  const s=podState();s.activePlayer=side;s.currentPhase='upkeep';
  s[side+'Battlefield']=[card("Herald's Horn",side,{chosenType:'Horror'}),card('Chasm Skulker',side)];
  s[side+'Library']=[card(top,side),card('Forest',side)];return beginPhaseTriggers(s);
};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r;};
describe("Herald's Horn",()=>{
  it.each(seats)('%s gets a separate upkeep trigger, reveals a matching creature, and puts it into hand',side=>{
    const s=setup(side);expect(s.stack).toHaveLength(1);expect(s[side+'Hand']).toHaveLength(0);
    const next=resolve(s).state;expect(next[side+'Hand'].map(c=>c.name)).toEqual(['Phyrexian Rager']);
    expect(next[side+'Library'].map(c=>c.name)).toEqual(['Forest']);expect(next.stack).toHaveLength(0);
    expect(next[side+'Battlefield'].find(c=>c.name==='Chasm Skulker').counters?.['+1/+1'] || 0).toBe(0);expect(next.logHistory.some(l=>/reveals Phyrexian Rager/.test(l))).toBe(true);
  });
  it.each([0,1])('the human sees the top creature and may take it or leave it (%s)',choice=>{
    const s=setup('player');s.seats.player.kind='human';const r=resolve(s);
    expect(r.requests[0].labels[0]).toContain('Phyrexian Rager');expect(s.playerLibrary).toHaveLength(2);
    const next=resumeRequest(JSON.parse(JSON.stringify(s)),JSON.parse(JSON.stringify(r.requests[0])),choice).state;
    expect(next.playerHand).toHaveLength(choice===0?1:0);expect(next.playerLibrary).toHaveLength(choice===0?1:2);
    if(choice===1)expect(next.logHistory.join(' ')).not.toContain('Phyrexian Rager');
  });
  it('a nonmatching card is shown privately and stays on top without drawing',()=>{
    const s=setup('player','Forest');s.seats.player.kind='human';const r=resolve(s);
    expect(r.requests[0].labels).toHaveLength(1);expect(r.requests[0].labels[0]).toContain('Forest');
    const next=resumeRequest(s,r.requests[0],0).state;expect(next.playerLibrary).toHaveLength(2);expect(next.playerHand).toHaveLength(0);
    expect(next.logHistory.join(' ')).not.toContain('Forest');
  });
  it('empty libraries neither draw nor lose the game',()=>{
    const s=setup();s.ai2Library=[];const next=resolve(s).state;expect(next.ai2DeckedOut).not.toBe(true);expect(next.gameOver).toBeFalsy();
  });
  it('countering the trigger leaves the library untouched',()=>{
    const s=setup();const next=applyMutations(s,[{type:'COUNTER_STACK_ITEM',stackItemId:s.stack[0].instanceId}],'ai3');
    expect(next.ai2Library).toHaveLength(2);expect(next.ai2Hand).toHaveLength(0);
  });
  it('retains the chosen type after its source leaves',()=>{
    let s=setup();s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_Herald\'s Horn',to:'exile'}],'ai3');
    expect(resolve(s).state.ai2Hand[0].name).toBe('Phyrexian Rager');
  });
  it('the AI chooses a type when the actual spell enters and gets the matching discount',()=>{
    const s=podState();s.ai2Hand=[card("Herald's Horn",'ai2')];s.ai2ManaPool={C:3};s.ai2Library=[card('Scourge of Valkas','ai2')];
    const pending=fromView(applyAiAction(viewFor(s,'ai2'),swapAction({type:'CAST_SPELL',cardId:"ai2_Herald's Horn"},'ai2','ai')).state,'ai2');
    const next=resolve(pending).state;expect(next.ai2Battlefield[0].chosenType).toBe('Dragon');
    expect(costAdjustmentFor(card('Scourge of Valkas','ai2'),next,'ai2')).toBe(-1);
    expect(costAdjustmentFor(card('Scourge of Valkas','ai3'),next,'ai3')).toBe(0);
    expect(costAdjustmentFor(card('Phyrexian Rager','ai2'),next,'ai2')).toBe(0);
  });
  it('the cost reduction recognizes changeling, preserves colored mana, and disappears with a phased source',()=>{
    const s=setup();const changeling={name:'Changeling',typeLine:'Creature — Shapeshifter',keywords:['Changeling'],manaCost:'{G}'};
    expect(costAdjustmentFor(changeling,s,'ai2')).toBe(-1);
    expect(effectiveCost(changeling,parseManaCost('{G}'),s,'ai2')).toMatchObject({generic:0,pips:{G:1}});
    s.ai2Battlefield[0].phasedOut=true;expect(costAdjustmentFor(changeling,s,'ai2')).toBe(0);
  });
});
