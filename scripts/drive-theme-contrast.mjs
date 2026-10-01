// scripts/drive-theme-contrast.mjs — 0.51.0: the table chrome this release
// added is readable in EVERY theme (Obsidian, Midnight, High Contrast),
// through the REAL table (scenarios/lane-polish.json), at 1366x768 and
// 1600x1000.
//
// The bugs it holds shut: Midnight's combat-bar primary was white on
// #38bdf8 (about 2.1:1 — that theme's buttons take dark text), and High
// Contrast forced every button border to one grey, so a Stops-panel cell
// that is ON looked like one that is OFF.
//
// For each theme and size, with the board in each state below, every element
// with text of its own inside the named parts is measured: its colour against
// the background actually behind it (each ancestor's colour and gradient
// composited down to the page; a gradient counts as the mean of its stops,
// the colour behind a centred label), with the element's and its ancestors'
// opacity applied. Disabled controls are exempt (WCAG's own exemption).
// 4.5:1, or 3:1 for large text.
//   header   the opponent's turn under Full control: the stopped pill
//   stops    AUTO, the Stops panel open (the on/off cells and the pips)
//   menu     the ⋯ table menu
//   combat   the combat bar in each live tone: watch (an opponent's
//            beginning of combat), attack (your declare attackers) and
//            defend (an AI attack, your blocks)
//   tones    every tone the CSS has (attack, defend, watch, sandbox, slim),
//            drawn as a detached bar, so a tone no live board reaches here
//            (sandbox) is measured too
//   stack    a trigger and two spells: the tiles, the passes, the hint
//   peek     a choice overlay's "View battlefield" handle, then the peek bar
// High Contrast also checks the Stops panel's on/off cue itself: an ON
// cell's background and border must differ from an OFF cell's.
// Screenshots of every state go to output/theme-contrast/ — LOOK at them.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { connect, openApp, sleep, REPO_ROOT } from './lib/cdp.mjs';

const fixture = async name => JSON.parse(await readFile(new URL(`../src/engine/__tests__/fixtures/${name}.json`, import.meta.url), 'utf8')).cards;
const base = JSON.parse(await readFile(new URL('../scenarios/lane-polish.json', import.meta.url), 'utf8'));
const OUT = `${REPO_ROOT}/output/theme-contrast`;
const THEMES = ['obsidian', 'midnight', 'high-contrast'];
const SIZES = [[1366, 768], [1600, 1000]];
// A card with Annihilator, so an opponent's attack trigger asks the human a
// question through a choice overlay (the board peek's handle and bar).
const ELDRAZI = { name: 'It That Betrays', typeLine: 'Creature — Eldrazi', manaCost: '{12}', cmc: 12, power: '11', toughness: '11',
  rulesText: 'Annihilator 2 (Whenever this creature attacks, defending player sacrifices two permanents.)' };
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), ai_seat_configs_v1: '{}', player_seat_ai: '0',
  table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false' };
for (const c of [...await fixture('included-precons'), ...await fixture('deck-d-ransom'), ELDRAZI])
  storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });

