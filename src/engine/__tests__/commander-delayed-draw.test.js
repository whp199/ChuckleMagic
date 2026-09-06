import { describe, it, expect } from 'vitest';
import { preconCard as card, podState, seats } from './precon-helpers';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations, beginPhaseTriggers } from '../mutations';
import { emitEvent } from '../events';
import { resumeRequest } from '../requests';
import { eliminateSeat } from '../elimination';
import { matchEffect } from '../effects';

const denial = side => ({ name: 'Arcane Denial', typeLine: 'Instant', manaCost: '{1}{U}', cmc: 2,
  instanceId: side+'_denial', owner: side, rulesText: "Counter target spell. Its controller may draw up to two cards at the beginning of the next turn's upkeep.\nYou draw a card at the beginning of the next turn's upkeep." });
const setup = (caster='ai2', victim='ai3', over={}) => {
  const s=podState();s[caster+'Hand']=[denial(caster)];s[caster+'ManaPool']={U:1,C:1};s.priorityPlayer=caster;
  for (const side of seats) s[side+'Library']=['Forest','Swamp','Island'].map(n=>card(n,side));
  s.stack=[{instanceId:'target',controller:victim,card:card('Anger',victim,over)}];
  return fromView(applyAiAction(viewFor(s,caster),swapAction({type:'CAST_SPELL',cardId:caster+'_denial',targetCardId:'target'},caster,'ai')).state,caster);
};
const resolve = s => {const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const nextUpkeep = s => beginPhaseTriggers({...s,activePlayer:'ai3',currentPhase:'upkeep'});
describe('Arcane Denial delayed draws',()=>{
  it.each(seats)('%s counters immediately and both draws use the next turn’s upkeep',caster=>{
    const victim=seats.find(s=>s!==caster);let s=setup(caster,victim);
    expect(s.stack).toHaveLength(2);s=resolve(s);expect(s.stack).toHaveLength(0);
    expect(s[victim+'Graveyard'][0].name).toBe('Anger');expect(s[caster+'Hand']).toHaveLength(0);expect(s[victim+'Hand']).toHaveLength(0);
    expect(s.delayedDraws).toHaveLength(2);expect(s.delayedDraws.every(r=>r.controller===caster)).toBe(true);
    expect(fromView(viewFor(s,'ai3'),'ai3')).toEqual(s);
    s=nextUpkeep(JSON.parse(JSON.stringify(s)));expect(s.stack).toHaveLength(2);expect(s.delayedDraws).toHaveLength(0);
    expect(s.stack.every(i=>i.controller===caster)).toBe(true);
    s=resolve(resolve(s));expect(s[caster+'Hand']).toHaveLength(1);expect(s[victim+'Hand']).toHaveLength(2);
    expect(beginPhaseTriggers(s).stack).toHaveLength(0);
  });
  it.each([0,1,2])('the affected human chooses to draw %s, independently of the caster’s mandatory draw',amount=>{
    let s=resolve(setup('ai2','player'));s.seats.player.kind='human';s=nextUpkeep(s);
    const optional=s.stack.find(i=>i.card.delayedDraw.optional);const r=resolveScriptedItem(s,optional);
    expect(r.requests[0].labels).toEqual(['Do not draw','Draw 1 card','Draw 2 cards']);
    s=resumeRequest(s,JSON.parse(JSON.stringify(r.requests[0])),amount).state;
    expect(s.playerHand).toHaveLength(amount);expect(s.stack).toHaveLength(1);expect(resolve(s).ai2Hand).toHaveLength(1);
  });
  it('does not fire in an additional upkeep of the turn it resolved',()=>{
    const s=resolve(setup());const same=emitEvent({...s,currentPhase:'upkeep'},{type:'upkeep',controller:'ai2'}).state;
    expect(same.stack).toHaveLength(0);expect(same.delayedDraws).toHaveLength(2);expect(nextUpkeep(same).stack).toHaveLength(2);
  });
  it('an uncounterable target still gives both delayed draws',()=>{
    const s=resolve(setup('ai2','ai3',{rulesText:"This spell can't be countered."}));
    expect(s.stack).toHaveLength(1);expect(s.delayedDraws).toHaveLength(2);
  });
  it('a missing target fizzles without drawing or scheduling anything',()=>{
    const s=setup();s.stack=s.stack.filter(i=>i.instanceId!=='target');const next=resolve(s);
    expect(next.delayedDraws || []).toHaveLength(0);expect(next.ai2Hand).toHaveLength(0);
  });
  it('countering your own spell schedules three cards for yourself',()=>{
    let s=nextUpkeep(resolve(setup('ai2','ai2')));s=resolve(resolve(s));expect(s.ai2Hand).toHaveLength(3);
  });
  it('each delayed trigger can be countered independently',()=>{
    let s=nextUpkeep(resolve(setup()));const optional=s.stack.find(i=>i.card.delayedDraw.optional);
    s=applyMutations(s,[{type:'COUNTER_STACK_ITEM',stackItemId:optional.instanceId}],'ai');
    s=resolve(s);expect(s.ai2Hand).toHaveLength(1);expect(s.ai3Hand).toHaveLength(0);expect(s.ai2Graveyard).toHaveLength(1);
  });
  it('the caster leaving removes both of its delayed triggers',()=>{
    const s=eliminateSeat(resolve(setup()),'ai2','concede');expect(s.delayedDraws).toHaveLength(0);
  });
  it('unrelated card names containing deny do not receive a counterspell implementation',()=>{
    expect(matchEffect({name:'Deny Reality',typeLine:'Sorcery',rulesText:'Return target permanent to its owner’s hand.'})).toBeNull();
  });
});
