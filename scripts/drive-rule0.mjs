// scripts/drive-rule0.mjs — a Rule 0 night (0.97.0) through the REAL app:
// every step is a click or a keystroke on the page, in Practice Mode, against
// the real Scryfall.
//
// The night this was written for, in the order its player met it: they wanted
// to build a deck led by Tasha, Unholy Archmage — a card that only exists in
// Arena, is not legal in Commander, and is a planeswalker with no commander
// line — and the room would not even find her.
//
//   a room with no brief → "Any card" is asked for Tasha by name and finds
//   nothing it can show, and says there is a way: "Switch on Rule 0" → the
//   switch goes on from that button, the same search is asked again of every
//   card in the game, and Tasha is there, marked as a Rule 0 card, with Lead
//   on her tile → she is crowned: the bench's legality light reads "by Rule
//   0" and the brief's tag counts her → "Outside the format" deals only
//   cards the format keeps out, in her colours, and one is added → "Finish
//   it for me" and "Fill basics" to a hundred → the finish dialog says what
//   the deck is — legal once the table agrees to these cards — and hands
//   over the ask → Save, "Play it now": the home screen seats TASHA (not the
//   first legend in the ninety-nine), the list names her with *CMDR*, and
//   the match starts with her in the command zone.
//
// And the other way in, and the way back out: a list that names its commander
// is brought into a room opened with Rule 0 on, and she leads it; Rule 0 is
// switched off from its tag, she and every card the format keeps out step
// down to the Maybe board and the screen says so; one Undo brings the deck
// and the switch back together.
//
// What is asserted is STRUCTURE and the one name the night is about. The
// page's console is listened to for the whole run: an error, or a React
// warning, fails the drive.
//
// Screenshots go to output/rule0/ (DRIVE_OUT), 1280×800.
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { APP_URL, CDP_PORT, connect, sleep } from './lib/cdp.mjs';

const OUT = process.env.DRIVE_OUT || 'output/rule0';
const TASHA = 'Tasha, Unholy Archmage';
const SIZE = { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false };
const NIGHT_KEYS = ['chucklemagic_hangout_v1', 'hangout_last_guests', 'chucklemagic_preferences_v1', 'last_player_deck_v2', 'last_player_deck_name_v2', 'last_player_background_v2'];
// A list that says who leads it, with a banned card and a legend that the
// importer would otherwise have crowned in her place.
const LIST = [`1 ${TASHA} *CMDR*`, '1 Black Lotus', '1 Sol Ring', '1 Syr Konrad, the Grim', '1 Counterspell', '4 Island', '4 Swamp'].join('\n');

await mkdir(OUT, { recursive: true });
const cdp = await connect();
const q = (value) => JSON.stringify(value);

// ─── The console, for the whole run ─────────────────────────────────────────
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
      // logs every 404 it is handed. The app reads it as an empty list.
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
const type = (sel, value) => cdp.evaluate(`const el = document.querySelector(${q(sel)}); if (!el) throw Error('nothing to type in: ' + ${q(sel)});
  const kind = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement : HTMLInputElement;
  Object.getOwnPropertyDescriptor(kind.prototype, 'value').set.call(el, ${q(value)});
  el.dispatchEvent(new Event('input', { bubbles: true })); return el.value;`);
