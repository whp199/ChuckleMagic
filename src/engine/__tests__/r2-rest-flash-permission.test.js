// "You may cast ... spells as though they had flash": historic spells, and a sentence with reminder text behind it.
import { describe, it, expect } from 'vitest';
import { table, card } from './r2-rest.fixture';
import { validateAiAction } from '../../services/aiValidation';
import { viewFor } from '../mirror';

const mayCast = (source, spell) => {
  const s = { ...table({ ai: { bf: [source], hand: [spell] } }), activePlayer: 'ai2', priorityPlayer: 'ai', currentPhase: 'end' };
  return validateAiAction(viewFor(s, 'ai'), { type: 'CAST_SPELL', cardId: s.aiHand[0].instanceId }).ok;
};

describe('Raff Capashen, historic spells (CR 700.6: legendary, artifact or Saga)', () => {
  const RAFF = "Raff Capashen, Ship's Mage";
  it.each(['Sol Ring', 'Captain Sisay', 'Binding the Old Gods'])('%s may be cast in an opponent\'s end step', name => {
    expect(mayCast(RAFF, name)).toBe(true);
  });
  it('a creature that is not historic may not', () => { expect(mayCast(RAFF, 'Hill Giant')).toBe(false); });
});

describe('Hypersonic Dragon, whose sentence carries reminder text', () => {
  it('lets a sorcery be cast in an opponent\'s end step', () => { expect(mayCast('Hypersonic Dragon', 'Divination')).toBe(true); });
  it('but no creature', () => { expect(mayCast('Hypersonic Dragon', 'Hill Giant')).toBe(false); });
  it('and nothing without it', () => { expect(mayCast('Hill Giant', 'Divination')).toBe(false); expect(card('Hypersonic Dragon').rulesText).toMatch(/\(/); });
});
