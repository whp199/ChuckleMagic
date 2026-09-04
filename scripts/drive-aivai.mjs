#!/usr/bin/env node
// scripts/drive-aivai.mjs — the two-AI practice game to a result, and the
// four-seat practice pod.
//
// Written as a scratch driver for 0.8.0 S3 (the AI-in-the-human-seat harness);
// committed in 0.9.0 W0 0C so every Tabletop step and every integrator runs
// the same thing (docs/PROJECT_STATE.md §6, the plan's §11.3). The pod path
// (--seats 3|4) landed in step 3F with the programmatic seat entry (§11.4).
//
// Two seats: starts a practice-mode match with an AI in the player's seat
// through the REAL home screen, then watches it play: one line per state
// change, the trace and the blocking prompt on a stall, GAME OVER or a
// non-zero exit.
//
// Three or four seats: loads the home screen, seats the pod through the
// DEV-only `window.__chuckleSeatPod(config)` entry HomeScreen installs (never
// a DOM script — §0.4 M5: the click path is exercised once by 5B's E2E, a
// drive must never depend on the home screen's DOM), polls every seat's
// life / board / eliminated flag (keys from `turnOrder`), prints the
// standings at GAME OVER and asserts the §11.4 criteria, exiting non-zero
// on any failure.
//
//   MAX_MS=600000 node scripts/drive-aivai.mjs [--capture] [--dom <file>] [--dom-before <file>]
//       [--seats N] [--personas a,b,c] [--my-seat-persona x] [--max-rejections N]
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT — see
// lib/cdp.mjs for both and for how to start Chrome. This verifies the DEV
// build: the `window.__chuckle` mirror it reads and the `__chuckleSeatPod`
// entry it calls are stripped from production.
//
// Pass (two seats) = GAME OVER reached with zero STALL. The count of
// validator refusals in the log (`refused|rejected`) is printed for the
// reader to compare with the baseline, and fails the run only when
// --max-rejections is given.
//
// Pass (a pod) = every §11.4 criterion below holds; each is printed [ok] or
// [FAIL] in the POD SUMMARY:
//   - GAME OVER reached with `standings`; zero STALL
//   - the table minted the seats the entry seated (turnOrder = the config)
//   - every seat reached `MulliganState === 'kept'` before the first turn
//   - every seat took at least one turn, the first round in `turnOrder` order
//   - at least one declaration by an AI seat attacked another AI seat
//   - an eliminated seat's battlefield, hand and library were empty at every
//     poll that saw it eliminated (the 800.4a sweep is atomic)
//   - at least one seat left the game BEFORE the game ended
//   - no seat left to commander damage without one commander at 21+
//   - `passedInSuccession` never exceeded the live-seat count
//   - no validator refusal other than the practice actor's known one
//   - no `queue owns it` trace line repeated 40+ times in a row (the
//     deadlock signature)
// The chat audit (no chat line for ai2/ai3 until 5A) is 5B's `--chat-audit`;
// the state mirror carries no chat.
//
// Flags:
//   --seats N            2 (default), 3 or 4. 3+ seats the pod through the entry.
//   --personas a,b,c     the opponent personas by seat (ai, ai2, ai3); missing
//                        entries are filled from jace, liliana, chandra, nissa,
//                        skipping the my-seat persona.
//   --my-seat-persona x  the persona playing the player's seat (default chandra).
//   --dom <file>         after Start, write the normalised body HTML there.
//   --dom-before <file>  BEFORE Start, once the decks resolved, write the
//                        normalised home-screen body there (the home-screen
//                        DOM gate of 3F/5B).
//   --capture            turn the debug capture on before the app boots and,
//                        at GAME OVER, write window.__chuckle.debug.snapshot()
//                        to tmp/drives/<stamp>/latest.json (git-ignored).
//   --max-rejections N   fail when the log holds more than N validator refusals.
//
// Exit codes: 0 pass · 1 fail · 2 usage.

