// 0.51.0 — hover zoom everywhere, and a preview that cannot stick. The
// components have no DOM runner (the layer test's standing note), so the
// wiring is pinned as text: the table's context, the CardWidget fallback, the
// CardHover primitive, the tag every hover source carries (hoverGuard.js) and
// the guard in CardPreview. The guard's logic itself is hover-guard.test.js.
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('..', import.meta.url));
const read = (name) => readFileSync(`${dir}/${name}`, 'utf8');
const TABLETOP = read('Tabletop.jsx');
const WIDGET = read('CardWidget.jsx');
const PREVIEW = read('CardPreview.jsx');
const HOVER = read('CardHover.jsx');
const COST = read('CostChoiceModal.jsx');
// Every component, subfolders included: `hangout/` (0.96.0) is the first
// component subfolder, and a scan of the top level alone would have stopped
// seeing new components the day one was filed there. A name is the path
// under components/ ("hangout/CardFace.jsx"); test folders are not components.
const jsxUnder = (sub = '') => readdirSync(`${dir}/${sub}`, { withFileTypes: true }).flatMap(entry => (
  entry.isDirectory()
    ? (entry.name === '__tests__' ? [] : jsxUnder(`${sub}${entry.name}/`))
    : (entry.name.endsWith('.jsx') ? [`${sub}${entry.name}`] : [])
));
const JSX_FILES = jsxUnder();

