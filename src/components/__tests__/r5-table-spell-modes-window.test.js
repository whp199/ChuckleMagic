// The window that asks for the modes of a spell.
// Markup through react-dom/server (no DOM runner), handlers in the source; tried in the running app too.
import { describe, it, expect } from 'vitest';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ModalChoiceModal from '../ModalChoiceModal';

const words = html => html.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('the modes of a spell', () => {
  it('one without a legal target is shown and barred, a costly one of a budget too', () => {
    const drawn = props => renderToStaticMarkup(h(ModalChoiceModal, { isOpen: true, sourceCardName: 'Rakdos Charm', modes: ['Destroy target artifact.', 'Draw a card.'], onComplete() {}, ...props }));
    expect(words(drawn({ unavailable: [0] }))).toContain('Destroy target artifact. (no legal target)');
    const season = drawn({ unavailable: [0], budget: { total: 5, prices: [1, 1], groups: [0, 1] } });
    expect(words(season)).toContain('Destroy target artifact. (no legal target)');
    expect(season).toMatch(/aria-label="Add one: Destroy target artifact\." disabled=""/);
    expect(season).not.toMatch(/aria-label="Add one: Draw a card\." disabled=""/);
  });
  it('the table hands the window the modes that are barred, and refuses a spell with too few left (CR 601.2c)', () => {
    const TABLE = readFileSync(fileURLToPath(new URL('../Tabletop.jsx', import.meta.url)), 'utf8');
    expect(TABLE).toContain("modesWithoutTarget(live, modal.modes, modalTargetSpecs(card), card, 'player')");
    expect(TABLE).toContain('if (open < min) { notifyRule(noLegalTarget(card.name)); return; }');
    expect(TABLE).toContain('unavailable={castModalChoice.unavailable || null}');
  });
});