import { resolve } from 'node:path';
import { connect, openApp, startMatch, seatPod, bodyHtml, writeOut, sleep, runStamp, APP_URL, CDP_PORT, REPO_ROOT } from './lib/cdp.mjs';

const MAX_MS = Number(process.env.MAX_MS || 12 * 60 * 1000);
const STALL_MS = 45000;

// The presets by KEY, in the order the seats take them (HomeScreen's
// `__chuckleSeatPod` falls back to the first unused key when one is absent).
const PRESET_ORDER = ['elves', 'lands', 'prosper', 'vrondiss'];
const DEFAULT_PERSONAS = ['jace', 'liliana', 'chandra', 'nissa'];
// The practice actor's one known refusal (0.8.0): an activation the engine
// serves with a target spec and no target — the validator refuses it
// (`… ability targets <spec>, and no target was named.`) and the actor
// moves on. Anything else is a real finding.
//
// 0.9.2 fix pass — THIS SHOULD NEVER FIRE AGAIN, and it is SEAT-AGNOSTIC now.
// The refusal is closed at source (`aiSingleTargetFor`, engine/
// sequencedTargets.js): the actor aims every targeted ability or holds it, so
// this line is a BACKSTOP, not a licence. It stays because a corpus card that
// finds a new way to reach the same refusal must not turn a pod drive red
// before anyone has read the log — the refusals block above POD SUMMARY
// prints every line either way, so an allowlisted refusal is still VISIBLE,
// which is the property the "allowlisting blinds the gate" objection is
// really about. The `[A-Z0-9]+` is the fix for the flake this pass was
// opened on: the same benign refusal read `Rejected AI action` at one seat
// and `Rejected AI2 / AI3 / PLAYER action` at the others, so one gate in five
// failed on the SEAT LABEL alone. Whether that refusal is benign has nothing
// to do with which seat proposed it.
const KNOWN_REJECTION_RE = /Rejected [A-Z0-9]+ action: ACTIVATE_ABILITY: .* no target was named\./;
// The deadlock signature: one seat's turn-based window "owned" by an empty
// queue, traced forever (0.4.0 W4, 0.7.20 — the third occurrence must be the
// last, plan §13.3 rule 5).
const DEADLOCK_RUN = 40;

const usage = (msg) => {
  if (msg) console.log(`drive-aivai: ${msg}`);
  console.log('usage: node scripts/drive-aivai.mjs [--capture] [--dom <file>] [--dom-before <file>] [--seats N] [--personas a,b,c] [--my-seat-persona x] [--max-rejections N]');
  process.exit(2);
};

const parseArgs = (argv) => {
  const flags = { seats: 2, personas: [], myPersona: 'chandra', dom: null, domBefore: null, capture: false, maxRejections: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const value = () => { if (i + 1 >= argv.length) usage(`${a} needs a value`); return argv[++i]; };
    if (a === '--seats') flags.seats = Number(value());
    else if (a === '--personas') flags.personas = value().split(',').map(s => s.trim()).filter(Boolean);
    else if (a === '--my-seat-persona') flags.myPersona = value();
    else if (a === '--dom') flags.dom = value();
    else if (a === '--dom-before') flags.domBefore = value();
    else if (a === '--capture') flags.capture = true;
    else if (a === '--max-rejections') flags.maxRejections = Number(value());
    else if (a === '--help' || a === '-h') usage();
    else usage(`unknown argument ${a}`);
  }
  if (![2, 3, 4].includes(flags.seats)) usage('--seats must be 2, 3 or 4');
  return flags;
};

/** The `__chuckleSeatPod` config for N seats: the player's seat first, then ai, ai2, ai3. */
const podConfig = (flags) => {
  const ids = ['player', 'ai', 'ai2', 'ai3'].slice(0, flags.seats);
  const personas = [...flags.personas];
  DEFAULT_PERSONAS.forEach(p => {
    if (personas.length < ids.length - 1 && p !== flags.myPersona && !personas.includes(p)) personas.push(p);
  });
  return {
    seats: ids.map((id, i) => ({
      id, kind: 'ai',
      personaId: i === 0 ? flags.myPersona : personas[i - 1],
      presetKey: PRESET_ORDER[i],
      startingLife: 40
    })),
    firstSeat: 'player'
  };
};

