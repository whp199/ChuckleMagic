// Expansion copies an instant or sorcery spell with mana value 4 or less.
import { describe, it, expect } from 'vitest';
import { table, act, settle, announce, said, life } from './r2-rest.fixture';

describe('Expansion // Explosion', () => {
  const expansion = (spell, more = {}) => {
    const s = announce(table({ ai: { hand: ['Expansion // Explosion'] }, ai2: { hand: [spell], bf: ['Hill Giant'] } }), 'ai2', spell, more);
    return act({ ...s, priorityPlayer: 'ai' }, { type: 'CAST_SPELL', cardId: s.aiHand[0].instanceId, targetCardId: s.stack.at(-1).instanceId });
  };
  it('a computer seat copies a Lightning Bolt with it, and both Bolts deal their damage (CR 707.10)', () => {
    const s = settle(expansion('Lightning Bolt', { targetCardId: 'ai' }));
    expect(said(s)).toMatch(/copies "Lightning Bolt"/);
    expect(life(s, 'ai') + life(s, 'ai2')).toBe(74);
  });
  it('a creature spell is no legal target', () => { expect(() => expansion('Hill Giant')).toThrow(/no legal target|not one/); });
  it('nor is a sorcery of mana value 5 (CR 601.2c)', () => { expect(() => expansion('Tidings')).toThrow(/no legal target|not one/); });
});
