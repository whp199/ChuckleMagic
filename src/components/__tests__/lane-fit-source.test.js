// 0.51.0 (fix pass) — the lane-fit fixes that live in markup and CSS, pinned
// in the source (the components have no DOM runner;
// scripts/drive-lane-polish.mjs, drive-keyword-badges.mjs and
// drive-hover-peek.mjs drive them for real).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BOARD_LAYOUT_EVENT } from '../laneDensity';

const dir = fileURLToPath(new URL('..', import.meta.url));
const code = (name) => readFileSync(`${dir}/${name}`, 'utf8')
  .split('\n').filter(l => !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(l)).join('\n');
const CSS = readFileSync(fileURLToPath(new URL('../../index.css', import.meta.url)), 'utf8');
const LANE = code('SeatLane.jsx');
const TABLETOP = code('Tabletop.jsx');

describe('the board overlays re-measure when a lane moves its cards', () => {
  it('SeatLane announces a re-level, a resized lane or a changed board after the commit', () => {
    expect(BOARD_LAYOUT_EVENT).toBe('cm-board-layout');
    expect(LANE).toContain('window.dispatchEvent(new Event(BOARD_LAYOUT_EVENT));');
    expect(LANE).toContain('}, [layout, density, fieldBox, nonlandGroups, landGroups, fannedHostId, fannedStackId]);');
  });

  for (const name of ['BlockAssignmentLines.jsx', 'AttackLines.jsx', 'StackTargetLines.jsx']) {
    it(`${name} schedules its measure on the event, and lets it go`, () => {
      const src = code(name);
      expect(src).toContain("import { BOARD_LAYOUT_EVENT } from './laneDensity';");
      expect(src).toContain('window.addEventListener(BOARD_LAYOUT_EVENT, schedule);');
      expect(src).toContain('window.removeEventListener(BOARD_LAYOUT_EVENT, schedule);');
    });
  }
});

describe('a battlefield card keeps still under the pointer', () => {
  it('the hover lift is cancelled for a lane\'s permanents and a host\'s tuck, not for the hand', () => {
    expect(CSS).toMatch(/\[data-cm-card\] \.mtg-card:hover:not\(\.tapped\),\s*\[data-cm-tuck\] \.mtg-card:hover:not\(\.tapped\) \{\s*transform: none;\s*\}/);
    expect(CSS).toContain('transform: translateY(-10px) scale(1.04) rotateX(4deg) rotateY(4deg);');
  });
});

describe('the hand tray gives a short window\'s board room, and folds while the board is peeked at', () => {
  it('the tray is sized by CSS, stepping down with the window\'s height', () => {
    expect(TABLETOP).toContain('<div className="glass-panel cm-hand-tray" style={{');
    const tray = TABLETOP.slice(TABLETOP.indexOf('<div className="glass-panel cm-hand-tray" style={{'), TABLETOP.indexOf('Your hand ·'));
    expect(tray).not.toContain("height: '180px'");
    expect(CSS).toMatch(/\.cm-hand-tray \{\s*height: 180px;\s*--hand-scale: 0\.85;/);
    expect(CSS).toMatch(/@media \(max-height: 880px\) \{\s*\.cm-hand-tray \{\s*height: 150px;/);
    expect(CSS).toMatch(/@media \(max-height: 800px\) \{\s*\.cm-hand-tray \{\s*height: 128px;/);
    expect(CSS).toContain('transform: rotate(var(--rot, 0deg)) translateY(var(--lift, 0px)) scale(var(--hand-scale, 0.85));');
    expect(CSS).toContain('margin-top: calc(-182px * (1 - var(--hand-scale, 0.85)));');
  });

  it('the board column is border-box, so the tray ends inside the window', () => {
    expect(TABLETOP).toContain("<div style={{ display: 'flex', flexDirection: 'column', height: '100vh', boxSizing: 'border-box', overflow: 'hidden', padding: '12px' }}>");
  });

  it('BoardPeek marks the body while peeking, and the tray folds to a one-line strip', () => {
    expect(code('BoardPeek.jsx')).toContain("document.body.toggleAttribute('data-cm-peeking', !!peek.peeking);");
    expect(TABLETOP).toContain('<span className="cm-hand-tray__peek" data-cm-hand-peek-note="1">');
    expect(CSS).toMatch(/body\[data-cm-peeking\] \.cm-hand-tray \{\s*height: 30px;\s*\}/);
    expect(CSS).toMatch(/body\[data-cm-peeking\] \.cm-hand-tray > :not\(\.cm-hand-tray__peek\) \{\s*display: none;\s*\}/);
    expect(CSS).toMatch(/\.cm-hand-tray__peek \{\s*display: none;\s*\}/);
  });
});
