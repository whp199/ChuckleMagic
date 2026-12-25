// The words of the table's refusals: a plain sentence, a real singular and plural.
import { describe, it, expect } from 'vitest';
import { counted, withArticle, noLegalTarget } from '../words';
import { spellAimProblem } from '../spellAim';
import { card, table } from './play-table.fixture';
import { validateAiAction } from '../../services/aiValidation';
import { viewFor } from '../mirror';

const murder = { name: 'Murder', manaCost: '{1}{B}{B}', cmc: 3, typeLine: 'Instant', rulesText: 'Destroy target creature.', instanceId: 'ai_murder', owner: 'ai', counters: {} };
const decimate = { ...murder, name: 'Decimate', manaCost: '{2}{R}{G}', cmc: 4, typeLine: 'Sorcery', instanceId: 'ai_decimate',
  rulesText: 'Destroy target artifact, target creature, target enchantment, and target land.' };

describe('numbers and articles', () => {
  it('one card, two cards', () => {
    expect([counted(1, 'card'), counted(2, 'card'), counted(0, '+1/+1 counter'), counted('1', 'card')]).toEqual(['1 card', '2 cards', '0 +1/+1 counters', '1 card']);
    expect(counted(2, 'copy', 'copies')).toBe('2 copies');
  });
  it('the article a description needs, or none', () => {
    const words = ['land', 'artifact', 'target creature an opponent controls', 'untapped creature', 'unicorn', 'instant or sorcery spell', 'destroy target creature'];
    expect(words.map(withArticle)).toEqual(['a land', 'an artifact', 'a creature an opponent controls', 'an untapped creature', 'a unicorn', 'an instant or sorcery spell', 'a creature']);
    const own = ['another creature', 'any target', 'up to one creature card in your graveyard', 'two players', 'your artifact or creature'];
    expect(own.map(withArticle)).toEqual(own);
    expect(['other creature', 'their creature'].map(withArticle)).toEqual(['another creature', "an opponent's creature"]);
  });
});

describe('a spell without a target to aim at (CR 601.2c)', () => {
  it('is one plain sentence', () => {
    expect(noLegalTarget('Murder')).toBe('There is no legal target for Murder.');
    expect(noLegalTarget('Decimate', 'land')).toBe('There is no legal target for Decimate: it needs a land.');
  });
  it('for the player, and the same for a computer seat', () => {
    const s = table({ ai: { hand: [murder, decimate], bf: [card('Forest', 'ai')] } });
    expect(spellAimProblem(s, murder, 'ai')).toBe('There is no legal target for "Murder".');
    const refused = c => validateAiAction(viewFor(s, 'ai'), { type: 'CAST_SPELL', cardId: c.instanceId }).reason;
    expect(refused(murder)).toContain('here is no legal target for "Murder".');
    expect(refused(decimate)).toContain('here is no legal target for "Decimate": it needs an artifact.');
  });
});
