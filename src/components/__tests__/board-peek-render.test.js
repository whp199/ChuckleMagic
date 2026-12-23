// 0.51.0 — what ChoiceOverlay and BoardPeek draw for a given store state,
// rendered to static markup (react-dom/server; no DOM runner, no effects —
// the store is set directly).
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createElement, useId } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ChoiceOverlay from '../ChoiceOverlay';
import BoardPeek from '../BoardPeek';
import {
  registerChoiceOverlay, registerBoardPeekHost, startBoardPeek, resetBoardPeekForTests
} from '../boardPeekStore';

beforeEach(() => resetBoardPeekForTests());
afterEach(() => resetBoardPeekForTests());

const overlay = () => renderToStaticMarkup(createElement(ChoiceOverlay,
  { label: 'Edict', role: 'dialog', style: { position: 'fixed', inset: 0, zIndex: 2400 } },
  createElement('button', { id: 'btn-cost-confirm' }, 'Confirm')));
const peek = () => renderToStaticMarkup(createElement(BoardPeek));
// The id ChoiceOverlay's useId gets at the root of a render: ids follow the
// tree position, so a probe at the same position reads the same one.
const rootToken = () => {
  let id = null;
  const Probe = () => { id = useId(); return null; };
  renderToStaticMarkup(createElement(Probe));
  return id;
};

describe('ChoiceOverlay', () => {
  it('renders its root with the marker, its own props and style untouched', () => {
    const html = overlay();
    expect(html).toContain('data-cm-choice-overlay="open"');
    expect(html).toContain('role="dialog"');
    expect(html).toContain('z-index:2400');
    expect(html).not.toContain('visibility');
    expect(html).not.toContain('inert');
  });
  it('while peeking: hidden, out of hit testing, inert — and its children STILL rendered', () => {
    registerChoiceOverlay(rootToken(), { z: 2400 }); registerBoardPeekHost(); startBoardPeek();
    const html = overlay();
    expect(html).toContain('data-cm-choice-overlay="peeking"');
    expect(html).toContain('visibility:hidden');
    expect(html).toContain('pointer-events:none');
    expect(html).toContain('inert=""');
    expect(html).not.toContain('display:none');
    expect(html).toContain('id="btn-cost-confirm"');
  });
  // 0.51.0 — a question that mounts during a peek rendered inert on
  // its first commit, so its own autofocus did nothing; its registration
  // ends the peek a moment later anyway.
  it('a question mounted mid-peek renders shown and focusable until it is registered', () => {
    registerChoiceOverlay('older', { z: 2400 }); registerBoardPeekHost(); startBoardPeek();
    const html = overlay();
    expect(html).toContain('data-cm-choice-overlay="open"');
    expect(html).not.toContain('inert');
    expect(html).not.toContain('visibility');
  });
});

describe('BoardPeek', () => {
  it('draws nothing with no question open', () => {
    registerBoardPeekHost();
    expect(peek()).toBe('');
  });
  it('offers the handle one layer above the top overlay, capped below the preview', () => {
    registerBoardPeekHost(); registerChoiceOverlay('a', { label: 'Edict', z: 2400 });
    let html = peek();
    expect(html).toContain('id="btn-board-peek"');
    expect(html).toContain('z-index:2401');
    expect(html).toContain('View battlefield');
    expect(html).toContain('aria-keyshortcuts="Space"');
    registerChoiceOverlay('b', { z: 5999 });
    html = peek();
    expect(html).toContain('z-index:5900');
  });
  it('over a low dialog (mana payment, 300) the handle still clears the board\'s own layers', () => {
    registerBoardPeekHost(); registerChoiceOverlay('a', { label: 'Pay', z: 300 });
    expect(peek()).toContain('z-index:1501');
  });
  it('while peeking: the bar with the choice and Back, the frame, and no handle', () => {
    registerBoardPeekHost(); registerChoiceOverlay('a', { label: 'Sacrifice two permanents', z: 2400 });
    startBoardPeek();
    const html = peek();
    expect(html).toContain('data-cm-board-peek="bar"');
    expect(html).toContain('id="btn-board-peek-back"');
    expect(html).toContain('Your choice: Sacrifice two permanents');
    expect(html).toContain('data-cm-board-peek-frame="1"');
    expect(html).not.toContain('id="btn-board-peek"');
    expect(html).toContain('Space or Esc returns');
  });
  it('a held Space says to release it', () => {
    registerBoardPeekHost(); registerChoiceOverlay('a', { z: 2400 });
    startBoardPeek('hold');
    expect(peek()).toContain('Release Space to return.');
  });
});
