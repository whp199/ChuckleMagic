// 2026-09-19 — the stack → target arrows are wired, and sit where an overlay
// of the board must: above the board, below every modal. The components have
// no DOM runner (the layer test's standing note), so what a test can pin is
// the text.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('..', import.meta.url));
const read = (name) => readFileSync(`${dir}/${name}`, 'utf8');
const TABLETOP = read('Tabletop.jsx');
const LINES = read('StackTargetLines.jsx');
const ATTACK = read('AttackLines.jsx');

describe('the stack → target arrows (StackTargetLines)', () => {
  it('Tabletop mounts the overlay with the list it derives from the shared target read', () => {
    expect(TABLETOP).toMatch(/import StackTargetLines from '\.\/StackTargetLines'/);
    expect(TABLETOP).toMatch(/import \{ stackTargetsOf \} from '\.\.\/engine\/stackTargets'/);
    expect(TABLETOP).toMatch(/<StackTargetLines lines=\{stackTargetLineList\} \/>/);
    // The cascade's strip and the arrows read the SAME helper, so they can
    // never name different targets.
    const cascade = TABLETOP.slice(TABLETOP.indexOf('Interactive Stack Visualizer'), TABLETOP.indexOf('Right Side: Priority Resolution Controls'));
    expect(cascade).toMatch(/stackTargetsOf\(item, gameState\)/);
    expect(cascade).not.toMatch(/\[\.\.\.playerBattlefield, \.\.\.aiBattlefield\]\.find/);
  });

  it('the cascade items carry the anchor the overlay measures', () => {
    expect(TABLETOP).toMatch(/data-cm-stack-item=\{item\.instanceId\}/);
    expect(LINES).toMatch(/\[data-cm-stack-item="\$\{cssEscape\(id\)\}"\]/);
    // …and the two anchors the sibling overlays already use, unchanged.
    expect(LINES).toMatch(/\[data-cm-card="\$\{cssEscape\(id\)\}"\]/);
    expect(LINES).toMatch(/\[data-cm-seat="\$\{cssEscape\(id\)\}"\]/);
  });

  it('draws at two seats as well — no `enabled` gate, unlike AttackLines', () => {
    expect(ATTACK).toMatch(/enabled = true/);
    expect(LINES).not.toMatch(/enabled/);
  });

  it('sits with its siblings: above the board column, below the lowest modal', () => {
    const z = Number(/zIndex: (\d+)/.exec(LINES)?.[1]);
    const attackZ = Number(/zIndex: (\d+)/.exec(ATTACK)?.[1]);
    const tabletopLayers = [...TABLETOP.matchAll(/zIndex:\s*(\d+)/g)].map(m => Number(m[1]));
    const lowestModal = Math.min(...tabletopLayers.filter(v => v >= 2000));
    const board = Math.max(...tabletopLayers.filter(v => v < 1388));
    expect(z).toBeGreaterThan(board);
    expect(z).toBeLessThan(lowestModal);
    expect(Math.abs(z - attackZ)).toBeLessThan(10);
  });

  it('never depends on the derived array by reference (the render-loop trap both siblings document)', () => {
    expect(LINES).toMatch(/const lineKey = lines\.map/);
    expect(LINES).toMatch(/\}, \[lineKey, on\]\);/);
  });
});
