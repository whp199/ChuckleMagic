// 0.51.0 — the header, the peek bar, the themes and the copy, after the
// release's review: what PhaseTracker, BoardPeek and PodScoreboard draw
// (react-dom/server markup — no DOM runner), source pins where only the
// browser could show the behaviour (scripts/drive-opponent-stops.mjs and
// scripts/drive-theme-contrast.mjs are those gates), and the contrast of
// every button fill and its text, computed from the stylesheets themselves.
import { describe, it, expect, beforeEach } from 'vitest';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import PhaseTracker from '../PhaseTracker';
import BoardPeek from '../BoardPeek';
import PodScoreboard from '../PodScoreboard';
import { registerChoiceOverlay, registerBoardPeekHost, startBoardPeek, resetBoardPeekForTests } from '../boardPeekStore';

const read = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');
const code = (text) => text.split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
const RIBBON = code(read('../PhaseTracker.jsx'));
const PEEK = code(read('../BoardPeek.jsx'));
const TABLETOP = code(read('../Tabletop.jsx'));
const CSS = read('../../index.css');
const THEMES_CSS = read('../../themes.css');
const README = read('../../../README.md');

beforeEach(() => resetBoardPeekForTests());

const JACE = { id: 'jace', name: 'Jace Beleren', short: 'Jace', accent: '#38bdf8' };
// (text-node separators dropped, so a test reads the words as shown)
const ribbon = (props = {}) => renderToStaticMarkup(h(PhaseTracker, {
  currentPhase: 'upkeep', activePlayer: 'ai', opponent: JACE, turnNumber: 6, playerHasPriority: true,
  onNextPhase: () => {}, onToggleStop: () => {}, stopRows: { mine: {}, theirs: { upkeep: true } }, ...props
})).replace(/<!-- -->/g, '');

