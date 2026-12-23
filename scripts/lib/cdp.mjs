// scripts/lib/cdp.mjs — the Chrome DevTools Protocol plumbing the headless
// drivers share (0.9.0 W0 0C; lifted from the 0.8.0 S3 scratch driver).
//
// The drivers verify the DEV build. `window.__chuckle`, `__chuckleTrace`,
// `__chuckleFlags` and `__chuckleBoot` are installed only under
// `import.meta.env.DEV` (Tabletop.jsx, App.jsx), so a driver pointed at a
// production build sees nothing and times out waiting for "game state". The
// owner's tagged AppImage is verified by the release recipe's CDP checks,
// never by these scripts.
//
// Node 22+: `fetch` and `WebSocket` are globals; there is no dependency.
//
// Environment:
//   CDP_PORT  Chrome's --remote-debugging-port           (default 9222)
//   APP_URL   the vite dev server                         (default http://localhost:5173/)
//
// The Chrome to attach to:
//   google-chrome-stable --headless=new --remote-debugging-port=9222 \
//     --user-data-dir=<a fresh directory> --no-first-run --disable-gpu about:blank
//
// Kill it and the dev server by pid from `ss -ltnp` afterwards — never with
// `pkill -f` a pattern your own shell carries.

import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const CDP_PORT = Number(process.env.CDP_PORT || 9222);
export const APP_URL = process.env.APP_URL || 'http://localhost:5173/';

/** The repository root — every output path the drivers write is under it. */
export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

export const sleep = (ms) => new Promise(r => setTimeout(r, ms));

/** A filesystem-safe UTC stamp for a run directory: 2026-09-02T09-15-30Z. */
export const runStamp = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z').replace(/:/g, '-');

/** `writeFile` with the directory created. */
export const writeOut = async (path, text) => {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, text, 'utf8');
  return path;
};

/**
 * Attach to the first page target on the debugging port.
 *
 * Returns `{ send, evaluate, until, navigate, close }`:
 *   send(method, params)              a raw CDP call
 *   evaluate(body, {timeout})         run `body` as an async function BODY in
 *                                     the page (`return` its value); a thrown
 *                                     page error rejects with its description
 *   until(body, timeoutMs, label)     poll `body` until truthy
 *   navigate(url)                     Page.navigate (Page domain enabled)
 */
