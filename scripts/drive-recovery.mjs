#!/usr/bin/env node
// scripts/drive-recovery.mjs — break the engine on purpose while the app runs,
// and check that the match gets out of it (0.101; engine/recovery.js,
// services/matchRecovery.js).
//
// The app has no switch for this. Chrome's Fetch domain hands this script the
// dev server's own modules on their way to the page, and one line is put at
// the top of a function: `globalThis.__fault?.(site, arg)`, which throws when
// the current plan says so. The plan lives in localStorage, so a reload keeps
// the engine broken and Resume has to survive it as well.
//
//   APP_URL=http://localhost:5312/ CDP_PORT=9312 node scripts/drive-recovery.mjs [case …] [--shots <dir>]
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (cdp.mjs).
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { CDP_PORT, connect, openApp, sleep } from './lib/cdp.mjs';

const root = new URL('../', import.meta.url);
const args = process.argv.slice(2);
const shotsAt = args.indexOf('--shots');
const shots = shotsAt < 0 ? null : args.splice(shotsAt, 2)[1];

// ── the fault, put into the served modules ────────────────────────────────
const SITES = [
  { file: '/src/engine/resolution.js', at: /(export const resolveScriptedItem = \(state, item, rawCtx = \{\}\) => \{)/, call: "globalThis.__fault?.('resolve', item?.card?.name);" },
  { file: '/src/engine/statics.js', at: /(export const computeStatics = \(state\) => \{)/, call: "globalThis.__fault?.('statics', ['player','ai','ai2','ai3'].flatMap(s => (state?.[s + 'Battlefield'] || []).map(c => c.name)));" },
  { file: '/src/engine/sba.js', at: /(export const runStateBasedActions = \([^)]*\) => \{)/, call: "globalThis.__fault?.('sba', '');" },
  { file: '/src/services/gameEngine.js', at: /(const initializeGameFromSeats = \([^\n]*\) => \{)/, call: "globalThis.__fault?.('setup', '');" },
  { file: '/src/engine/aiExecutor.js', at: /(export const applyAiAction = \(state, action, ctx = \{\}\) => \{)/, call: "globalThis.__fault?.('aiAction', action?.type);" },
  { file: '/src/components/GameLog.jsx', at: /(export default function GameLog\([^)]*\) \{)/, call: "globalThis.__fault?.('render', logHistory.join('\\n'));" }
];
// `match` is what the site's argument must hold (a name in it, or in its
// list); `from` skips the first calls; `times` stops after so many throws.
const PAGE = `
  window.confirm = () => true;
  globalThis.__faultState = { plan: JSON.parse(localStorage.getItem('fault_plan') || '{}'), calls: {}, thrown: {} };
  globalThis.__fault = (site, arg) => {
    const { plan, calls, thrown } = globalThis.__faultState, p = plan[site];
    if (!p || (p.match && !(Array.isArray(arg) ? arg.includes(p.match) : String(arg || '').includes(p.match)))) return;
    calls[site] = (calls[site] || 0) + 1;
    if (calls[site] < (p.from || 1) || (thrown[site] || 0) >= (p.times || Infinity)) return;
    thrown[site] = (thrown[site] || 0) + 1;
    throw new TypeError('injected at ' + site + (p.leak ? ': ' + p.leak : ''));
  };`;

const breakable = async () => {
  const page = (await fetch(`http://127.0.0.1:${CDP_PORT}/json`).then(r => r.json())).find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 0;
  const waiting = new Map();
  const send = (method, params = {}) => new Promise(resolve => { waiting.set(id += 1, resolve); ws.send(JSON.stringify({ id, method, params })); });
  const patched = new Set();
  ws.onmessage = async ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) { waiting.get(message.id)?.(message); waiting.delete(message.id); return; }
    if (message.method !== 'Fetch.requestPaused') return;
    const { requestId, request } = message.params;
    const site = SITES.find(entry => request.url.includes(entry.file));
    const body = site && (await send('Fetch.getResponseBody', { requestId })).result;
    if (!body) { await send('Fetch.continueRequest', { requestId }); return; }
    const text = body.base64Encoded ? Buffer.from(body.body, 'base64').toString('utf8') : body.body;
    if (site.at.test(text)) patched.add(site.file);
    await send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/javascript' }],
      body: Buffer.from(text.replace(site.at, `$1 ${site.call}`)).toString('base64') });
  };
  await send('Network.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });
  await send('Page.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: PAGE });
  // Every card a case needs is in the fixtures: no lookup leaves this machine.
  await send('Network.setBlockedURLs', { urls: ['*scryfall.com*', '*scryfall.io*'] });
  await send('Fetch.enable', { patterns: SITES.map(entry => ({ urlPattern: `*${entry.file}*`, requestStage: 'Response' })) });
  return { patched, close: () => ws.close() };
};

// ── the boards ────────────────────────────────────────────────────────────
const lands = (name, n) => Array.from({ length: n }, () => name);
const DUEL = {
  name: 'recovery-duel', turn: 5, phase: 'main1', activePlayer: 'player', priority: 'player',
  player: { life: 40, hand: ['Explore', 'Burnished Hart', 'Forest'], battlefield: lands('Forest', 6), library: lands('Forest', 30) },
  ai: { life: 40, hand: ['Plague Spitter'], battlefield: lands('Swamp', 1), library: lands('Swamp', 30) }
};
const seat = (cards = []) => ({ life: 40, hand: ['Colossal Majesty'], battlefield: [...cards, ...lands('Swamp', 3)], library: lands('Swamp', 40) });
const POD = {
  name: 'recovery-pod', turn: 3, phase: 'untap', activePlayer: 'ai2', priority: null,
  seats: [{ id: 'player', kind: 'ai', personaId: 'tibalt' }, { id: 'ai2', personaId: 'liliana' }, { id: 'ai3', personaId: 'chandra' }],
  player: seat(), ai: seat(), ai2: seat(['Cemetery Tampering']), ai3: seat()
};

const cards = (await Promise.all(['included-precons', 'edhrec-hideaway-239'].map(async name =>
  JSON.parse(await readFile(new URL(`src/engine/__tests__/fixtures/${name}.json`, root), 'utf8')).cards))).flat();
const storageFor = (plan) => ({
  ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), ai_seat_configs_v1: '{}', player_seat_ai: '0', table_speed: 'instant',
  taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false', debug_capture: 'true', fault_plan: JSON.stringify(plan),
  ...Object.fromEntries(cards.map(card => [`scryfall_card_v3_${card.name.toLowerCase().replace(/[^a-z0-9]/g, '')}`, JSON.stringify({ ...card, imageUrl: null })]))
});

const net = await breakable();
const cdp = await connect();
const state = () => cdp.evaluate('return window.__chuckle?.state || null;');
const has = (selector) => cdp.evaluate(`return !!document.querySelector(${JSON.stringify(selector)});`);
const words = (selector) => cdp.evaluate(`return document.querySelector(${JSON.stringify(selector)})?.innerText || '';`);
const press = (selector) => cdp.evaluate(`const el = document.querySelector(${JSON.stringify(selector)}); if (!el) throw new Error('no ' + ${JSON.stringify(selector)}); el.click(); return true;`);
const until = (body, label, ms = 15000) => cdp.until(body, ms, label, { every: 60 });
const DIALOG = '[data-cm-engine-fault]', CRASH = '[data-cm-match-crash]';
const choice = (id) => `[data-cm-fault-choice="${id}"]`;
const shoot = async (name) => {
  if (!shots) return;
  await mkdir(shots, { recursive: true });
  const { result } = await cdp.send('Page.captureScreenshot', { format: 'png' });
  await writeFile(`${shots}/${name}.png`, Buffer.from(result.data, 'base64'));
};
const boot = async (board, plan) => {
  await cdp.evaluate(`localStorage.clear(); indexedDB.deleteDatabase('chucklemagic_recovery'); return true;`).catch(() => {});
  await openApp(cdp, storageFor(plan));
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(board)});`);
  await until('return !!window.__chuckle?.do;', 'the table');
};
/** The save that was there when it broke: the latest board, whatever is on its stack. */
const saveWith = (stack) => until(`const s = JSON.parse(localStorage.getItem('chucklemagic_save_v1') || 'null')?.gameState; return !!s && s.stack.length === ${stack};`, `an autosave with ${stack} on the stack`);
/** Reload the page and press Resume, as somebody whose game broke would. */
const resume = async () => {
  await cdp.navigate(process.env.APP_URL || 'http://localhost:5173/');
  await sleep(300);
  await until(`return [...document.querySelectorAll('button')].some(b => /^\\s*Resume/.test(b.textContent));`, 'a match to resume', 20000);
  await cdp.evaluate(`[...document.querySelectorAll('button')].find(b => /^\\s*Resume/.test(b.textContent)).click(); return true;`);
};
const autosaved = () => cdp.evaluate(`return JSON.parse(localStorage.getItem('chucklemagic_save_v1') || 'null')?.gameState || null;`);
const captured = () => cdp.evaluate(`return window.__chuckle.debug.snapshot().entries.filter(e => e.kind === 'engine-error');`);
const points = () => cdp.evaluate(`return await new Promise(resolve => { const r = indexedDB.open('chucklemagic_recovery'); r.onerror = () => resolve(-1);
  r.onsuccess = () => { try { const q = r.result.transaction('points').objectStore('points').getAll(); q.onsuccess = () => { r.result.close(); resolve(q.result.map(p => ({ step: p.state.currentPhase, turn: p.state.turnNumber, stack: p.state.stack.length, fault: !!p.state.engineFault }))); }; } catch { r.result.close(); resolve(-1); } }; });`);
const cast = async (name) => {
  await cdp.evaluate(`window.__chuckle.do.cast(${JSON.stringify(name)}); return true;`);
  await until(`const d = window.__chuckle.do, s = window.__chuckle.state; if (document.querySelector('${DIALOG}, ${CRASH}')) return true; if (d.prompt()?.kind === 'manaPayment') { d.payX(0); return false; } return s.stack.length > 0;`, `${name} on the stack`);
};
/** Pass priority until something fails or `done` holds. */
const passUntil = (done, label, ms = 20000) => until(`if (document.querySelector('${DIALOG}, ${CRASH}')) return true; const s = window.__chuckle.state; if (${done}) return true;
  if (s.priorityPlayer === 'player' && s.stack.length) window.__chuckle.do.pass(); return false;`, label, ms);
const zone = async (name) => { const s = await state(); return ['Hand', 'Battlefield', 'Graveyard', 'Exile'].filter(z => (s[`player${z}`] || []).some(c => c.name === name)).join(); };
const tableMoves = async (label) => {
  const before = await state();
  await until(`const s = window.__chuckle.state; if (document.querySelector('${DIALOG}, ${CRASH}')) throw new Error('failed again'); if (s.turnNumber !== ${before.turnNumber} || s.activePlayer !== '${before.activePlayer}') return true;
    if (s.priorityPlayer === 'player') window.__chuckle.do.pass(); return false;`, `${label}: the turn to pass`, 30000);
};
const thrown = (site) => cdp.evaluate(`return globalThis.__faultState.thrown.${site} || 0;`);
/** An AI-only table plays `n` more rounds with nobody pressing anything. */
const rounds = async (label, n) => {
  const { turnNumber } = await state();
  await until(`const s = window.__chuckle?.state; return !!s && (!!s.gameOver || s.turnNumber > ${turnNumber + n - 1});`, `${label}: ${n} more round(s)`, 60000);
  assert.ok(!await has(DIALOG) && !await has(CRASH), 'nobody is asked anything');
};
const noHiddenNames = async (what) => { for (const name of ['Plague Spitter', 'Colossal Majesty']) assert.ok(!what.includes(name), `names a hidden card: ${what}`); };

/** The human's spell fails on every attempt: the dialog, each of its answers, and the same again after a reload. */
const spellFails = async ({ plan, spell, name }) => {
  await boot(DUEL, plan);
  await saveWith(0);
  await cast(spell);
  await saveWith(1);
  await passUntil('false', `${name}: the failure`);
  assert.ok(await has(DIALOG), 'the failure is a question, not the crash screen');
  const said = await words(DIALOG);
  assert.match(said, new RegExp(`"${spell}" could not finish`));
  await noHiddenNames(said);
  assert.ok((await state()).stack.some(i => i.card.name === spell), 'the table is back to before it resolved');
  await shoot(`${name}-dialog`);
  // One more try is allowed, and only one.
  await press(choice('carry'));
  await until(`return !document.querySelector('${DIALOG}');`, `${name}: carry on`);
  await passUntil('false', `${name}: the second failure`);
  assert.ok(await has(DIALOG) && !await has(choice('carry')), 'the second failure no longer offers to try again');
  // Reload with the question open, resume, and meet the same broken engine.
  await sleep(700);
  const saved = await autosaved();
  assert.ok(saved && !saved.engineFault && saved.stack.length === 1, 'the autosave is the board with the spell on the stack');
  const kept = await points();
  assert.ok(kept.length > 0 && kept.every(p => p.stack === 0 && !p.fault), `an earlier point is on disk: ${JSON.stringify(kept)}`);
  await resume();
  await until('return !!window.__chuckle?.state;', 'the resumed table');
  await passUntil('false', `${name}: the failure after the reload`);
  assert.ok(await has(DIALOG), 'resuming ends at the question');
  assert.ok(await has(choice('back')), 'and there is a point to step back to, from disk');
  await press(choice('back'));
  await until(`return !document.querySelector('${DIALOG}') && !window.__chuckle.state.stack.length;`, `${name}: step back`);
  assert.equal(await zone(spell), 'Hand', 'stepping back puts the spell in hand');
  // Cast it once more and take it off the stack.
  await cast(spell);
  await passUntil('false', `${name}: the failure once more`);
  await press(choice('drop'));
  await until(`return !document.querySelector('${DIALOG}') && !window.__chuckle.state.stack.length;`, `${name}: take it off`);
  assert.equal(await zone(spell), 'Graveyard', 'its card is in the graveyard');
  await tableMoves(name);
  return { captured: (await captured()).length, points: kept.length };
};

const CASES = {
  // 0. Nothing broken: nobody is asked, nothing is noted, spells do what they say.
  healthy: async () => {
    await boot(DUEL, {});
    await cast('Explore');
    await passUntil(`!s.stack.length && s.playerGraveyard.some(c => c.name === 'Explore')`, 'healthy: Explore resolves');
    await cast('Burnished Hart');
    await passUntil(`s.playerBattlefield.some(c => c.name === 'Burnished Hart')`, 'healthy: the creature enters');
    await tableMoves('healthy');
    assert.deepEqual(await captured(), []);
    await boot(POD, {});
    await rounds('healthy pod', 2);
    const s = await state();
    assert.ok(!s.logHistory.some(l => /program error|taken off the stack/.test(l)));
    assert.deepEqual(await captured(), []);
    return { lines: s.logHistory.length };
  },
  // 1. The first call of the resolver, before any state is touched.
  'first-call': () => spellFails({ name: 'first-call', spell: 'Explore', plan: { resolve: { match: 'Explore' } } }),
  // 2. The same call inside the state update (the probe before it succeeds).
  'in-update': () => spellFails({ name: 'in-update', spell: 'Explore', plan: { resolve: { match: 'Explore', from: 2 } } }),
  // 3. Statics cannot be computed on any board that has the permanent.
  statics: () => spellFails({ name: 'statics', spell: 'Burnished Hart', plan: { statics: { match: 'Burnished Hart' } } }),
  // …and "Resolve manually…", which enters the permanent the same way, ends at the same question.
  manual: async () => {
    await boot(DUEL, { statics: { match: 'Burnished Hart' } });
    await cast('Burnished Hart');
    await cdp.evaluate(`[...document.querySelectorAll('button')].find(b => /Resolve manually/.test(b.textContent)).click(); return true;`);
    await until(`return !!document.querySelector('${DIALOG}');`, 'manual: the question');
    await press(choice('drop'));
    await until(`return !document.querySelector('${DIALOG}') && !window.__chuckle.state.stack.length;`, 'manual: take it off');
    await tableMoves('manual');
    return {};
  },
  // 4. Four AI players and nobody to ask: every trigger fails, on an AI's turn.
  pod: async () => {
    await boot(POD, { resolve: { match: 'Cemetery Tampering' } });
    await until(`return window.__chuckle.state.logHistory.some(l => /Cemetery Tampering.*taken off the stack/.test(l));`, 'pod: the first trigger dropped', 30000);
    assert.ok(!await has(DIALOG), 'no question for a table with no player');
    await shoot('pod-goes-on');
    await until('const s = window.__chuckle.state; return s.gameOver || s.turnNumber >= 5;', 'pod: two more rounds', 60000);
    const s = await state();
    const failures = s.logHistory.filter(l => /could not finish/.test(l)).length, dropped = s.logHistory.filter(l => /taken off the stack/.test(l)).length;
    assert.equal(failures, dropped, 'each failing trigger is tried once and dropped');
    const thrown = await cdp.evaluate('return globalThis.__faultState.thrown.resolve;');
    // Reload in the middle of it and resume: it goes on by itself again.
    if (s.gameOver) return { failures, thrown };
    // (At this speed the board never rests for the autosave's half second: hold the seats while it does.)
    await cdp.evaluate('window.__chuckle.do.holdAi(true); return true;');
    await until(`return !!localStorage.getItem('chucklemagic_save_v1');`, 'pod: an autosave', 20000);
    await resume();
    await until('return !!window.__chuckle?.state;', 'pod: resumed');
    const from = (await state()).turnNumber;
    await until(`const s = window.__chuckle.state; return s.gameOver || s.turnNumber >= ${from + 1};`, 'pod: a round after the reload', 60000);
    assert.ok(!await has(DIALOG) && !await has(CRASH));
    return { failures, dropped, thrown, from };
  },
  // …the same for a permanent an AI player cast,
  'pod-statics': async () => {
    await boot({ ...POD, ai2: { ...seat(), hand: ['Burnished Hart'] } }, { statics: { match: 'Burnished Hart' } });
    await until(`return window.__chuckle.state.logHistory.some(l => /"Burnished Hart" was taken off the stack/.test(l));`, 'pod-statics: the creature dropped', 30000);
    await rounds('pod-statics', 1);
    return { thrown: await thrown('statics') };
  },
  // …for something an AI player tried to do (what it was stays its own business),
  'pod-action': async () => {
    await boot({ ...POD, ai2: { ...seat(), hand: ['Burnished Hart'] } }, { aiAction: { match: 'CAST_SPELL', leak: 'Burnished Hart' } });
    await until(`return window.__chuckle.state.logHistory.some(l => /AI2's Main 1 step ran into a program error/.test(l));`, 'pod-action: the step', 30000);
    await rounds('pod-action', 1);
    const s = await state();
    assert.ok(!s.logHistory.some(l => l.includes('Burnished Hart')), 'the log does not name the card it held');
    assert.ok(!(await words('body')).includes('injected'), 'nor the error');
    return { thrown: await thrown('aiAction'), lines: s.logHistory.filter(l => /program error/.test(l)).length };
  },
  // …and when it is the table that cannot be drawn.
  'pod-render': async () => {
    await boot(POD, { render: { match: 'AI2 mills 3' } });
    await until(`return window.__chuckle?.state?.logHistory.some(l => /Cemetery Tampering.*taken off the stack/.test(l));`, 'pod-render: back by itself, the trigger dropped', 40000);
    await rounds('pod-render', 1);
    return { thrown: await thrown('render') };
  },
  // …and when every check of every step fails: it still never stops.
  'pod-checks': async () => {
    await boot(POD, {});
    await until('return window.__chuckle.state.currentPhase === "main1";', 'pod-checks: a main phase');
    await cdp.evaluate('globalThis.__faultState.plan = { sba: {} }; return true;');
    const { turnNumber, activePlayer } = await state();
    await until(`const s = window.__chuckle?.state; return !!s && s.logHistory.filter(l => /\\bturn\\b|'s Turn ---|entering UNTAP/i.test(l)).length > 0 && (s.turnNumber > ${turnNumber} || (s.activePlayer !== '${activePlayer}' && s.turnNumber >= ${turnNumber}));`, 'pod-checks: the next turn', 60000);
    const first = await state();
    await until(`const s = window.__chuckle.state; return s.gameOver || s.turnNumber !== ${first.turnNumber} || s.activePlayer !== '${first.activePlayer}';`, 'pod-checks: and the one after', 60000);
    assert.ok(!await has(DIALOG) && !await has(CRASH), 'nobody is asked anything');
    return { faults: (await state()).logHistory.filter(l => /program error/.test(l)).length, thrown: await thrown('sba') };
  },
  // An AI player's own turn with a player at the table: a question, about the step only.
  'ai-turn': async () => {
    await boot({ ...DUEL, activePlayer: 'ai', priority: 'ai', ai: { ...DUEL.ai, hand: ['Burnished Hart'], battlefield: lands('Swamp', 4) } }, { aiAction: { match: 'CAST_SPELL', leak: 'Burnished Hart' } });
    await until(`return !!document.querySelector('${DIALOG}');`, 'ai-turn: the question');
    const said = await words(DIALOG);
    assert.match(said, /Main 1 step ran into an error/);
    assert.ok(!said.includes('Burnished Hart') && !said.includes('injected'), said);
    await shoot('ai-turn-dialog');
    await press(choice('carry'));
    await until(`const s = window.__chuckle.state; if (s.activePlayer === 'player') return true; const again = document.querySelector('${choice('carry')}'); if (again) again.click(); else if (s.priorityPlayer === 'player') window.__chuckle.do.pass(); return false;`, 'ai-turn: the turn goes on', 30000);
    return { thrown: await thrown('aiAction') };
  },
  // 5. The table cannot be drawn once the spell has resolved.
  render: async () => {
    const plan = { render: { match: 'PLAYER draws', leak: 'Plague Spitter' } };
    await boot(DUEL, plan);
    await cast('Explore');
    await saveWith(1);
    await passUntil('false', 'render: the crash screen');
    assert.ok(await has(CRASH), 'the crash screen');
    const said = await words(CRASH);
    assert.doesNotMatch(said, /reset|erase|cache/i);
    await noHiddenNames(said);
    for (const id of ['back', 'home', 'discard', 'copy']) assert.ok(await has(`[data-cm-crash-${id}]`), id);
    await shoot('render-crash');
    await press('[data-cm-crash-back]');
    await until(`return !!document.querySelector('${DIALOG}');`, 'render: back at the table, with the question');
    assert.match(await words(DIALOG), /"Explore" could not finish/);
    // Reload: Resume meets the same crash, and the way out still works.
    await sleep(700);
    await resume();
    await until('return !!window.__chuckle?.state;', 'render: resumed');
    await passUntil('false', 'render: the crash after the reload');
    assert.ok(await has(CRASH), 'the crash screen again');
    await press('[data-cm-crash-home]');
    await until(`return [...document.querySelectorAll('button')].some(b => /^\\s*Resume/.test(b.textContent));`, 'render: home, with the match kept');
    await cdp.evaluate(`[...document.querySelectorAll('button')].find(b => /^\\s*Resume/.test(b.textContent)).click(); return true;`);
    await passUntil('false', 'render: and once more');
    await press('[data-cm-crash-back]');
    await until(`return !!document.querySelector('${DIALOG}');`, 'render: the question');
    await press(choice('drop'));
    await until(`return !document.querySelector('${DIALOG}') && !window.__chuckle.state.stack.length;`, 'render: take it off');
    assert.equal(await zone('Explore'), 'Graveyard');
    return { captured: (await captured()).length };
  },
  // …and a save that cannot be drawn at all, from the first frame.
  'unusable-save': async () => {
    await boot(DUEL, {});
    await until(`return !!localStorage.getItem('chucklemagic_save_v1');`, 'an autosave');
    await sleep(700);
    await cdp.evaluate(`localStorage.setItem('fault_plan', JSON.stringify({ render: {} })); return true;`);
    await resume();
    await until(`return !!document.querySelector('${CRASH}');`, 'the crash screen');
    await until(`return !!document.querySelector('[data-cm-crash-back]');`, 'a point from disk');
    for (let i = 0; i < 6 && await has('[data-cm-crash-back]'); i += 1) { await press('[data-cm-crash-back]'); await sleep(400); }
    assert.ok(await has(CRASH) && !await has('[data-cm-crash-back]'), 'every point is tried once, then none is offered');
    await shoot('unusable-save');
    await press('[data-cm-crash-discard]');
    await until(`return [...document.querySelectorAll('button')].some(b => /Start match/.test(b.textContent)) && ![...document.querySelectorAll('button')].some(b => /^\\s*Resume/.test(b.textContent));`, 'home, with nothing to resume');
    assert.equal(await cdp.evaluate(`return localStorage.getItem('chucklemagic_save_v1');`), null);
    assert.ok(await cdp.evaluate(`return !!localStorage.getItem('ai_config') && Object.keys(localStorage).some(k => k.startsWith('scryfall_card'));`), 'settings and card cache untouched');
    return { points: await points() };
  }
};

