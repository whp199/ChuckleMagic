// 0.51.0 — the final review's UI and layout findings, pinned: dialog tiles
// draw a tapped permanent upright with a TAPPED chip; a crowded table talk
// keeps its message area; the targeting hint goes with the targeting; the
// armed blocker's ring follows the card and no arrow strikes through the
// combat bar; the active lane's frame keeps one border width; my piles are
// two rows of two; the table speed reads the same in the menu and the
// settings. Markup through react-dom/server (node, no DOM runner), the rest
// in the source; scripts/drive-lane-polish.mjs, drive-combat-bar.mjs,
// drive-card-menu.mjs and drive-precon-collective-effort.mjs drive them.
import { describe, it, expect } from 'vitest';
import React from 'react';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { renderToStaticMarkup } from 'react-dom/server';
import AttachmentFan from '../AttachmentFan';
import DialogCard from '../DialogCard';
import TableTalkPanel from '../TableTalkPanel';
import { DENSITY, tuckBox } from '../laneDensity';
import { nextToasts } from '../Toast';
import { SPEED_LABELS, SPEEDS } from '../../services/pacing';

const h = React.createElement;
const dir = fileURLToPath(new URL('..', import.meta.url));
const read = (name) => readFileSync(`${dir}/${name}`, 'utf8');
const code = (text) => text.split('\n').filter(l => !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(l)).join('\n');
const CSS = readFileSync(fileURLToPath(new URL('../../index.css', import.meta.url)), 'utf8');
const TABLETOP = code(read('Tabletop.jsx'));
const LANE = code(read('SeatLane.jsx'));

describe('a choice dialog draws its cards upright and centred', () => {
  const archfiend = { instanceId: 'a1', name: 'Archfiend of Despair', typeLine: 'Creature — Demon', power: '6', toughness: '6', tapped: true, counters: {} };
  it('a tapped permanent is drawn untapped, with a TAPPED chip; an untapped one has none', () => {
    const tapped = renderToStaticMarkup(h(DialogCard, { card: archfiend, canInteract: false, showActionsMenu: false, onHover: null }));
    expect(tapped).not.toMatch(/class="mtg-card tapped"/);
    expect(tapped).toContain('data-cm-dialog-tapped="1"');
    expect(tapped).toContain('Tapped');
    const untapped = renderToStaticMarkup(h(DialogCard, { card: { ...archfiend, tapped: false }, canInteract: false, showActionsMenu: false, onHover: null }));
    expect(untapped).not.toContain('data-cm-dialog-tapped');
  });
  it('the card is centred in its tile (it sat at the left of a 150px tile)', () => {
    const html = renderToStaticMarkup(h(DialogCard, { card: archfiend, onHover: null }));
    expect(html).toMatch(/data-cm-dialog-card="a1" style="position:relative;width:130px;height:182px;margin:0 auto"/);
  });
  it('the cost-choice, zone-browser and land-bounce tiles use it', () => {
    expect(code(read('CostChoiceModal.jsx'))).toContain("<DialogCard card={card} onHover={need.atom.kind === 'mode' ? null : undefined} canInteract={false} showActionsMenu={false} />");
    expect(code(read('ZoneBrowserModal.jsx'))).toContain('<DialogCard');
    expect(code(read('LandChoiceModal.jsx'))).toContain('<DialogCard card={land} onHover={onHover} canInteract={false} showActionsMenu={false} />');
    for (const name of ['CostChoiceModal.jsx', 'ZoneBrowserModal.jsx', 'LandChoiceModal.jsx']) expect(code(read(name)), name).not.toContain('<CardWidget');
  });
});