// The room, read from the development mirror — for waiting and for comparing, never for doing.
const room = (expr) => cdp.evaluate(`const s = window.__chuckleHangout?.state; if (!s) return null; return ${expr};`);
const settle = async (ms = 350) => {
  await cdp.evaluate('await window.__chuckleHangout?.do.idle(); return true;', { timeout: 240000 });
  await sleep(ms);
};
const benchCount = async () => Number(await attr('[data-cm-brew-bench]', 'data-cm-brew-count'));
const lights = () => cdp.evaluate(`return Object.fromEntries([...document.querySelectorAll('[data-cm-brew-light]')].map(el => [el.getAttribute('data-cm-brew-light'), el.getAttribute('data-state')]));`);
const searched = (label) => cdp.until(`return document.querySelector('[data-cm-brew-search-status]')?.getAttribute('data-cm-brew-search-status') === 'done';`, 90000, label, { every: 200 });
const results = () => attrs('[data-cm-brew-results] [data-cm-brew-card]', 'data-cm-brew-card');
const tileOf = (name) => `[data-cm-brew-results] [data-cm-brew-card=${q(name)}]`;
const commanderNow = () => room('s.deck.commanderId ? s.cards[s.deck.commanderId].name : null');
const openBench = async () => {
  if (await attr('[data-cm-brew-bench]', 'data-shape') === 'spine') await click('[data-cm-brew-bench-open]', 'the spine’s Deck button');
  await waitFor('[data-cm-brew-bench][data-shape="bench"]', 5000, 'the open bench');
  await sleep(600);
};

let shots = 0;
const taken = [];
const shot = async (name) => {
  const file = `${String(++shots).padStart(2, '0')}-${name}.png`;
  const r = await cdp.send('Page.captureScreenshot', { format: 'png' });
  await writeFile(`${OUT}/${file}`, Buffer.from(r.result.data, 'base64'));
  taken.push(file);
};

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
const askOver = async () => {
  const roster = await attrs('[data-cm-brew-guest]', 'data-cm-brew-guest');
  const guest = roster.includes('liliana') ? 'liliana' : roster[0];
  if (await attr(`[data-cm-brew-guest=${q(guest)}]`, 'aria-pressed') !== 'true') await click(`[data-cm-brew-guest=${q(guest)}]`, `${guest}'s tile`);
  await sleep(400);
  return guest;
};

const pass = (line) => console.log(`PASS: ${line}`);
let failed = null;

