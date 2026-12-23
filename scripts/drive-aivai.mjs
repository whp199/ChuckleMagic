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
//       [--chat-audit] [--e2e-home] [--provider practice|openrouter [--model <id>]]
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
// The chat audit (--chat-audit, 5B): at GAME OVER the DEV-only
// `window.__chuckle.chatAudit` (5A exposes it — `turns: { <turn>: { <seat>:
// n } }` counts EVERY line kind, `kinds: { <turn>: { <seat>: { play, reply,
// taunt, greeting, parting, human } } }` splits them, `reactive: { <turn>:
// n }` is replies + taunts, `chain: [{ turn, seat, kind, to, text, at }]` the
// last 400 lines, `caps` the numbers the table enforces) is read and the
// plan's §10.4 caps asserted OVER THE KINDS THEY GOVERN:
//   - at most ONE unprompted reply per seat per turn (`kinds[t][seat].reply`)
//   - at most TWO reactive lines per turn table-wide (`reactive[t]`) — a POD
//     rule: the table switches it off at two live seats (a duel's one reply
//     each plus its once-per-turn taunt is the 0.2.2 game), so at two seats
//     the row is reported, not asserted
//   - no seat answers itself; no line from a seat not at the table
// Never over `turns`: it counts the acting seat's own play lines and the
// greetings, which a compliant game exceeds on turn 1 (the wave-5
// integration found the first cut asserting the caps over that total).
// A `turn` is the engine's `turnNumber`, the ROUND — every seat's turn in a
// round shares it — so the caps bind per round, stricter than per turn.
// The state mirror carries no chat, so without the audit the flag FAILS
// its first row ("chat audit exposed") rather than guessing. The per-turn
// table (one line per round: reactive lines, then each seat's kinds) is
// printed under the rows.
//
// The home-screen E2E (--e2e-home, 5B — §0.4 M5): the ONE drive that goes
// in through the real controls instead of the entry — Seats "4" on the
// table strip, a persona pick on two seat cards, Start — and asserts the
// table seated four with those personas and reached turn 2. Every other
// drive keeps using `__chuckleSeatPod`; this is the click path's only
// exercise, so a DOM change breaks exactly one drive and says which.
//
// Flags:
//   --seats N            2 (default), 3 or 4. 3+ seats the pod through the entry.
//   --pod-config <file>  JSON for __chuckleSeatPod, including decklists and
//                        commanderName/backgroundName. All seats must be AI.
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
//   --max-rejections N   fail when the board holds more than N validator refusals
//                        (0.51.0 fix pass 2: an AI seat's refusals are private now —
//                        read from window.__chuckle.do.refusals(), with the log's
//                        own refusal lines, e.g. the enactor's, beside them).
//   --chat-audit         at GAME OVER, read window.__chuckle.chatAudit and assert
//                        the §10.4 caps (rows in the POD SUMMARY / a CHAT AUDIT block).
//   --e2e-home           click through the real home screen (Seats 4, two persona
//                        picks, Start) and pass once turn 2 is reached. Ignores
//                        --seats/--personas; --my-seat-persona still names the AI
//                        in the player's chair.
//   --provider p         the `ai_config` every AI chair plays under: `practice`
//                        (default — the built-in actor, no key) or `openrouter`
//                        (6B, the plan's §11.4 item 5 — the LIVE model at every
//                        AI chair through the app's own OpenAI-compatible path).
//                        With `openrouter` the API key is read from the
//                        OPENROUTER_API_KEY environment variable at run time and
//                        goes nowhere but the page's localStorage over the local
//                        CDP socket: it is never printed, never written to a file
//                        and never part of the capture (`ai-request` entries carry
//                        provider and model only — services/gemini.js). An empty
//                        variable is a usage error, not a silent practice game.
//   --model <id>         the OpenRouter model id (with --provider openrouter);
//                        defaults to the app's DEFAULT_OPENROUTER_MODEL.
//
// Exit codes: 0 pass · 1 fail · 2 usage.

