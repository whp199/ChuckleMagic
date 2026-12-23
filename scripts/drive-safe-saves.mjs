// scripts/drive-safe-saves.mjs — saved data the player can see (0.101.0),
// through the REAL app in headless Chrome, in Practice Mode:
//
//   a match started and saved → back at the home screen, "Start match" asks
//   before it deletes that match; no leaves the save, the remembered table, the
//   deck box and the screen as they were; yes starts the new one → a save from a
//   newer version is named, not touched, asked about and can be discarded → a
//   damaged save says so and can be discarded → a damaged deck box is not shown
//   as an empty one, is not written over, and a new deck starts a new one → a
//   match that stops being saved says so at the table, once, and says when it
//   is being saved again.
//
// The browser keeps its saves in localStorage; the desktop's files, their
// backup and the kill test are electron/__tests__/safe-store*.test.js.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
// Screenshots go to output/safe-saves/ (DRIVE_OUT).
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { APP_URL, connect, openApp, sleep, startMatch } from './lib/cdp.mjs';

const OUT = process.env.DRIVE_OUT || 'output/safe-saves';
const SAVE = 'chucklemagic_save_v1';
const DECKS = 'chucklemagic_decks_v1';
await mkdir(OUT, { recursive: true });

const cdp = await connect();
const q = (value) => JSON.stringify(value);
const pass = (text) => console.log(`PASS: ${text}`);
const shot = async (name) => {
  const { result } = await cdp.send('Page.captureScreenshot', { format: 'png' });
  await writeFile(`${OUT}/${name}.png`, Buffer.from(result.data, 'base64'));
};
const get = (key) => cdp.evaluate(`return localStorage.getItem(${q(key)});`);
const set = (key, value) => cdp.evaluate(`localStorage.setItem(${q(key)}, ${q(value)});`);
const everything = () => cdp.evaluate(`return Object.fromEntries(Object.keys(localStorage).filter(k => !k.startsWith('scryfall')).sort().map(k => [k, localStorage.getItem(k)]));`);
const page = () => cdp.evaluate('return document.body.innerText;');
const press = (words) => cdp.evaluate(`const b = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === ${q(words)}); if (!b) throw Error('no button: ' + ${q(words)}); b.click();`);
/** From here on every question is kept in window.__asked and answered with `yes`. */
const answer = (yes) => cdp.evaluate(`window.__asked = []; window.confirm = (text) => { window.__asked.push(text); return ${yes}; };`);
const asked = () => cdp.evaluate('return window.__asked;');
const home = async () => {
  await cdp.navigate(APP_URL);
  await cdp.until(`return [...document.querySelectorAll('button')].some(b => /Start match/.test(b.textContent) && !b.disabled);`, 120000, 'the home screen, decks ready');
};

