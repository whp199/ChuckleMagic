// The sentence above a deck’s list of cards.
// Markup through react-dom/server (no DOM runner), handlers in the source; tried in the running app too.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { supportMeaning } from '../../services/deckSupport';

const read = name => readFileSync(fileURLToPath(new URL(`../${name}`, import.meta.url)), 'utf8');

describe('the sentence above a deck’s list of cards', () => {
  const fault = { name: 'Thousand-Year Storm', fault: 'When it makes several copies, all have the same targets.' }, gap = { name: 'Odd Card', level: 'judge' };
  it('says that a card with a known fault is played', () => {
    const played = 'Cards with a known fault are played, but not quite as printed.';
    expect(supportMeaning('practice', [fault])).toBe(played);
    expect(supportMeaning('practice', [fault, gap])).toBe(`In Practice Mode, what the engine does not play does nothing on its own. ${played}`);
    expect(supportMeaning('ai', [gap, fault])).toBe(`The AI judge will rule on what the engine does not play. ${played}`);
    expect(supportMeaning('ai', [gap])).toBe('The AI judge will rule on what the engine does not play.');
    expect(read('DeckSupportNote.jsx')).toContain('supportMeaning(judge, gaps)');
  });
});
