// The windows that open while a spell is being cast can be taken back: Force
// of Will's "Pay 1 life, exile a blue card" had neither a Cancel button nor
// Escape. CR 601.2 — a cast that isn't completed is as if it never began.
// The windows are pinned in the source; the key press is driven in a browser.
import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { renderToStaticMarkup } from 'react-dom/server';
import ChoiceOverlay from '../ChoiceOverlay';

const read = name => readFileSync(fileURLToPath(new URL(`../${name}`, import.meta.url)), 'utf8');
const TABLETOP = read('Tabletop.jsx');
/** The text of the window shown while `condition` holds. */
const windowOf = condition => { const at = TABLETOP.indexOf(`{${condition} && (\n`); expect(at, condition).toBeGreaterThan(-1); return TABLETOP.slice(at, TABLETOP.indexOf('</ChoiceOverlay>', at)); };

describe('a window that belongs to a cast', () => {
  it.each([
    ["evokeChoice?.keyword === 'topLife'", 'setEvokeChoice(null)'],
    ["evokeChoice && !['buyback', 'onceFree', 'topLife', 'teamwork'].includes(evokeChoice.keyword)", 'setEvokeChoice(null)'],
    ["evokeChoice?.keyword === 'buyback'", 'setEvokeChoice(null)'],
    ["evokeChoice?.keyword === 'onceFree'", 'setEvokeChoice(null)'],
    ["evokeChoice?.keyword === 'teamwork'", 'setEvokeChoice(null)'],
    ['giftChoice', 'setGiftChoice(null)'],
    ['overloadChoice', 'setOverloadChoice(null)'],
    ['kickerPrompt.isOpen', 'setKickerPrompt(CLOSED_KICKER)'],
    ['squadPrompt', 'setSquadPrompt(null)'],
    ['multikickerPrompt', 'setMultikickerPrompt(null)'],
  ])('%s: Escape and a Cancel button take it back', (condition, undo) => {
    const text = windowOf(condition);
    expect(text).toContain(`onCancel={() => ${undo}}`);
    expect(text).toMatch(/Cancel/);
    expect(text.split(undo).length).toBeGreaterThan(2);
  });
  it('the cards to pay with can be taken back the same way', () => {
    expect(TABLETOP).toContain('onSecondary={() => setCastCostChoice(null)} onCancel={() => setCastCostChoice(null)}');
    expect(read('BrainstormModal.jsx')).toContain('<ChoiceOverlay label={title} onCancel={onCancel}');
  });
  it('a question that must be answered keeps Escape out, and the page never sees the wiring', () => {
    expect(read('ChoiceOverlay.jsx')).toContain('if (!onCancel || peeking) return undefined;');
    const html = renderToStaticMarkup(createElement(ChoiceOverlay, { label: 'Force of Will', onCancel: () => {} }, 'x'));
    expect(html).not.toMatch(/onCancel|oncancel/);
  });
});