describe('the stopped pill rides the "Turn N" line, so the header never changes height', () => {
  it('the pill is drawn INSIDE the turn line, not in a row of its own', () => {
    const html = ribbon({ stoppedAt: { step: 'upkeep', reason: 'stop set for upkeep', hint: { kind: 'ability', name: 'The Beamtown Bullies' } } });
    const line = /<div data-cm-turn-line="1"[^>]*>([\s\S]*?)<\/div>/.exec(html);
    expect(line, 'the turn line').toBeTruthy();
    expect(line[1]).toMatch(/Turn 6/);
    expect(line[1]).toContain('data-cm-stopped-at="upkeep"');
    expect(line[1]).toContain('⏸ Your stop');
    // the step's name is the part a narrow header drops; the title keeps it
    expect(line[1]).toContain('<span class="pt-optional-label"> · Upkeep</span>');
    expect(html).toMatch(/title="Upkeep: stop set for upkeep — you can activate The Beamtown Bullies\. Pass Priority to continue\."/);
  });
  it('without a stop the turn line is the same element, the pill absent', () => {
    const html = ribbon({ stoppedAt: null });
    expect(html).toContain('data-cm-turn-line="1"');
    expect(html).not.toContain('data-cm-stopped-at');
  });
  it('Full control and a held priority name themselves', () => {
    expect(ribbon({ stoppedAt: { step: 'main1', reason: 'full control' } })).toContain('⏸ Full control');
    expect(ribbon({ stoppedAt: { step: 'main1', reason: 'holding priority' } })).toContain('⏸ Holding');
  });
  it('the pill is centred in the line box, with no margin that could grow it', () => {
    const rule = /\.stopped-pill \{([^}]*)\}/.exec(CSS)?.[1] || '';
    expect(rule).toContain('display: inline-flex;');
    expect(rule).toContain('vertical-align: middle;');
    expect(rule).not.toMatch(/margin-top|margin:\s*\d+px\s+\S/);
    expect(CSS).toMatch(/@container pt \(max-width: \d+px\) \{\s*\.pt-optional-label \{\s*display: none;/);
  });
});

describe('a choice overlay closes the header popovers and keeps them shut', () => {
  it('the header reads whether a choice overlay is open from the board-peek store', () => {
    expect(RIBBON).toContain("import { subscribeBoardPeek, boardPeekSnapshot } from './boardPeekStore';");
    expect(RIBBON).toContain('const choiceOverlayOpen = () => boardPeekSnapshot().open;');
    expect(RIBBON).toContain('const choiceOpen = useSyncExternalStore(subscribeBoardPeek, choiceOverlayOpen, choiceOverlayOpen);');
  });
  it('one that opens closes both popovers; neither renders, nor opens, while one is up', () => {
    expect(RIBBON).toContain('const showMenu = menuOpen && !choiceOpen;');
    expect(RIBBON).toContain('const showStops = stopsOpen && !choiceOpen;');
    expect(RIBBON).toMatch(/useEffect\(\(\) => subscribeBoardPeek\(\(\) => \{\s*if \(choiceOverlayOpen\(\)\) \{ setMenuOpen\(false\); setStopsOpen\(false\); \}\s*\}\), \[\]\);/);
    expect(RIBBON).toContain('{showMenu && (');
    expect(RIBBON).toContain('{showStops && onToggleStop && (');
    expect(RIBBON).toContain('useDismiss(showMenu, menuRef, setMenuOpen);');
    expect(RIBBON).toContain('useDismiss(showStops, rootRef, setStopsOpen);');
    for (const fn of ['toggleMenu', 'toggleStops', 'openStops']) expect(RIBBON).toMatch(new RegExp(`const ${fn} = \\(\\) => \\{ if \\(choiceOpen\\) return;`));
    // the header is lifted over the lanes only while a popover SHOWS
    expect(RIBBON).toContain("zIndex: showMenu || showStops ? 1500 : 'auto'");
    expect(RIBBON).not.toMatch(/zIndex: menuOpen \|\| stopsOpen/);
  });
  it('a popover\'s Escape goes on to an open dialog instead of being eaten', () => {
    expect(RIBBON).toContain(`const DIALOG_OPEN = '[role="dialog"], [aria-modal="true"], dialog[open], [data-cm-choice-overlay]';`);
    expect(RIBBON).toContain('if (!document.querySelector(DIALOG_OPEN)) e.stopPropagation();');
  });
  it('with a choice registered, the header still renders with both popovers shut', () => {
    registerChoiceOverlay('edict', { label: 'Sacrifice a creature', z: 2400 });
    const html = ribbon();
    expect(html).not.toContain('data-cm-table-menu="1"');
    expect(html).not.toContain('data-cm-stops-panel="1"');
    expect(html).toContain('aria-expanded="false"');
  });
});

describe('the peek bar docks over the sidebar; the rings follow the card as drawn', () => {
  const peeking = () => {
    registerBoardPeekHost(); registerChoiceOverlay('a', { label: 'Sacrifice two permanents', z: 2400 }); startBoardPeek();
    return renderToStaticMarkup(h(BoardPeek));
  };
  it('the bar sits bottom-right, never at the top where the turn controls and the scoreboard are', () => {
    const html = peeking();
    const bar = /<div data-cm-board-peek="bar"[^>]*style="([^"]*)"/.exec(html)?.[1] || '';
    expect(bar).toContain('position:fixed');
    expect(bar).toContain('bottom:12px');
    expect(bar).toContain('right:12px');
    expect(bar).not.toMatch(/(^|;)top:/);
  });
  it('no wider than the narrowest sidebar less its gutters, so it never reaches the board column', () => {
    // `viewportWidth >= 1760 ? 420 : viewportWidth >= 1440 ? 360 : 320` — the widths follow `?` and `:`
    const rule = /const SIDEBAR_W = ([^;]+);/.exec(TABLETOP)?.[1] || '';
    const narrowest = Math.min(...(rule.match(/(?<=[?:] )\d+/g) || []).map(Number));
    const barW = Number(/const BAR_W = (\d+);/.exec(PEEK)?.[1]);
    const inset = Number(/const BAR_INSET = (\d+);/.exec(PEEK)?.[1]);
    expect(narrowest).toBe(320);
    expect(barW + inset).toBeLessThanOrEqual(narrowest - inset);
    expect(peeking()).toContain(`width:${barW}px`);
  });
  it('a ring measures the turned `.mtg-card`, its clipping still found from the lane wrapper', () => {
    expect(PEEK).toContain('const visibleBox = (el, drawn = el) => {');
    expect(PEEK).toContain('let { left, top, right, bottom } = drawn.getBoundingClientRect();');
    expect(PEEK).toContain("const b = el ? visibleBox(el, el.querySelector('.mtg-card') || el) : null;");
    expect(PEEK).toMatch(/for \(let p = el\.parentElement; p && p !== document\.body; p = p\.parentElement\)/);
  });
});

describe('the settings pop-out has one name: "Settings & Judge"', () => {
  it('the header menu item, the Stops panel line, the sidebar button and the panel title agree', () => {
    expect(RIBBON).toContain('Settings &amp; Judge…');
    expect(RIBBON).toContain('Switch it off in Settings & Judge to pick steps.');
    expect(RIBBON).not.toMatch(/Settings (&amp;|&) rules/);
    expect(TABLETOP).toMatch(/data-cm-settings-button="1"[\s\S]{0,1200}?Settings &amp; Judge/);
    expect((TABLETOP.match(/Settings &amp; Judge/g) || []).length).toBe(2);
  });
  it('the README\'s bug-report steps send people to it', () => {
    expect(README).toContain('Open **Settings & Judge**');
    expect(README).toContain('**⋯ → Settings & Judge…**');
    expect(README).not.toContain('Judge & Rules Office');
    expect(README).not.toContain('scales button');
  });
});

