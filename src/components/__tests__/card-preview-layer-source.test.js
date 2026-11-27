// The hovered-card preview's layer — bug report #1 on the tracker ("UI
// overlay during mulligan"): the preview (then z-index 3000) rendered UNDER
// the mulligan panel (4000), whose backdrop blur "frosted" the hovered card.
// The preview follows the pointer precisely so a card can be read inside any
// overlay, so its layer must sit above every overlay a card can be hovered
// inside. The components have no DOM runner; what a test can pin is the
// text: every `zIndex: <n>` in the components, against the preview's.
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('..', import.meta.url));
const read = (name) => readFileSync(`${dir}/${name}`, 'utf8');
// Every component, subfolders included: `hangout/` (0.96.0) is the first
// component subfolder, and its overlays are held to the same layer. A name is
// the path under components/; test folders are not components.
const jsxUnder = (sub = '') => readdirSync(`${dir}/${sub}`, { withFileTypes: true }).flatMap(entry => (
  entry.isDirectory()
    ? (entry.name === '__tests__' ? [] : jsxUnder(`${sub}${entry.name}/`))
    : (entry.name.endsWith('.jsx') ? [`${sub}${entry.name}`] : [])
));

const PREVIEW = read('CardPreview.jsx');
const PREVIEW_Z = Number(/^const Z_INDEX = (\d+);/m.exec(PREVIEW)?.[1]);

// The one overlay allowed above the preview: the Judge modal, which shows no
// cards, so nothing can be hovered inside it.
const ABOVE_BY_DESIGN = new Set(['JudgeModal.jsx']);

const layersOf = (name) => {
  const rows = [];
  read(name).split('\n').forEach((line, i) => {
    for (const m of line.matchAll(/zIndex:\s*(\d+)/g)) rows.push({ file: name, line: i + 1, z: Number(m[1]) });
  });
  return rows;
};

describe('the hovered-card preview sits above every overlay a card can be hovered inside', () => {
  it('declares its layer as one named constant and uses it', () => {
    expect(PREVIEW_Z).toBeGreaterThan(0);
    expect(PREVIEW).toMatch(/zIndex: Z_INDEX,/);
    expect(PREVIEW).not.toMatch(/zIndex:\s*\d/);
  });

  it('is above the mulligan panel and the resolution portal, and every other component overlay', () => {
    const components = jsxUnder().filter(f => f !== 'CardPreview.jsx');
    const below = components.filter(f => !ABOVE_BY_DESIGN.has(f)).flatMap(layersOf);
    expect(below.length).toBeGreaterThan(10);
    const offenders = below.filter(r => r.z >= PREVIEW_Z);
    expect(offenders, 'an overlay at or above the preview — raise Z_INDEX in CardPreview.jsx, or list it in ABOVE_BY_DESIGN with the reason it shows no cards').toEqual([]);

    // The mulligan panel is the reported case; name it so a rewrite of that
    // block cannot drop the pin by renaming its comment.
    const tabletop = read('Tabletop.jsx');
    const mulligan = tabletop.slice(tabletop.indexOf('Starting Mulligan Phase Overlay'));
    const mulliganZ = Number(/zIndex:\s*(\d+)/.exec(mulligan)?.[1]);
    expect(mulliganZ).toBeGreaterThan(0);
    expect(mulliganZ).toBeLessThan(PREVIEW_Z);
  });

  it('is below only the Judge modal, which hovers no card', () => {
    for (const name of ABOVE_BY_DESIGN) {
      const src = read(name);
      expect(layersOf(name).some(r => r.z > PREVIEW_Z)).toBe(true);
      expect(src).not.toMatch(/CardWidget|onHover|setHoveredCard/);
    }
  });
});