describe('a four-seat table talk keeps its message area', () => {
  const seat = (id, short, accent) => ({ id, short, name: short, accent, portraitUrl: null, persona: { short, name: short, accent }, eliminated: false, muted: false });
  const table = [seat('ai', 'Chandra', '#f43f5e'), seat('ai2', 'Jace', '#38bdf8'), seat('ai3', 'Liliana', '#a855f7')];
  const draw = (t) => renderToStaticMarkup(h(TableTalkPanel, { history: [], onSend: () => {}, opponent: { short: 'Chandra', name: 'Chandra', accent: '#f43f5e' }, table: t, onToggleMute: () => {} }));
  it('three or more seats are a crowded row, whose names a narrow panel hides (one row, not two)', () => {
    const html = draw(table);
    expect(html).toContain('class="glass-panel cm-table-talk"');
    expect(html).toMatch(/data-cm-talk-seats="3" class="cm-talk-seats cm-talk-seats--crowded"/);
    expect((html.match(/class="cm-talk-seat__name"/g) || []).length).toBe(3);
    expect(draw(table.slice(0, 2))).toMatch(/data-cm-talk-seats="2" class="cm-talk-seats"/);
    expect(CSS).toMatch(/\.cm-table-talk \{\s*container: cm-talk \/ inline-size;\s*\}/);
    expect(CSS).toMatch(/@container cm-talk \(max-width: 359px\) \{\s*\.cm-talk-seats--crowded \{\s*flex-wrap: nowrap;\s*\}\s*\.cm-talk-seats--crowded \.cm-talk-seat__name \{\s*display: none;\s*\}\s*\}/);
  });
});

