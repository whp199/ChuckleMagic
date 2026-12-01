// scripts/drive-hangout.mjs — a whole Brew Night (0.96.0) through the REAL
// app: every step is a click or a keystroke on the page, in Practice Mode,
// against the real Scryfall.
//
// The room is four hands' work — the lobby and the brief, the couch, the
// table, the deck bench — and each was looked at alone. This is the night
// they have to get through together, in the order a player meets it:
//
//   the home screen still boots to "Start match" → the header button opens
//   Brew Night → three guests are asked over → "Deal us a brief", one card
//   dealt again, shaken on → a Legends pack: sealed, torn, every card turned
//   by hand → a commander crowned from it → the table asked for ramp and a
//   held-up card taken → "Any card": one added from inside the brief, one
//   that breaks it added anyway → a Brew pack by keyboard (Enter tears it,
//   Space turns a card — and a space typed to the table does not) →
//   a rule set from "+ rule" → something said, and a guest answering →
//   the page RELOADED and the room picked up from the lobby as it was left →
//   "Finish it for me" and "Fill basics" to a legal hundred (one Undo on the
//   way) → the finish dialog: three verdicts, a name taken, Save → "Play it
//   now", landing on the home screen with the deck in the player's seat and
//   the three guests in the other chairs.
//
// And the third door, since a deck here is built from ANY card: a list is
// brought in (a commander, cards that fit, one that does not, one name no
// card has), a rule the deck already breaks is set over it (the card goes to
// the Maybe board and the screen says so), a Shelf pack is opened beside it,
// the list of sets is looked at, "No top 1,000" is set and the search inside
// the brief is seen to start past the cards it rules out, and the night is
// left for the lobby and deleted from it.
//
// Then the same three states — the lobby, mid-night, the finished deck — in
// Midnight and in High Contrast; the mid-night room again in a short window
// (1280×720) and a wide one (1920×1080); and a pack opened with reduced
// motion asked for, which must arrive as finished cards with nothing moving.
//
// What is asserted is STRUCTURE: counts, hooks, the four legality lights,
// what the room held before a reload against what it holds after. Never a
// card's name — the brief is dealt by the dice and the packs by Scryfall.
// The page's console is listened to for the whole run: an error, or a React
// warning, fails the drive.
//
// Screenshots go to output/brew-night/ (DRIVE_OUT), 1280×800, one a step.
// It is one polite pass: a few dozen Scryfall requests, none in a loop.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { APP_URL, CDP_PORT, connect, sleep } from './lib/cdp.mjs';

const OUT = process.env.DRIVE_OUT || 'output/brew-night';
const WANTED = ['liliana', 'nissa', 'jace'];
// The list brought in at the end: a commander, three cards inside its
// colours, five basics, one card outside them and one name no card has.
const LIST = ['1 Meren of Clan Nel Toth', '1 Sol Ring', '1 Eternal Witness', '1 Sakura-Tribe Elder', '5 Swamp', '1 Lightning Bolt', '1 Not A Real Card Name'].join('\n');
const SIZE = { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false };
const PREFERENCES_KEY = 'chucklemagic_preferences_v1';
// What a night leaves behind in the browser: cleared before the run, so the
// lobby opens with nobody remembered and no room to resume.
const NIGHT_KEYS = ['chucklemagic_hangout_v1', 'hangout_last_guests', PREFERENCES_KEY];

await mkdir(OUT, { recursive: true });
const cdp = await connect();
const q = (value) => JSON.stringify(value);

// ─── The console, for the whole run ─────────────────────────────────────────
// A second connection to the same page, for the events the first one drops:
// every console call, every uncaught error, every line the browser logs for
// itself (a failed request, a refused script). The page is blanked first: a
// browser left open on the app since an earlier run replays that page's old
// console the moment anybody listens, and this run answers only for itself.
await cdp.navigate('about:blank');
await sleep(400);
let where = 'boot';
let empty = 0;
const heard = [];
const ears = await (async () => {
  const page = (await fetch(`http://127.0.0.1:${CDP_PORT}/json`).then(r => r.json())).find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('the console listener could not attach')); });
  const said = (arg) => (arg.value !== undefined ? String(arg.value) : arg.description || arg.unserializableValue || arg.type);
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.method === 'Runtime.consoleAPICalled') {
      const level = d.params.type === 'warning' ? 'warning' : ['error', 'assert'].includes(d.params.type) ? 'error' : null;
      if (level) heard.push({ level, where, text: d.params.args.map(said).join(' ') });
    } else if (d.method === 'Runtime.exceptionThrown') {
      const ex = d.params.exceptionDetails;
      heard.push({ level: 'error', where, text: `uncaught: ${ex.exception?.description || ex.text}` });
    } else if (d.method === 'Log.entryAdded') {
      const { level, text, url } = d.params.entry;
      // Scryfall answers a search no card matches with a 404, and the browser
      // logs every 404 it is handed. The app reads it as an empty list — it is
      // counted here, not held against the run.
      if (/status of 404/.test(text) && String(url || '').startsWith('https://api.scryfall.com/cards/search')) empty += 1;
      else if (level === 'error' || level === 'warning') heard.push({ level, where, text: `${text}${url ? ` (${url})` : ''}` });
    }
  };
  ws.send(JSON.stringify({ id: 1, method: 'Runtime.enable' }));
  ws.send(JSON.stringify({ id: 2, method: 'Log.enable' }));
  await sleep(300);
  heard.length = 0;
  return ws;
})();
const REACT_WARNING = /Warning:|Each child in a list|unique "key"|not wrapped in act|hydrat|React does not recognize|validateDOMNesting|cannot (?:appear as|be) a (?:child|descendant)|Cannot update a component|Maximum update depth|Invalid DOM property|is not a valid|non-boolean attribute/i;

// ─── The page ───────────────────────────────────────────────────────────────
const count = (sel) => cdp.evaluate(`return document.querySelectorAll(${q(sel)}).length;`);
const attr = (sel, name) => cdp.evaluate(`return document.querySelector(${q(sel)})?.getAttribute(${q(name)}) ?? null;`);
const attrs = (sel, name) => cdp.evaluate(`return [...document.querySelectorAll(${q(sel)})].map(el => el.getAttribute(${q(name)}));`);
const text = (sel) => cdp.evaluate(`return document.querySelector(${q(sel)})?.textContent?.replace(/\\s+/g, ' ').trim() ?? null;`);
const click = async (sel, label = sel) => {
  const done = await cdp.evaluate(`const el = document.querySelector(${q(sel)}); if (!el) return 'is not on the page'; if (el.disabled) return 'is disabled'; el.click(); return 'ok';`);
  assert.equal(done, 'ok', `${label} ${done}`);
};
const waitFor = (sel, ms = 10000, label = sel) => cdp.until(`return !!document.querySelector(${q(sel)});`, ms, label, { every: 120 });
const waitGone = (sel, ms = 10000, label = `${sel} to go`) => cdp.until(`return !document.querySelector(${q(sel)});`, ms, label, { every: 120 });
const type = (sel, value) => cdp.evaluate(`const el = document.querySelector(${q(sel)}); if (!el) throw Error('nothing to type in: ' + ${q(sel)});
  const kind = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement : HTMLInputElement;
  Object.getOwnPropertyDescriptor(kind.prototype, 'value').set.call(el, ${q(value)});
  el.dispatchEvent(new Event('input', { bubbles: true })); return el.value;`);
