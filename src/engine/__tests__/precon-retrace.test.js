import { describe, it, expect } from 'vitest';
import { preconCard as card, podState, seats } from './precon-helpers';
import { applyAiAction } from '../aiExecutor';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { additionalCastCosts, graveyardCastOption, ghostHandEntries, castDiscardCandidates, castDiscardSelection } from '../abilities';

const setup = (side = 'ai') => {
  const s = podState(); s.activePlayer = s.priorityPlayer = side;
  s[`${side}Graveyard`] = [card('Throes of Chaos', side)];
  s[`${side}Hand`] = [card('Mountain', side), card('Skyline Despot', side)];
  s[`${side}Library`] = [card('Sol Ring', side), card('Island', side)];
  s[`${side}Battlefield`] = [card('Prosper, Tome-Bound', side)];
  s[`${side}ManaPool`] = { C: 3, R: 1 };
  s.landsPlayedThisTurn = 1;
  return s;
};
const cast = (s, side = 'ai', fields = {}) => fromView(applyAiAction(viewFor(s, side), swapAction({
  type: 'CAST_SPELL', cardId: `${side}_Throes of Chaos`, ...fields
}, side, 'ai')).state, side);
const resolve = s => {
  const result = resolveScriptedItem(s, s.stack.at(-1), {});
  expect(result.handled).toBe(true); return result.state;
};

describe('Throes of Chaos retrace', () => {
  it.each(seats)('%s pays 3R and a land, cascades, and can retrace again after resolution', side => {
    const s = setup(side);
    const paid = cast(s, side);
    expect(paid[`${side}Hand`].map(c => c.name)).toEqual(['Skyline Despot']);
    expect(paid[`${side}Graveyard`].map(c => c.name)).toEqual(['Mountain']);
    expect(Object.values(paid[`${side}ManaPool`]).reduce((a,b) => a+b, 0)).toBe(0);
    expect(paid.stack[0].castFrom).toBe('graveyard');
    expect(paid.stack[0].exileOnResolve).toBeUndefined();
    expect(paid.stack.map(i => i.card.name)).toEqual(['Throes of Chaos', 'Throes of Chaos Cascade']);
    expect(paid[`${side}Battlefield`].some(c => c.name === 'Treasure')).toBe(false);
    const finished = resolve(resolve(resolve(paid)));
    expect(finished[`${side}Battlefield`].some(c => c.name === 'Sol Ring')).toBe(true);
    expect(finished[`${side}Graveyard`].some(c => c.name === 'Throes of Chaos')).toBe(true);
    finished[`${side}ManaPool`] = { C: 3, R: 1 };
    expect(cast(finished, side).stack).toEqual([]);
    finished[`${side}Hand`].push(card('Forest', side));
    const repeated = cast(finished, side);
    expect(repeated.stack).toHaveLength(2);
    expect(repeated[`${side}Graveyard`].some(c => c.name === 'Forest')).toBe(true);
  });

  it('does not charge the retrace discard when cast from hand', () => {
    const s = setup(); s.aiHand.push(s.aiGraveyard.pop());
    expect(additionalCastCosts(s.aiHand.at(-1), s, 'ai')).toEqual([]);
    expect(cast(s).aiHand.map(c => c.name)).toEqual(['Mountain', 'Skyline Despot']);
  });

  it.each(['missing land', 'nonland choice', 'duplicate choice', 'opponent card', 'missing mana'])('refuses %s without spending anything', reason => {
    const s = setup(); const fields = {};
    if (reason === 'missing land') s.aiHand.shift();
    if (reason === 'nonland choice') fields.discardIds = [s.aiHand[1].instanceId];
    if (reason === 'duplicate choice') fields.discardIds = [s.aiHand[0].instanceId, s.aiHand[0].instanceId];
    if (reason === 'opponent card') { s.ai2Hand = [card('Forest')]; fields.discardIds = [s.ai2Hand[0].instanceId]; }
    if (reason === 'missing mana') s.aiManaPool = { C: 3 };
    const result = cast(s, 'ai', fields);
    expect(result.stack).toEqual([]);
    expect(result.aiHand).toEqual(s.aiHand);
    expect(result.aiGraveyard).toEqual(s.aiGraveyard);
    expect(result.aiManaPool).toEqual(s.aiManaPool);
    if (reason !== 'missing mana') expect(validateAiAction(s, { type: 'CAST_SPELL', cardId: s.aiGraveyard[0].instanceId, ...fields }).ok).toBe(false);
  });

  it('keeps normal sorcery timing and only offers lands from the caster’s hand', () => {
    const s = setup(); const source = s.aiGraveyard[0];
    expect(graveyardCastOption(source).keyword).toBe('retrace');
    expect(ghostHandEntries(s, 'ai').map(e => e.card.name)).toContain(source.name);
    expect(castDiscardCandidates(source, s, 'ai').map(c => c.name)).toEqual(['Mountain']);
    expect(castDiscardSelection(source, s, 'ai', [s.aiHand[0].instanceId]).ok).toBe(true);
    const action = { type: 'CAST_SPELL', cardId: source.instanceId, graveyardMode: 'printed-retrace' };
    expect(validateAiAction(s, action).ok).toBe(true);
    expect(validateAiAction({ ...s, activePlayer: 'ai3' }, action).ok).toBe(false);
    expect(generateDummyActions(s).actions).toContainEqual(action);
    s.landsPlayedThisTurn = 0;
    expect(generateDummyActions(s).actions).not.toContainEqual(action);
  });

  it('returns a countered retrace spell to the graveyard and keeps its paid land discarded', () => {
    const paid = cast(setup()); paid.stack.pop(); paid.stack[0].countered = true;
    const done = resolve(paid);
    expect(done.aiGraveyard.map(c => c.name)).toEqual(['Mountain', 'Throes of Chaos']);
    expect(done.aiExile).toEqual([]);
  });

  it('also gives the AI Faithless Looting’s printed flashback cost and exile replacement', () => {
    const s = setup(); s.aiGraveyard = [card('Faithless Looting', 'ai')];
    s.aiManaPool = { C: 2, R: 1 };
    const paid = applyAiAction(s, { type: 'CAST_SPELL', cardId: s.aiGraveyard[0].instanceId }).state;
    expect(paid.stack[0].castFrom).toBe('graveyard');
    expect(paid.stack[0].exileOnResolve).toBe(true);
    paid.stack[0].countered = true;
    expect(resolve(paid).aiExile.map(c => c.name)).toEqual(['Faithless Looting']);
  });
});
