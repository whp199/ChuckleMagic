import { describe, it, expect } from 'vitest';
import { preconCard as card, podState, seats } from './precon-helpers';
import { applyAiAction } from '../aiExecutor';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations, enterBattlefield } from '../mutations';
import { compileAbilities, graveyardCastOption, ghostHandEntries, castExileCandidates } from '../abilities';

const setup = side => {
  const s = podState(); s.activePlayer = s.priorityPlayer = side;
  s[`${side}Graveyard`] = ['Woe Strider','Sol Ring','Mountain','Island','Forest','Anger'].map(name => card(name, side));
  s[`${side}ManaPool`] = { C: 3, B: 2 }; s[`${side}Library`] = [card('Swamp', side)];
  return s;
};
const cast = (s, side, fields = {}) => fromView(applyAiAction(viewFor(s, side), swapAction({
  type: 'CAST_SPELL', cardId: `${side}_Woe Strider`, ...fields
}, side, 'ai')).state, side);
const resolve = s => { const r = resolveScriptedItem(s, s.stack.at(-1), {}); expect(r.handled).toBe(true); return r.state; };
describe('Woe Strider escape costs and counters', () => {
  it.each(seats)('%s pays 3BB and exiles four other cards before resolving with two counters and its Goat', side => {
    const s = setup(side), exileIds = ['Sol Ring','Mountain','Island','Forest'].map(name => `${side}_${name}`);
    const paid = cast(s, side, { exileIds });
    expect(paid.stack).toHaveLength(1); expect(paid.stack[0].card.escaped).toBe(true);
    expect(paid[`${side}Graveyard`].map(c => c.name)).toEqual(['Anger']);
    expect(paid[`${side}Exile`].map(c => c.instanceId)).toEqual(exileIds);
    expect(Object.values(paid[`${side}ManaPool`]).reduce((a,b) => a+b, 0)).toBe(0);
    const done = resolve(paid), source = done[`${side}Battlefield`].find(c => c.name === 'Woe Strider');
    // EDHREC cluster 179 — the permanent remembers it escaped (Uro's "unless
    // it escaped"); the stamp still goes with any zone change (below).
    expect(source.counters).toEqual({ '+1/+1': 2 }); expect(source.escaped).toBe(true);
    expect(done[`${side}Battlefield`].find(c => c.isToken)).toMatchObject({ name: 'Goat Token', power: 0, toughness: 1 });
    const death = applyMutations(done, [{ type: 'MOVE_CARD', cardId: source.instanceId, to: 'graveyard' }], side);
    const returnee = death[`${side}Graveyard`].find(c => c.instanceId === source.instanceId);
    expect(enterBattlefield(death, returnee, side)[`${side}Battlefield`].find(c => c.instanceId === source.instanceId).counters).toEqual({});
  });
  it('does not pay escape costs or get escape counters when cast from hand', () => {
    const s = setup('ai'), source = s.aiGraveyard.shift(); s.aiHand = [source]; s.aiManaPool = { C: 2, B: 1 };
    const done = resolve(cast(s, 'ai'));
    expect(done.aiExile).toEqual([]);
    expect(done.aiBattlefield.find(c => c.name === 'Woe Strider').counters).toEqual({});
  });
  it.each(['too few cards','self','duplicate','opponent','too many','missing mana'])('rejects %s without spending mana or exiling costs', reason => {
    const s = setup('ai'); const fields = {};
    const legal = s.aiGraveyard.slice(1,5).map(c => c.instanceId);
    if (reason === 'too few cards') s.aiGraveyard = s.aiGraveyard.slice(0,4);
    if (reason === 'self') fields.exileIds = [s.aiGraveyard[0].instanceId, ...legal.slice(0,3)];
    if (reason === 'duplicate') fields.exileIds = [legal[0],legal[0],legal[1],legal[2]];
    if (reason === 'opponent') { s.ai3Graveyard = [card('Swamp','ai3')]; fields.exileIds = [s.ai3Graveyard[0].instanceId,...legal.slice(0,3)]; }
    if (reason === 'too many') fields.exileIds = s.aiGraveyard.slice(1).map(c => c.instanceId);
    if (reason === 'missing mana') s.aiManaPool = { C: 3, B: 1 };
    const done = cast(s, 'ai', fields);
    expect(done.stack).toEqual([]); expect(done.aiGraveyard).toEqual(s.aiGraveyard);
    expect(done.aiManaPool).toEqual(s.aiManaPool); expect(done.aiExile).toEqual([]);
    if (reason !== 'missing mana') expect(validateAiAction(s, { type: 'CAST_SPELL', cardId: 'ai_Woe Strider', ...fields }).ok).toBe(false);
  });
  it('keeps sorcery timing, exposes the graveyard cast, and the practice AI plans its real cost', () => {
    const s = setup('ai'), source = s.aiGraveyard[0];
    expect(graveyardCastOption(source)).toMatchObject({ keyword: 'escape', counters: 2 });
    expect(castExileCandidates(source, s, 'ai')).toHaveLength(5);
    expect(ghostHandEntries(s, 'ai').some(e => e.card.name === source.name)).toBe(true);
    const action = { type: 'CAST_SPELL', cardId: source.instanceId, graveyardMode: 'printed-escape' };
    expect(generateDummyActions(s).actions).toContainEqual(action);
    expect(validateAiAction({ ...s, activePlayer: 'ai3' }, action).ok).toBe(false);
    expect(compileAbilities(source).filter(a => a.kind === 'activated')).toHaveLength(1);
  });
  it('keeps its paid cards exiled when countered and can escape again later', () => {
    const s = setup('ai'), paid = cast(s, 'ai'); paid.stack[0].countered = true;
    const done = resolve(paid);
    expect(done.aiExile).toHaveLength(4);
    expect(done.aiGraveyard.some(c => c.name === 'Woe Strider')).toBe(true);
    done.aiGraveyard.push(...['Mountain','Island','Forest'].map(name => card(name,'ai', { instanceId: `new_${name}` }))); done.aiManaPool = { C: 3, B: 2 };
    expect(resolve(cast(done, 'ai')).aiBattlefield.find(c => c.name === 'Woe Strider').counters['+1/+1']).toBe(2);
  });
});
