import { describe, it, expect } from 'vitest';
import { preconCard as card, podState, seats } from './precon-helpers';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { bestowCard } from '../bestow';
import { observeTargetEvents } from '../targetEvents';
const counter=(s,id)=>applyMutations(s,[{type:'COUNTER_STACK_ITEM',stackItemId:id}],'ai2');
const spell=(owner='ai3',extra={})=>({instanceId:'original',controller:'ai',card:card('Explore',owner),...extra});
describe('countering immediately removes the stack object',()=>{
  it.each(seats)('sends a spell controlled by another player to %s as owner',owner=>{
    const s=podState();s.stack=[spell(owner)];const next=counter(s,'original');
    expect(next.stack).toHaveLength(0);expect(next[owner+'Graveyard'].map(c=>c.name)).toEqual(['Explore']);
    expect(s.stack).toHaveLength(1);expect(s[owner+'Graveyard']).toHaveLength(0);
  });
  it('removes a buried spell while preserving objects above and below it',()=>{
    const s=podState();const lower={...spell(),instanceId:'lower'},upper={...spell(),instanceId:'upper'};s.stack=[lower,spell(),upper];
    const next=counter(s,'original');expect(next.stack).toEqual([lower,upper]);expect(next.ai3Graveyard).toHaveLength(1);
    const again=counter(next,'original');expect(again.stack).toEqual(next.stack);expect(again.ai3Graveyard).toHaveLength(1);
  });
  it('makes a later counter fizzle instead of countering a different spell or granting Mana Drain mana',()=>{
    const s=podState();s.stack=[{...spell(),instanceId:'lower'},spell(),{instanceId:'drain',controller:'ai2',targetCardId:'original',card:{name:'Mana Drain',owner:'ai2',instanceId:'drain_card',typeLine:'Instant',rulesText:"Counter target spell. At the beginning of your next main phase, add an amount of {C} equal to that spell's mana value."}}];
    const next=counter(s,'original'),r=resolveScriptedItem(next,next.stack.at(-1));
    expect(r.state.stack.map(i=>i.instanceId)).toEqual(['lower']);expect(r.state.delayedMana).toBeUndefined();
  });
  it.each(['ability','trigger','copy'])('a countered %s does not create a graveyard card',kind=>{
    const s=podState();s.stack=[spell('ai3',{[kind==='copy'?'isCopy':kind==='ability'?'isAbility':'isTrigger']:true})];
    const next=counter(s,'original');expect(next.stack).toHaveLength(0);for(const side of seats)expect(next[side+'Graveyard']).toHaveLength(0);
  });
  it('exiles a countered flashback spell immediately and never applies rebound',()=>{
    const s=podState();s.stack=[spell('ai3',{exileOnResolve:true,castFrom:'graveyard'})];
    const next=counter(s,'original');expect(next.ai3Graveyard).toHaveLength(0);expect(next.ai3Exile.map(c=>c.name)).toEqual(['Explore']);expect(next.rebound).toBeUndefined();
  });
  it('restores a bestowed card’s printed creature types in its owner’s graveyard',()=>{
    const s=podState();const printed=card('Nighthowler','ai3');s.stack=[spell('ai3',{card:bestowCard(printed)})];
    const next=counter(s,'original');expect(next.ai3Graveyard[0].typeLine).toBe(printed.typeLine);expect(next.ai3Graveyard[0].bestowed).toBeUndefined();
  });
  it('subsequent ward triggers do not request payment once the original spell is gone',()=>{
    const s=podState();s.ai3Battlefield=[card('Bronze Guardian','ai3'),card('Bronze Guardian','ai3',{instanceId:'second_guardian'})];
    s.stack=[spell('ai2',{targetCardId:'ai3_Bronze Guardian',controller:'ai2',card:card('Terminate','ai2')})];
    const pending=observeTargetEvents(s);expect(pending.stack).toHaveLength(3);
    const first=resolveScriptedItem(pending,pending.stack.at(-1)).state;expect(first.stack).toHaveLength(1);expect(first.stack[0].ward).toBeTruthy();
    first.seats.ai2.kind='human';const final=resolveScriptedItem(first,first.stack[0]);expect(final.requests).toBeUndefined();expect(final.state.stack).toHaveLength(0);expect(final.state.ai2Graveyard).toHaveLength(1);
  });
});