// In the page: the elements under `roots` whose own text reads below the bar.
const AUDIT = `window.__cmContrast = (roots) => {
  const parse = (s) => { const m = /rgba?\\(([^)]+)\\)/.exec(s || ''); if (!m) return null;
    const p = m[1].split(/[\\s,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const stops = (img) => (img && img !== 'none' && !/url\\(/.test(img)) ? (img.match(/rgba?\\([^)]+\\)/g) || []).map(parse).filter(Boolean) : [];
  const over = (t, b) => ({ r: t.r * t.a + b.r * (1 - t.a), g: t.g * t.a + b.g * (1 - t.a), b: t.b * t.a + b.b * (1 - t.a), a: 1 });
  const lum = (c) => [c.r, c.g, c.b].map(x => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }).reduce((s, x, i) => s + x * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a, b) => { const la = lum(a), lb = lum(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); };
  const hex = (c) => '#' + [c.r, c.g, c.b].map(x => Math.round(x).toString(16).padStart(2, '0')).join('');
  // A gradient counts as the mean of its stops: the colour behind a label
  // centred on it.
  const behind = (el) => {
    const chain = []; for (let n = el; n && n.nodeType === 1; n = n.parentElement) chain.push(n);
    let c = { r: 255, g: 255, b: 255, a: 1 };
    for (const n of chain.reverse()) {
      const cs = getComputedStyle(n), bc = parse(cs.backgroundColor);
      if (bc && bc.a > 0) c = over(bc, c);
      const st = stops(cs.backgroundImage);
      if (st.length) {
        const mean = ['r', 'g', 'b', 'a'].reduce((m, k) => ({ ...m, [k]: st.reduce((s, x) => s + x[k], 0) / st.length }), {});
        c = over(mean, c);
      }
    }
    return [c];
  };
  const out = [], seen = new Set(); let checked = 0;
  for (const sel of roots) for (const root of document.querySelectorAll(sel)) for (const el of [root, ...root.querySelectorAll('*')]) {
    if (seen.has(el)) continue; seen.add(el);
    const own = [...el.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()).map(n => n.textContent.trim()).join(' ');
    if (!own) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || !el.getClientRects().length || el.closest(':disabled')) continue;
    let op = 1; for (let n = el; n && n.nodeType === 1; n = n.parentElement) op *= Number(getComputedStyle(n).opacity);
    const fg0 = parse(cs.color); if (!fg0 || op < 0.1) continue;
    let worst = null;
    for (const bg of behind(el)) { const fg = over({ ...fg0, a: fg0.a * op }, bg); const r = ratio(fg, bg); if (!worst || r < worst.r) worst = { r, fg, bg }; }
    const size = parseFloat(cs.fontSize), weight = Number(cs.fontWeight) || 400;
    const need = size >= 24 || (size >= 18.66 && weight >= 700) ? 3 : 4.5;
    checked += 1;
    if (worst.r < need) out.push({ in: sel, text: own.slice(0, 40), ratio: Math.round(worst.r * 100) / 100, need, fg: hex(worst.fg), bg: hex(worst.bg) });
  }
  return { checked, failures: out };
}; true;`;

