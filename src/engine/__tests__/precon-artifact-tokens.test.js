import { describe, it, expect } from 'vitest';
import { preconCard as card, podState, seats } from './precon-helpers';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { effectiveStats } from '../statics';
import { hasKeyword } from '../../services/rules';

const resolve = s => {
  const result = resolveScriptedItem(s, s.stack.at(-1), {});
  expect(result.handled).toBe(true); return result.state;
};

describe('printed artifact token effects', () => {
  it.each(seats)('%s’s Triplicate Titan makes three distinct Golems after its death trigger resolves', side => {
    const s = podState(); const titan = card('Triplicate Titan', side); s[`${side}Battlefield`] = [titan];
    const pending = applyMutations(s, [{ type: 'MOVE_CARD', cardId: titan.instanceId, to: 'graveyard' }], side);
    expect(pending[`${side}Battlefield`]).toEqual([]); expect(pending.stack).toHaveLength(1);
    const done = resolve(pending); const tokens = done[`${side}Battlefield`];
    expect(tokens).toHaveLength(3);
    expect(tokens.every(c => c.isToken && /Artifact Creature.*Golem/.test(c.typeLine))).toBe(true);
    expect(tokens.map(c => effectiveStats(done, c))).toEqual(Array.from({ length: 3 }, () => ({ power: 3, toughness: 3 })));
    for (const keyword of ['flying', 'vigilance', 'trample']) expect(tokens.filter(c => hasKeyword(c, keyword))).toHaveLength(1);
    expect(tokens.every(c => ['flying', 'vigilance', 'trample'].filter(k => hasKeyword(c, k)).length === 1)).toBe(true);
  });

  it.each(seats)('%s pays Digsite Engineer before the artifact resolves; its Construct grows and shrinks with artifacts', side => {
    const s = podState(); s.activePlayer = side; s.priorityPlayer = side;
    s[`${side}Battlefield`] = [card('Digsite Engineer', side)];
    s[`${side}Hand`] = [card('Sol Ring', side)]; s[`${side}ManaPool`] = { C: 3 };
    const action = { type: 'CAST_SPELL', cardId: `${side}_Sol Ring` };
    let done = fromView(applyAiAction(viewFor(s, side), swapAction(action, side, 'ai')).state, side);
    expect(done.stack).toHaveLength(2);
    done = resolve(done);
    const token = done[`${side}Battlefield`].find(c => c.isToken);
    expect(token).toBeTruthy();
    expect(effectiveStats(done, token)).toEqual({ power: 1, toughness: 1 });
    expect(Object.values(done[`${side}ManaPool`]).reduce((n, x) => n + x, 0)).toBe(0);
    done = resolve(done);
    expect(effectiveStats(done, token)).toEqual({ power: 2, toughness: 2 });
    done = applyMutations(done, [{ type: 'MOVE_CARD', cardId: `${side}_Sol Ring`, to: 'graveyard' }], side);
    expect(effectiveStats(done, token)).toEqual({ power: 1, toughness: 1 });
  });

  it('does not make a Construct when the two-mana payment cannot be made', () => {
    const s = podState(); s.activePlayer = 'ai'; s.priorityPlayer = 'ai';
    s.aiBattlefield = [card('Digsite Engineer', 'ai')];
    s.aiHand = [card('Sol Ring', 'ai')]; s.aiManaPool = { C: 1 };
    const pending = applyAiAction(s, { type: 'CAST_SPELL', cardId: 'ai_Sol Ring' }).state;
    const done = resolve(pending);
    expect(done.aiBattlefield.filter(c => c.isToken)).toEqual([]);
    expect(done.stack).toHaveLength(1);
  });

  it.each(seats)('%s does not create a phantom Digsite trigger for a nonartifact spell',side=>{
    const s=podState();s.activePlayer=side;s.priorityPlayer=side;
    s[side+'Battlefield']=[card('Digsite Engineer',side)];s[side+'Hand']=[card('Chain Reaction',side)];s[side+'ManaPool']={R:2,C:4};
    const done=fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:side+'_Chain Reaction'},side,'ai')).state,side);
    expect(done.stack).toHaveLength(1);expect(done.stack[0].card.name).toBe('Chain Reaction');
    expect(done.logHistory.some(l=>/Digsite Engineer.*trigger/.test(l))).toBe(false);
  });

  it.each(seats)('%s still gets a Digsite trigger for an artifact creature',side=>{
    const s=podState();s.activePlayer=side;s.priorityPlayer=side;
    s[side+'Battlefield']=[card('Digsite Engineer',side)];s[side+'Hand']=[card('Myr Battlesphere',side)];s[side+'ManaPool']={C:9};
    const done=fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:side+'_Myr Battlesphere'},side,'ai')).state,side);
    expect(done.stack).toHaveLength(2);expect(done.stack[1].card.originalCard.name).toBe('Digsite Engineer');
    expect(resolve(done)[side+'Battlefield'].filter(c=>c.isToken)).toHaveLength(1);
  });
});