import { resolve } from 'node:path';
import {readFile} from 'node:fs/promises';
import { connect, openApp, startMatch, seatPod, bodyHtml, writeOut, sleep, runStamp, APP_URL, CDP_PORT, REPO_ROOT } from './lib/cdp.mjs';
// The one app module a driver imports (6B): `aiConfig.js` has no imports of
// its own and touches `localStorage` only inside its functions, so Node loads
// it as plain ESM — and the OpenRouter base URL and default model then have
// exactly one home. Everything else the drivers know about the app is
// written here on purpose (the app's other modules import extension-less).
import { OPENROUTER_BASE_URL, DEFAULT_OPENROUTER_MODEL } from '../src/services/aiConfig.js';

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
// The §10.4 caps, as `services/tableTalk.js` exports them (TABLE_LINE_CAP;
// the per-seat rule is "one unprompted reply per seat per turn"). Written
// here rather than imported: the drivers have no dependency on the app's
// module graph (its imports are extension-less, which Node refuses).
const TABLE_LINE_CAP = 2;
const SEAT_REPLY_CAP = 1;
// The two personas the E2E picks — neither a default chair takes (jace,
// liliana, chandra, nissa in that order), so a pick that did not land is a
// visible mismatch, not a coincidence.
const E2E_PICKS = { ai2: 'teferi', ai3: 'saheeli' };

const usage = (msg) => {
  if (msg) console.log(`drive-aivai: ${msg}`);
  console.log('usage: node scripts/drive-aivai.mjs [--capture] [--dom <file>] [--dom-before <file>] [--seats N] [--pod-config <file>] [--personas a,b,c] [--my-seat-persona x] [--max-rejections N] [--chat-audit] [--e2e-home] [--provider practice|openrouter [--model <id>]]');
  process.exit(2);
};

const parseArgs = (argv) => {
  const flags = { seats: 2, personas: [], myPersona: 'chandra', dom: null, domBefore: null, capture: false, maxRejections: null, chatAudit: false, homeE2e: false, provider: 'practice', model: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const value = () => { if (i + 1 >= argv.length) usage(`${a} needs a value`); return argv[++i]; };
    if (a === '--seats') flags.seats = Number(value());
    else if (a === '--pod-config') flags.podConfig = value();
    else if (a === '--personas') flags.personas = value().split(',').map(s => s.trim()).filter(Boolean);
    else if (a === '--my-seat-persona') flags.myPersona = value();
    else if (a === '--dom') flags.dom = value();
    else if (a === '--dom-before') flags.domBefore = value();
    else if (a === '--capture') flags.capture = true;
    else if (a === '--max-rejections') flags.maxRejections = Number(value());
    else if (a === '--chat-audit') flags.chatAudit = true;
    else if (a === '--e2e-home') flags.homeE2e = true;
    else if (a === '--provider') flags.provider = value();
    else if (a === '--model') flags.model = value();
    else if (a === '--help' || a === '-h') usage();
    else usage(`unknown argument ${a}`);
  }
  if (![2, 3, 4].includes(flags.seats)) usage('--seats must be 2, 3 or 4');
  if (!['practice', 'openrouter'].includes(flags.provider)) usage('--provider must be practice or openrouter');
  if (flags.model && flags.provider !== 'openrouter') usage('--model needs --provider openrouter');
  return flags;
};

/**
 * The `ai_config` blob the drive seats every AI chair under (the shape
 * `services/aiConfig.js` documents). `practice` is keyless; `openrouter`
 * reads the key from the environment HERE and nowhere else — the returned
 * object is handed to `openApp` for the page's localStorage and is never
 * logged, so a caller that prints flags must not print this.
 */