export const connect = async ({ port = CDP_PORT } = {}) => {
  let targets;
  try {
    targets = await fetch(`http://127.0.0.1:${port}/json`).then(r => r.json());
  } catch (err) {
    throw new Error(`no Chrome answering on CDP port ${port} (${err.message}) — start one with ` +
      `google-chrome-stable --headless=new --remote-debugging-port=${port} --user-data-dir=<fresh dir> --no-first-run --disable-gpu about:blank`,
    { cause: err });
  }
  const page = targets.find(t => t.type === 'page');
  if (!page) throw new Error(`no page target on CDP port ${port}`);
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.onopen = res;
    ws.onerror = () => rej(new Error(`websocket to ${page.webSocketDebuggerUrl} failed`));
  });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
  };
  const send = (method, params = {}) => new Promise(res => {
    const i = ++id;
    pending.set(i, res);
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  const evaluate = async (body, { timeout = 60000 } = {}) => {
    const r = await send('Runtime.evaluate', {
      expression: `(async () => { ${body} })()`, awaitPromise: true, returnByValue: true, timeout
    });
    if (r.error) throw new Error(r.error.message || JSON.stringify(r.error));
    if (r.result?.exceptionDetails) {
      const ex = r.result.exceptionDetails;
      throw new Error(ex.exception?.description || ex.text || JSON.stringify(ex));
    }
    return r.result?.result?.value;
  };
  const until = async (body, timeoutMs, label, { every = 500 } = {}) => {
    const t0 = Date.now();
    let lastErr = null;
    while (Date.now() - t0 < timeoutMs) {
      try { if (await evaluate(body)) return true; } catch (err) { lastErr = err; /* page reloading */ }
      await sleep(every);
    }
    throw new Error(`timed out after ${timeoutMs}ms waiting for ${label}` +
      (lastErr ? ` (last page error: ${lastErr.message})` : ''));
  };
  const navigate = async (url) => {
    await send('Page.enable');
    await send('Page.navigate', { url });
  };
  const close = () => { try { ws.close(); } catch { /* already closed */ } };
  return { send, evaluate, until, navigate, close };
};

/**
 * Load the app, write the given localStorage entries on its origin, and
 * reload so the home screen reads them. Values are stored as given (strings)
 * — JSON-encode an object before passing it.
 */
export const openApp = async (cdp, storage, { url = APP_URL } = {}) => {
  // 0.29.0 — the table-talk LEVEL outranks the old `taunts_enabled` mute once
  // stored, and a reused profile keeps whatever the last drive stored. A drive
  // that names only the old key means that key: its level is written with it.
  if (storage && storage.taunts_enabled != null && storage.table_talk_level == null)
    storage = { ...storage, table_talk_level: String(storage.taunts_enabled) === 'false' ? 'quiet' : 'selective' };
  await cdp.navigate(url);
  await sleep(1500);
  await cdp.evaluate(`const entries = ${JSON.stringify(Object.entries(storage))};
    entries.forEach(([k, v]) => localStorage.setItem(k, v)); return entries.length;`);
  await cdp.navigate(url);
  await cdp.until(`return !![...document.querySelectorAll('button')].find(b => /Start match/.test(b.textContent));`,
    30000, 'the home screen');
};

/**
 * Click through the real home screen: wait for the decks to resolve, press
 * Start, and wait for Tabletop's DEV state mirror. Returns the seat records
 * the game started with. A match an earlier run left in the profile is replaced
 * without anybody there to answer the question the app asks about it (0.101.0).
 */
export const startMatch = async (cdp, { deckTimeoutMs = 120000 } = {}) => {
  await cdp.until(`const s = [...document.querySelectorAll('button')].find(b => /Start match/.test(b.textContent)); return s && !s.disabled;`,
    deckTimeoutMs, 'the decks to resolve');
  const footer = await cdp.evaluate(`return document.querySelector('footer span')?.textContent || '';`);
  await cdp.evaluate(`window.confirm = () => true; [...document.querySelectorAll('button')].find(b => /Start match/.test(b.textContent)).click(); return true;`);
  await cdp.until(`return !!window.__chuckle?.state;`, 30000, 'the game state (is this the DEV build?)');
  const seats = await cdp.evaluate(`return window.__chuckle.state.seats || null;`);
  return { footer, seats };
};

/**
 * Seat a POD through the DEV-only programmatic entry HomeScreen installs
 * (`window.__chuckleSeatPod`, four-seat series step 3F — plan §10.5, §0.4
 * M5) — never through the home screen's DOM. `config` is the entry's
 * argument: `{ seats: [{ id, kind, personaId, presetKey | decklist,
 * startingLife }], firstSeat }`. The entry resolves every seat's deck
 * through the home screen's one fetch path and calls `onStart`; this waits
 * for it (the promise is parked on `window` so a slow deck resolution never
 * trips CDP's evaluate timeout), then for Tabletop's DEV state mirror.
 * Returns `{ seated, seats }`: the entry's answer (`{ ok, seats, firstSeat }`)
 * and the seat records the game started with.
 */
export const seatPod = async (cdp, config, { deckTimeoutMs = 300000 } = {}) => {
  await cdp.until(`return typeof window.__chuckleSeatPod === 'function';`, 30000,
    'the programmatic seat entry window.__chuckleSeatPod (is this the DEV build?)');
  await cdp.evaluate(`window.__chuckleSeatPodResult = null;
    window.__chuckleSeatPod(${JSON.stringify(config)}).then(
      v => { window.__chuckleSeatPodResult = { ok: true, value: v }; },
      e => { window.__chuckleSeatPodResult = { ok: false, error: String((e && e.message) || e) }; });
    return true;`);
  await cdp.until(`return !!window.__chuckleSeatPodResult;`, deckTimeoutMs, 'the pod\'s decks to resolve');
  const result = await cdp.evaluate(`return window.__chuckleSeatPodResult;`);
  if (!result.ok) throw new Error(`__chuckleSeatPod refused the pod: ${result.error}`);
  await cdp.until(`return !!window.__chuckle?.state;`, 30000, 'the game state (is this the DEV build?)');
  const seats = await cdp.evaluate(`return window.__chuckle.state.seats || null;`);
  return { seated: result.value, seats };
};

/**
 * Instance ids are minted per session — `generateInstanceId` (gameEngine.js)
 * is timestamp + counter + random: `player_<ts><n>_<rand>`, `token_…`,
 * `stack_…`, `ai_cmd_…` — and a few log lines print one ("Targeting spell
 * ID: stack_…"). Two runs of the same board must diff empty, so every dump
 * rewrites them to `<prefix>_ID`.
 */
export const normalizeIds = (text) => String(text || '')
  .replace(/\b([a-z][a-z0-9]*(?:_[a-z]+)*)_[0-9a-z]{8,}_[0-9a-z]{6}\b/g, '$1_ID');

/**
 * `document.body.innerHTML` with the volatile parts normalised, so two runs
 * of the same board diff empty:
 *   - instance ids (`normalizeIds`)
 *   - React's useId tokens (`:r1:` / `«r1»`) → `RID`
 *   - inline transition / animation declarations (mid-flight values)
 *   - blob: URLs
 *   - vite's HMR cache-buster on the entry script (`/src/main.jsx?t=…`,
 *     stamped after any edit while the dev server runs — 3F)
 */
export const normalizeDom = (html) => normalizeIds(html)
  .replace(/«r[0-9a-z]+»/g, 'RID')
  .replace(/:r[0-9a-z]+:/g, 'RID')
  .replace(/(src="\/src\/main\.jsx)\?t=\d+"/g, '$1"')
  .replace(/\b(transition|animation|transition-delay|animation-delay|transition-duration|animation-duration)\s*:[^;"]*;?\s*/g, '')
  .replace(/blob:[a-z]+:\/\/[^"'\s)]+/g, 'blob:URL');

/** The page's body, normalised. */
export const bodyHtml = async (cdp) => normalizeDom(await cdp.evaluate(`return document.body.innerHTML;`));
