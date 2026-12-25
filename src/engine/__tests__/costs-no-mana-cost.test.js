// A card that prints no mana cost has one nobody can pay (CR 118.6, 202.1b):
// it is cast for an alternative cost, for nothing where something says so, or
// not at all. {0} is a cost like any other.
import { describe, it, expect } from 'vitest';
import { card, table, act, names, RICH } from './costs.fixture';
import { canCastNow } from '../../services/rules';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';
import { hasUnpayableManaCost } from '../spliceShape';
import { suspendActionError, suspendFromHand } from '../suspendAction';
import { SEATS } from './deckd.fixture';
import { zoneKey } from '../seats';

const NO_COST = ['Ancestral Vision', 'Profane Tutor', 'Sol Talisman', 'Resurgent Belief', 'Wheel of Fate', 'Lotus Bloom', 'Crashing Footfalls'];
const holding = (who, name, over = {}) => {
  const c = card(name, who);
  return [table(who, { [zoneKey(who, 'Hand')]: [c], [zoneKey(who, 'ManaPool')]: { ...RICH }, ...over }), c];
};

describe('a card without a mana cost', () => {
  it.each(NO_COST)('%s cannot be cast from the hand by paying nothing', name => {
    const [s, c] = holding('ai', name);
    expect(hasUnpayableManaCost(c)).toBe(true);
    expect(canCastNow(c, s, 'ai')).toMatchObject({ ok: false, reason: expect.stringMatching(/has no mana cost/) });
    expect(validateAiAction(s, { type: 'CAST_SPELL', cardId: c.instanceId }).ok).toBe(false);
    expect(generateDummyActions(s).actions.filter(a => a.type === 'CAST_SPELL')).toEqual([]);
  });

  it.each(SEATS)('no seat gets it onto the stack (%s)', who => {
    const [s, c] = holding(who, 'Ancestral Vision');
    const n = act(s, who, { type: 'CAST_SPELL', cardId: c.instanceId });
    expect(n.stack).toHaveLength(0);
    expect(names(n[zoneKey(who, 'Hand')])).toEqual(['Ancestral Vision']);
    expect(n[zoneKey(who, 'ManaPool')]).toEqual(RICH);
  });

  it('is suspended all the same: that asks whether it could be cast, not what for (CR 702.62c)', () => {
    const [s, c] = holding('ai', 'Ancestral Vision');
    expect(suspendActionError(s, c, 'ai')).toBeNull();
    const { ok, state } = suspendFromHand(s, c.instanceId, 'ai');
    expect(ok).toBe(true);
    expect(state.aiExile[0]).toMatchObject({ name: 'Ancestral Vision' });
    expect(state.aiManaPool.U).toBe(8);
    // Ancestral Vision is a sorcery, so not on another player's turn.
    expect(suspendActionError({ ...s, activePlayer: 'player' }, c, 'ai')).toBeTruthy();
  });

  it('is cast for nothing where a permanent allows that', () => {
    const [s, c] = holding('ai', 'Ancestral Vision');
    const free = { ...s, aiBattlefield: [card('Omniscience', 'ai')] };
    expect(canCastNow(c, free, 'ai').ok).toBe(true);
    expect(validateAiAction(free, { type: 'CAST_SPELL', cardId: c.instanceId }).ok).toBe(true);
    expect(act(free, 'ai', { type: 'CAST_SPELL', cardId: c.instanceId }).stack).toHaveLength(1);
    // As Foretold's {0} is an alternative cost too, for a spell of mana value 0.
    const foretold = { ...s, aiBattlefield: [card('As Foretold', 'ai')] };
    expect(act(foretold, 'ai', { type: 'CAST_SPELL', cardId: c.instanceId }).stack).toHaveLength(1);
  });

  it('{0} is a cost, and a land has none because it is played', () => {
    const [s, c] = holding('ai', 'Ornithopter', { aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 } });
    expect(hasUnpayableManaCost(c)).toBe(false);
    expect(act(s, 'ai', { type: 'CAST_SPELL', cardId: c.instanceId }).stack).toHaveLength(1);
    expect(hasUnpayableManaCost(card('Dryad Arbor'))).toBe(false);
  });
});