// Every onMouseEnter that SETS the hovered card (not one that only restyles
// its element): a call to a hover setter with something other than null.
const SETTER = /(?:\bonHover\w*|\bhandlers\.hover|\bsetHoveredCard|\bhover|\bshow)\??\.?\(\s*(?!null\b)\S/;
const hoverSources = () => {
  const rows = [];
  for (const file of JSX_FILES) {
    const lines = read(file).split('\n');
    lines.forEach((line, i) => {
      const m = /onMouseEnter=\{(.*)$/.exec(line);
      if (!m || !SETTER.test(m[1])) return;
      let start = i;
      while (start > 0 && !/^\s*<[A-Za-z]/.test(lines[start])) start -= 1;
      rows.push({
        at: `${file}:${i + 1}`,
        head: lines.slice(start, i + 4).join('\n'),
        leave: lines.slice(i, i + 4).join('\n')
      });
    });
  }
  return rows;
};

describe('the table provides its hover setter once (hoverPreview.js)', () => {
  it('exports the context and its hook', () => {
    const src = read('hoverPreview.js');
    expect(src).toMatch(/export const HoverPreviewContext = createContext\(null\);/);
    expect(src).toMatch(/export const useHoverPreview = \(\) => useContext\(HoverPreviewContext\);/);
  });
  it('Tabletop wraps its root in the provider and gains no hook for it', () => {
    expect(TABLETOP.split('<HoverPreviewContext value={setHoveredCard}>').length).toBe(2);
    expect(TABLETOP.split('</HoverPreviewContext>').length).toBe(2);
    expect(TABLETOP).not.toMatch(/useContext\(|useHoverPreview\(/);
  });
});

describe('CardWidget falls back to the table and tags itself', () => {
  it('no onHover means the context setter; null or false opts out', () => {
    expect(WIDGET).toContain('const hoverFromContext = useHoverPreview();');
    expect(WIDGET).toContain('const hover = onHover === undefined ? hoverFromContext : (onHover || null);');
    expect(WIDGET).not.toMatch(/onHover && onHover\(/);
    expect(WIDGET).toContain('{...(hover ? hoverSourceProps(card) : null)}');
    // the portal menu's compensation (React computes enter/leave over the
    // React tree, so moving into the menu fires no leave) is kept
    expect(WIDGET).toContain('onPointerEnter={() => hover && hover(null)}');
  });
  it('no component passes onHover={undefined}; the mode opt-out is the only null one', () => {
    for (const file of JSX_FILES) expect(read(file), file).not.toMatch(/onHover=\{undefined\}/);
    const optOuts = JSX_FILES.filter(f => /onHover=\{[^}]*\bnull\b[^}]*\}/.test(read(f)));
    expect(optOuts).toEqual(['CostChoiceModal.jsx']);
  });
});

describe('CardHover — the hover for anything that is not a CardWidget', () => {
  it('reads the context, arms only with a card, tags itself and defaults to the name', () => {
    expect(HOVER).toContain("import { useHoverPreview } from './hoverPreview';");
    expect(HOVER).toContain('const armed = !!(show && card);');
    expect(HOVER).toContain('{...(armed ? hoverSourceProps(card) : null)}');
    expect(HOVER).toContain('{children === undefined ? card?.name : children}');
    expect(HOVER).not.toMatch(/zIndex/);
  });
  it('is adopted where a dialog shows a card as words or as a button', () => {
    for (const file of ['ManaPaymentModal.jsx', 'DamageOrderModal.jsx', 'DamageDivisionModal.jsx', 'AttackTargetModal.jsx',
      'AbilityPickerModal.jsx', 'SplitFaceModal.jsx', 'CommanderZoneModal.jsx', 'ModalChoiceModal.jsx', 'CostChoiceModal.jsx',
      'PodScoreboard.jsx', 'SeatLane.jsx']) {
      expect(read(file), file).toContain("import CardHover from './CardHover';");
    }
    expect(read('ModalChoiceModal.jsx')).toContain('modeCards = null');
    expect(read('ModalChoiceModal.jsx')).toContain('card={modeCards?.[i] || null}');
    expect(TABLETOP.split('modeCards=').length - 1).toBe(3);
    // the hooks drives and tests use survive the element swap
    const pay = read('ManaPaymentModal.jsx');
    for (const hook of ['data-improvise-card={c.instanceId}', 'data-delve-card={c.instanceId}', 'data-convoke-card={c.instanceId}']) expect(pay).toContain(hook);
  });
  it('the trigger-order tile previews its source card; card tiles keep their ids', () => {
    expect(COST).toMatch(/<CardHover as="div" card=\{card\.originalCard \|\| card\}>/);
    expect(COST).toMatch(/onHover=\{need\.atom\.kind === 'mode' \? null : undefined\}/);
    expect(COST).toContain('id={`cost-pick-${card.instanceId}`}');
    // the cleanup discard reaches CostChoiceModal through this route, with no prop
    expect(read('ResolutionChoiceModal.jsx')).toMatch(/if \(request\.kind==='cards'\) return <CostChoiceModal /);
  });
  it('Tabletop names the card in every inline cast-choice overlay through CardHover', () => {
    for (const x of ['xLifeChoice', 'overloadChoice', 'giftChoice', 'evokeChoice', 'manaColorChoice', 'kickerPrompt', 'squadPrompt', 'multikickerPrompt']) {
      expect(TABLETOP, x).toMatch(new RegExp(`<CardHover card=\\{${x}\\.card\\}`));
    }
  });
  it('a pile top previews the MASKED card, so a face-down exile is never revealed', () => {
    const lane = read('SeatLane.jsx');
    const pileTop = lane.slice(lane.indexOf('function PileTop('), lane.indexOf('// --- Aura grouping'));
    expect(pileTop).toContain("card={publicExileCard(card, 'player')}");
    expect(lane.split('<PileTop ').length - 1).toBe(4);
  });
  it('the AI resolution portal passes props CardWidget actually has', () => {
    expect(TABLETOP).not.toMatch(/hideActions=\{true\}|interactive=\{false\}/);
    expect(TABLETOP).toContain('<CardWidget card={resolvingCard} canInteract={false} showActionsMenu={false} />');
  });
});

describe('the stuck preview: every hover source is tagged and has a leave', () => {
  it('finds the sources (so the scan can never pass vacuously)', () => {
    const at = hoverSources().map(r => r.at.split(':')[0]);
    expect(at.length).toBeGreaterThanOrEqual(7);
    for (const file of ['CardWidget.jsx', 'SeatLane.jsx', 'AttachmentFan.jsx', 'Tabletop.jsx', 'CardHover.jsx']) expect(at).toContain(file);
  });
  it('each carries the hoverGuard tag in its opening tag and clears on leave', () => {
    for (const row of hoverSources()) {
      expect(row.head, `${row.at} — spread hoverSourceProps(<the same card>) on the element`).toMatch(/hoverSourceProps\(/);
      expect(row.leave, `${row.at} — pair the enter with a leave that clears`).toMatch(/onMouseLeave=\{[^\n]*\(\s*null\s*\)/);
    }
  });
  it('the stack item, which had no leave at all, has one and keeps its arrow anchor', () => {
    const cascade = TABLETOP.slice(TABLETOP.indexOf('Interactive Stack Visualizer'), TABLETOP.indexOf('Right Side: Priority Resolution Controls'));
    expect(cascade).toContain('data-cm-stack-item={item.instanceId}');
    expect(cascade).toContain('{...hoverSourceProps(card)}');
    expect(cascade).toContain('onMouseLeave={() => setHoveredCard(null)}');
  });
  it('CardPreview runs the guard: capture-phase moves, blur, leaving the window, after every commit', () => {
    expect(PREVIEW).toContain("from './hoverGuard'");
    expect(PREVIEW).toContain("window.addEventListener('mousemove', onMove, true)");
    expect(PREVIEW).toContain("window.addEventListener('blur', onGone)");
    expect(PREVIEW).toContain("root.addEventListener('mouseleave', onGone)");
    expect(PREVIEW).toContain('.afterCommit()');
    // hook order: both effects run before the early return
    expect(PREVIEW.indexOf('.afterCommit()')).toBeLessThan(PREVIEW.indexOf('if (!card || !pos) return null;'));
    expect(PREVIEW).not.toMatch(/elementFromPoint\(/);
    expect(PREVIEW).toContain('data-cm-card-preview=');
  });
  it('Tabletop hands the preview the RAW hover key and the stable setter', () => {
    expect(TABLETOP).toMatch(/<CardPreview[\s\S]{0,700}sourceKey=\{hoverKeyOf\(hoveredCard\)\} zone=\{hoverZoneOf\(gameState, hoveredCard\)\} setHovered=\{setHoveredCard\}/);
  });
});