describe('the sidebar scoreboard keeps a long name to one line', () => {
  const rows = [
    { id: 'player', label: 'Elara the Artificer', color: '#38bdf8', life: 40, active: true },
    { id: 'ai', label: 'Jace', color: '#38bdf8', life: 40 }
  ];
  it('at two seats: a grid that cuts only the long name, with the whole name on hover', () => {
    const html = renderToStaticMarkup(h(PodScoreboard, { rows }));
    expect(html).toContain('grid-template-columns:minmax(0, max-content) auto minmax(0, max-content)');
    const name = /<span data-cm-score-name="player" title="Elara the Artificer" style="([^"]*)"/.exec(html)?.[1] || '';
    for (const rule of ['white-space:nowrap', 'overflow:hidden', 'text-overflow:ellipsis', 'min-width:0']) expect(name).toContain(rule);
    expect(html).toContain('data-cm-score-name="ai" title="Jace"');
  });
  it('in a pod: the name already cut to one line, now with its title', () => {
    const html = renderToStaticMarkup(h(PodScoreboard, { rows, pod: true }));
    expect(html).toMatch(/<span data-cm-score-name="player" title="Elara the Artificer" style="[^"]*white-space:nowrap/);
  });
});

// WCAG relative luminance and contrast, from hex.
const rgb = (hex) => { const n = hex.replace('#', ''); return [0, 2, 4].map(i => parseInt(n.slice(i, i + 2), 16)); };
const lum = (hex) => rgb(hex).map(x => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }).reduce((s, x, i) => s + x * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
const hexes = (value) => value.match(/#[0-9a-f]{6}/gi) || [];
const block = (css, selector) => {
  const at = css.indexOf(`${selector} {`);
  expect(at, selector).toBeGreaterThan(-1);
  return css.slice(at, css.indexOf('}', at));
};
const prop = (text, name) => new RegExp(`(?:^|[\\s;{])${name}:\\s*([^;]+);`).exec(text)?.[1].trim();
const THEME = {
  obsidian: block(THEMES_CSS, ':root'),
  midnight: block(THEMES_CSS, ':root[data-theme="midnight"]'),
  'high-contrast': block(THEMES_CSS, ':root[data-theme="high-contrast"]')
};

describe('every button fill and its text read at 4.5:1 or better, in every theme', () => {
  it('the theme\'s own button: fill and text, each stop of a gradient', () => {
    for (const [theme, vars] of Object.entries(THEME)) {
      const text = hexes(prop(vars, '--button-text'))[0];
      const stops = hexes(prop(vars, '--button-fill'));
      expect(stops.length, theme).toBeGreaterThan(0);
      // a gradient is read where its label sits, the middle of the button
      const mean = '#' + [0, 1, 2].map(i => Math.round(stops.reduce((s, h2) => s + rgb(h2)[i], 0) / stops.length).toString(16).padStart(2, '0')).join('');
      expect(contrast(text, mean), `${theme} button`).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('the combat bar\'s primary takes its text from the fill it is on — the watch tone the theme\'s pair', () => {
    expect(prop(block(CSS, '.combat-bar__btn--primary'), 'color')).toBe('var(--combat-fill-text)');
    const bar = block(CSS, '.combat-bar');
    expect(prop(bar, '--combat-fill')).toBe('var(--button-fill)');
    expect(prop(bar, '--combat-fill-text')).toBe('var(--button-text)');
  });
  it('each combat tone\'s own fill and text, every stop', () => {
    for (const tone of ['attack', 'defend', 'sandbox']) {
      const rule = /\.combat-bar--TONE \{([^}]*)\}/.source.replace('TONE', tone);
      const body = new RegExp(rule).exec(CSS)?.[1] || '';
      const text = hexes(prop(body, '--combat-fill-text'))[0];
      const stops = hexes(prop(body, '--combat-fill'));
      expect(text, tone).toBeTruthy();
      expect(stops.length, tone).toBe(2);
      for (const stop of stops) expect(contrast(text, stop), `${tone} ${stop}`).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('the header\'s main button wears the theme\'s fill (it overrode it with violet under dark text)', () => {
    expect(RIBBON).toMatch(/'linear-gradient\(135deg, #4c1d95 0%, #1e1b4b 100%\)'\s*: 'var\(--button-fill\)',/);
    expect(RIBBON).not.toContain("'linear-gradient(135deg, var(--accent-purple) 0%, #7c3aed 100%)'");
    // the waiting state is read at full strength in every theme
    expect(RIBBON).toContain("...((isAI && !playerHasPriority) ? { color: '#ddd6fe', opacity: 1 } : {}),");
    expect(contrast('#ddd6fe', '#4c1d95')).toBeGreaterThanOrEqual(4.5);
  });
});

describe('High Contrast keeps the Stops panel\'s on/off cue', () => {
  it('an ON cell is filled with the theme\'s button pair, its border too (the theme forces one grey on every button border)', () => {
    expect(THEMES_CSS).toContain(':root[data-theme="high-contrast"] :is(button, input, select, textarea) { border-color: var(--ui-border-strong) !important; }');
    const on = /:root\[data-theme="high-contrast"\] \.pt-stop-cell\.is-on \{([^}]*)\}/.exec(THEMES_CSS)?.[1] || '';
    expect(on).toContain('background: var(--button-fill);');
    expect(on).toContain('color: var(--button-text);');
    expect(on).toContain('border-color: var(--button-fill) !important;');
    const hc = THEME['high-contrast'];
    expect(contrast(hexes(prop(hc, '--button-text'))[0], hexes(prop(hc, '--button-fill'))[0])).toBeGreaterThanOrEqual(7);
  });
});
