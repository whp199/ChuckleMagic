#!/usr/bin/env node
// scripts/drive-aivai.mjs — the two-AI practice game to a result.
//
// Written as a scratch driver for 0.8.0 S3 (the AI-in-the-human-seat harness);
// committed in 0.9.0 W0 0C so every Tabletop step and every integrator runs
// the same thing (docs/PROJECT_STATE.md §6, the plan's §11.3).
//
// Starts a practice-mode match with an AI in the player's seat through the
// REAL home screen, then watches it play: one line per state change, the
// trace and the blocking prompt on a stall, GAME OVER or a non-zero exit.
//
//   MAX_MS=600000 node scripts/drive-aivai.mjs [--capture] [--dom <file>]
//       [--seats N] [--personas a,b,c] [--my-seat-persona x] [--max-rejections N]
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT — see
// lib/cdp.mjs for both and for how to start Chrome. This verifies the DEV
// build: the `window.__chuckle` mirror it reads is stripped from production.
//
// Pass = GAME OVER reached with zero STALL. The count of validator refusals
// in the log (`refused|rejected`) is printed for the reader to compare with
// the baseline, and fails the run only when --max-rejections is given.
//
// Flags:
//   --seats N            2 today. N > 2 prints "pods arrive with wave 3" and
//                        exits 2: the programmatic pod entry lands in step 3F.
//   --personas a,b,c     the opponent personas by seat — parsed, unused until 3F.
//   --my-seat-persona x  the persona playing the player's seat (default chandra).
//   --dom <file>         after Start, write the normalised body HTML there.
//   --capture            turn the debug capture on before the app boots and,
//                        at GAME OVER, write window.__chuckle.debug.snapshot()
//                        to tmp/drives/<stamp>/latest.json (git-ignored).
//   --max-rejections N   fail when the log holds more than N validator refusals.
//
// Exit codes: 0 pass · 1 fail · 2 usage (including --seats > 2 for now).

import { resolve } from 'node:path';
import { connect, openApp, startMatch, bodyHtml, writeOut, sleep, runStamp, APP_URL, CDP_PORT, REPO_ROOT } from './lib/cdp.mjs';

const MAX_MS = Number(process.env.MAX_MS || 12 * 60 * 1000);
const STALL_MS = 45000;

const usage = (msg) => {
  if (msg) console.log(`drive-aivai: ${msg}`);
  console.log('usage: node scripts/drive-aivai.mjs [--capture] [--dom <file>] [--seats N] [--personas a,b,c] [--my-seat-persona x] [--max-rejections N]');
  process.exit(2);
};

const parseArgs = (argv) => {
  const flags = { seats: 2, personas: [], myPersona: 'chandra', dom: null, capture: false, maxRejections: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const value = () => { if (i + 1 >= argv.length) usage(`${a} needs a value`); return argv[++i]; };
    if (a === '--seats') flags.seats = Number(value());
    else if (a === '--personas') flags.personas = value().split(',').map(s => s.trim()).filter(Boolean);
    else if (a === '--my-seat-persona') flags.myPersona = value();
    else if (a === '--dom') flags.dom = value();
    else if (a === '--capture') flags.capture = true;
    else if (a === '--max-rejections') flags.maxRejections = Number(value());
    else if (a === '--help' || a === '-h') usage();
    else usage(`unknown argument ${a}`);
  }
  if (!Number.isInteger(flags.seats) || flags.seats < 2) usage('--seats must be an integer >= 2');
  return flags;
};

// One snapshot of the mirror, small enough to poll every 1.5 s.
const SNAPSHOT = `const s = window.__chuckle?.state; if (!s) return null;
  const f = window.__chuckleFlags || {};
  return {
    turn: s.turnNumber, phase: s.currentPhase, active: s.activePlayer, prio: s.priorityPlayer,
    mull: !!s.mulliganPhase, pl: s.playerLife, al: s.aiLife,
    pb: (s.playerBattlefield || []).length, ab: (s.aiBattlefield || []).length,
    stack: (s.stack || []).length,
    over: s.gameOver ? (s.gameOver.winner + ':' + s.gameOver.reason) : null,
    log: (s.logHistory || []).slice(-2),
    flags: Object.entries(f).filter(([, v]) => v).map(([k]) => k).join(','),
    pending: ['pendingDiscardRequest', 'pendingCardPick', 'pendingLookRequest', 'pendingKeepSacrifice', 'pendingAsEntersChoice']
      .filter(k => s[k]).join(',')
  };`;