// A real key, pressed and let go — what a keyboard does, button activation and all.
const KEYS = { Enter: { code: 'Enter', vk: 13, text: '\r' }, ' ': { code: 'Space', vk: 32, text: ' ' } };
const strike = async (key) => {
  const { code, vk, text } = KEYS[key];
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, text });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
};
const turnedUp = () => count('[data-cm-brew-pack] [data-cm-brew-slot][data-face="up"]');
const press = (key) => cdp.evaluate(`(document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: ${q(key)}, bubbles: true, cancelable: true })); return true;`);
// The room, read from the development mirror — for waiting and for comparing, never for doing.
const room = (expr) => cdp.evaluate(`const s = window.__chuckleHangout?.state; if (!s) return null; return ${expr};`);
const settle = async (ms = 350) => {
  await cdp.evaluate('await window.__chuckleHangout?.do.idle(); return true;', { timeout: 240000 });
  await sleep(ms);
};
const benchCount = async () => Number(await attr('[data-cm-brew-bench]', 'data-cm-brew-count'));
const lights = () => cdp.evaluate(`return Object.fromEntries([...document.querySelectorAll('[data-cm-brew-light]')].map(el => [el.getAttribute('data-cm-brew-light'), el.getAttribute('data-state')]));`);
const noPageScroll = async (label) => {
  const size = await cdp.evaluate('const d = document.documentElement; return { w: d.scrollWidth, h: d.scrollHeight, vw: window.innerWidth, vh: window.innerHeight };');
  assert.ok(size.w <= size.vw && size.h <= size.vh, `${label}: the page itself scrolls (${size.w}×${size.h} in ${size.vw}×${size.vh})`);
};

let shots = 0;
const taken = [];
const shot = async (name, { numbered = true } = {}) => {
  const file = numbered ? `${String(++shots).padStart(2, '0')}-${name}.png` : `${name}.png`;
  const r = await cdp.send('Page.captureScreenshot', { format: 'png' });
  await writeFile(`${OUT}/${file}`, Buffer.from(r.result.data, 'base64'));
  taken.push(file);
};

// The home screen, with `storage` written (and `forget` removed) first.
const home = async ({ storage = {}, forget = [] } = {}) => {
  await cdp.navigate(APP_URL);
  await sleep(1200);
  await cdp.evaluate(`${q(forget)}.forEach(key => localStorage.removeItem(key));
    ${q(Object.entries(storage))}.forEach(([key, value]) => localStorage.setItem(key, value)); return true;`);
  await cdp.navigate(APP_URL);
  await cdp.until(`return !![...document.querySelectorAll('button')].find(b => /Start match/.test(b.textContent));`, 30000, 'the home screen');
};
const toLobby = async () => {
  await click('[data-cm-open-hangout]', 'the Brew Night button');
  await waitFor('[data-cm-brew-lobby]', 20000, 'the lobby');
  await sleep(900);
};

// A pack from the shelf: sealed, then torn. Answers how many cards it holds.
const openPack = async (kind) => {
  const had = await room('s.packs.length');
  await click(`[data-cm-brew-pack-open=${q(kind)}]`, `the ${kind} pack on the shelf`);
  await cdp.until(`return window.__chuckleHangout?.state.packs.length > ${had} || !!document.querySelector('[data-cm-brew-pack-failed]');`, 90000, `the ${kind} pack to be sealed`, { every: 200 });
  assert.equal(await count('[data-cm-brew-pack-failed]'), 0, `the ${kind} pack could not be dealt: ${await text('[data-cm-brew-pack-failed]')}`);
  await waitFor(`[data-cm-brew-pack][data-cm-brew-pack-state="sealed"][data-kind=${q(kind)}]`, 10000, `the sealed ${kind} pack`);
  assert.equal(await attr('[data-cm-brew]', 'data-cm-brew-view'), 'packs', 'a pack being opened gets the wide table');
  assert.equal(await count('[data-cm-brew-pack] [data-cm-brew-card]'), 0, 'a sealed pack names none of its cards in the page');
  return room('s.packs[s.packs.length - 1].slots.length');
};
const tear = async () => {
  await click('[data-cm-brew-tear]', 'the pouch');
  await waitFor('[data-cm-brew-pack]:not([data-cm-brew-pack-state="sealed"])', 5000, 'the torn pack');
};
const packDone = async (total, label) => {
  await waitFor('[data-cm-brew-pack][data-cm-brew-pack-state="done"]', 30000, `${label}: every card face up`);
  await settle(1700);
  assert.equal(await count('[data-cm-brew-pack] [data-cm-brew-slot][data-face="up"]'), total, `${label}: every slot is face up`);
  assert.equal(await count('[data-cm-brew-pack] [data-cm-brew-card]'), total, `${label}: every card is a tile`);
  assert.equal(await count('[data-cm-brew-pull]'), 1, `${label}: the pack says what it came to`);
  assert.match(await text('[data-cm-brew-night]'), /^Tonight: \d+ packs?/, `${label}: the night keeps a tally`);
};

// Take the first card a guest is holding up that the room will let in.
const takeHeld = async () => {
  const held = await attrs('[data-cm-brew-couch] [data-cm-brew-offer][data-cm-brew-offer-status="open"][data-kind="add"]', 'data-cm-brew-offer');
  for (const id of held) {
    const before = await benchCount();
    await click(`[data-cm-brew-offer=${q(id)}] [data-cm-brew-take=""]`, 'Take on a held-up card');
    await settle(250);
    if (await benchCount() === before + 1) return { held: held.length, id };
  }
  return { held: held.length, id: null };
};

// The bench, opened from its spine (it may be open already).
const openBench = async () => {
  if (await attr('[data-cm-brew-bench]', 'data-shape') === 'spine') await click('[data-cm-brew-bench-open]', 'the spine’s Deck button');
  await waitFor('[data-cm-brew-bench][data-shape="bench"]', 5000, 'the open bench');
  await sleep(600);
};

// What a reload must leave exactly as it was.
const standing = async () => ({
  count: await benchCount(),
  commander: await attr('[data-cm-brew-commander]', 'data-cm-brew-commander'),
  rules: await attrs('[data-cm-brew-rule]', 'data-cm-brew-rule'),
  exceptions: await attr('[data-cm-brew-exceptions]', 'data-cm-brew-exceptions'),
  seats: await attrs('[data-cm-brew-seat]', 'data-cm-brew-seat'),
  view: await attr('[data-cm-brew]', 'data-cm-brew-view'),
  ...(await room(`({ packs: s.packs.map(p => [p.kind, p.slots.length, p.revealed]), pool: s.pool.length, lines: s.transcript.length,
    offers: s.offers.filter(o => o.status === 'open').length, maybe: s.maybe.length, wishes: s.wishes.length, title: s.brief.title, name: s.deck.name })`))
});

const pass = (line) => console.log(`PASS: ${line}`);
let failed = null;
const summary = {};