const cdp = await connect();
const act = js => cdp.evaluate(`return window.__chuckle.do.${js};`);
const load = async (spec) => {
  const r = await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(spec)});`);
  assert.equal(r?.ok, true, `the board loads (${JSON.stringify(r?.errors || r)})`);
  await act('holdAi(true)');
  await sleep(500);
};
const exists = sel => cdp.evaluate(`return !!document.querySelector(${JSON.stringify(sel)});`);
const click = sel => cdp.evaluate(`const e=document.querySelector(${JSON.stringify(sel)});if(!e)throw new Error('missing '+${JSON.stringify(sel)});e.click();return true;`);
const viewport = async (width, height) => {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await sleep(450);
};
const theme = t => cdp.evaluate(`document.documentElement.dataset.theme=${JSON.stringify(t)};return true;`);
const shots = [];
const shot = async name => {
  await mkdir(OUT, { recursive: true });
  const r = await cdp.send('Page.captureScreenshot', { format: 'png' });
  await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64'));
  shots.push(`output/theme-contrast/${name}.png`);
};
const failures = [];
let checked = 0;
const audit = async (label, roots, { min = 1 } = {}) => {
  await cdp.evaluate(AUDIT);
  const r = await cdp.evaluate(`return window.__cmContrast(${JSON.stringify(roots)});`);
  assert.ok(r.checked >= min, `${label}: found something to measure in ${roots.join(', ')} (${r.checked})`);
  checked += r.checked;
  for (const f of r.failures) failures.push({ label, ...f });
};
// One board state, measured in every theme at every size; `open` re-opens a
// popover after the resize, `close` puts it away again.
const sweep = async (state, roots, { open = null, close = null, min = 1 } = {}) => {
  for (const t of THEMES) {
    await theme(t);
    for (const [w, h] of SIZES) {
      await viewport(w, h);
      if (open) await open();
      await sleep(150);
      await audit(`${state} ${t} ${w}`, roots, { min });
      await shot(`${state}-${t}-${w}`);
      if (close) await close();
    }
  }
  await theme('obsidian');
  await viewport(1600, 1000);
};
const key = async (k, code, vk) => {
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk });
};

try {
  await viewport(1600, 1000);
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // header: the stopped pill (Full control holds every opponent step).
  await load({ ...base, activePlayer: 'ai', priority: 'player', phase: 'main1' });
  await cdp.until("return !!document.querySelector('[data-cm-stopped-at]');", 8000, 'the stopped pill');
  await sweep('header', ['.phase-tracker']);

  // stops: AUTO, the panel open, one cell of each row on.
  await act("setStops({ mode: 'auto', opponentSteps: { upkeep: true, end: true } })");
  await sleep(300);
  const openStops = async () => { if (!(await exists('[data-cm-stops-panel]'))) await click('[data-cm-stops-button]'); await sleep(150); };
  const closeStops = async () => { await key('Escape', 'Escape', 27); await sleep(120); };
  await sweep('stops', ['[data-cm-stops-panel]', '.phase-tracker'], { open: openStops, close: closeStops, min: 20 });
  // High Contrast forces every button border to one grey; the on/off cue
  // must survive it.
  await theme('high-contrast');
  await openStops();
  const cue = await cdp.evaluate(`const on=document.querySelector("[data-cm-stop-cell][aria-pressed=true]:not(:disabled)"),off=document.querySelector("[data-cm-stop-cell][aria-pressed=false]:not(:disabled)");
    const s=e=>{const c=getComputedStyle(e);return {bg:c.backgroundColor,border:c.borderTopColor+' '+c.borderTopStyle+' '+c.borderTopWidth,color:c.color};};return {on:s(on),off:s(off)};`);
  await closeStops();
  await theme('obsidian');
  if (cue.on.bg === cue.off.bg || cue.on.border === cue.off.border)
    failures.push({ label: 'stops cue high-contrast', text: 'an ON cell looks like an OFF one', ratio: 0, need: 'own background and border', fg: JSON.stringify(cue.on), bg: JSON.stringify(cue.off) });
  else console.log(`PASS stops cue: in High Contrast an ON cell (${cue.on.bg}, ${cue.on.border}) differs from an OFF one (${cue.off.bg}, ${cue.off.border}).`);

  // menu: the ⋯ table menu.
  const openMenu = async () => { if (!(await exists('[data-cm-table-menu]'))) await click('[data-cm-table-menu-button]'); await sleep(150); };
  await sweep('menu', ['[data-cm-table-menu]'], { open: openMenu, close: closeStops, min: 6 });
  await act("setStops({ mode: 'full' })");

  // combat: the bar in each live tone.
  await load({ ...base, activePlayer: 'ai', priority: 'player', phase: 'beginCombat' });
  await cdp.until("return document.querySelector('[data-cm-combat-bar]')?.dataset.cmCombatBar==='watch';", 8000, 'the watch-tone combat bar');
  await sweep('combat-watch', ['.combat-bar'], { min: 2 });
  await load({ ...base, activePlayer: 'player', priority: 'player', phase: 'declareAttackers' });
  await cdp.until("return document.querySelector('[data-cm-combat-bar]')?.dataset.cmCombatBar==='attack';", 8000, 'the attack-tone combat bar');
  await sweep('combat-attack', ['.combat-bar'], { min: 2 });
  await load({ ...base, activePlayer: 'ai', priority: 'player', phase: 'declareBlockers', attackersDeclared: true,
    ai: { ...base.ai, battlefield: base.ai.battlefield.map(c => (c === 'Terror of Mount Velus' ? { name: c, attacking: 'player', tapped: true } : c)) } });
  await cdp.until("return document.querySelector('[data-cm-combat-bar]')?.dataset.cmCombatBar==='defend';", 8000, 'the defend-tone combat bar');
  await sweep('combat-defend', ['.combat-bar'], { min: 2 });

  // tones: every tone the stylesheet has, as a detached bar on the page.
  await cdp.evaluate(`document.getElementById('cm-tone-probe')?.remove();
    const host=document.createElement('div');host.id='cm-tone-probe';host.style.cssText='position:fixed;left:12px;bottom:12px;z-index:5000;width:760px;display:flex;flex-direction:column;background:var(--table-bg)';
    for (const tone of ['attack','defend','watch','sandbox','watch combat-bar--slim']) host.insertAdjacentHTML('beforeend',
      '<div class="combat-bar combat-bar--'+tone+'"><span class="combat-bar__title">'+tone+'</span><span class="combat-bar__hint">A hint line</span><div class="combat-bar__actions"><button class="combat-bar__btn combat-bar__btn--quiet">Quiet</button><button class="combat-bar__btn combat-bar__btn--secondary">Other</button><button class="combat-bar__btn combat-bar__btn--primary">Primary</button><kbd class="combat-bar__kbd">Space</kbd></div></div>');
    document.body.appendChild(host);return true;`);
  await sweep('tones', ['#cm-tone-probe'], { min: 30 });
  await cdp.evaluate("document.getElementById('cm-tone-probe')?.remove();return true;");

  // stack: a trigger among spells.
  await load({ ...base, activePlayer: 'ai', priority: 'player', stack: [
    { card: 'Chaos Dragon', controller: 'ai' },
    { card: 'Faithless Looting', controller: 'player' },
    { card: 'Gonti, Lord of Luxury', controller: 'player', etbTrigger: true }
  ] });
  await cdp.until("return document.querySelectorAll('[data-cm-stack-item]').length===3;", 8000, 'the stack tiles');
  const STACK = "document.querySelector('[data-cm-stack-hint]').closest('div[style*=\"grid-template-columns\"]')";
  await cdp.evaluate(`${STACK}.setAttribute('data-cm-contrast-stack','1');return true;`);
  await sweep('stack', ['[data-cm-contrast-stack]'], { min: 4 });

  // peek: an Annihilator trigger asks which permanents to sacrifice.
  await load({ ...base, activePlayer: 'ai', priority: 'player', phase: 'declareAttackers',
    ai: { ...base.ai, battlefield: [...base.ai.battlefield, ELDRAZI.name] },
    stack: [{ card: ELDRAZI.name, controller: 'ai', triggerEvent: 'attack', defender: 'player' }] });
  await cdp.until("const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.pendingResolutionChoice?.resumeKey==='annihilator')return true;if(s.priorityPlayer==='player'&&!p&&!s.pendingResolutionChoice)window.__chuckle.do.pass();return false;", 25000, 'the annihilator choice');
  await cdp.until("return !!document.getElementById('btn-board-peek');", 5000, 'the View battlefield handle');
  await sweep('peek-handle', ['[data-cm-board-peek]'], { min: 1 });
  const peekOn = async () => { if (!(await exists('[data-cm-board-peek=bar]'))) await click('#btn-board-peek'); await cdp.until("return !!document.querySelector('[data-cm-board-peek=bar]');", 3000, 'the peek bar'); };
  const peekOff = async () => { await key('Escape', 'Escape', 27); await sleep(150); };
  await sweep('peek-bar', ['[data-cm-board-peek]'], { open: peekOn, close: peekOff, min: 3 });

  await writeFile(`${OUT}/result.json`, JSON.stringify({ ok: failures.length === 0, checked, failures, screenshots: shots }, null, 2));
  for (const f of failures) console.log(`  FAIL ${f.label}: "${f.text}" ${f.ratio}:1 (needs ${f.need}) ${f.fg} on ${f.bg}`);
  assert.equal(failures.length, 0, `${failures.length} unreadable text element(s) — see above`);
  console.log(`PASS: ${checked} text elements measured across ${THEMES.length} themes at ${SIZES.map(s => s.join('x')).join(' and ')} — every one at 4.5:1 (3:1 large) or better.`);
  console.log(shots.join('\n'));
} catch (err) {
  await shot('failure').catch(() => {});
  throw err;
} finally {
  await cdp.evaluate('window.__chuckle?.do?.holdAi(false); return 1;').catch(() => {});
  await cdp.send('Emulation.clearDeviceMetricsOverride').catch(() => {});
  cdp.close();
  await sleep(10);
}