const main = async () => {
  const flags = parseArgs(process.argv.slice(2));
  console.log(`drive-aivai: seats=${flags.seats} my-seat=${flags.myPersona}` +
    `${flags.personas.length ? ` personas=${flags.personas.join(',')} (unused until wave 3)` : ''}` +
    ` capture=${flags.capture ? 'on' : 'off'}${flags.dom ? ` dom=${flags.dom}` : ''} → ${APP_URL} (CDP ${CDP_PORT}, MAX_MS ${MAX_MS})`);
  if (flags.seats > 2) {
    console.log('pods arrive with wave 3');
    process.exit(2);
  }

  const cdp = await connect();
  const t0 = Date.now();
  let over = null;
  let stalls = 0;
  let capturePath = null;
  let rejections;
  try {
    await openApp(cdp, {
      ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }),
      player_seat_ai: '1',
      player_seat_persona: flags.myPersona,
      // Inert until wave 3 (3A reads it); set now so the drives never change
      // their storage shape when it starts to matter.
      table_speed: 'instant',
      ...(flags.capture ? { debug_capture: 'true' } : {})
    });
    console.log('home screen up');
    const { footer, seats } = await startMatch(cdp);
    console.log('footer:', footer);
    console.log('seats:', JSON.stringify(seats));
    if (flags.dom) {
      const path = await writeOut(resolve(flags.dom), await bodyHtml(cdp));
      console.log('dom:', path);
    }

    let last = '';
    let lastChange = Date.now();
    while (Date.now() - t0 < MAX_MS) {
      const snap = await cdp.evaluate(SNAPSHOT);
      const key = JSON.stringify([snap?.turn, snap?.phase, snap?.active, snap?.prio, snap?.pl, snap?.al, snap?.pb, snap?.ab, snap?.stack, snap?.over, snap?.log]);
      if (snap && key !== last) {
        last = key;
        lastChange = Date.now();
        console.log(`[${Math.round((Date.now() - t0) / 1000)}s] T${snap.turn} ${snap.phase} act=${snap.active} prio=${snap.prio}` +
          ` life=${snap.pl}/${snap.al} board=${snap.pb}/${snap.ab} stack=${snap.stack}${snap.mull ? ' MULL' : ''}` +
          `${snap.flags ? ' flags=' + snap.flags : ''}${snap.pending ? ' pending=' + snap.pending : ''} | ${snap.log.join(' | ')}`);
      }
      if (snap?.over) { over = snap.over; console.log('GAME OVER', over); break; }
      if (Date.now() - lastChange > STALL_MS) {
        stalls++;
        console.log('STALL', JSON.stringify(snap));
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
    rejections = await cdp.evaluate(`return ((window.__chuckle?.state?.logHistory) || []).filter(l => /refused|rejected/i.test(l)).length;`).catch(() => null);
    cdp.close();
  }

  const secs = Math.round((Date.now() - t0) / 1000);
  const overCap = flags.maxRejections != null && rejections != null && rejections > flags.maxRejections;
  const pass = !!over && stalls === 0 && !overCap;
  const why = !over ? 'no GAME OVER' : stalls > 0 ? `${stalls} stall(s)` : overCap ? `${rejections} validator refusals > ${flags.maxRejections}` : `GAME OVER ${over}`;
  console.log(`RESULT ${pass ? 'pass' : 'fail'}: ${why} after ${secs}s · ${stalls} stall(s) · ${rejections ?? '?'} validator refusal line(s)`);
  if (capturePath) console.log('capture:', capturePath);
  process.exit(pass ? 0 : 1);
};

main().catch(err => {
  console.log(`RESULT fail: ${err.message}`);
  process.exit(1);
});