try {
  await cdp.send('Emulation.setDeviceMetricsOverride', SIZE);
  // A headless page is nobody's foreground window: without this it never has the keyboard.
  await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });

  // ── 1. The home screen is still the home screen ──
  where = 'home';
  await home({ storage: { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }) }, forget: NIGHT_KEYS });
  assert.equal(await count('[data-cm-open-hangout]'), 1, 'the home screen has one way into Brew Night');
  assert.equal(await count('[data-cm-brew]'), 0, 'the app boots to the home screen, not the room');
  await shot('home');
  pass('the app boots to the home screen: "Start match" is there, and one Brew Night button in the header.');

  // ── 2. The lobby: three guests ──
  where = 'lobby';
  await toLobby();
  await noPageScroll('the lobby');
  assert.equal(await count('[data-cm-brew-guest][aria-pressed="true"]'), 0, 'nobody is coming yet');
  assert.equal(await count('[data-cm-brew-start]:disabled'), 3, 'the three doors are shut until somebody is coming');
  await shot('lobby-empty');
  const roster = await attrs('[data-cm-brew-guest]', 'data-cm-brew-guest');
  const guests = WANTED.every(id => roster.includes(id)) ? WANTED : roster.slice(0, 3);
  for (const id of guests) await click(`[data-cm-brew-guest=${q(id)}]`, `${id}'s tile`);
  await sleep(500);
  assert.deepEqual(await attrs('[data-cm-brew-guest][aria-pressed="true"]', 'data-cm-brew-guest').then(ids => ids.sort()), [...guests].sort(), 'three guests are marked as coming');
  assert.equal(await count('[data-cm-brew-start]:not(:disabled)'), 3, 'the doors open once somebody is coming');
  const names = await cdp.evaluate(`return ${q(guests)}.map(id => document.querySelector('[data-cm-brew-guest="' + id + '"] .cm-brew-guest__name').textContent.trim());`);
  await shot('lobby-three-coming');
  pass(`the lobby: ${roster.length} on the roster, ${names.join(', ')} asked over, three doors open.`);

  // ── 3. A brief: dealt, one card dealt again, shaken on ──
  where = 'brief';
  await click('[data-cm-brew-start="brief"]', 'Deal us a brief');
  await waitFor('[data-cm-brew][data-cm-brew-view]', 10000, 'the room');
  await waitFor('[data-cm-brew-brief-part]', 5000, 'the brief on the table');
  assert.equal(await count('[data-cm-brew-seat]'), 3, 'three guests are on the couch');
  await shot('brief-dealing');
  const dealt = async (label) => {
    await cdp.until(`return document.querySelectorAll('[data-cm-brew-brief-part][data-face="up"]').length === 3 && !document.querySelector('[data-cm-brew-brief-accept]').disabled;`, 90000, label, { every: 200 });
    await sleep(1300);
    return attr('[data-cm-brew-brief-probe]', 'data-cm-brew-brief-probe');
  };
  let probe = await dealt('the brief to be dealt and checked');
  assert.deepEqual(await attrs('[data-cm-brew-brief-part]', 'data-cm-brew-brief-part'), ['boundary', 'theme', 'twist'], 'a brief is three cards, in order');
  assert.equal(await count('[data-cm-brew-stage]'), 0, 'the brief has the table to itself while it is being decided');
  await shot('brief-dealt');
  const twist = await attr('[data-cm-brew-brief-part="twist"]', 'data-part');
  await click('[data-cm-brew-brief-redeal="twist"]', 'Deal the twist again');
  await sleep(250);
  await shot('brief-twist-turning-back');
  probe = await dealt('the twist to be dealt again');
  const twistNow = await attr('[data-cm-brew-brief-part="twist"]', 'data-part');
  // A brief only three commanders fit would strand the rest of the night: once more, all three.
  for (let n = 0; n < 2 && probe === 'tight'; n += 1) {
    await click('[data-cm-brew-brief-redeal="all"]', 'Deal all three again');
    await sleep(250);
    probe = await dealt('a roomier brief');
  }
  assert.match(probe, /^(ok|tight|unknown)$/, 'the brief says whether it can be built');
  await settle();
  await shot('brief-ready');
  await click('[data-cm-brew-brief-accept]', 'Shake on it');
  await waitFor('[data-cm-brew-stage]', 10000, 'the table');
  await settle(700);
  const briefRules = await attrs('[data-cm-brew-rule]', 'data-cm-brew-rule');
  assert.ok(briefRules.length >= 1, 'the brief shaken on is in the header as chips');
  assert.equal(await count('[data-cm-brew-line]'), 3, 'each guest has said hello, at their face');
  assert.equal(await count('[data-cm-brew-couch] [aria-live="polite"]'), 1, 'one polite live region on the couch');
  assert.deepEqual(await attrs('[data-cm-brew-tab]', 'data-cm-brew-tab'), ['packs', 'spread', 'pool', 'search'], 'the table has its four ways in');
  assert.equal(await count('[data-cm-brew-door]'), 3, 'with no commander the table offers three doors');
  assert.equal(await attr('[data-cm-brew-bench]', 'data-shape'), 'spine', 'the deck is a spine while packs are the view');
  await noPageScroll('the room');
  await shot('room-first-sight');
  pass(`the brief: three cards dealt and checked (${probe}), the twist dealt again (${twist} → ${twistNow}), shaken on — ${briefRules.length} rule${briefRules.length === 1 ? '' : 's'} in the header (${briefRules.join(', ')}).`);

  // ── 4. A Legends pack: sealed, torn, turned by hand ──
  where = 'legends pack';
  const legends = await openPack('legends');
  await sleep(500);
  await shot('legends-sealed');
  await tear();
  await sleep(260);
  await shot('legends-tearing');
  await sleep(1500);
  assert.equal(await count('[data-cm-brew-pack] [data-cm-brew-slot]'), legends, 'every card of the pack is a back in the fan');
  await shot('legends-fanned');
  for (let n = 1; n <= legends; n += 1) {
    await click('[data-cm-brew-flip-next]', `the back of card ${n}`);
    await cdp.until(`return document.querySelectorAll('[data-cm-brew-pack] [data-cm-brew-slot][data-face="up"]').length === ${n};`, 5000, `card ${n} to turn`, { every: 80 });
    await sleep(n === legends ? 300 : 650);
    if (n === 2) await shot('legends-two-turned');
    if (n === legends) await shot('legends-last-card-landing');
  }
  await packDone(legends, 'the Legends pack');
  await shot('legends-done');
  pass(`a Legends pack: sealed (none of its ${legends} cards in the page), torn, turned one at a time, and summed up — "${await text('[data-cm-brew-pull]')}".`);

  // The hover zoom, over the middle column and under nothing.
  const tile = await cdp.evaluate(`const r = document.querySelector('[data-cm-brew-pack] .cm-brew-face__mat').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 };`);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: tile.x - 90, y: tile.y - 150 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: tile.x, y: tile.y });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: tile.x + 2, y: tile.y + 2 });
  await waitFor('[data-cm-brew-zoom]', 5000, 'the hover zoom');
  await sleep(700);
  assert.equal(await count('[data-cm-brew-zoom]'), 1, 'one hover zoom in the room');
  await shot('hover-zoom');
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 640, y: 30 });
  await waitGone('[data-cm-brew-zoom]', 5000, 'the hover zoom to close');

  // ── 5. A commander, crowned from the pack ──
  where = 'crown';
  assert.equal(await attr('[data-cm-brew-commander]', 'data-cm-brew-commander'), '', 'no commander yet');
  assert.ok(await count('[data-cm-brew-pack] [data-cm-brew-act="crown"]') >= 1, 'a legend in the pack can be crowned from its tile');
  await click('[data-cm-brew-pack] [data-cm-brew-act="crown"]', 'Lead with this');
  await cdp.until(`return !!document.querySelector('[data-cm-brew-commander]')?.getAttribute('data-cm-brew-commander');`, 10000, 'the commander to be crowned', { every: 120 });
  await settle(900);
  assert.equal(await benchCount(), 1, 'the commander is the first card of the hundred');
  assert.equal(await count('[data-cm-brew-door]'), 0, 'the three doors are gone once somebody leads');
  await shot('crowned');
  pass(`a commander crowned from the pack's own tile; the deck stands at ${await benchCount()}.`);

  // ── 6. Ask for ramp; take what is held up ──
  where = 'ask for ramp';
  await openBench();
  assert.equal(await attr('[data-cm-brew]', 'data-cm-brew-view'), 'build', 'the bench opens the build view');
  await noPageScroll('the build view');
  await click('[data-cm-brew-skeleton="ramp"]', 'the ramp row of the skeleton');
  await sleep(400);
  await shot('asked-for-ramp');
  await settle(900);
  let took = await takeHeld();
  if (!took.id) {
    // Nothing held up for ramp under this brief: ask for whatever is most missing instead.
    await click('[data-cm-brew-quick="missing"]', 'What’s missing?');
    await settle(900);
    took = await takeHeld();
  }
  assert.ok(took.id, `a guest held something up (${took.held}) and one card was taken`);
  await sleep(500);
  assert.equal(await benchCount(), 2, 'the card taken is in the deck');
  await shot('offer-taken');
  pass(`asked the table for ramp from the bench's skeleton; ${took.held} held up, one taken — the deck stands at 2.`);

  // ── 7. Any card: one from inside the brief, one that breaks it ──
  where = 'any card';
  await click('[data-cm-brew-tab="search"]', 'the Any card tab');
  await waitFor('[data-cm-brew-search-status="done"]', 60000, 'the search inside the brief');
  await sleep(1200);
  const within = await count('[data-cm-brew-results] [data-cm-brew-card]');
  assert.ok(within >= 1, 'the search inside the brief has results');
  assert.ok(await count('[data-cm-brew-results] [data-cm-brew-act="add"]') >= 1, 'a result can be added');
  await shot('any-card-within');
  await click('[data-cm-brew-results] [data-cm-brew-act="add"]', 'Add on a search result');
  await settle(500);
  assert.equal(await benchCount(), 3, 'the card added from the search is in the deck');
  await click('[data-cm-brew-search-chip="within"]', 'Within the brief');
  await cdp.until(`return document.querySelector('[data-cm-brew-search-chip="within"]').getAttribute('aria-pressed') === 'false' && document.querySelector('[data-cm-brew-search-status]').getAttribute('data-cm-brew-search-status') === 'done';`, 60000, 'the search outside the brief', { every: 200 });
  await sleep(1200);
  const breaking = await count('[data-cm-brew-results] [data-cm-brew-act="anyway"]');
  await shot('any-card-outside');
  let exceptions = 0;
  if (breaking > 0) {
    await click('[data-cm-brew-results] [data-cm-brew-act="anyway"]', 'Add anyway');
    await settle(500);
    assert.equal(await benchCount(), 4, 'the card added anyway is in the deck');
    exceptions = Number(await attr('[data-cm-brew-exceptions]', 'data-cm-brew-exceptions'));
    assert.equal(exceptions, 1, 'the exception is counted in the header');
    await shot('added-anyway');
  }
  pass(`Any card: ${within} results inside the brief, one added; outside it ${breaking} tiles offer "Add anyway"${breaking ? ', one taken and counted as an exception' : ' (nothing on that page breaks this brief)'}.`);

  // ── 8. A Brew pack: a few by hand, the rest at once ──
  where = 'brew pack';
  await click('[data-cm-brew-tab="packs"]', 'the Packs tab');
  await sleep(500);
  const brew = await openPack('brew');
  await sleep(400);
  await shot('brew-sealed');
  // By keyboard this time: the new pouch has the focus, and Enter tears it.
  assert.equal(await cdp.evaluate('return document.activeElement?.hasAttribute("data-cm-brew-tear") === true;'), true, 'a new pouch takes the keyboard');
  await strike('Enter');
  await waitFor('[data-cm-brew-pack]:not([data-cm-brew-pack-state="sealed"])', 5000, 'the pack torn with Enter');
  await sleep(1600);
  await shot('brew-fanned');
  // Space turns the next card: from the back that has the focus…
  assert.equal(await cdp.evaluate('return document.activeElement?.hasAttribute("data-cm-brew-flip-next") === true;'), true, 'the next back takes the keyboard');
  await strike(' ');
  await sleep(600);
  assert.equal(await turnedUp(), 1, 'Space on the next back turns one card, once');
  // …and from nowhere in particular…
  await cdp.evaluate('document.activeElement?.blur(); return true;');
  await strike(' ');
  await sleep(600);
  assert.equal(await turnedUp(), 2, 'Space with nothing focused turns the next card');
  // …but a space typed in a sentence is only a space.
  await cdp.evaluate('document.querySelector("[data-cm-brew-say]").focus(); return true;');
  await strike(' ');
  await sleep(400);
  assert.equal(await turnedUp(), 2, 'a space typed to the table turns nothing over');
  assert.equal(await cdp.evaluate('return document.querySelector("[data-cm-brew-say]").value;'), ' ', 'and lands in the box it was typed in');
  await type('[data-cm-brew-say]', '');
  await cdp.evaluate('document.activeElement?.blur(); return true;');
  await click('[data-cm-brew-flip-next]', 'the back of card 3');
  await sleep(600);
  assert.equal(await turnedUp(), 3, 'and a click turns the third');
  await shot('brew-three-turned');
  await click('[data-cm-brew-flip-all]', 'Turn the rest');
  await sleep(900);
  await shot('brew-turning-the-rest');
  await packDone(brew, 'the Brew pack');
  assert.match(await text('[data-cm-brew-night]'), /^Tonight: 2 packs/, 'the tally counts both packs');
  assert.equal(await count('[data-cm-brew-pack-chip]'), 2, 'both packs are chips under the table');
  await shot('brew-done');
  const heldNow = await count('[data-cm-brew-couch] [data-cm-brew-offer][data-cm-brew-offer-status="open"]');
  pass(`a Brew pack of ${brew}: torn with Enter, turned with Space (from the next back, and from nowhere — but not from the composer), the rest at once; ${heldNow} offers are held up on the couch.`);

  // ── 9. A rule, from "+ rule" ──
  where = 'rules';
  const rulesBefore = await attrs('[data-cm-brew-rule]', 'data-cm-brew-rule');
  await click('[data-cm-brew-rule-add]', '+ rule');
  await waitFor('.cm-brew-rulepop', 3000, 'the rules menu');
  await sleep(400);
  await shot('rule-menu');
  const preset = await cdp.evaluate(`const kinds = ${q(rulesBefore)};
    const free = [...document.querySelectorAll('[data-cm-brew-rule-preset][aria-pressed="false"]')].map(b => b.getAttribute('data-cm-brew-rule-preset'));
    return ['budget-100', 'budget-50', 'no-training-wheels'].find(id => free.includes(id)) || free[0] || null;`);
  assert.ok(preset, 'the menu has a ready-made rule that is not on yet');
  await click(`[data-cm-brew-rule-preset=${q(preset)}]`, `the ${preset} rule`);
  await sleep(500);
  assert.equal(await attr(`[data-cm-brew-rule-preset=${q(preset)}]`, 'aria-pressed'), 'true', 'the rule chosen is marked as on in the menu');
  await press('Escape');
  await waitGone('.cm-brew-rulepop', 3000, 'the rules menu to close');
  const rulesAfter = await attrs('[data-cm-brew-rule]', 'data-cm-brew-rule');
  assert.ok(rulesAfter.length >= rulesBefore.length && rulesAfter.some(kind => !rulesBefore.includes(kind) || rulesAfter.length === rulesBefore.length), 'the new rule is a chip in the header');
  await click(`[data-cm-brew-rule=${q(rulesAfter[0])}]`, 'a rule’s chip');
  await waitFor('.cm-brew-rulepop', 3000, 'the rule’s own popover');
  await sleep(350);
  await shot('rule-chip-open');
  await press('Escape');
  await waitGone('.cm-brew-rulepop', 3000, 'the rule’s popover to close');
  assert.equal(await cdp.evaluate('return document.querySelector(".cm-brew-top").getBoundingClientRect().height;'), 52, 'the header is still one 52-pixel line');
  pass(`a rule set from "+ rule" (${preset}): the header now carries ${rulesAfter.length} (${rulesAfter.join(', ')}), and is still one line.`);

  // ── 10. Say something; a guest answers ──
  where = 'talk';
  const linesBefore = await room('s.transcript.length');
  await type('[data-cm-brew-say]', `@${names[1]} what would you play first?`);
  await sleep(350);
  assert.equal(await count('.cm-brew-seat__to'), 1, 'the guest named with @ is marked as listening while it is typed');
  await shot('typing-to-one-guest');
  await click('[data-cm-brew-send]', 'Send');
  await sleep(300);
  assert.equal(await cdp.evaluate('return document.querySelector("[data-cm-brew-say]").value;'), '', 'the box is cleared the moment the line is sent');
  await shot('line-sent');
  await settle(900);
  const talk = await room(`(() => { const t = s.transcript; const mine = t.map(l => l.from).lastIndexOf('player');
    return { lines: t.length, mine, to: t[mine]?.to, answered: t.slice(mine + 1).some(l => s.guests.includes(l.from) && l.kind === 'say') }; })()`);
  assert.ok(talk.lines > linesBefore && talk.mine >= linesBefore, 'the line is in the transcript');
  assert.equal(talk.to, guests[1], 'it was addressed to the guest named');
  assert.ok(talk.answered, 'a guest answered it');
  assert.ok(await count('[data-cm-brew-line][data-fresh="true"]') >= 1, 'the answer is the live bubble on the couch');
  assert.ok((await text('.cm-brew-composer__said')).includes('what would you play first?'), 'the player’s own line stays in view over the box');
  await shot('a-guest-answered');
  await click('[data-cm-brew-log]', 'Log');
  await waitFor('[data-cm-brew-log-panel]', 3000, 'the log drawer');
  await sleep(450);
  assert.equal(await count('[data-cm-brew-log-panel] .cm-brew-log__line'), talk.lines, 'the log holds every line of the night');
  await shot('log-open');
  await click('[data-cm-brew-log]', 'Log');
  await waitGone('[data-cm-brew-log-panel]', 3000, 'the log drawer to close');
  pass(`said something to ${names[1]} with @: marked as listening while typed, a guest answered, and the log holds all ${talk.lines} lines.`);

  // ── 11. Reload, and pick the room up from the lobby ──
  where = 'reload';
  await sleep(1500);   // the room saves itself a moment after it last changed
  const before = await standing();
  const midNight = await room('JSON.parse(JSON.stringify(s))');
  await home();
  assert.equal(await count('[data-cm-brew]'), 0, 'a reload lands on the home screen');
  await toLobby();
  await waitFor('[data-cm-brew-resume]', 10000, 'the saved night in the lobby');
  assert.equal(await count('[data-cm-brew-resume]'), 1, 'one saved night');
  assert.deepEqual(await attrs('[data-cm-brew-guest][aria-pressed="true"]', 'data-cm-brew-guest').then(ids => ids.sort()), [...guests].sort(), 'the last couch is remembered');
  assert.ok((await text('.cm-brew-saved__count')).startsWith(`${before.count} of 100`), 'the saved night says how far the deck had got');
  await shot('lobby-with-a-saved-night');
  await click('[data-cm-brew-resume]', 'Resume');
  await waitFor('[data-cm-brew-stage]', 10000, 'the room, resumed');
  await settle(1200);
  const after = await standing();
  assert.deepEqual(after, before, 'the room is exactly as it was left: deck, commander, rules, exceptions, packs, talk, offers');
  await shot('resumed');
  pass(`reloaded mid-night and resumed from the lobby: ${after.count} cards, ${after.rules.length} rules, ${after.packs.length} packs, ${after.lines} lines and ${after.offers} held offers, all as they were — and nobody said hello twice.`);

  // ── 12. To a legal hundred ──
  where = 'finishing the deck';
  await openBench();
  await shot('bench-mid-build');
  const busy = (sel) => cdp.until(`return document.querySelector(${q(sel)})?.getAttribute('aria-busy') !== 'true';`, 240000, `${sel} to finish`, { every: 250 });
  const fill = async () => {
    await click('[data-cm-brew-finish-for-me]', 'Finish it for me');
    await sleep(200);
    await busy('[data-cm-brew-finish-for-me]');
    await settle(400);
    await click('[data-cm-brew-fill-basics]', 'Fill basics');
    await sleep(200);
    await busy('[data-cm-brew-fill-basics]');
    await settle(600);
    return benchCount();
  };
  let size = await fill();
  await shot('bench-filled');
  if (size < 100) {
    // The table could not fill every seat inside this brief: the rest by hand, from Any card.
    await click('[data-cm-brew-tab="search"]', 'the Any card tab');
    if (await attr('[data-cm-brew-search-chip="within"]', 'aria-pressed') === 'false') await click('[data-cm-brew-search-chip="within"]', 'Within the brief');
    await cdp.until(`return document.querySelector('[data-cm-brew-search-chip="within"]').getAttribute('aria-pressed') === 'true' && document.querySelector('[data-cm-brew-search-status]').getAttribute('data-cm-brew-search-status') === 'done';`, 60000, 'the search inside the brief', { every: 200 });
    for (let n = size; n < 100 && await count('[data-cm-brew-results] [data-cm-brew-act="add"]') > 0; n += 1) {
      await click('[data-cm-brew-results] [data-cm-brew-act="add"]', 'Add on a search result');
      await settle(120);
    }
    size = await benchCount();
  }
  assert.equal(size, 100, 'the deck is a hundred cards');
  let lit = await lights();
  assert.deepEqual(Object.keys(lit).sort(), ['identity', 'legality', 'singleton', 'size'], 'four lights');
  assert.ok(Object.values(lit).every(state => state === 'ok' || state === 'unverified') && lit.size === 'ok' && lit.singleton === 'ok', `no light is bad: ${JSON.stringify(lit)}`);
  // One step back, and forward again.
  await click('[data-cm-brew-undo]', 'Undo');
  await settle(300);
  const undone = await benchCount();
  assert.ok(undone < 100, 'Undo takes the last step back (the basics, handed out as one)');
  assert.equal((await lights()).size, 'bad', 'and the size light says so');
  size = await fill();
  assert.equal(size, 100, 'and the room fills the seat again');
  lit = await lights();
  assert.ok(Object.values(lit).every(state => state === 'ok' || state === 'unverified') && lit.size === 'ok', `the lights are back: ${JSON.stringify(lit)}`);
  await noPageScroll('the full bench');
  await shot('a-legal-hundred');
  const listed = await cdp.evaluate(`return [...document.querySelectorAll('.cm-brew-bench__qty')].reduce((n, el) => n + Number(el.textContent), 0);`);
  assert.equal(listed, 99, 'the list under the commander is the ninety-nine');
  pass(`"Finish it for me" and "Fill basics" (and one Undo, back to ${undone} and made good): a hundred cards, lights ${JSON.stringify(lit)}.`);

  // ── 13. The finish: verdicts, a name, Save ──
  where = 'finish dialog';
  await click('[data-cm-brew-finish]', 'Finish…');
  await waitFor('[data-cm-brew-finish-dialog][open]', 5000, 'the finish dialog');
  await sleep(500);
  await shot('finish-verdicts-arriving');
  await settle(900);
  assert.equal(await count('[data-cm-brew-verdict]'), 3, 'a verdict’s place for each guest');
  const verdicts = await count('[data-cm-brew-verdict][data-said="true"]');
  assert.ok(verdicts >= 1, 'the table has said what it makes of the deck');
  const offered = await count('[data-cm-brew-name]');
  assert.ok(offered >= 1, 'a name is on offer');
  assert.equal(await attr('[data-cm-brew-save]', 'disabled'), null, 'a legal deck can be saved');
  await shot('finish-verdicts');
  const chosen = await cdp.evaluate(`return document.querySelector('[data-cm-brew-name]').textContent.trim();`);
  await click('[data-cm-brew-name]', 'a name on offer');
  await cdp.until(`return document.querySelector('#cm-brew-finish-title')?.textContent.trim() === ${q(chosen)};`, 5000, 'the deck to take the name', { every: 120 });
  await click('[data-cm-brew-save]', 'Save to Deck Box');
  await cdp.until(`return /Saved/.test(document.querySelector('.cm-brew-finish__status')?.textContent || '');`, 30000, 'the deck to be saved', { every: 200 });
  await sleep(600);
  assert.notEqual(await attr('[data-cm-brew-save]', 'disabled'), null, 'a deck already saved is not saved twice');
  await shot('finish-named-and-saved');
  pass(`the finish dialog: ${verdicts} of 3 verdicts in, ${offered} name${offered === 1 ? '' : 's'} on offer, one taken, the deck saved.`);

  // ── 13b. Taking the list elsewhere (0.99.1) ──
  // The clipboard is caught on its way out, so what was copied can be read back.
  where = 'exporting the list';
  await cdp.evaluate(`window.__copied = [];
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (text) => { window.__copied.push(text); return Promise.resolve(); } } });
    return true;`);
  assert.equal(await attr('[data-cm-brew-export-format="moxfield"]', 'aria-pressed'), 'true', 'the deck-site list is the one on offer first');
  await click('[data-cm-brew-export-copy]', 'Copy the list');
  await cdp.until(`return window.__copied.length === 1;`, 5000, 'the deck-site list to be copied', { every: 100 });
  const forSite = await cdp.evaluate(`return window.__copied[0];`);
  const siteLines = forSite.split('\n');
  assert.equal(siteLines[0], 'Commander', 'the deck-site list opens with the command zone');
  assert.ok(siteLines.includes('Deck'), 'the deck-site list heads the rest Deck');
  assert.ok(!forSite.includes('*CMDR*'), 'the header names the commander, so no line is tagged');
  const siteCards = siteLines.map(line => /^(\d+) \S/.exec(line)).filter(Boolean).reduce((n, m) => n + Number(m[1]), 0);
  assert.equal(siteCards, 100, 'the deck-site list holds the hundred');
  await cdp.until(`return /Copied/.test(document.querySelector('[data-cm-brew-export] [role="status"]')?.textContent || '');`, 3000, 'the copy to be confirmed', { every: 100 });
  await click('[data-cm-brew-export-format="shopping"]', 'the shop list');
  await waitFor('[data-cm-brew-export-basics]', 3000, 'the basic-lands switch');
  await click('[data-cm-brew-export-copy]', 'Copy the list');
  await cdp.until(`return window.__copied.length === 2;`, 5000, 'the shop list to be copied', { every: 100 });
  const forShop = await cdp.evaluate(`return window.__copied[1];`);
  for (const line of forShop.split('\n')) assert.match(line, /^\d+ [^*[\]()]+$/, `a shop line is a quantity and a name: ${line}`);
  for (const basic of ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest']) assert.ok(!forShop.split('\n').some(line => line.endsWith(` ${basic}`)), `the shop list leaves out ${basic}`);
  await shot('finish-export-shopping');
  pass(`the list taken elsewhere: ${siteLines.length} lines for a deck site (Commander / Deck, 100 cards), ${forShop.split('\n').length} for a shop (no basics, no tags).`);

  // ── 14. Play it now ──
  where = 'play it now';
  await click('[data-cm-brew-play]', 'Play it now — against us');
  await cdp.until(`return !document.querySelector('[data-cm-brew]') && !![...document.querySelectorAll('button')].find(b => /Start match/.test(b.textContent));`, 120000, 'the home screen after Play it now', { every: 250 });
  await sleep(2500);
  const table = await cdp.evaluate(`const get = (key) => localStorage.getItem(key);
    const cards = (get('last_player_deck_v2') || '').split('\\n').map(line => /^(\\d+)x?\\s+\\S/.exec(line.trim())).filter(Boolean).reduce((n, m) => n + Number(m[1]), 0);
    return { size: get('pod_size'), opponents: [get('last_opponent_id'), get('last_seat3_persona'), get('last_seat4_persona')], name: get('last_player_deck_name_v2'), cards, seatAi: get('player_seat_ai'),
      seats: document.querySelectorAll('[data-cm-seat-card]').length,
      chairs: [...document.querySelectorAll('[data-cm-persona-strip]')].map(el => el.textContent),
      yours: document.querySelector('[data-cm-seat-card="player"]')?.textContent || '' };`);
  assert.equal(table.size, '4', 'a table of four is remembered');
  assert.deepEqual(table.opponents, guests, 'the three guests are remembered as the opponents, in couch order');
  assert.equal(table.name, chosen, 'the deck is remembered under the name it took');
  assert.equal(table.cards, 100, 'the remembered list is a hundred cards');
  assert.equal(table.seats, 4, 'the home screen seats four');
  names.forEach((name, i) => assert.ok(table.chairs[i]?.includes(name), `${name} is in opponent chair ${i + 1}`));
  assert.ok(table.yours.includes(chosen), 'the built deck is in the player’s seat');
  await cdp.until(`const s = [...document.querySelectorAll('button')].find(b => /Start match/.test(b.textContent)); return s && !s.disabled;`, 120000, 'the remembered decks to resolve');
  await shot('home-after-play-it-now');
  pass(`"Play it now" lands on the home screen: a table of four, ${names.join(', ')} in the other chairs, "${chosen}" (100 cards) in the player's seat, Start match ready.`);
  summary.night = { guests, rules: rulesAfter, packs: after.packs.length, exceptions, deck: chosen };

  // ── 15. The same three states in the other two themes ──
  for (const theme of ['midnight', 'high-contrast']) {
    where = `theme ${theme}`;
    await home({ storage: { [PREFERENCES_KEY]: JSON.stringify({ theme }) } });
    assert.equal(await cdp.evaluate('return document.documentElement.dataset.theme;'), theme, `the app is in ${theme}`);
    await toLobby();
    await waitFor('[data-cm-brew-resume]', 10000, 'the saved night in the lobby');
    await shot(`${theme}-1-lobby`, { numbered: false });
    // Mid-night: the room as it stood before the reload, through the development door.
    // It is only being looked at: its saves go nowhere, so the finished night stays the one on the shelf.
    await cdp.evaluate(`window.__chuckleHangoutBoot({ room: ${JSON.stringify(midNight)}, deps: { saveRoom: async () => ({ ok: true }) } }); return true;`);
    await cdp.until('return !!window.__chuckleHangout?.state;', 20000, 'the mid-night room');
    await waitFor('[data-cm-brew-stage]', 10000, 'the table');
    await sleep(1800);
    assert.equal(await benchCount(), before.count, 'the mid-night room is the one that was left');
    await noPageScroll(`${theme}, mid-night`);
    await shot(`${theme}-2-mid-night-packs`, { numbered: false });
    await openBench();
    await click('[data-cm-brew-tab="spread"]', 'the On the table tab');
    await sleep(1500);
    await shot(`${theme}-3-mid-night-build`, { numbered: false });
    await click('[data-cm-brew-rule-add]', '+ rule');
    await waitFor('.cm-brew-rulepop', 3000, 'the rules menu');
    await sleep(350);
    await shot(`${theme}-4-rule-menu`, { numbered: false });
    await press('Escape');
    // The finished deck: the night as it was saved, resumed from the lobby.
    await home();
    await toLobby();
    await click('[data-cm-brew-resume]', 'Resume');
    await waitFor('[data-cm-brew-stage]', 10000, 'the finished room');
    await settle(1500);
    assert.equal(await benchCount(), 100, 'the saved night is the finished deck');
    await noPageScroll(`${theme}, finished`);
    await shot(`${theme}-5-finished-deck`, { numbered: false });
    await click('[data-cm-brew-finish]', 'Finish…');
    await waitFor('[data-cm-brew-finish-dialog][open]', 5000, 'the finish dialog');
    await settle(1200);
    await shot(`${theme}-6-finish-dialog`, { numbered: false });
    pass(`${theme}: the lobby, mid-night (packs and build views, the rules menu), the finished deck and the finish dialog drawn and saved.`);
  }

  // ── 16. The same room in a short window and a wide one ──
  where = 'window sizes';
  await home({ storage: { [PREFERENCES_KEY]: JSON.stringify({ theme: 'obsidian' }) } });
  await toLobby();
  await cdp.evaluate(`window.__chuckleHangoutBoot({ room: ${JSON.stringify(midNight)}, deps: { saveRoom: async () => ({ ok: true }) } }); return true;`);
  await cdp.until('return !!window.__chuckleHangout?.state;', 20000, 'the mid-night room');
  await waitFor('[data-cm-brew-stage]', 10000, 'the table');
  for (const [name, width, height] of [['short-1280x720', 1280, 720], ['wide-1920x1080', 1920, 1080]]) {
    await cdp.send('Emulation.setDeviceMetricsOverride', { ...SIZE, width, height });
    await sleep(1500);
    await noPageScroll(`${width}×${height}, packs view`);
    assert.equal(await cdp.evaluate('return document.querySelector(".cm-brew-top").getBoundingClientRect().height;'), 52, 'the header is one line');
    await shot(`${name}-1-packs`, { numbered: false });
    await openBench();
    await click('[data-cm-brew-tab="spread"]', 'the On the table tab');
    await sleep(1500);
    await noPageScroll(`${width}×${height}, build view`);
    const columns = await cdp.evaluate(`return ['.cm-brew-room__couch', '.cm-brew-room__table', '.cm-brew-room__bench'].map(sel => Math.round(document.querySelector(sel).getBoundingClientRect().width));`);
    assert.deepEqual([columns[0], columns[2]], [332, 348], 'the couch and the open bench keep their widths; the table takes the rest');
    await shot(`${name}-2-build`, { numbered: false });
    await click('[data-cm-brew-tab="packs"]', 'the Packs tab');
    await sleep(500);
  }
  await cdp.send('Emulation.setDeviceMetricsOverride', SIZE);
  pass('the mid-night room at 1280×720 and 1920×1080: no page scroll, a one-line header, the couch 332 and the bench 348 wide in both.');

  // ── 17. The third door: bring a list ──
  where = 'bring a list';
  await home();
  await toLobby();
  await click('[data-cm-brew-start="list"]', 'Bring a list');
  await waitFor('dialog[open] [data-cm-brew-list-text]', 5000, 'the list dialog');
  assert.notEqual(await attr('[data-cm-brew-list-bring]', 'disabled'), null, 'an empty list cannot be brought in');
  await type('[data-cm-brew-list-text]', LIST);
  await sleep(400);
  await shot('list-1-dialog', { numbered: false });
  await click('[data-cm-brew-list-bring]', 'Bring it in');
  await waitFor('[data-cm-brew-stage]', 10000, 'the room');
  await cdp.until(`return (window.__chuckleHangout?.state.deck.entries.length || 0) > 0;`, 60000, 'the list to be seated', { every: 200 });
  await settle(1500);
  const brought = await room('({ view: s.view, leader: !!s.deck.commanderId, cards: s.deck.entries.reduce((n, e) => n + e.qty, 0), maybe: s.maybe.length, notices: s.transcript.filter(l => l.from === "notice").length })');
  assert.deepEqual(brought, { view: 'build', leader: true, cards: 8, maybe: 1, notices: brought.notices }, 'the list is seated: its commander, eight cards under it, the one outside its colours in Maybe');
  assert.ok(brought.notices >= 1, 'the name nobody could find is said in a notice');
  assert.equal(await benchCount(), 9, 'the bench counts the nine');
  assert.equal(await attr('[data-cm-brew-bench]', 'data-shape'), 'bench', 'a list opens in the build view');
  assert.ok(await count('[data-cm-brew-notice]') >= 1, 'the notice is on the couch');
  assert.ok((await text('.cm-brew-bench__maybes')).length > 0, 'the Maybe board says why');
  await noPageScroll('a brought list');
  await shot('list-2-seated', { numbered: false });
  // A rule the deck already breaks, set from the header: the card goes to the
  // Maybe board at once — and, the board being two columns away, the screen says so.
  await sleep(4500);   // the arrival's own toast has had its say
  await click('[data-cm-brew-rule-add]', '+ rule');
  await waitFor('[data-cm-brew-rule-preset="no-training-wheels"]', 3000, 'the rules menu');
  await click('[data-cm-brew-rule-preset="no-training-wheels"]', 'No training wheels');
  await waitFor('[data-cm-toast-tag="brew-swept"]', 3000, 'the screen to say where the card went');
  assert.match(await text('[data-cm-toast-tag="brew-swept"]'), /^1 card no longer fits the brief\. It is waiting in Maybe/, 'the sweep is said, with the count');
  await press('Escape');
  await waitGone('.cm-brew-rulepop', 3000, 'the rules menu to close');
  assert.equal(await benchCount(), 8, 'the banned card has left the deck');
  assert.equal(await room('s.maybe.length'), 2, 'and is on the Maybe board');
  assert.equal(await count('[data-cm-brew-rule="banned"]'), 1, 'under the rule that put it there');
  await shot('list-3-a-rule-sweeps-the-deck', { numbered: false });
  // A Shelf pack beside it: packs are for fun whatever door the night came in by.
  await click('[data-cm-brew-tab="packs"]', 'the Packs tab');
  await sleep(500);
  const shelf = await openPack('shelf');
  await tear();
  await sleep(1500);
  await click('[data-cm-brew-flip-all]', 'Turn the rest');
  await packDone(shelf, 'the Shelf pack');
  await shot('list-4-shelf-pack', { numbered: false });
  // The list of sets, looked at and put away.
  await click('[data-cm-brew-pack-open="set"]', 'A set…');
  await waitFor('[data-cm-brew-sets] [data-cm-brew-set]', 60000, 'the list of sets');
  const sets = await count('[data-cm-brew-set]');
  assert.ok(sets > 50, 'the sets a pack can be opened from are listed');
  await type('[data-cm-brew-set-find]', 'horizons');
  await sleep(400);
  const narrowed = await count('[data-cm-brew-set]');
  assert.ok(narrowed >= 1 && narrowed < sets, 'the list narrows as a name is typed');
  await shot('list-5-set-list', { numbered: false });
  await click('[data-cm-brew-pack-open="set"]', 'A set…');
  await waitGone('[data-cm-brew-sets]', 3000, 'the list of sets to close');
  // "No top 1,000", and then the player's own search inside the brief: it
  // comes back most played first, so its first page would be nothing but
  // cards the brief has just ruled out — it must start past them instead.
  await click('[data-cm-brew-rule-add]', '+ rule');
  await waitFor('[data-cm-brew-rule-preset="no-top-1000"]', 3000, 'the rules menu');
  await click('[data-cm-brew-rule-preset="no-top-1000"]', 'No top 1,000');
  await sleep(400);
  await press('Escape');
  await waitGone('.cm-brew-rulepop', 3000, 'the rules menu to close');
  assert.equal(await count('[data-cm-brew-rule="deepCuts"]'), 1, 'the rule is a chip in the header');
  await click('[data-cm-brew-tab="search"]', 'the Any card tab');
  await cdp.until(`return document.querySelector('[data-cm-brew-search-status]')?.getAttribute('data-cm-brew-search-status') === 'done' && !!document.querySelector('[data-cm-brew-results]');`, 90000, 'the search inside the new brief', { every: 200 });
  await sleep(1200);
  const skipped = Number(await attr('[data-cm-brew-search-skipped]', 'data-cm-brew-search-skipped'));
  const addable = await count('[data-cm-brew-results] [data-cm-brew-act="add"]');
  const tiles = await count('[data-cm-brew-results] [data-cm-brew-card]');
  assert.ok(skipped >= 1, 'the search starts past the pages the brief rules out, and says so');
  assert.ok(addable > tiles / 2, `most of what it shows can simply be added (${addable} of ${tiles})`);
  await shot('list-6-search-past-the-top-1000', { numbered: false });
  const left = await benchCount();
  // Back to the lobby by the header; the night is there, and can be deleted.
  await click('[data-cm-brew-to-lobby]', 'Lobby');
  await waitFor('[data-cm-brew-lobby]', 10000, 'the lobby');
  await waitFor('[data-cm-brew-resume]', 10000, 'the night just left, in the lobby');
  await sleep(1200);   // the roster arrives one tile after another
  assert.ok((await text('.cm-brew-saved__count')).startsWith(`${left} of 100`), 'the night just left is listed as it was left');
  await click('[data-cm-brew-forget]', 'Delete this saved night');
  await waitFor('[data-cm-brew-forget-yes]', 3000, 'the question');
  await shot('list-7-delete-asks-first', { numbered: false });
  await click('[data-cm-brew-forget-yes]', 'Delete');
  await waitGone('[data-cm-brew-resume]', 5000, 'the saved night to go');
  assert.equal(await cdp.evaluate(`const kept = localStorage.getItem('chucklemagic_hangout_v1'); return !kept || (JSON.parse(kept).rooms || []).length === 0;`), true, 'nothing of it is left in storage');
  pass(`"Bring a list": a commander and 8 cards seated, 1 waiting in Maybe with its reason, the missing name in a notice; a rule set over it swept one card to Maybe and the screen said so; a Shelf pack of ${shelf} opened beside it; ${sets} sets listed (${narrowed} for "horizons"); under "No top 1,000" the search inside the brief skipped ${skipped} page${skipped === 1 ? '' : 's'} and showed ${addable} of ${tiles} cards that can simply be added; the night left for the lobby and deleted from it.`);

  // ── 18. Reduced motion: a pack opens to finished cards ──
  where = 'reduced motion';
  await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await home({ storage: { [PREFERENCES_KEY]: JSON.stringify({ theme: 'obsidian' }) } });
  assert.equal(await cdp.evaluate(`return matchMedia('(prefers-reduced-motion: reduce)').matches;`), true, 'reduced motion is asked for');
  await toLobby();
  await click('[data-cm-brew-start="free"]', 'I already have an idea');
  await waitFor('[data-cm-brew-stage]', 10000, 'the table');
  await settle(600);
  assert.equal(await count('[data-cm-brew-rule]'), 0, 'a room with no brief has no rules');
  await shot('reduced-1-free-room', { numbered: false });
  const still = await openPack('legends');
  await sleep(400);
  await tear();
  await cdp.until(`return document.querySelector('[data-cm-brew-pack]')?.getAttribute('data-cm-brew-pack-state') === 'done';`, 3000, 'the whole pack face up at the tear', { every: 60 });
  await sleep(250);
  const moving = await cdp.evaluate(`return document.getAnimations().filter(a => a.playState === 'running' && Number(a.effect?.getComputedTiming().duration) > 1)
    .map(a => a.animationName || a.transitionProperty || 'animation');`);
  assert.deepEqual(moving, [], 'nothing on the page is still moving');
  assert.equal(await count('[data-cm-brew-pack] [data-cm-brew-slot][data-face="up"]'), still, 'every card is face up');
  assert.equal(await count('[data-cm-brew-flip-next]'), 0, 'and there is nothing left to turn');
  await settle(500);
  await shot('reduced-2-pack-torn', { numbered: false });
  await cdp.send('Emulation.setEmulatedMedia', { features: [] });
  pass(`reduced motion: the pouch is torn and all ${still} cards are face up at once, with no animation running.`);
} catch (err) {
  failed = err;
  try { await shot('FAILED'); } catch { /* the page is gone */ }
}