describe('the targeting hint goes when the targeting does', () => {
  it('a tagged toast replaces its predecessor; a dismissal takes down that tag only; four at most', () => {
    const a = { id: 1, message: 'Bolt: choose a target', kind: 'info', tag: 'targeting' };
    const b = { id: 2, message: 'Rule notice', kind: 'warn', tag: null };
    const c = { id: 3, message: 'Bolt: choose a target (2/2)', kind: 'info', tag: 'targeting' };
    let list = nextToasts(nextToasts([], a), b);
    list = nextToasts(list, c);
    expect(list.map(t => t.id)).toEqual([2, 3]);
    expect(nextToasts(list, { dismiss: 'targeting' }).map(t => t.id)).toEqual([2]);
    const many = [1, 2, 3, 4, 5].reduce((l, id) => nextToasts(l, { id, message: String(id), kind: 'info', tag: null }), []);
    expect(many.map(t => t.id)).toEqual([2, 3, 4, 5]);
  });
  it('Tabletop scopes the tag to its targeting, and every "choose a target" hint carries it', () => {
    expect(TABLETOP).toContain("import { toast, ToastScope } from './Toast';");
    expect(TABLETOP).toContain('<ToastScope tag="targeting" active={!!targeting} />');
    const hints = TABLETOP.split('\n').filter(l => /^\s*toast\(/.test(l) && /choose a target|choose a new target|Choose a target for|choose what to enchant|choose \$\{fixedTargets/.test(l));
    expect(hints.length).toBeGreaterThanOrEqual(11);
    for (const line of hints) expect(line.trim()).toMatch(/, 'info', \{ tag: 'targeting' \}\);$/);
  });
});

describe('the block layer: the armed ring follows the card, the arrows pass under the combat bar', () => {
  const BLOCK = code(read('BlockAssignmentLines.jsx'));
  const ATTACK = code(read('AttackLines.jsx'));
  it('the armed ring is a frame round the card\'s drawn box, not a fixed 30–38px circle', () => {
    expect(BLOCK).not.toContain('r="34"');
    expect(BLOCK).not.toContain('values="30;38;30"');
    expect(BLOCK).toContain('data-cm-armed-ring="1"');
    expect(BLOCK).toContain('x={seg.from.box.l - 5} y={seg.from.box.t - 5}');
    expect(BLOCK).toContain('width={seg.from.box.w + 10} height={seg.from.box.h + 10}');
    expect(BLOCK).toContain("const d = (el.querySelector('.mtg-card') || el).getBoundingClientRect();");
  });
  it('both layers cut the combat bar out of their lines', () => {
    expect(code(read('combatBarModel.js'))).toContain("document.querySelector('[data-cm-combat-bar]')");
    expect(BLOCK).toContain('setHole(combatBarHole());');
    expect(BLOCK).toContain('{hole && <BarHoleMask id="cm-block-hole" hole={hole} />}');
    expect(BLOCK).toContain("<g mask={hole ? 'url(#cm-block-hole)' : undefined}>");
    expect(BLOCK).toContain('<mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">');
    expect(ATTACK).toContain('setHole(combatBarHole());');
    expect(ATTACK).toContain("<g mask={hole ? 'url(#cm-attack-hole)' : undefined}>");
  });
});

describe('a tapped host\'s tucks turn with it', () => {
  const host = (extra = {}) => ({ instanceId: 'h1', name: 'Archfiend of Despair', typeLine: 'Creature — Demon', counters: {}, ...extra });
  const blade = { instanceId: 'b1', name: 'Heirloom Blade', typeLine: 'Artifact — Equipment', attachedTo: 'h1', counters: {} };
  const draw = (h) => renderToStaticMarkup(h && React.createElement(AttachmentFan, {
    host: h, attached: [blade], fanned: false, onToggle: () => {}, onHover: () => {}, targeting: null, onTarget: () => {}, sideOf: () => 'player',
    hostFit: DENSITY[3].nonland
  }));
  it('tapped (face up or face down): the band rotates 90° and scales 0.92 about the host\'s drawn centre, like .mtg-card.tapped', () => {
    const centre = tuckBox(DENSITY[3].nonland).centreY;
    for (const extra of [{ tapped: true }, { tapped: true, faceDown: true }]) {
      const html = draw(host(extra));
      expect(html).toContain('data-cm-tuck-turn="1"');
      expect(html).toContain(`transform:rotate(90deg) scale(0.92);transform-origin:0px ${centre}px`);
    }
    expect(CSS).toMatch(/\.mtg-card\.tapped \{\s*transform: rotate\(90deg\) scale\(0\.92\);/);
  });
  it('untapped: no turn', () => {
    const html = draw(host());
    expect(html).toContain('data-cm-tuck-turn="0"');
    expect(html).toContain('transform:none');
  });
});

describe('the lanes', () => {
  it('the active frame keeps one border width; its second pixel is a box-shadow ring', () => {
    const src = read('SeatLane.jsx');
    expect(src).not.toMatch(/activeBorder: '2px/);
    expect(src).not.toContain('`2px solid ${accent}b3`');
    expect(src).toContain("activeRing: '0 0 0 1px rgba(192, 132, 252, 0.7)',");
    expect(src).toContain("activeRing: '0 0 0 1px rgba(6, 182, 212, 0.7)',");
    expect(LANE).toContain('boxShadow: isActive ? `${theme.activeRing}, ${theme.activeShadow}` : theme.idleShadow,');
    expect(LANE).toContain('? `0 0 0 1px ${accent}b3, inset 0 0 30px ${accent}26');
  });
  it('my full-size piles are a two-by-two grid', () => {
    expect(LANE).toContain("data-cm-pile-grid={mine && !compactPiles ? '2x2' : undefined}");
  });
});

describe('the table speed reads the same everywhere', () => {
  it('the multiplier and the word, in the ⋯ menu and in Settings & Judge', () => {
    expect(SPEEDS.map(s => SPEED_LABELS[s])).toEqual(['1× normal', '3× brisk', '⚡ instant']);
    const tracker = code(read('PhaseTracker.jsx'));
    expect(tracker).toContain("import { SPEED_LABELS } from '../services/pacing';");
    expect(tracker).toContain('{SPEED_LABELS[speed] || speed}');
    expect(tracker).not.toMatch(/const SPEED_LABELS = /);
    expect(TABLETOP).toContain('options: SPEEDS.map(v => ({ value: v, label: SPEED_LABELS[v] || v })),');
  });
});