// One snapshot of the mirror, small enough to poll every 1.5 s. Seats come
// from `turnOrder` (the two default seats when absent), so the two-seat line
// reads exactly as it always did and a pod prints one value per seat.
const SNAPSHOT = `const s = window.__chuckle?.state; if (!s) return null;
  const f = window.__chuckleFlags || {};
  const order = Array.isArray(s.turnOrder) && s.turnOrder.length >= 2 ? s.turnOrder : ['player', 'ai'];
  const seats = order.map(id => {
    const rec = (s.seats && s.seats[id]) || {};
    const field = s[id + 'Battlefield'] || [];
    return {
      id, life: s[id + 'Life'], board: field.length, hand: (s[id + 'Hand'] || []).length,
      lib: (s[id + 'Library'] || []).length, mull: s[id + 'MulliganState'] || null,
      out: rec.eliminated ? (rec.eliminated.reason || 'out') : null,
      attacking: field.filter(c => c.attacking).map(c => c.attackingPlayer || null),
      cmd: s.commanderDamage && s.commanderDamage[id] ? Object.values(s.commanderDamage[id]) : []
    };
  });
  const tail = (window.__chuckleTrace || []).slice(-60);
  return {
    turn: s.turnNumber, phase: s.currentPhase, active: s.activePlayer, prio: s.priorityPlayer,
    passed: s.passedInSuccession, mull: !!s.mulliganPhase, order, seats,
    stack: (s.stack || []).length,
    over: s.gameOver ? (s.gameOver.winner + ':' + s.gameOver.reason) : null,
    standings: s.gameOver ? (s.gameOver.standings || null) : null,
    log: (s.logHistory || []).slice(-2),
    flags: Object.entries(f).filter(([, v]) => v).map(([k]) => k).join(','),
    pending: ['pendingDiscardRequest', 'pendingCardPick', 'pendingLookRequest', 'pendingKeepSacrifice', 'pendingAsEntersChoice', 'pendingPlayerChoice']
      .filter(k => s[k]).join(','),
    trace: tail
  };`;

const label = (seat) => String(seat || '').toUpperCase();
const seatOfLabel = (l) => String(l || '').toLowerCase();

/** The longest run of consecutive identical `queue owns it` lines in a trace tail. */
const longestQueueRun = (trace) => {
  let best = { n: 0, line: null };
  let run = 0;
  let prev = null;
  for (const t of trace) {
    const line = String(t).replace(/^\S+\s/, ''); // strip the timestamp
    if (/queue owns it/.test(line) && line === prev) run++;
    else run = /queue owns it/.test(line) ? 1 : 0;
    prev = line;
    if (run > best.n) best = { n: run, line };
  }
  return best;
};