// ─── What the console said ──────────────────────────────────────────────────
const errors = heard.filter(one => one.level === 'error');
const warnings = heard.filter(one => one.level === 'warning');
const react = heard.filter(one => REACT_WARNING.test(one.text));
const brief = (one) => `  [${one.where}] ${one.text.replace(/\s+/g, ' ').slice(0, 400)}`;
if (errors.length) console.log(`console errors (${errors.length}):\n${errors.map(brief).join('\n')}`);
if (warnings.length) console.log(`console warnings (${warnings.length}):\n${warnings.map(brief).join('\n')}`);
ears.close();
cdp.close();

if (failed) {
  console.error(`FAIL [${where}]: ${failed.message}`);
  process.exit(1);
}
assert.equal(errors.length, 0, 'the console is free of errors');
assert.equal(react.length, 0, 'the console is free of React warnings');
console.log(`PASS: the console — 0 errors, 0 React warnings, ${warnings.length} other warning${warnings.length === 1 ? '' : 's'}, across the whole run${empty ? ` (${empty} search${empty === 1 ? '' : 'es'} Scryfall answered with "no cards", which the browser logs as a 404)` : ''}.`);
console.log(`DONE: a whole Brew Night with ${summary.night.guests.join(', ')} — ${summary.night.rules.length} rules, ${summary.night.packs} packs, ${summary.night.exceptions} exception, "${summary.night.deck}" saved and seated; ${taken.length} screenshots in ${OUT}/.`);