// Not one spell but a whole kind of check: every step fails, and every answer still leads somewhere.
Object.assign(CASES, {
  checks: async () => {
    await boot(DUEL, {});
    await saveWith(0);
    await cdp.evaluate(`globalThis.__faultState.plan = { sba: {} }; window.__chuckle.do.nextStep(); return true;`);
    await until(`return !!document.querySelector('${DIALOG}');`, 'checks: the question');
    assert.match(await words(DIALOG), /Your Main 1 step ran into an error/);
    await press(choice('carry'));
    await until(`return !document.querySelector('${DIALOG}') && window.__chuckle.state.priorityPlayer === 'player';`, 'checks: carry on');
    await cdp.evaluate('window.__chuckle.do.nextStep(); return true;');
    await until(`return !!document.querySelector('${DIALOG}');`, 'checks: again');
    assert.ok(!await has(choice('carry')), 'the second time it is skip or step back');
    await press(choice('skip'));
    await until(`return window.__chuckle.state.currentPhase !== 'main1';`, 'checks: past the step');
    // It keeps failing for a whole turn: the table says so and offers the door.
    await until(`const d = document.querySelector('${DIALOG}'); if (document.querySelector('[data-cm-fault-home]')) return true;
      if (d) (d.querySelector('${choice('skip')}') || d.querySelector('${choice('drop')}')).click(); else if (window.__chuckle.state.priorityPlayer === 'player') window.__chuckle.do.nextStep(); return false;`, 'checks: the way home', 60000);
    await shoot('checks-often');
    const { turnNumber, activePlayer } = await state();
    await press(choice('turn'));
    await until(`const s = window.__chuckle.state; return s.turnNumber !== ${turnNumber} || s.activePlayer !== '${activePlayer}';`, 'checks: the turn ended by hand');
    await until(`const d = document.querySelector('${DIALOG}'); if (document.querySelector('[data-cm-fault-home]')) return true;
      if (d) (d.querySelector('${choice('skip')}') || d.querySelector('${choice('drop')}')).click(); else if (window.__chuckle.state.priorityPlayer === 'player') window.__chuckle.do.nextStep(); return false;`, 'checks: the way home again', 60000);
    await press('[data-cm-fault-home]');
    await until(`return [...document.querySelectorAll('button')].some(b => /^\\s*Resume/.test(b.textContent));`, 'checks: home, with the match kept');
    return { thrown: await thrown('sba') };
  },
  // A click handler or a timer that dies outside any state update.
  uncaught: async () => {
    await boot(DUEL, {});
    await sleep(500);
    await cdp.evaluate(`setTimeout(() => { throw new TypeError('a control failed on Plague Spitter'); }, 0); return true;`);
    await until(`return /could not be done because of a program error/.test(document.body.innerText);`, 'uncaught: the notice');
    assert.ok(!await has(DIALOG), 'with priority in hand the player is only told');
    assert.ok(!(await words('body')).includes('Plague Spitter'));
    await cdp.evaluate(`setTimeout(() => { throw new TypeError('the same control failed again'); }, 0); return true;`);
    await until(`return !!document.querySelector('${DIALOG}');`, 'uncaught: the second time is a question');
    await press(choice('carry'));
    await until(`return !document.querySelector('${DIALOG}') && window.__chuckle.state.priorityPlayer === 'player';`, 'uncaught: carry on');
    await cast('Explore');
    await cdp.evaluate(`Promise.reject(new TypeError('Failed to fetch')); return true;`);
    await sleep(200);
    assert.ok(!await has(DIALOG), 'a refused fetch is not an engine error');
    await cdp.evaluate(`window.__chuckle.do.pass(); setTimeout(() => { throw new TypeError('a timer failed'); }, 0); return true;`);
    await until(`return !!document.querySelector('${DIALOG}') || window.__chuckle.state.priorityPlayer === 'player';`, 'uncaught: a question, or the table went on');
    return { asked: await has(DIALOG) };
  },
  // The match cannot even be set up: no table to put back, so the crash screen, and home.
  setup: async () => {
    await boot(DUEL, {});
    const deck = 'Commander\n1 Gonti, Lord of Luxury\n\nDeck\n99 Swamp';
    await openApp(cdp, { ...storageFor({ setup: {} }), last_player_deck_v2: deck, last_ai_deck_v2: deck, last_player_deck_name_v2: 'Swamps', last_ai_deck_name_v2: 'Swamps' });
    await until(`return [...document.querySelectorAll('button')].some(b => /Start match/.test(b.textContent) && !b.disabled);`, 'setup: the home screen', 60000);
    await cdp.evaluate(`[...document.querySelectorAll('button')].find(b => /Start match/.test(b.textContent)).click(); return true;`);
    await until(`return !!document.querySelector('${CRASH}');`, 'setup: the crash screen');
    await sleep(300);
    assert.ok(!await has('[data-cm-crash-back]'));
    await press('[data-cm-crash-home]');
    await until(`return [...document.querySelectorAll('button')].some(b => /Start match/.test(b.textContent));`, 'setup: home');
    return {};
  }
});

const wanted = args.length ? args : Object.keys(CASES);
let failed = 0;
for (const name of wanted) {
  const started = Date.now();
  try {
    const result = await CASES[name]();
    console.log(`[ok]   ${name} ${JSON.stringify(result)} ${Date.now() - started} ms`);
  } catch (error) {
    failed += 1;
    console.log(`[FAIL] ${name}: ${error.message}`);
    await shoot(`FAIL-${name}`);
    const at = await cdp.evaluate(`const s = window.__chuckle?.state; return { step: s?.currentPhase, active: s?.activePlayer, holds: s?.priorityPlayer, stack: s?.stack?.map(i => i.card.name), fault: s?.engineFault, log: s?.logHistory?.slice(-12), trace: window.__chuckleTrace?.slice(-12), thrown: globalThis.__faultState?.thrown };`).catch(() => null);
    console.log(JSON.stringify(at, null, 1));
  }
}
assert.deepEqual([...net.patched].sort(), SITES.map(site => site.file).sort(), 'every site was found in the served module');
net.close();
cdp.close();
process.exit(failed ? 1 : 0);