try {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await cdp.navigate(APP_URL);
  await sleep(1000);
  await cdp.evaluate(`Object.keys(localStorage).filter(k => !k.startsWith('scryfall')).forEach(k => localStorage.removeItem(k));`);
  await openApp(cdp, { ai_config: q({ provider: 'practice', apiKey: '' }), player_seat_ai: '0', table_speed: 'instant', taunts_enabled: 'false', pod_size: '2', sandbox_mode: 'false' });

  // ── A match, saved ──
  await startMatch(cdp);
  await cdp.until(`return !!localStorage.getItem(${q(SAVE)});`, 60000, 'the first autosave');
  const saved = JSON.parse(await get(SAVE));
  assert.equal(saved.schema, 1);
  assert.equal(JSON.parse(await get(DECKS)).decks.length, 2);
  pass('a match is saved with its schema number, and both decks are in the deck box.');

  // ── Asked first ──
  saved.gameState.turnNumber = 9;
  await cdp.navigate('about:blank');
  await home().catch(() => {});
  await set(SAVE, q(saved));
  await home();
  assert.match(await page(), /Match in progress\s*— turn 9/);
  // The table is changed by hand, so there is something on the screen to lose.
  await cdp.evaluate(`const el = document.querySelector('input[type=number]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, '33'); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); el.blur();`);
  await sleep(200);
  const before = { stored: await everything(), text: await page(), life: await cdp.evaluate(`return document.querySelector('input[type=number]').value;`) };
  await answer(false);
  await cdp.evaluate(`const b = [...document.querySelectorAll('button')].find(b => /Start match/.test(b.textContent)); b.click(); b.click();`);
  await cdp.until('return window.__asked.length > 0;', 5000, 'the question');
  await sleep(600);
  assert.deepEqual(await asked(), ['Start a new match? This deletes your match in progress (turn 9). This cannot be undone.']);
  assert.deepEqual({ stored: await everything(), text: await page(), life: await cdp.evaluate(`return document.querySelector('input[type=number]').value;`) }, before);
  await shot('1-asked-and-kept');
  pass('Start match asks once before deleting the match in progress; no leaves the save, the remembered table, the deck box and the screen exactly as they were.');

  await answer(true);
  await cdp.evaluate(`[...document.querySelectorAll('button')].find(b => /Start match/.test(b.textContent)).click();`);
  await cdp.until('return !!window.__chuckle?.state;', 30000, 'the new match');
  assert.equal((await asked()).length, 1);
  await cdp.until(`return (JSON.parse(localStorage.getItem(${q(SAVE)}) || 'null')?.gameState.turnNumber ?? 9) < 9;`, 60000, 'the new match on file');
  pass('yes starts the new match, and it takes the slot.');

  // ── The table says when it stops being saved ──
  await cdp.evaluate(`window.__realSet = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === ${q(SAVE)}) throw new DOMException('exceeded the quota', 'QuotaExceededError'); return window.__realSet.call(this, k, v); };
    window.__heard = []; new MutationObserver(() => document.querySelectorAll('[data-cm-toast]').forEach(t => { if (!window.__heard.includes(t.textContent)) window.__heard.push(t.textContent); })).observe(document.body, { childList: true, subtree: true });`);
  const nudge = `const s = window.__chuckle.do.capture('safe-saves'); window.__chuckle.do.load(s);`;
  await cdp.evaluate(nudge);
  await cdp.until(`return window.__heard.some(t => /not being saved/.test(t));`, 30000, 'the warning at the table');
  await shot('2-not-being-saved');
  await cdp.evaluate(nudge);
  await sleep(1500);
  await cdp.evaluate(`Storage.prototype.setItem = window.__realSet; ${nudge}`);
  await cdp.until(`return window.__heard.some(t => /being saved again/.test(t));`, 30000, 'the all-clear');
  const heard = (await cdp.evaluate('return window.__heard;')).filter(text => /saved/.test(text));
  assert.deepEqual(heard, ['Your match is not being saved. If you close ChuckleMagic now, your latest moves are lost. There is no storage space left. Free some space, then try again.', 'Your match is being saved again.']);
  pass('a match that cannot be saved says so at the table once, and says when it is being saved again.');

  // ── A save from a newer version ──
  await home();
  const newer = q({ ...saved, schema: 99, version: '9.9.0', turns: { shape: 'nobody knows yet' } });
  await set(SAVE, newer);
  await home();
  assert.match(await page(), /Your saved match is from a newer version — It was saved by ChuckleMagic 9\.9\.0, and this version cannot open it\./);
  assert.equal(await cdp.evaluate(`return [...document.querySelectorAll('button')].some(b => /Resume match/.test(b.textContent));`), false);
  await shot('3-newer-version');
  await answer(false);
  await cdp.evaluate(`[...document.querySelectorAll('button')].find(b => /Start match/.test(b.textContent)).click();`);
  await cdp.until('return window.__asked.length > 0;', 5000, 'the question');
  await press('Discard');
  await sleep(300);
  assert.equal((await asked()).length, 2);
  assert.equal(await get(SAVE), newer);
  await answer(true);
  await press('Discard');
  await cdp.until('return !document.querySelector("[data-cm-saved-match-problem]");', 5000, 'the line to go');
  assert.equal(await get(SAVE), null);
  pass('a save from a newer version is named on the home screen, left alone byte for byte, asked about by Start match, and can be discarded.');

  // ── A damaged save ──
  await set(SAVE, q(saved).slice(0, 5000));
  await home();
  assert.match(await page(), /Your saved match could not be read — The file is damaged and there is no good backup, so this match cannot be resumed\./);
  await shot('4-damaged-match');
  await answer(true);
  await press('Discard');
  await cdp.until('return !document.querySelector("[data-cm-saved-match-problem]");', 5000, 'the line to go');
  assert.equal(await cdp.evaluate(`return Object.keys(localStorage).some(k => k.startsWith(${q(SAVE)}));`), false);
  pass('a damaged save says so, and Discard takes the damaged copy with it.');

  // ── A damaged deck box ──
  const cut = (await get(DECKS)).slice(0, 900);
  await set(DECKS, cut);
  await home();
  await cdp.evaluate(`[...document.querySelectorAll('button')].find(b => /deck box|change deck|choose/i.test(b.textContent + b.title)).click();`);
  await cdp.until(`return !!document.querySelector('[data-cm-saved-data="decks:damaged"]');`, 5000, 'the notice in the deck box');
  assert.match(await page(), /Your deck box could not be read: the file is damaged/);
  await shot('5-damaged-deck-box');
  const kept = () => cdp.evaluate(`return Object.entries(localStorage).filter(([k]) => k.startsWith(${q(`${DECKS}_unreadable_`)})).map(([, v]) => v);`);
  assert.deepEqual(await kept(), [cut]);
  assert.equal(await get(DECKS), null);
  await press('Paste a decklist');
  await cdp.evaluate(`const el = document.querySelector('textarea'); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(el, '1 Sol Ring\\n30 Forest'); el.dispatchEvent(new Event('input', { bubbles: true }));`);
  await cdp.evaluate(`window.__realSet = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === ${q(DECKS)}) throw new DOMException('exceeded the quota', 'QuotaExceededError'); return window.__realSet.call(this, k, v); };`);
  await press('Save to deck box');
  await cdp.until(`return /Not saved\\. There is no storage space left/.test(document.querySelector('[data-cm-deckbox-problem]')?.textContent || '');`, 5000, 'the refusal');
  assert.equal(await cdp.evaluate(`return document.querySelector('textarea').value;`), '1 Sol Ring\n30 Forest');
  await shot('6-deck-not-saved');
  await cdp.evaluate('Storage.prototype.setItem = window.__realSet;');
  await press('Save to deck box');
  await cdp.until(`return JSON.parse(localStorage.getItem(${q(DECKS)}) || '{}').decks?.length === 1;`, 5000, 'the new deck box');
  assert.equal(await cdp.evaluate(`return !!document.querySelector('[data-cm-deckbox-problem]');`), false);
  assert.deepEqual(await kept(), [cut]);
  pass('a damaged deck box says so and is kept; a deck that cannot be saved says why and keeps what was typed; the next one starts a new deck box.');
  console.log(`Screenshots: ${OUT}`);
} finally {
  await cdp.evaluate(`Object.keys(localStorage).filter(k => !k.startsWith('scryfall')).forEach(k => localStorage.removeItem(k));`).catch(() => {});
  cdp.close();
}