const aiConfigFor = (flags) => {
  if (flags.provider !== 'openrouter') return { provider: 'practice', apiKey: '' };
  const apiKey = String(process.env.OPENROUTER_API_KEY || '').trim();
  if (!apiKey) usage('--provider openrouter needs OPENROUTER_API_KEY in the environment (empty or unset)');
  return { provider: 'openrouter', apiKey, baseUrl: OPENROUTER_BASE_URL, model: flags.model || DEFAULT_OPENROUTER_MODEL, validatedAt: null };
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

/**
 * The §10.4 caps over the audit 5A exposes (the header says its shape).
 * The per-seat cap is over REPLIES (`kinds[t][seat].reply`) and the table
 * cap over `reactive[t]`; when either map is absent the chain's `kind`
 * field is the fallback, and a chain without one cannot be audited and
 * says so. `order` is the table. Returns the POD-SUMMARY-shaped rows, a
 * one-line summary and `table`: one preformatted line per turn.
 */
const auditChat = (audit, order) => {
  const rows = [];
  if (!audit || typeof audit !== 'object') {
    rows.push(['chat audit exposed (window.__chuckle.chatAudit)', false, 'not on this tree — 5A exposes it']);
    return { rows, summary: 'chat audit: not exposed', table: [] };
  }
  const seatCap = Number(audit.caps?.perSeatReplies) || SEAT_REPLY_CAP;
  const tableCap = Number(audit.caps?.tableReactive) || TABLE_LINE_CAP;
  const chain = Array.isArray(audit.chain) ? audit.chain : [];
  rows.push(['chat produced observable lines', chain.length > 0, `${chain.length} line(s)`]);
  const refused = Array.isArray(audit.refused) ? audit.refused : [];
  const seatOf = (e, keys) => { for (const k of keys) if (e && e[k] != null) return String(e[k]); return null; };
  const isMap = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  let kinds = isMap(audit.kinds) ? audit.kinds : null;
  let reactive = isMap(audit.reactive) ? audit.reactive : null;
  let source = 'kinds/reactive';
  if (!kinds || !reactive) {
    if (!chain.some(e => e && e.kind != null)) {
      rows.push(['chat audit exposed (window.__chuckle.chatAudit)', false, 'neither kinds/reactive nor a chain with a kind — the caps cannot be read']);
      return { rows, summary: 'chat audit: unreadable shape', table: [] };
    }
    source = 'chain';
    kinds = {};
    reactive = {};
    chain.forEach(e => {
      const seat = seatOf(e, ['seat', 'from', 'speaker']);
      if (!seat) return;
      const t = String(e.turn);
      const k = String(e.kind);
      kinds[t] = kinds[t] || {};
      kinds[t][seat] = kinds[t][seat] || {};
      kinds[t][seat][k] = (kinds[t][seat][k] || 0) + 1;
      if (k === 'reply' || k === 'taunt') reactive[t] = (reactive[t] || 0) + 1;
    });
  }
  const turns = [...new Set([...Object.keys(kinds), ...Object.keys(reactive)])].sort((a, b) => Number(a) - Number(b));
  let maxSeat = 0;
  let maxTurn = 0;
  const overSeat = [];
  const overTurn = [];
  const table = [];
  const KIND_TAGS = [['play', 'p'], ['reply', 'r'], ['taunt', 't'], ['greeting', 'g'], ['parting', 'x'], ['human', 'h']];
  turns.forEach(t => {
    const perSeat = isMap(kinds[t]) ? kinds[t] : {};
    const r = Number(reactive[t]) || 0;
    if (r > maxTurn) maxTurn = r;
    if (r > tableCap) overTurn.push(`T${t} ${r} reactive`);
    const seats = order && order.length ? [...order, ...Object.keys(perSeat).filter(s => !order.includes(s))] : Object.keys(perSeat);
    const cells = seats.map(seat => {
      const k = isMap(perSeat[seat]) ? perSeat[seat] : {};
      const replies = Number(k.reply) || 0;
      if (replies > maxSeat) maxSeat = replies;
      if (replies > seatCap) overSeat.push(`T${t} ${label(seat)}×${replies}`);
      const tags = KIND_TAGS.filter(([kind]) => Number(k[kind]) > 0).map(([kind, tag]) => `${tag}${k[kind]}`).join(' ');
      return `${label(seat)} ${tags || '-'}`;
    });
    const refusedHere = refused.filter(e => String(e.turn) === t).length;
    table.push(`T${t}: reactive ${r}/${tableCap}${refusedHere ? ` (${refusedHere} refused)` : ''} · ${cells.join(' · ')}`);
  });
  // The table cap is a POD rule: `talkAllowance` switches it off at two live
  // seats (services/tableTalk.js — the only reactive lines there are the one
  // other seat's single reply and the once-per-turn taunt, a two-player game
  // that has talked since 0.2.2), so at a duel the row is reported, never
  // asserted; the per-seat reply cap binds at every size.
  const duel = Array.isArray(order) && order.length <= 2;
  const selfReplies = chain.filter(e => { const f = seatOf(e, ['seat', 'from', 'speaker']); const to = seatOf(e, ['to', 'addressee', 'target']); return f && to && f === to; });
  const strangers = order ? chain.filter(e => { const f = seatOf(e, ['seat', 'from', 'speaker']); return f && !order.includes(f); }) : [];
  rows.push(['chat audit exposed (window.__chuckle.chatAudit)', true, `${turns.length} turn(s), chain of ${chain.length}, ${refused.length} refused, caps read from ${source}`]);
  rows.push([`at most ${seatCap} unprompted reply per seat per turn`, overSeat.length === 0, overSeat.length ? overSeat.slice(0, 4).join('; ') : `max ${maxSeat}`]);
  rows.push([`at most ${tableCap} reactive lines per turn table-wide${duel ? ' (a pod rule — reported, not asserted, at two seats)' : ''}`, duel || overTurn.length === 0, overTurn.length ? overTurn.slice(0, 4).join('; ') : `max ${maxTurn}`]);
  rows.push(['no seat answers itself', selfReplies.length === 0, selfReplies.length ? `${selfReplies.length} self-replies` : (chain.length ? '' : 'no chain to check')]);
  if (order) rows.push(['no line from a seat not at the table', strangers.length === 0, strangers.length ? strangers.slice(0, 3).map(e => JSON.stringify(e)).join('; ') : '']);
  return { rows, summary: `chat audit: ${turns.length} turn(s) · max replies per seat per turn ${maxSeat}/${seatCap} · max reactive per turn ${maxTurn}/${tableCap} · chain ${chain.length} · refused ${refused.length} (p play · r reply · t taunt · g greeting · x parting · h human)`, table };
};

/** Click one element by selector; throws when it is absent or disabled. */
const click = async (cdp, selector, what) => {
  const ok = await cdp.evaluate(`const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return 'missing'; if (el.disabled) return 'disabled'; el.click(); return 'ok';`);
  if (ok !== 'ok') throw new Error(`e2e-home: ${what} (${selector}) is ${ok}`);
};

/**
 * The home-screen click path, once (§0.4 M5): Seats "4", a persona picked
 * on the third and fourth seat cards through their roster grids, Start;
 * then the table is checked (four seats in the row's order, the two picks
 * seated, the pod remembered) and watched to turn 2. Returns
 * `{ pass, why, turn }` and prints what it saw.
 */
const homeE2e = async (cdp, flags, t0) => {
  await cdp.until(`const s = [...document.querySelectorAll('button')].find(b => /Start match/.test(b.textContent)); return s && !s.disabled;`,
    120000, 'the two default decks to resolve');
  const sizes = await cdp.evaluate(`return [...document.querySelectorAll('[data-cm-pod-size]')].map(b => b.getAttribute('data-cm-pod-size') + ':' + b.getAttribute('aria-pressed'));`);
  console.log('e2e-home: pod-size control', JSON.stringify(sizes));
  if (JSON.stringify(sizes) !== JSON.stringify(['2:true', '3:false', '4:false'])) throw new Error(`e2e-home: the screen did not boot as a duel: ${JSON.stringify(sizes)}`);
  const twoSeat = await cdp.evaluate(`return document.querySelectorAll('[data-cm-seat-card]').length;`);
  if (twoSeat !== 0) throw new Error(`e2e-home: a duel rendered ${twoSeat} seat card(s) — the two panels are the duel's screen`);
  await click(cdp, '[data-cm-pod-size="4"]', 'the Seats "4" button');
  await cdp.until(`return document.querySelectorAll('[data-cm-seat-card]').length === 4;`, 15000, 'four seat cards');
  const cards = await cdp.evaluate(`return [...document.querySelectorAll('[data-cm-seat-card]')].map(c => c.getAttribute('data-cm-seat-card'));`);
  console.log('e2e-home: seat cards', JSON.stringify(cards));
  for (const [seat, persona] of Object.entries(E2E_PICKS)) {
    await click(cdp, `[data-cm-persona-strip="${seat}"]`, `the persona strip of ${seat}`);
    await cdp.until(`return !!document.querySelector('[data-cm-persona-grid="${seat}"] [data-cm-persona-pick="${persona}"]');`, 10000, `the roster grid of ${seat}`);
    const greyed = await cdp.evaluate(`return [...document.querySelectorAll('[data-cm-persona-grid="${seat}"] [data-cm-persona-pick]')].filter(b => b.disabled).map(b => b.getAttribute('data-cm-persona-pick'));`);
    await click(cdp, `[data-cm-persona-grid="${seat}"] [data-cm-persona-pick="${persona}"]`, `the ${persona} tile of ${seat}`);
    await cdp.until(`const s = document.querySelector('[data-cm-persona-strip="${seat}"]'); return s && !document.querySelector('[data-cm-persona-grid="${seat}"]') && /${persona}/i.test(s.textContent);`,
      10000, `${seat}'s strip to name ${persona}`);
    console.log(`e2e-home: ${seat} ← ${persona} (greyed in its grid: ${greyed.join(',') || 'none'})`);
  }
  await cdp.until(`const s = [...document.querySelectorAll('button')].find(b => /Start match/.test(b.textContent)); return s && !s.disabled;`,
    300000, 'the four decks to resolve');
  const footer = await cdp.evaluate(`return document.querySelector('footer span')?.textContent || '';`);
  console.log('e2e-home: footer:', footer);
  await cdp.evaluate(`window.confirm = () => true; [...document.querySelectorAll('button')].find(b => /Start match/.test(b.textContent)).click(); return true;`);
  await cdp.until(`return !!window.__chuckle?.state;`, 30000, 'the game state (is this the DEV build?)');
  const seated = await cdp.evaluate(`const s = window.__chuckle.state; return { order: s.turnOrder || null, seats: s.seats || null,
    remembered: { pod_size: localStorage.getItem('pod_size'), pod_order: localStorage.getItem('pod_order'),
      last_seat3_persona: localStorage.getItem('last_seat3_persona'), last_seat4_persona: localStorage.getItem('last_seat4_persona') } };`);
  console.log('e2e-home: seated', JSON.stringify(seated));
  const commanders = await cdp.evaluate(`const s = window.__chuckle.state; return (s.turnOrder || []).map(id => (s[id + 'CommandZone'] || {}).commander?.name || null);`);
  const checks = [
    ['the table seated four in the row\'s order', JSON.stringify(seated.order) === JSON.stringify(['player', 'ai', 'ai2', 'ai3']), JSON.stringify(seated.order)],
    ['four different decks (one preset per chair)', new Set(commanders).size === 4, commanders.join(' · ')],
    ['the two picks are seated', seated.seats?.ai2?.personaId === E2E_PICKS.ai2 && seated.seats?.ai3?.personaId === E2E_PICKS.ai3,
      `ai2=${seated.seats?.ai2?.personaId} ai3=${seated.seats?.ai3?.personaId}`],
    ['the player\'s chair is the my-seat AI', seated.seats?.player?.kind === 'ai' && seated.seats?.player?.personaId === flags.myPersona, JSON.stringify(seated.seats?.player)],
    ['the pod is remembered for next time', seated.remembered.pod_size === '4' && seated.remembered.last_seat3_persona === E2E_PICKS.ai2 && seated.remembered.last_seat4_persona === E2E_PICKS.ai3,
      JSON.stringify(seated.remembered)]
  ];
  let turn = 0;
  let last = '';
  let lastChange = Date.now();
  let stalls = 0;
  while (Date.now() - t0 < MAX_MS) {
    const snap = await cdp.evaluate(SNAPSHOT);
    if (snap) {
      turn = snap.turn;
      const key = JSON.stringify([snap.turn, snap.phase, snap.active, snap.prio, snap.stack, snap.over, snap.log]);
      if (key !== last) {
        last = key;
        lastChange = Date.now();
        console.log(`[${Math.round((Date.now() - t0) / 1000)}s] T${snap.turn} ${snap.phase} act=${snap.active} prio=${snap.prio}` +
          ` life=${snap.seats.map(x => x.life).join('/')} board=${snap.seats.map(x => x.board).join('/')}${snap.mull ? ' MULL' : ''} | ${snap.log.join(' | ')}`);
      }
      if (snap.turn >= 2 || snap.over) break;
    }
    if (Date.now() - lastChange > STALL_MS) {
      stalls++;
      console.log('STALL', JSON.stringify({ ...snap, trace: undefined, standings: undefined }));
      lastChange = Date.now();
      if (stalls >= 2) break;
    }
    await sleep(1000);
  }
  checks.push(['turn 2 reached', turn >= 2, `turn ${turn}`]);
  checks.push(['zero STALL', stalls === 0, `${stalls} stall(s)`]);
  console.log('HOME-SCREEN E2E SUMMARY');
  checks.forEach(([name, ok, note]) => console.log(`  [${ok ? 'ok' : 'FAIL'}] ${name}${note ? ` — ${note}` : ''}`));
  const failed = checks.filter(([, ok]) => !ok);
  return { pass: failed.length === 0, why: failed.length ? `${failed.length} check(s) failed: ${failed.map(([n]) => n).join('; ')}` : `turn ${turn} reached through the home screen`, turn };
};

const main = async () => {
  const flags = parseArgs(process.argv.slice(2));
  const pod = flags.podConfig ? JSON.parse(await readFile(flags.podConfig,'utf8')) : flags.seats > 2 ? podConfig(flags) : null;
  if(flags.podConfig){
    if(flags.homeE2e)usage('--pod-config cannot be combined with --e2e-home');
    if(!Array.isArray(pod?.seats)||![3,4].includes(pod.seats.length)||pod.seats.some(s=>s.kind!=='ai'))usage('--pod-config needs three or four AI seats');
    flags.seats=pod.seats.length;
    flags.myPersona=pod.seats.find(s=>s.id==='player')?.personaId || flags.myPersona;
  }
  const aiConfig = aiConfigFor(flags);
  // The provider and the model are the only two fields of `aiConfig` that
  // may ever reach stdout.
  console.log(`drive-aivai: ${flags.homeE2e ? 'HOME-SCREEN E2E ' : ''}seats=${flags.homeE2e ? 4 : flags.seats} my-seat=${flags.myPersona}` +
    `${pod ? ` personas=${pod.seats.filter(s=>s.id!=='player').map(s => s.personaId).join(',')} presets=${pod.seats.map(s => s.presetKey || 'custom').join(',')}` : ''}` +
    ` provider=${aiConfig.provider}${aiConfig.provider === 'openrouter' ? ` model=${aiConfig.model} key=from-environment` : ''}` +
    ` capture=${flags.capture ? 'on' : 'off'}${flags.chatAudit ? ' chat-audit=on' : ''}${flags.dom ? ` dom=${flags.dom}` : ''}${flags.domBefore ? ` dom-before=${flags.domBefore}` : ''}` +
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
  let aiSkips;
  let chatAudit = null;
  let chatOrder = null;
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
    // The home screen as the drives expect it: a DUEL (5B's seat cards
    // remember `pod_size`, and a profile that ran the E2E would otherwise boot
    // at four seats — the `--dom-before` gate and the entry both want the
    // two-seat screen). The E2E also forgets the extra chairs' remembered
    // decks and personas, so its click path starts from the defaults.
    await openApp(cdp, {
      // 0.29.0 — the table-talk LEVEL is the setting now (taunts_enabled is
      // its old mute, read only when no level is stored); the audit runs the
      // default, "only when it matters".
      ...(flags.chatAudit ? { taunts_enabled: 'true', table_talk_level: 'selective' } : {}),
      ai_config: JSON.stringify(aiConfig),
      player_seat_ai: '1',
      player_seat_persona: flags.myPersona,
      table_speed: 'instant',
      pod_size: '2',
      ...(flags.homeE2e ? { pod_order: '', pod_roll_first: '0', last_seat3_persona: '', last_seat4_persona: '',
        last_seat3_deck_v2: '', last_seat4_deck_v2: '', last_seat3_deck_name_v2: '', last_seat4_deck_name_v2: '' } : {}),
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
    if (flags.homeE2e) {
      const e2e = await homeE2e(cdp, flags, t0);
      cdp.close();
      console.log(`RESULT ${e2e.pass ? 'pass' : 'fail'}: ${e2e.why} after ${Math.round((Date.now() - t0) / 1000)}s`);
      process.exit(e2e.pass ? 0 : 1);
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
    if (flags.chatAudit) {
      // A function or an object; copied through JSON so the page's live
      // record is never mutated from here.
      chatAudit = await cdp.evaluate(`const a = window.__chuckle?.chatAudit; if (a == null) return null;
        const v = typeof a === 'function' ? a() : a; return JSON.parse(JSON.stringify(v));`).catch(() => null);
      chatOrder = await cdp.evaluate(`return window.__chuckle?.state?.turnOrder || null;`).catch(() => null);
    }
  } finally {
    // The whole log, read once at the end: the refusal count as before, and
    // the pod criteria that read log lines (turn starts, departures, attacks).
    const log = await cdp.evaluate(`return (window.__chuckle?.state?.logHistory) || null;`).catch(() => null);
    // 0.51.0 fix pass 2 — an AI seat's refusals left the game log (they named
    // cards from its hidden hand); the table keeps them privately and the dev
    // verb hands over the board's list, relabelled for the real table.
    const refused = await cdp.evaluate(`return window.__chuckle?.do?.refusals?.() || null;`).catch(() => null);
    if (Array.isArray(log)) fullLog = log;
    if (Array.isArray(log) || Array.isArray(refused)) {
      rejectionLines = [...(Array.isArray(refused) ? refused : []), ...(Array.isArray(log) ? log : [])]
        .filter(l => /refused|rejected|\[Validator\]\s*Blocked\b/i.test(l));
      rejections = rejectionLines.length;
    }
    // 0.51.0 — the decision windows the table answered WITHOUT a model call
    // (Tabletop's `noteAiSkip`, through the DEV perf mirror), beside the model
    // calls per seat. Printed for the reader; no criterion reads it.
    aiSkips = await cdp.evaluate(`const p = window.__chuckle?.perf || {};
      return JSON.parse(JSON.stringify({ byKind: p.aiSkipsByKind || {}, bySeat: p.aiSkipsBySeat || {}, llmBySeat: p.llmCallsBySeat || {} }));`).catch(() => null);
    cdp.close();
  }

  const secs = Math.round((Date.now() - t0) / 1000);
  if (aiSkips) {
    const skipped = Object.entries(aiSkips.byKind).filter(([k]) => k !== 'gap').reduce((n, [, v]) => n + v, 0);
    console.log(`ai skips: ${skipped} decision window(s) answered without a model call ${JSON.stringify(aiSkips.byKind)} · by seat ${JSON.stringify(aiSkips.bySeat)} · model calls by seat ${JSON.stringify(aiSkips.llmBySeat)}`);
  }
  if (rejectionLines.length) {
    const counts = new Map();
    rejectionLines.forEach(l => counts.set(l, (counts.get(l) || 0) + 1));
    console.log('validator refusals:');
    [...counts.entries()].forEach(([l, n]) => console.log(`  ${n}× ${l}`));
  }
  const overCap = flags.maxRejections != null && rejections != null && rejections > flags.maxRejections;

  let pass = !!over && stalls === 0 && !overCap;
  let why = !over ? 'no GAME OVER' : stalls > 0 ? `${stalls} stall(s)` : overCap ? `${rejections} validator refusals > ${flags.maxRejections}` : `GAME OVER ${over}`;

  // The chat audit's rows: in the POD SUMMARY for a pod, their own block at
  // two seats. Either way a failed row fails the run.
  const audit = flags.chatAudit ? auditChat(chatAudit, chatOrder || (pod ? pod.seats.map(s => s.id) : ['player', 'ai'])) : null;
  if (audit && !pod) {
    console.log('CHAT AUDIT');
    audit.rows.forEach(([name, ok, note]) => console.log(`  [${ok ? 'ok' : 'FAIL'}] ${name}${note ? ` — ${note}` : ''}`));
    console.log(`  ${audit.summary}`);
    audit.table.forEach(line => console.log(`    ${line}`));
    const failed = audit.rows.filter(([, ok]) => !ok);
    if (failed.length) { pass = false; why = `${why}; chat audit: ${failed.map(([n]) => n).join('; ')}`; }
  }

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
      ['no queue-owns-it run of 40+', !ledger.deadlock, ledger.deadlock || ''],
      ...(audit ? audit.rows : [])
    ];
    console.log(`POD SUMMARY (${want.length} seats: ${want.join(',')})`);
    checks.forEach(([name, ok, note]) => console.log(`  [${ok ? 'ok' : 'FAIL'}] ${name}${note ? ` — ${note}` : ''}`));
    if (audit) { console.log(`  ${audit.summary}`); audit.table.forEach(line => console.log(`    ${line}`)); }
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