try {
  await cdp.send('Emulation.setDeviceMetricsOverride', SIZE);
  await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });

  // ── 1. A room with no brief, and Rule 0 off ──
  where = 'the room';
  await home({ storage: { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }) }, forget: NIGHT_KEYS });
  await toLobby();
  const guest = await askOver();
  await click('[data-cm-brew-start="free"]', 'I already have an idea');
  await waitFor('[data-cm-brew-stage]', 10000, 'the table');
  await settle(700);
  assert.equal(await room('s.brief.rule0'), false, 'a new room does not play Rule 0');
  assert.equal(await count('[data-cm-brew-rule0]'), 0, 'and has no Rule 0 tag');

  // ── 2. Tasha cannot be found — and the room says there is a way ──
  where = 'the search, Rule 0 off';
  await click('[data-cm-brew-tab="search"]', 'the Any card tab');
  await waitFor('[data-cm-brew-search]', 5000, 'the Any-card box');
  if (await attr('[data-cm-brew-search-chip="within"]', 'aria-pressed') === 'true') await click('[data-cm-brew-search-chip="within"]', 'Within the brief');
  await type('[data-cm-brew-search]', TASHA);
  await click('[data-cm-brew-search-go]', 'Search');
  await sleep(300);
  await searched('the search for Tasha on the legal list');
  assert.ok(!(await results()).includes(TASHA), 'Commander’s list does not hold her');
  assert.equal(await count('[data-cm-brew-search-chip="outside"]'), 0, 'there is no "Outside the format" chip while Rule 0 is off');
  await waitFor('[data-cm-brew-rule0-offer]', 5000, 'the offer to switch on Rule 0');
  await shot('not-found-and-the-way-in');
  pass(`with Rule 0 off, "${TASHA}" is not found — and the search offers the switch: "${await text('[data-cm-brew-rule0-offer]')}".`);

  // ── 3. Rule 0 on, from that button: the same search finds her ──
  where = 'Rule 0 on';
  await click('[data-cm-brew-rule0-offer]', 'Switch on Rule 0');
  await cdp.until('return window.__chuckleHangout?.state.brief.rule0 === true;', 5000, 'Rule 0 to be on', { every: 100 });
  await waitFor('[data-cm-brew-rule0]', 5000, 'the Rule 0 tag on the brief');
  await cdp.until(`return !!document.querySelector(${q(tileOf(TASHA))});`, 90000, 'the search to be asked again and find her', { every: 200 });
  await settle(400);
  assert.equal(await attr(tileOf(TASHA), 'data-cm-brew-rule0-card'), '', 'her tile is marked as a Rule 0 card');
  assert.equal(await count(`${tileOf(TASHA)} [data-cm-brew-act="crown"]`), 1, 'and it offers Lead');
  assert.equal(await count('[data-cm-brew-search-chip="outside"]'), 1, 'the "Outside the format" chip is there now');
  const note = await text(`${tileOf(TASHA)} .cm-brew-face__note`);
  assert.match(note || '', /Rule 0/, 'the tile says why in a few words');
  await shot('found-under-rule-0');
  pass(`Rule 0 switched on from the search: the same words now find her, marked "${note}", with Lead on the tile.`);

  // ── 4. Crowned ──
  where = 'the crown';
  await click(`${tileOf(TASHA)} [data-cm-brew-act="crown"]`, 'Lead on Tasha’s tile');
  await cdp.until('const s = window.__chuckleHangout?.state; return !!s?.deck.commanderId;', 10000, 'a commander', { every: 120 });
  await settle(500);
  assert.equal(await commanderNow(), TASHA, 'Tasha leads the deck');
  assert.equal(await room('s.refusal'), null, 'and the room refused nothing');
  await openBench();
  assert.equal((await lights()).legality, 'rule0', 'the legality light reads Rule 0, not a fault');
  assert.equal(await attr('[data-cm-brew-rule0]', 'data-cm-brew-rule0-count'), '1', 'the brief’s tag counts her');
  assert.equal(await count('[data-cm-brew-rule0-seat="commander"]'), 1, 'the bench marks the commander as in by Rule 0');
  await shot('tasha-crowned');
  pass(`Tasha crowned from her own tile: legality light "${await attr('[data-cm-brew-light="legality"]', 'data-state')}", the tag reads "${await text('[data-cm-brew-rule0]')}".`);

  // ── 5. "Outside the format": only what Commander keeps out, in her colours ──
  where = 'outside the format';
  await click('[data-cm-brew-tab="search"]', 'the Any card tab');
  await type('[data-cm-brew-search]', '');
  await click('[data-cm-brew-search-chip="outside"]', 'Outside the format');
  await sleep(300);
  await cdp.until(`return document.querySelector('[data-cm-brew-search-chip="outside"]')?.getAttribute('aria-pressed') === 'true' && document.querySelector('[data-cm-brew-search-status]')?.getAttribute('data-cm-brew-search-status') === 'done' && document.querySelectorAll('[data-cm-brew-results] [data-cm-brew-card]').length > 0;`, 90000, 'the outside search', { every: 200 });
  await settle(300);
  const outside = await room(`(() => { const names = new Set([...document.querySelectorAll('[data-cm-brew-results] [data-cm-brew-card]')].map(el => el.getAttribute('data-cm-brew-card')));
    const cards = Object.values(s.cards).filter(c => names.has(c.name)); return { shown: names.size, known: cards.length, legal: cards.filter(c => c.legalCommander === 'legal').length,
      offColour: cards.filter(c => c.colorIdentity.some(k => !'UB'.includes(k))).length }; })()`);
  assert.ok(outside.shown >= 5, `the outside pool has cards in blue-black (${outside.shown})`);
  assert.equal(outside.legal, 0, 'none of them is on Commander’s list');
  const before = await benchCount();
  await click('[data-cm-brew-results] [data-cm-brew-rule0-card] [data-cm-brew-act="add"]', 'Add on a Rule 0 card');
  await settle(400);
  assert.equal(await benchCount(), before + 1, 'a card the format keeps out is added');
  assert.equal(await attr('[data-cm-brew-rule0]', 'data-cm-brew-rule0-count'), '2', 'and the tag counts two');
  await shot('outside-the-format');
  pass(`"Outside the format": ${outside.shown} cards shown, none Commander-legal, ${outside.offColour} outside her colours; one added — the tag reads "${await text('[data-cm-brew-rule0]')}".`);
  await click('[data-cm-brew-search-chip="outside"]', 'Outside the format, off again');

  // ── 6. To a hundred ──
  where = 'finishing the deck';
  await openBench();
  const busy = (sel) => cdp.until(`return document.querySelector(${q(sel)})?.getAttribute('aria-busy') !== 'true';`, 240000, `${sel} to finish`, { every: 250 });
  await click('[data-cm-brew-finish-for-me]', 'Finish it for me');
  await sleep(200);
  await busy('[data-cm-brew-finish-for-me]');
  await settle(400);
  await click('[data-cm-brew-fill-basics]', 'Fill basics');
  await sleep(200);
  await busy('[data-cm-brew-fill-basics]');
  await settle(600);
  let size = await benchCount();
  if (size < 100) {
    // The table could not fill every seat: the rest by hand, from Any card inside her colours.
    await click('[data-cm-brew-tab="search"]', 'the Any card tab');
    if (await attr('[data-cm-brew-search-chip="within"]', 'aria-pressed') === 'false') await click('[data-cm-brew-search-chip="within"]', 'Within the brief');
    await sleep(300);
    await searched('the search inside her colours');
    for (let n = size; n < 100 && await count('[data-cm-brew-results] [data-cm-brew-act="add"]') > 0; n += 1) {
      await click('[data-cm-brew-results] [data-cm-brew-act="add"]', 'Add on a search result');
      await settle(120);
    }
    size = await benchCount();
  }
  assert.equal(size, 100, 'the deck is a hundred cards');
  const lit = await lights();
  assert.equal(lit.legality, 'rule0', 'a finished Rule 0 deck still says so');
  assert.ok(lit.size === 'ok' && lit.singleton === 'ok' && lit.identity !== 'bad', `nothing else is wrong with it: ${JSON.stringify(lit)}`);
  const filler = await room('Object.values(s.cards).filter(c => s.deck.entries.some(e => e.cardId === c.id) && c.legalCommander !== "legal").length');
  assert.equal(filler, 1, 'the auto-filler added no card from outside the format: only the one the player chose is there');
  await shot('a-rule-0-hundred');
  pass(`"Finish it for me" and "Fill basics": a hundred cards, lights ${JSON.stringify(lit)}, and the filler stayed on Commander's list.`);

  // ── 7. The finish dialog: an honest verdict, and the ask ──
  where = 'finish dialog';
  await click('[data-cm-brew-finish]', 'Finish…');
  await waitFor('[data-cm-brew-finish-dialog][open]', 5000, 'the finish dialog');
  await settle(900);
  await waitFor('[data-cm-brew-finish-rule0]', 5000, 'the Rule 0 verdict');
  const verdict = await text('[data-cm-brew-finish-rule0]');
  assert.match(verdict, /Rule 0/, 'the verdict says it is a Rule 0 deck');
  assert.ok(verdict.includes(TASHA), 'and names her');
  assert.equal(await cdp.evaluate(`return [...document.querySelectorAll('[data-cm-brew-finish-dialog] p')].some(p => /^A legal Commander deck\\.$/.test(p.textContent.trim()));`), false, 'it is not called "A legal Commander deck."');
  assert.equal(await count('[data-cm-brew-finish-ask]'), 1, 'the ask can be copied');
  // A headless page may have no clipboard to write to: the button must take that quietly.
  await click('[data-cm-brew-finish-ask]', 'Copy the ask');
  await sleep(400);
  assert.equal(await attr('[data-cm-brew-save]', 'disabled'), null, 'a Rule 0 deck can be saved');
  await shot('finish-a-rule-0-deck');
  await click('[data-cm-brew-save]', 'Save to Deck Box');
  await cdp.until(`return /Saved/.test(document.querySelector('.cm-brew-finish__status')?.textContent || '');`, 30000, 'the deck to be saved', { every: 200 });
  pass(`the finish dialog: "${verdict.slice(0, 140)}${verdict.length > 140 ? '…' : ''}" — saved.`);

  // ── 8. Play it now: the home screen seats HER ──
  where = 'play it now';
  await click('[data-cm-brew-play]', 'Play it now');
  await cdp.until(`return !document.querySelector('[data-cm-brew]') && !![...document.querySelectorAll('button')].find(b => /Start match/.test(b.textContent));`, 120000, 'the home screen after Play it now', { every: 250 });
  await cdp.until(`const s = [...document.querySelectorAll('button')].find(b => /Start match/.test(b.textContent)); return s && !s.disabled;`, 120000, 'the remembered decks to resolve');
  await sleep(800);
  const seat = await cdp.evaluate(`const list = (localStorage.getItem('last_player_deck_v2') || '').split('\\n');
    const pick = document.querySelector('select[aria-label="player commander"]');
    return { first: list[0], lines: list.length,
      value: pick?.value ?? null, disabled: pick?.disabled ?? null, options: [...(pick?.options || [])].map(o => o.textContent) };`);
  assert.equal(seat.first, `1 ${TASHA} *CMDR*`, 'the list handed over names its commander');
  assert.equal(seat.value, TASHA, 'the player’s seat is led by Tasha');
  assert.equal(seat.disabled, false, 'and the commander picker is live');
  assert.ok(seat.options.some(label => label.includes(TASHA)), 'she is in the picker');
  await shot('home-seats-tasha');
  pass(`"Play it now": the list's first line is "${seat.first}", and the home screen's picker reads "${seat.options.find(label => label.includes(TASHA))}" (${seat.options.length} choice${seat.options.length === 1 ? '' : 's'}).`);

  // ── 9. The match starts with her in the command zone ──
  where = 'the match';
  await cdp.evaluate(`window.confirm = () => true; [...document.querySelectorAll('button')].find(b => /Start match/.test(b.textContent)).click(); return true;`);
  await cdp.until('return !!window.__chuckle?.state?.playerCommandZone;', 120000, 'the game to start', { every: 300 });
  await sleep(1500);
  const zone = await cdp.evaluate(`const z = window.__chuckle.state.playerCommandZone; const c = z.commander || (z.commanders || [])[0]?.commander || null;
    return { name: c?.name || null, isCommander: c?.isCommander === true, inZone: z.inZone ?? (z.commanders || [])[0]?.inZone ?? null, loyalty: c?.loyalty ?? null, type: c?.typeLine || null,
      library: window.__chuckle.state.playerLibrary?.length ?? null, hand: window.__chuckle.state.playerHand?.length ?? null };`);
  assert.equal(zone.name, TASHA, 'Tasha is the commander of the match');
  assert.equal(zone.isCommander, true, 'and is marked as one');
  assert.equal(await cdp.evaluate(`const s = window.__chuckle.state; return [...(s.playerLibrary || []), ...(s.playerHand || [])].some(c => c.name === ${q(TASHA)});`), false, 'she is not shuffled into the library');
  await shot('match-tasha-in-the-command-zone');
  pass(`the match: "${zone.name}" (${zone.type}, loyalty ${zone.loyalty}) is in the command zone; library ${zone.library}, hand ${zone.hand}.`);

  // ── 10. The other way in: a list that names its commander ──
  where = 'bring a list';
  await home({ forget: ['chucklemagic_hangout_v1'] });
  await toLobby();
  await askOver();
  await click('[data-cm-brew-start="list"]', 'Bring a list');
  await waitFor('dialog[open] [data-cm-brew-list-text]', 5000, 'the list dialog');
  await type('[data-cm-brew-list-text]', LIST);
  await sleep(400);
  await click('[data-cm-brew-lobby-rule0]', 'This list needs Rule 0');
  assert.equal(await attr('[data-cm-brew-lobby-rule0]', 'aria-pressed'), 'true', 'the list is marked as needing Rule 0');
  await shot('list-needs-rule-0');
  await click('[data-cm-brew-list-bring]', 'Bring it in');
  await waitFor('[data-cm-brew-stage]', 10000, 'the room');
  await cdp.until('return (window.__chuckleHangout?.state.deck.entries.length || 0) > 0;', 60000, 'the list to be seated', { every: 200 });
  await settle(1500);
  assert.equal(await room('s.brief.rule0'), true, 'the room opened with Rule 0 on');
  assert.equal(await commanderNow(), TASHA, 'the card the list names leads it — not the legend further down');
  const seated = await room('({ cards: s.deck.entries.reduce((n, e) => n + e.qty, 0), maybe: s.maybe.length, names: s.deck.entries.map(e => s.cards[e.cardId].name) })');
  assert.ok(seated.names.includes('Black Lotus'), 'the banned card is in the ninety-nine');
  assert.ok(seated.names.includes('Syr Konrad, the Grim'), 'and the legend is one of the ninety-nine');
  assert.equal(seated.maybe, 0, 'nothing was turned away');
  await openBench();
  assert.equal(await attr('[data-cm-brew-rule0]', 'data-cm-brew-rule0-count'), '2', 'two cards are in by Rule 0');
  await shot('list-seated');
  pass(`"Bring a list" with Rule 0: Tasha leads, ${seated.cards} cards under her, Black Lotus among them, nothing turned away.`);

  // ── 11. Switching it off — and Undo ──
  where = 'Rule 0 off';
  await click('[data-cm-brew-rule0]', 'the Rule 0 tag');
  await waitFor('[data-cm-brew-rule0-off]', 5000, 'the Rule 0 panel');
  assert.equal(await count('[data-cm-brew-rule0-card]:not(article)'), 2, 'the panel lists both cards');
  const warning = await attr('[data-cm-brew-rule0-off]', 'title');
  await sleep(600);   // the panel has faded in
  await shot('rule-0-panel');
  await click('[data-cm-brew-rule0-off]', 'Switch Rule 0 off');
  // Some panels ask once more before cards move.
  await sleep(300);
  if (await room('s.brief.rule0') === true && await count('[data-cm-brew-rule0-off]')) await click('[data-cm-brew-rule0-off]', 'Switch Rule 0 off (confirm)');
  await cdp.until('return window.__chuckleHangout?.state.brief.rule0 === false;', 5000, 'Rule 0 to be off', { every: 100 });
  await waitFor('[data-cm-toast-tag="brew-swept"]', 3000, 'the screen to say where the cards went');
  const told = await text('[data-cm-toast-tag="brew-swept"]');
  await settle(500);
  assert.equal(await commanderNow(), null, 'the commander only Rule 0 allowed has stepped down');
  const out = await room('s.maybe.map(m => s.cards[m.cardId].name)');
  assert.deepEqual([...out].sort(), ['Black Lotus', TASHA].sort(), 'she and the banned card are on the Maybe board');
  assert.equal(await count('[data-cm-brew-rule0]'), 0, 'the tag is gone');
  assert.match(told, /^2 cards stepped out with Rule 0/, 'and the screen says where they went, with the count');
  await shot('rule-0-off');
  await click('[data-cm-brew-undo]', 'Undo');
  await settle(400);
  assert.equal(await commanderNow(), TASHA, 'Undo brings her back');
  assert.equal(await room('s.brief.rule0'), true, 'and the switch with her');
  assert.equal(await room('s.maybe.length'), 0, 'with nothing left on the Maybe board');
  await shot('undone');
  pass(`Rule 0 switched off ("${warning}"): Tasha and Black Lotus stepped out to the Maybe board, the screen said "${told}"; one Undo brought the deck and the switch back.`);

  where = 'leaving';
  await cdp.evaluate('localStorage.removeItem("chucklemagic_hangout_v1"); return true;');
  void guest;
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
console.log(`DONE: a Rule 0 night led by ${TASHA}; ${taken.length} screenshots in ${OUT}/.`);