const main = async () => {
  const flags = parseArgs(process.argv.slice(2));
  const pod = flags.seats > 2 ? podConfig(flags) : null;
  console.log(`drive-aivai: seats=${flags.seats} my-seat=${flags.myPersona}` +
    `${pod ? ` personas=${pod.seats.slice(1).map(s => s.personaId).join(',')} presets=${pod.seats.map(s => s.presetKey).join(',')}` : ''}` +
    ` capture=${flags.capture ? 'on' : 'off'}${flags.dom ? ` dom=${flags.dom}` : ''}${flags.domBefore ? ` dom-before=${flags.domBefore}` : ''}` +
    ` → ${APP_URL} (CDP ${CDP_PORT}, MAX_MS ${MAX_MS})`);

  const cdp = await connect();
  const t0 = Date.now();
  let over = null;
  let standings = null;
  let stalls = 0;
  let capturePath = null;
  let rejections = null;
  let rejectionLines = [];
  let fullLog = [];
  // The §11.4 ledger, filled while polling (a pod) — see the header.
  const ledger = {
    seated: null,          // the table's turnOrder equals the config
    mullKept: null,        // first non-mulligan snapshot: every seat 'kept'
    activeSeen: new Set(),
    aiAttackedAi: false,
    eliminatedDirty: [],   // "AI2 board=3 hand=0 lib=12" when an eliminated seat still had cards
    twoCommanderLoss: [],
    passOverflow: [],
    deadlock: null,
    outSeenBeforeOver: false
  };
  try {
    await openApp(cdp, {
      ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }),
      player_seat_ai: '1',
      player_seat_persona: flags.myPersona,
      table_speed: 'instant',
      ...(flags.capture ? { debug_capture: 'true' } : {})
    });
    console.log('home screen up');
    if (flags.domBefore) {
      // The home screen once the two default decks resolved — the state the
      // Start button is live in; the same wait `startMatch` makes.
      await cdp.until(`const s = [...document.querySelectorAll('button')].find(b => /Start match/.test(b.textContent)); return s && !s.disabled;`,
        120000, 'the decks to resolve');
      await sleep(1500);
      console.log('home dom:', await writeOut(resolve(flags.domBefore), await bodyHtml(cdp)));
    }
    if (pod) {
      const { seated, seats } = await seatPod(cdp, pod);
      console.log('seated:', JSON.stringify(seated));
      console.log('seats:', JSON.stringify(seats));
    } else {
      const { footer, seats } = await startMatch(cdp);
      console.log('footer:', footer);
      console.log('seats:', JSON.stringify(seats));
    }
    if (flags.dom) {
      const path = await writeOut(resolve(flags.dom), await bodyHtml(cdp));
      console.log('dom:', path);
    }

    let last = '';
    let lastChange = Date.now();
    let first = true;
    while (Date.now() - t0 < MAX_MS) {
      const snap = await cdp.evaluate(SNAPSHOT);
      if (snap && pod && first) {
        first = false;
        const want = pod.seats.map(s => s.id);
        ledger.seated = JSON.stringify(snap.order) === JSON.stringify(want);
        if (!ledger.seated) {
          console.log(`SEATING: the entry seated ${want.length} (${want.join(',')}) but the table minted ${snap.order.length} (${snap.order.join(',')})` +
            ' — Tabletop\'s init does not read setupData.pod (step 3A), or the pod was rotated');
        }
      }
      if (snap) {
        const seatsKey = snap.seats.map(x => `${x.life}/${x.board}/${x.out || ''}`).join(',');
        const key = JSON.stringify([snap.turn, snap.phase, snap.active, snap.prio, seatsKey, snap.stack, snap.over, snap.log]);
        if (key !== last) {
          last = key;
          lastChange = Date.now();
          const out = snap.seats.filter(x => x.out).map(x => label(x.id));
          console.log(`[${Math.round((Date.now() - t0) / 1000)}s] T${snap.turn} ${snap.phase} act=${snap.active} prio=${snap.prio}` +
            ` life=${snap.seats.map(x => x.life).join('/')} board=${snap.seats.map(x => x.board).join('/')} stack=${snap.stack}${snap.mull ? ' MULL' : ''}` +
            `${out.length ? ' out=' + out.join(',') : ''}` +
            `${snap.flags ? ' flags=' + snap.flags : ''}${snap.pending ? ' pending=' + snap.pending : ''} | ${snap.log.join(' | ')}`);
        }
        if (pod) {
          if (ledger.mullKept === null && !snap.mull) ledger.mullKept = snap.seats.every(x => x.mull === 'kept');
          if (snap.active) ledger.activeSeen.add(snap.active);
          const live = snap.seats.filter(x => !x.out).length;
          if (snap.passed > live) ledger.passOverflow.push(`T${snap.turn} ${snap.phase}: passedInSuccession ${snap.passed} > live ${live}`);
          snap.seats.forEach(x => {
            if (x.id !== 'player' && x.attacking.some(d => d && d !== 'player')) ledger.aiAttackedAi = true;
            if (x.out) {
              if (!snap.over) ledger.outSeenBeforeOver = true;
              if (x.board || x.hand || x.lib) ledger.eliminatedDirty.push(`${label(x.id)} board=${x.board} hand=${x.hand} lib=${x.lib}`);
              if (x.out === 'commander' && !x.cmd.some(v => v >= 21)) ledger.twoCommanderLoss.push(`${label(x.id)} commander row ${JSON.stringify(x.cmd)}`);
            }
          });
          const run = longestQueueRun(snap.trace);
          if (run.n >= DEADLOCK_RUN && !ledger.deadlock) ledger.deadlock = `${run.n}× "${run.line}"`;
        }
      }
      if (snap?.over) {
        over = snap.over;
        standings = snap.standings;
        console.log('GAME OVER', over);
        if (Array.isArray(standings)) {
          console.log('standings:');
          standings.forEach(r => console.log(`  ${r.place}. ${label(r.seat)}${r.personaId ? ` (${r.personaId})` : ''}` +
            `${r.reason ? ` — ${r.reason}${r.detail?.name ? ` from "${r.detail.name}"` : ''}, turn ${r.turn}` : ' — standing'} · life ${r.life}`));
        }
        break;
      }
      if (Date.now() - lastChange > STALL_MS) {
        stalls++;
        console.log('STALL', JSON.stringify({ ...snap, trace: undefined, standings: undefined }));
        console.log('trace:', JSON.stringify(await cdp.evaluate(`return (window.__chuckleTrace || []).slice(-12);`)));
        console.log('prompt:', JSON.stringify(await cdp.evaluate(`try { return window.__chuckle.do.prompt(); } catch (e) { return 'err ' + e.message; }`)));
        lastChange = Date.now();
        if (stalls >= 2) break;
      }
      await sleep(1500);
    }

    if (over && flags.capture) {
      const json = await cdp.evaluate(`return JSON.stringify(window.__chuckle.debug.snapshot({ driver: 'drive-aivai' }), null, 2);`, { timeout: 120000 });
      capturePath = await writeOut(resolve(REPO_ROOT, 'tmp', 'drives', runStamp(), 'latest.json'), json);
    }
  } finally {
    // The whole log, read once at the end: the refusal count as before, and
    // the pod criteria that read log lines (turn starts, departures, attacks).
    const log = await cdp.evaluate(`return (window.__chuckle?.state?.logHistory) || null;`).catch(() => null);
    if (Array.isArray(log)) {
      fullLog = log;
      rejectionLines = log.filter(l => /refused|rejected/i.test(l));
      rejections = rejectionLines.length;
    }
    cdp.close();
  }

  const secs = Math.round((Date.now() - t0) / 1000);
  if (rejectionLines.length) {
    const counts = new Map();
    rejectionLines.forEach(l => counts.set(l, (counts.get(l) || 0) + 1));
    console.log('validator refusals:');
    [...counts.entries()].forEach(([l, n]) => console.log(`  ${n}× ${l}`));
  }
  const overCap = flags.maxRejections != null && rejections != null && rejections > flags.maxRejections;

  let pass = !!over && stalls === 0 && !overCap;
  let why = !over ? 'no GAME OVER' : stalls > 0 ? `${stalls} stall(s)` : overCap ? `${rejections} validator refusals > ${flags.maxRejections}` : `GAME OVER ${over}`;

  if (pod) {
    const want = pod.seats.map(s => s.id);
    // Turn starts from the log: the first turn is the first seat's and has no
    // line; every wrap logs `--- Turn N: LABEL's Turn ---`.
    const turnSeats = [want[0], ...fullLog.map(l => l.match(/^--- Turn \d+: ([A-Z0-9]+)'s Turn ---$/)).filter(Boolean).map(m => seatOfLabel(m[1]))];
    const leaveLines = fullLog.filter(l => /leaves the game/.test(l));
    const firstLeaveAt = fullLog.findIndex(l => /leaves the game/.test(l));
    const nthTurnAt = (() => { let n = 1; for (let i = 0; i < fullLog.length; i++) { if (/^--- Turn \d+: /.test(fullLog[i]) && ++n >= want.length) return i; } return -1; })();
    const firstRoundClean = firstLeaveAt < 0 || (nthTurnAt >= 0 && firstLeaveAt > nthTurnAt);
    const firstRound = turnSeats.slice(0, want.length);
    const everySeatTurned = want.every(id => turnSeats.includes(id) || ledger.activeSeen.has(id));
    const inOrder = !firstRoundClean || JSON.stringify(firstRound) === JSON.stringify(want);
    const aiAttackedAi = ledger.aiAttackedAi ||
      fullLog.some(l => /^Combat: AI\d* declares attackers:.*(?:→ attacking AI\d*\b|\(AI\d*\))/.test(l));
    const unknownRejections = rejectionLines.filter(l => !KNOWN_REJECTION_RE.test(l));
    const checks = [
      ['GAME OVER with standings', !!over && Array.isArray(standings), over ? (Array.isArray(standings) ? `${standings.length} rows` : 'gameOver has no standings') : 'no GAME OVER'],
      ['zero STALL', stalls === 0, `${stalls} stall(s)`],
      ['the table seated the pod', ledger.seated === true, ledger.seated === null ? 'no state seen' : ledger.seated ? want.join(',') : 'seat count mismatch (see SEATING above)'],
      ['every seat kept before turn 1', ledger.mullKept === true, ledger.mullKept === null ? 'the mulligan never ended' : ''],
      ['every seat took a turn, the first round in order', everySeatTurned && inOrder,
        `turns: ${turnSeats.join(' → ')}${firstRoundClean ? '' : ' (a seat left during the first round — order not checked)'}`],
      ['an AI seat attacked another AI seat', aiAttackedAi, ''],
      ['an eliminated seat\'s zones were empty at every poll', ledger.eliminatedDirty.length === 0, ledger.eliminatedDirty.slice(0, 3).join('; ')],
      ['a seat left the game before the end', leaveLines.length > 0 || ledger.outSeenBeforeOver, `${leaveLines.length} "leaves the game" line(s)`],
      ['no loss to two commanders summed', ledger.twoCommanderLoss.length === 0, ledger.twoCommanderLoss.join('; ')],
      ['passedInSuccession never exceeded the live count', ledger.passOverflow.length === 0, ledger.passOverflow.slice(0, 3).join('; ')],
      ['no validator refusal but the known one', unknownRejections.length === 0, unknownRejections.slice(0, 3).join(' | ')],
      ['no queue-owns-it run of 40+', !ledger.deadlock, ledger.deadlock || '']
    ];
    console.log(`POD SUMMARY (${want.length} seats: ${want.join(',')})`);
    checks.forEach(([name, ok, note]) => console.log(`  [${ok ? 'ok' : 'FAIL'}] ${name}${note ? ` — ${note}` : ''}`));
    if (leaveLines.length) leaveLines.forEach(l => console.log(`  ${l}`));
    const failed = checks.filter(([, ok]) => !ok);
    pass = failed.length === 0 && !overCap;
    why = failed.length ? `${failed.length} criterion(s) failed: ${failed.map(([n]) => n).join('; ')}` : overCap ? why : `GAME OVER ${over}, every criterion held`;
  }

  console.log(`RESULT ${pass ? 'pass' : 'fail'}: ${why} after ${secs}s · ${stalls} stall(s) · ${rejections ?? '?'} validator refusal line(s)`);
  if (capturePath) console.log('capture:', capturePath);
  process.exit(pass ? 0 : 1);
};

main().catch(err => {
  console.log(`RESULT fail: ${err.message}`);
  process.exit(1);
});
