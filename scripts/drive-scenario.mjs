#!/usr/bin/env node
// scripts/drive-scenario.mjs — the deterministic two-player log (0.9.0 W0 0C;
// the plan's §11.2, the gate every engine step of the seat series runs).
//
//   node scripts/drive-scenario.mjs --all --out <dir> [--dom] [--speed normal|instant]
//   node scripts/drive-scenario.mjs scenarios/attack-tax.json [more…] --out <dir>
//
// For each scenario: the home screen with BOTH seats practice AIs (so nothing
// ever waits on a human), Start, `window.__chuckle.do.load(spec)`, then let
// it run until `turnNumber` has advanced by 2, the game is over, 300
// priority-loop decisions have been traced, or MAX_MS (120 s) has passed.
// Writes <out>/<scenario>.log — the game log, one line each, then a
// `--- trace ---` section with every __chuckleTrace line, minted instance ids
// normalised — and, with --dom, <out>/<scenario>.dom.html (the normalised
// body HTML at the stop).
//
// The gate: `diff -r <baseline dir> <out dir>` is EMPTY, or equals exactly
// the lines a step enumerated in its record. An unexplained line is a
// misroute, not noise. Determinism is the driver's own job too: the cut is
// taken IN THE PAGE, at the first priority-loop decision that sees the stop
// condition, so two runs stop at the same transition whatever the polling
// phase — and the page reloads between scenarios so nothing carries over.
//
// --all reads scripts/drive-scenario.list (one repo-relative path per line;
// `#` starts a comment). Exit 0 when every scenario stopped on a
// deterministic condition (turn / over / trace); 1 when one failed to load,
// resolved a placeholder card, or hit the wall clock.
//
// --speed (3A): the Table Speed the page runs at — `localStorage.table_speed`,
// which Tabletop's delay shim reads from 0.9.1 on. The default is 'normal'
// because the gate is byte-identity against a baseline: the trace and the
// cut are timing-dependent (which timer wins a step), so a run must be
// compared with a baseline captured at the SAME speed. 'instant' is for
// speed, not for the diff.
//
// What the difference actually IS, since the wave-4 fix pass got this wrong
// once and the wrong answer names a bug that does not exist: at 'instant'
// koma-each-upkeep loses two `PLAYER passes priority.` lines, and that is a
// timing ORDER difference — a response window or a PASS_PHASE not reached in
// the two turns the run covers — NOT the rule-11 stale-pass guard dropping a
// pass. The guard cannot drop that line: both emitters write it outside the
// dropped-pass path (runAiResponse logs before `passPriorityFor`, and the
// queue's PASS_PHASE branch returns early on a busy stack or a lost priority
// and never consults the guard at all). Same conclusion, right reason.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).

import { readFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { connect, openApp, startMatch, bodyHtml, normalizeDom, normalizeIds, writeOut, sleep, runStamp, APP_URL, CDP_PORT, REPO_ROOT } from './lib/cdp.mjs';

const MAX_MS = Number(process.env.MAX_MS || 120000);
const MAX_TRACE = 300;
const TURNS = 2;
const LIST = resolve(REPO_ROOT, 'scripts', 'drive-scenario.list');

const usage = (msg) => {
  if (msg) console.log(`drive-scenario: ${msg}`);
  console.log('usage: node scripts/drive-scenario.mjs (--all | <scenario.json>…) [--out <dir>] [--dom] [--speed normal|instant]');
  process.exit(2);
};

const parseArgs = (argv) => {
  const flags = { all: false, out: null, dom: false, speed: 'normal', paths: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const value = () => { if (i + 1 >= argv.length) usage(`${a} needs a value`); return argv[++i]; };
    if (a === '--all') flags.all = true;
    else if (a === '--out') flags.out = value();
    else if (a === '--dom') flags.dom = true;
    else if (a === '--speed') flags.speed = value();
    else if (a === '--help' || a === '-h') usage();
    else if (a.startsWith('--')) usage(`unknown argument ${a}`);
    else flags.paths.push(a);
  }
  if (!flags.all && flags.paths.length === 0) usage('name a scenario or pass --all');
  return flags;
};

// Installed after Start and before load. Tabletop pushes one line per
// priority-loop decision into `window.__chuckleTrace` and keeps only the last
// 60; this array's `push` keeps every line of the LOADED scenario (the host
// match's lines, and anything before the board is on screen, are recognised
// by the scenario's own first log line and dropped) and records the cut —
// the log length, the trace length and the body HTML — at the first decision
// that sees the stop condition. Effects run in declaration order and after
// the DOM commit, so by the time the loop traces, `window.__chuckle.state`
// already carries the state it decided on and the document shows it.
const HOOK = `
  const full = [];
  const arr = [];
  const d = { full, cut: null, dom: null, target: null, maxTrace: ${MAX_TRACE} };
  window.__driver = d;
  arr.push = function (...items) {
    const s = window.__chuckle?.state;
    if (s && Array.isArray(s.logHistory) && /^Scenario "/.test(s.logHistory[0] || '') && d.cut == null) {
      const reason = s.gameOver ? 'over'
        : (d.target != null && s.turnNumber >= d.target) ? 'turn'
        : full.length >= d.maxTrace ? 'trace' : null;
      if (reason) {
        d.cut = { reason, log: s.logHistory.length, trace: full.length, turn: s.turnNumber };
        d.dom = document.body.innerHTML;
      } else full.push(...items);
    }
    return Array.prototype.push.apply(this, items);
  };
  window.__chuckleTrace = arr;
  return true;`;

// FIRST fix pass, 0.9.2 — the two PERSONA keys are pinned, and that is the
// whole of the fix to a gate weakness three separate agents hit and one
// burned a run on. They are NOT random: HomeScreen defaults `last_opponent_id`
// to `jace` and `player_seat_persona` to `chandra`, but it also WRITES both
// back to localStorage when a match starts, so a run against a reused
// --user-data-dir inherited whatever the last run chose, and the seven
// `.dom.html` captures then changed wholesale — nameplates and every canned
// chat line — for no reason in the tree. The values below are exactly what a
// FRESH profile already produced, so this pins today's behaviour rather than
// changing it; the `.log` half was never affected (a persona reaches the chat
// bubbles, never the game log), which is why the byte-identity gate held
// through the drift while the DOM half quietly could not tell a re-roll from
// a real regression. If a `.dom.html` diff is ever only nameplates and chat
// lines, check these two keys BEFORE looking for a bug.
const storageFor = (speed) => ({
  ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }),
  player_seat_ai: '1',
  last_opponent_id: 'jace',
  player_seat_persona: 'chandra',
  // 0.10.0 5B — the home screen remembers `pod_size`, and `startMatch` clicks
  // Start into whatever the screen shows: on a profile that ran
  // `drive-aivai --e2e-home` it would seat a four-seat pod (four deck
  // resolutions) before `do.load` replaced the state. Pinned to the duel, as
  // drive-aivai pins it; the captures never saw the difference (`do.load`
  // replaces the whole state) — this is hygiene, not a gate change.
  pod_size: '2',
  table_speed: speed
});

const listed = async () => (await readFile(LIST, 'utf8')).split('\n')
  .map(l => l.replace(/#.*$/, '').trim()).filter(Boolean);

const runOne = async (cdp, path, spec, { out, dom, speed }) => {
  const name = spec.name || basename(path, '.json');
  const t0 = Date.now();
  await openApp(cdp, storageFor(speed));
  await startMatch(cdp);
  await cdp.evaluate(HOOK);
  const load = await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(spec)});`, { timeout: 90000 });
  const warnings = load?.warnings || [];
  const start = await cdp.evaluate(`const s = window.__chuckle.state; window.__driver.target = s.turnNumber + ${TURNS}; return s.turnNumber;`);

  let cut = null;
  while (Date.now() - t0 < MAX_MS) {
    cut = await cdp.evaluate(`return window.__driver.cut;`);
    if (cut) break;
    await sleep(250);
  }
  const dump = JSON.parse(await cdp.evaluate(`const d = window.__driver; const s = window.__chuckle.state;
    return JSON.stringify({
      log: d.cut ? s.logHistory.slice(0, d.cut.log) : s.logHistory,
      trace: d.cut ? d.full.slice(0, d.cut.trace) : d.full,
      dom: ${dom ? 'd.dom' : 'null'},
      turn: s.turnNumber
    });`, { timeout: 120000 }));
  const stop = cut ? cut.reason : 'time';
  const files = [];
  // Minted ids are per session and a few log lines print one — normalised,
  // or the diff shows a "Targeting spell ID: stack_…" line every run.
  files.push(await writeOut(resolve(out, `${name}.log`),
    normalizeIds([...dump.log, '--- trace ---', ...dump.trace].join('\n')) + '\n'));
  if (dom) files.push(await writeOut(resolve(out, `${name}.dom.html`), dump.dom != null ? normalizeDom(dump.dom) : await bodyHtml(cdp)));

  const secs = Math.round((Date.now() - t0) / 1000);
  const ok = stop !== 'time' && warnings.length === 0;
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}: stop=${stop} (turn ${start}→${dump.turn}) in ${secs}s · ${dump.log.length} log lines · ${dump.trace.length} trace lines`);
  warnings.forEach(w => console.log(`       warning: ${w}`));
  return { name, ok, stop, warnings, files };
};

const main = async () => {
  const flags = parseArgs(process.argv.slice(2));
  const paths = flags.all ? [...await listed(), ...flags.paths] : flags.paths;
  const out = resolve(flags.out || resolve(REPO_ROOT, 'tmp', 'drives', `scenarios-${runStamp()}`));
  console.log(`drive-scenario: ${paths.length} scenario(s)${flags.dom ? ' +dom' : ''} → ${out} (${APP_URL}, CDP ${CDP_PORT}, MAX_MS ${MAX_MS})`);

  const specs = [];
  for (const p of paths) {
    const full = resolve(REPO_ROOT, p);
    try { specs.push({ path: p, spec: JSON.parse(await readFile(full, 'utf8')) }); }
    catch (err) { console.log(`RESULT fail: cannot read ${p}: ${err.message}`); process.exit(1); }
  }

  const cdp = await connect();
  const results = [];
  try {
    for (const { path, spec } of specs) {
      try {
        results.push(await runOne(cdp, path, spec, { out, dom: flags.dom, speed: flags.speed }));
      } catch (err) {
        console.log(`  FAIL ${basename(path, '.json')}: ${err.message}`);
        results.push({ name: basename(path, '.json'), ok: false, stop: 'error' });
      }
    }
  } finally {
    cdp.close();
  }
  const failed = results.filter(r => !r.ok);
  console.log(`RESULT ${failed.length ? 'fail' : 'pass'}: ${results.length - failed.length}/${results.length} stopped deterministically` +
    (failed.length ? ` — ${failed.map(r => `${r.name} (${r.stop})`).join(', ')}` : '') + ` · ${out}`);
  process.exit(failed.length ? 1 : 0);
};

main().catch(err => {
  console.log(`RESULT fail: ${err.message}`);
  process.exit(1);
});
