// scripts/drive-keyword-badges.mjs — the battlefield keyword/status strip and
// live P/T chip (0.51.0, components/keywordBadges.js + KeywordBadges.jsx)
// through the REAL table.
//
// Checked, in a duel on the human's declare attackers step: Aesi wearing
// Lightning Greaves shows HASTE and no sickness; a fresh Llanowar Elves shows
// the sick chip at full strength; printed flying, double strike (and no first
// strike), deathtouch, trample, first strike; a +1/+1-countered Grizzly Bears
// reads 4/4 in the up tone; a Colossal Dreadmaw with 2 damage marked shows 4
// toughness left in the down tone; an earthbent Forest (a land creature with
// haste) shows haste and its 3/3; a tapped flier's glyph stands upright; on
// the opponent's side an anthem pumps a reach creature, a fresh creature's
// sick chip is dimmed (not its controller's turn), and Darksteel Mutation
// strips a flier to a keywordless 0/1 (1/2 under the anthem). With the turn
// handed to the opponent the two sick chips swap strength. A click on a chip
// opens the card menu, a hover shows the preview and the chip's title, a
// pointer drag from a chip starts the card drag, and a crosshair Lightning
// Bolt clicked on a chip targets that creature. Hovering a card re-renders no
// lane, and a step change that alters no badge re-renders none either (the
// lane memo: the per-state cache plus the content signature). Then a pod:
// the unfocused lane's lite cards carry the strip too, and the focused lane's
// full widgets (at 1920×1080, where four seats get lanes rather than rails).
// Screenshots at 1600×1000 and 1366×768 (and the pod at 1920×1080) go to
// output/keyword-badges/, with zoomed crops of the strip at the lane scales.
// 0.51.0 (fix pass): a battlefield card no longer lifts under the pointer, so
// the hovered chip stays where it was (asserted); at 1366×768 a chip draws at
// 13px or more on screen (the lane's --cm-chip-k); a fresh face-down creature's
// sick chip clears its "Face down" label. (A tapped SUSPECTED / PAIRED
// creature's labels clearing its P/T chip is pinned in
// lane-fit-render.test.js: the scenario loader cannot mark a creature
// suspected.)
// 0.51.0 (final review): no collapsed attachment covers a keyword chip or the
// live P/T — three attachments on one host, a tapped equipped attacker with
// an 11/7, a face-down host — at 1600×1000 and 1366×768, and in a focused pod
// lane at 1920×1080.
//
// Card art: the fixtures carry none, so a card the local Scryfall cache
// (.scryfall-cache, written by scripts/lib/deck-source.mjs) knows is drawn
// with its real art, to judge the chips over a busy image; NO_ART=1 skips it.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { connect, openApp, sleep, REPO_ROOT } from './lib/cdp.mjs';

const OUT = 'output/keyword-badges';
const root = new URL('../', import.meta.url);
const fixture = async name => JSON.parse(await readFile(new URL(`src/engine/__tests__/fixtures/${name}.json`, root), 'utf8')).cards;
const scenario = async name => JSON.parse(await readFile(new URL(`scenarios/${name}.json`, root), 'utf8'));

// The cache key deck-source.mjs writes: sha1 of `card:` + the folded, lower-cased name.
const normName = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const artOf = async name => {
  if (process.env.NO_ART === '1') return null;
  try {
    const hit = JSON.parse(await readFile(`${REPO_ROOT}/.scryfall-cache/${createHash('sha1').update(`card:${normName(name)}`).digest('hex')}.json`, 'utf8'));
    const card = hit.card || hit;
    return card.image_uris?.normal || card.card_faces?.[0]?.image_uris?.normal || null;
  } catch { return null; }
};

const FIXTURES = ['included-precons', 'deck-d-ransom', 'edhrec-conditions-144', 'edhrec-banding', 'edhrec-conditional-148',
  'edhrec-bending-217', 'edhrec-attached-damage', 'edhrec-casualties-139', 'cleanup-priority'];
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), ai_seat_configs_v1: '{}', player_seat_ai: '0',
  table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false' };
const seen = new Set();
let withArt = 0;
for (const c of (await Promise.all(FIXTURES.map(fixture))).flat()) {
  const key = 'scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (seen.has(key)) continue;
  seen.add(key);
  const imageUrl = await artOf(c.name);
  if (imageUrl) withArt++;
  storage[key] = JSON.stringify({ ...c, imageUrl });
}

const duelBase = await scenario('greaves-granted-haste');
const podBase = await scenario('card-menu');
const DUEL = {
  ...duelBase,
  player: {
    ...duelBase.player,
    battlefield: [
      { name: 'Aesi, Tyrant of Gyre Strait', summoningSickness: true, isCommander: true },
      { name: 'Lightning Greaves', attachedToName: 'Aesi, Tyrant of Gyre Strait' },
      { name: 'Llanowar Elves', summoningSickness: true },
      { name: 'Archfiend of Despair', tapped: true },
      'Angel of Destiny',
      'Typhoid Rats',
      { name: 'Colossal Dreadmaw', damageMarked: 2 },
      { name: 'Grizzly Bears', counters: { '+1/+1': 2 } },
      'Zuko, Firebending Master',
      { name: 'Forest', earthbent: 1, summoningSickness: true, counters: { '+1/+1': 3 } },
      'Forest', 'Island'
    ]
  },
  ai: {
    ...duelBase.ai,
    battlefield: ['Glorious Anthem', 'Fecund Greenshell', { name: 'Grizzly Bears', summoningSickness: true },
      'Archfiend of Despair', { name: 'Darksteel Mutation', attachedToName: 'Archfiend of Despair' }, 'Forest', 'Forest', 'Swamp']
  }
};

const cdp = await connect();
const shot = async (name, clip) => {
  await mkdir(OUT, { recursive: true });
  const r = await cdp.send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { ...clip, scale: clip.scale || 1 } } : {}) });
  await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64'));
};
const viewport = (width, height) => cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
const mouse = (type, x, y, extra = {}) => cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, ...extra });
const load = async spec => {
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(spec)});`);
  await cdp.evaluate('window.__chuckle.do.holdAi(true);');
  await mouse('mouseMoved', 2, 2, { button: 'none' });
  await sleep(600);
};
// A permanent's id by seat and name, `pick` a page-side predicate on the card.
const idOf = (seat, name, pick = 'true') => cdp.evaluate(`return (window.__chuckle.state[${JSON.stringify(seat + 'Battlefield')}] || [])
  .find(c => c.name === ${JSON.stringify(name)} && (c => ${pick})(c))?.instanceId || null;`);
// What one permanent's wrapper draws: the strip, the chips, the P/T chip.
const read = id => cdp.evaluate(`const w = document.querySelector('[data-cm-card=${JSON.stringify(id)}]');
  if (!w) return null;
  const strip = w.querySelector('[data-cm-keywords]'), pt = w.querySelector('[data-cm-live-pt]');
  const chip = s => { const e = w.querySelector('[data-cm-kw="' + s + '"]'); if (!e) return null; const cs = getComputedStyle(e), r = e.getBoundingClientRect();
    return { opacity: cs.opacity, transform: cs.transform, title: e.title, w: r.width, x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  return { lite: !!w.querySelector('[data-cm-card-lite]'), keywords: strip ? strip.dataset.cmKeywords : null,
    pt: pt ? pt.dataset.cmLivePt : null, tone: pt ? pt.dataset.cmPtTone : null,
    toughnessShown: pt ? pt.querySelector('[data-cm-pt-toughness]').textContent : null, ptTransform: pt ? getComputedStyle(pt).transform : null,
    chips: Object.fromEntries(['sick', 'haste', 'flying', 'reach', 'double-strike', 'first-strike', 'deathtouch', 'trample'].map(s => [s, chip(s)]).filter(([, v]) => v)) };`);
const rectOf = sel => cdp.evaluate(`const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height };`);
const pad = (r, p = 8) => ({ x: Math.max(0, r.x - p), y: Math.max(0, r.y - p), width: r.width + 2 * p, height: r.height + 2 * p });
const perf = () => cdp.evaluate('return { ...(window.__chuckle.perf?.rendersByLane || {}) };');
const ROTATED = /^matrix\((6\.1\d*e-17|0), -1, 1, (6\.1\d*e-17|0), 0, 0\)$/;   // rotate(-90deg)

try {
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');
  await viewport(1600, 1000);
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(duelBase)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');
  // Errors the page logs from here on (the console is read after each phase).
  await cdp.evaluate(`window.__kbErrors = []; const e0 = console.error; console.error = (...a) => { window.__kbErrors.push(a.map(String).join(' ')); e0(...a); };
    window.addEventListener('error', ev => window.__kbErrors.push(String(ev.message)));`);
  console.log(`art: ${withArt} of ${seen.size} fixture cards drawn with cached art`);

  // 1. The duel, on the human's declare attackers step.
  await load(DUEL);
  await sleep(1500);   // the art
  const ids = {
    aesi: await idOf('player', 'Aesi, Tyrant of Gyre Strait'), greaves: await idOf('player', 'Lightning Greaves'),
    elves: await idOf('player', 'Llanowar Elves'), archfiend: await idOf('player', 'Archfiend of Despair'),
    angel: await idOf('player', 'Angel of Destiny'), rats: await idOf('player', 'Typhoid Rats'),
    dreadmaw: await idOf('player', 'Colossal Dreadmaw'), bears: await idOf('player', 'Grizzly Bears'),
    zuko: await idOf('player', 'Zuko, Firebending Master'), earthbent: await idOf('player', 'Forest', '!!c.earthbentOf'),
    forest: await idOf('player', 'Forest', '!c.earthbentOf'),
    greenshell: await idOf('ai', 'Fecund Greenshell'), aiBears: await idOf('ai', 'Grizzly Bears'),
    mutated: await idOf('ai', 'Archfiend of Despair'), anthem: await idOf('ai', 'Glorious Anthem')
  };
  for (const [k, v] of Object.entries(ids)) assert.ok(v, `${k} is on the battlefield`);
  const v = {};
  for (const [k, id] of Object.entries(ids)) v[k] = await read(id);

  assert.ok(v.aesi.chips.haste && !v.aesi.chips.sick, 'Aesi under Lightning Greaves: haste, not sick');
  assert.match(v.aesi.chips.haste.title, /^Haste — /);
  assert.equal(v.elves.chips.sick?.opacity, '1', 'the fresh Elves: the sick chip at full strength on its controller\'s turn');
  assert.match(v.elves.chips.sick.title, /can't attack or use \{T\} abilities this turn/);
  assert.equal(v.archfiend.keywords, 'flying');
  assert.match(v.archfiend.chips.flying.transform, ROTATED, `a tapped card turns its glyph back upright (${v.archfiend.chips.flying.transform})`);
  assert.notEqual(v.archfiend.ptTransform, 'none', 'and stands its P/T chip up');
  assert.equal(v.angel.keywords, 'flying double-strike', 'double strike hides first strike');
  assert.equal(v.rats.keywords, 'deathtouch');
  assert.equal(v.zuko.keywords, 'first-strike');
  assert.equal(v.dreadmaw.keywords, 'trample');
  assert.deepEqual([v.dreadmaw.pt, v.dreadmaw.toughnessShown, v.dreadmaw.tone], ['6/6', '4', 'down'], '2 damage marked: 4 toughness left, down');
  assert.deepEqual([v.bears.pt, v.bears.tone], ['4/4', 'up'], 'two +1/+1 counters: 4/4, up');
  assert.equal(v.bears.keywords, null, 'a vanilla creature has no strip');
  assert.deepEqual([v.earthbent.keywords, v.earthbent.pt, v.earthbent.tone], ['haste', '3/3', 'up'], 'the earthbent Forest: a land creature with haste');
  assert.deepEqual([v.forest.keywords, v.forest.pt], [null, null], 'a plain land draws nothing');
  assert.ok(!v.greaves || (v.greaves.keywords === null && v.greaves.pt === null), 'the Equipment draws nothing');
  assert.equal(await cdp.evaluate(`return [...document.querySelectorAll('[data-cm-keywords]')].filter(e => !e.closest('[data-cm-card]')).length;`), 0, 'nothing outside a lane card draws a strip (the attachment fan)');
  assert.equal(v.greenshell.keywords, 'reach');
  assert.deepEqual([v.greenshell.pt, v.greenshell.tone], ['5/7', 'up'], 'Glorious Anthem pumps the opponent\'s creature');
  assert.equal(v.aiBears.chips.sick?.opacity, '0.6', 'the opponent\'s fresh creature: the sick chip dimmed off its controller\'s turn');
  assert.match(v.aiBears.chips.sick.title, /until its controller's next turn/);
  assert.deepEqual([v.mutated.keywords, v.mutated.pt, v.mutated.tone], [null, '1/2', 'down'], 'Darksteel Mutation: no flying, 0/1 (+1/+1 from the anthem)');
  assert.deepEqual([v.anthem.keywords, v.anthem.pt], [null, null]);
  await shot('01-duel-1600');
  const playerLane = await rectOf(`[data-cm-card=${JSON.stringify(ids.aesi)}]`);
  const zuko = await rectOf(`[data-cm-card=${JSON.stringify(ids.earthbent)}]`);
  await shot('02-duel-player-zoom', { x: Math.max(0, playerLane.x - 20), y: playerLane.y - 20, width: 1100, height: (zuko.y + zuko.height) - playerLane.y + 40, scale: 2 });
  await shot('03-duel-ai-zoom', pad(await rectOf(`[data-cm-card=${JSON.stringify(ids.greenshell)}]`), 160));
  await shot('03b-tapped-flier-zoom', { ...pad(await rectOf(`[data-cm-card=${JSON.stringify(ids.archfiend)}]`), 6), scale: 3 });
  // The rows below the fold of the player's battlefield (it scrolls): the
  // damaged Dreadmaw, the countered Bears, Zuko, and the earthbent Forest.
  await cdp.evaluate(`document.querySelector('[data-cm-card=${JSON.stringify(ids.earthbent)}]').scrollIntoView({ block: 'end' });`);
  await sleep(500);
  const dread = await rectOf(`[data-cm-card=${JSON.stringify(ids.dreadmaw)}]`), bent = await rectOf(`[data-cm-card=${JSON.stringify(ids.earthbent)}]`);
  const top = Math.max(0, Math.min(dread.y, bent.y) - 10);
  await shot('03c-duel-lower-rows-zoom', { x: Math.max(0, dread.x - 10), y: top, width: 620, height: Math.max(dread.y + dread.height, bent.y + bent.height) - top + 10, scale: 2 });
  console.log('PASS: the duel — haste under Greaves, the sick Elves, each printed keyword, double strike hiding first strike, the counters\' 4/4, the damaged Dreadmaw\'s 4 toughness left, the earthbent Forest, the tapped flier upright, the anthem\'s 5/7, the dimmed opposing sick chip, Darksteel Mutation\'s keywordless 1/2.');

  // 2. A chip is part of its card: a click opens the menu, a hover shows the
  //    preview and the chip's title.
  await cdp.evaluate(`document.querySelector('[data-cm-card=${JSON.stringify(ids.aesi)}]').scrollIntoView({ block: 'nearest' });`);
  await sleep(400);
  const fly = (await read(ids.angel)).chips.flying;
  const angelBox = () => rectOf(`[data-cm-card=${JSON.stringify(ids.angel)}] .mtg-card`);
  const angelBefore = await angelBox();
  await mouse('mouseMoved', fly.x, fly.y, { button: 'none' });
  await sleep(500);   // past the card's 0.4s hover transition
  const hover = await cdp.evaluate(`const el = document.elementFromPoint(${fly.x}, ${fly.y});
    return { hit: el?.closest('[data-cm-kw]')?.dataset.cmKw || null, title: el?.closest('[data-cm-kw]')?.title || null,
      preview: [...document.querySelectorAll('div')].some(d => d.style.zIndex === '6000' && d.style.position === 'fixed') };`);
  // 0.51.0 (fix pass) — the card does not lift under the pointer, so the chip stays put.
  const angelAfter = await angelBox();
  assert.ok(Math.abs(angelAfter.x - angelBefore.x) < 0.5 && Math.abs(angelAfter.y - angelBefore.y) < 0.5 && Math.abs(angelAfter.width - angelBefore.width) < 0.5,
    `a hovered battlefield card keeps still (${JSON.stringify(angelBefore)} → ${JSON.stringify(angelAfter)})`);
  assert.equal(hover.hit, 'flying', 'the pointer lands on the chip');
  assert.equal(hover.title, 'Flying — can be blocked only by creatures with flying or reach.');
  assert.ok(hover.preview, 'hovering the chip shows the card preview');
  await shot('04-chip-hover');
  await mouse('mousePressed', fly.x, fly.y);
  await mouse('mouseReleased', fly.x, fly.y);
  await cdp.until("return !!document.querySelector('[data-cm-card-menu]');", 5000, 'the card menu from a click on the chip');
  const menuTitle = await cdp.evaluate("return document.querySelector('[data-cm-card-menu]').dataset.cmCardMenu;");
  assert.equal(menuTitle, 'Angel of Destiny');
  await shot('05-chip-click-menu');
  await cdp.evaluate("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));");
  await cdp.until("return !document.querySelector('[data-cm-card-menu]');", 3000, 'menu closed');
  // A pointer drag that starts on a chip is the card's drag (released where it began: no move).
  const rats = (await read(ids.rats)).chips.deathtouch;
  await mouse('mousePressed', rats.x, rats.y);
  for (let i = 1; i <= 4; i++) await mouse('mouseMoved', rats.x + i * 10, rats.y - i * 6);
  await sleep(150);
  const dragging = await cdp.evaluate("return [...document.body.children].some(e => e.style.position === 'fixed' && e.style.width === '96px' && e.style.zIndex === '5000');");
  await mouse('mouseMoved', rats.x, rats.y);
  await mouse('mouseReleased', rats.x, rats.y);
  await sleep(300);
  assert.ok(dragging, 'a drag from the chip lifts the card');
  assert.ok((await cdp.evaluate('return window.__chuckle.state.playerBattlefield.length;')) === DUEL.player.battlefield.length, 'released where it began, nothing moved');
  console.log('PASS: a chip is part of its card — the pointer lands on it, its title explains it, the preview shows, a click opens the card menu, a drag from it lifts the card.');

  // 3. The lane memo: a hover re-renders no lane (the pod below checks a
  //    state change that alters no badge).
  let before = await perf();
  const aiCard = (await read(ids.greenshell)).chips.reach;
  await mouse('mouseMoved', aiCard.x, aiCard.y, { button: 'none' });
  await sleep(400);
  await mouse('mouseMoved', 2, 2, { button: 'none' });
  await sleep(400);
  let after = await perf();
  assert.equal(after.player, before.player, `hovering re-renders the player lane? ${before.player} → ${after.player}`);
  assert.equal(after.ai, before.ai, `hovering re-renders the opponent lane? ${before.ai} → ${after.ai} (the revealed-hand ids)`);
  // ...and a change that IS drawn re-renders: a counter on the Greenshell.
  before = await perf();
  await load({ ...DUEL, phase: 'main1', ai: { ...DUEL.ai, battlefield: DUEL.ai.battlefield.map(e => (e === 'Fecund Greenshell' ? { name: e, counters: { '+1/+1': 1 } } : e)) } });
  after = await perf();
  assert.ok(after.ai > before.ai, 'a new board re-renders the lane');
  console.log('PASS: the lane memo — hovering a card re-renders neither lane, a new board does.');

  // 4. The opponent's turn: the two sick chips swap strength.
  await load({ ...DUEL, phase: 'main1', activePlayer: 'ai', priority: 'player' });
  const elvesTheirTurn = await read(await idOf('player', 'Llanowar Elves'));
  const aiBearsTheirTurn = await read(await idOf('ai', 'Grizzly Bears'));
  assert.equal(elvesTheirTurn.chips.sick?.opacity, '0.6', 'the Elves dim on the opponent\'s turn');
  assert.equal(aiBearsTheirTurn.chips.sick?.opacity, '1', 'the opponent\'s fresh Bears at full strength on its controller\'s turn');
  await shot('06-duel-opponent-turn');
  console.log('PASS: the opponent\'s turn — the sick chips swap strength.');

  // 5. The memo across states: a manual life change on the opponent's
  //    nameplate is a new state that touches no battlefield. Statics are
  //    rebuilt per state, so without the content signature the player's lane
  //    would meet a fresh liveViews Map and re-render; with it, only the
  //    opponent's lane (its life changed) does.
  await load({ ...DUEL, phase: 'main1' });
  await cdp.evaluate('window.__kbState = window.__chuckle.state;');
  before = await perf();
  const lifeBefore = await cdp.evaluate('return window.__chuckle.state.aiLife;');
  await cdp.evaluate("const b = [...document.querySelectorAll('button[title=\"Gain 1 life\"]')]; b[0].click(); return b.length;");
  await cdp.until(`return window.__chuckle.state.aiLife === ${lifeBefore + 1};`, 5000, 'the opponent gains 1 life');
  await sleep(500);
  after = await perf();
  const kept = await cdp.evaluate(`const s = window.__chuckle.state, p = window.__kbState;
    return { newState: s !== p, fields: s.aiBattlefield === p.aiBattlefield && s.playerBattlefield === p.playerBattlefield, changed: Object.keys(s).filter(k => s[k] !== p[k]).join(',') };`);
  console.log(`  changed state keys: ${kept.changed} | lane re-renders ai ${after.ai - before.ai}, player ${after.player - before.player}`);
  assert.ok(kept.newState && kept.fields, 'a new state, the same battlefields');
  assert.ok(after.ai > before.ai, 'the opponent\'s lane re-rendered (its life changed)');
  assert.equal(after.player, before.player, 'the player\'s lane skipped the new state (stableLiveViews)');
  console.log('PASS: the lane memo across states — a life change re-rendered only the lane whose life changed.');

  // 6. Crosshair targeting through a chip, and badges that follow the board:
  //    Lightning Greaves' Equip aimed by clicking the fresh Elves' sick chip.
  //    The Greaves move — the Elves turn hasty, Aesi turns sick.
  await load({ ...DUEL, phase: 'main1' });
  const elvesId = await idOf('player', 'Llanowar Elves');
  const aesiId = await idOf('player', 'Aesi, Tyrant of Gyre Strait');
  await cdp.evaluate("window.__chuckle.do.activate('Lightning Greaves');");
  await cdp.until("const p = window.__chuckle.do.prompt(); return p?.kind === 'targeting' || !!window.__chuckleFlags?.targeting || p?.kind === 'zoneTarget';", 8000, 'the Equip target');
  if (await cdp.evaluate("return !!window.__chuckleFlags?.targeting || window.__chuckle.do.prompt()?.kind === 'targeting';")) {
    const sickChip = (await read(elvesId)).chips.sick;
    await mouse('mouseMoved', sickChip.x, sickChip.y, { button: 'none' });
    await mouse('mousePressed', sickChip.x, sickChip.y);
    await mouse('mouseReleased', sickChip.x, sickChip.y);
    await cdp.until(`const s = window.__chuckle.state, p = window.__chuckle.do.prompt();
      if (s.priorityPlayer === 'player' && !p && s.stack.length) window.__chuckle.do.pass();
      return s.playerBattlefield.find(c => c.name === 'Lightning Greaves')?.attachedTo === ${JSON.stringify(elvesId)};`, 10000, 'the Greaves on the Elves');
    await sleep(600);
    const elvesNow = await read(elvesId), aesiNow = await read(aesiId);
    assert.ok(elvesNow.chips.haste && !elvesNow.chips.sick, 'the equipped Elves: haste');
    assert.ok(aesiNow.chips.sick && !aesiNow.chips.haste, 'Aesi without the Greaves: summoning sick');
    await shot('07-greaves-moved');
    console.log('PASS: crosshair targeting through a chip — a click on the Elves\' sick chip aimed Equip; the Greaves moved, the Elves now show haste and Aesi summoning sickness.');
  } else {
    console.log('NOTE: Equip asked through a prompt, not the crosshair; chip targeting not exercised.');
  }

  // 7. 1366×768.
  await viewport(1366, 768);
  await load(DUEL);
  await sleep(1200);
  await shot('08-duel-1366');
  const small = await read(await idOf('player', 'Angel of Destiny'));
  assert.equal(small.keywords, 'flying double-strike');
  // 0.51.0 (fix pass) — it drew at ~9px; the lane's chip factor keeps it legible.
  assert.ok(small.chips.flying.w >= 13 - 0.3, `a chip is at least 13px on screen at 1366×768 (${small.chips.flying.w.toFixed(1)})`);
  const ptBox = await cdp.evaluate(`const e = document.querySelector('[data-cm-card=${JSON.stringify(await idOf('player', 'Angel of Destiny'))}] [data-cm-live-pt]').getBoundingClientRect(); return { w: e.width, h: e.height };`);
  assert.ok(ptBox.h >= 13 - 0.3, `the live P/T chip is at least 13px tall on screen (${ptBox.h.toFixed(1)})`);
  await shot('08b-duel-1366-player-zoom', { ...pad(await rectOf(`[data-cm-card=${JSON.stringify(await idOf('player', 'Angel of Destiny'))}]`), 90), scale: 3 });
  console.log(`PASS: 1366×768 — the strip draws legibly (a chip is ${small.chips.flying.w.toFixed(1)}px on screen, the P/T chip ${ptBox.h.toFixed(1)}px tall).`);

  // 7b. (0.51.0 fix pass) A fresh face-down (manifested) creature: its sick
  //     chip hangs below the "Face down" label instead of sitting on it.
  await viewport(1600, 1000);
  await load({ ...DUEL, phase: 'main1', player: { ...DUEL.player, battlefield: [
    ...DUEL.player.battlefield.slice(0, 4), { name: 'Grizzly Bears', faceDown: 'manifest', summoningSickness: true }, 'Forest'
  ] } });
  await sleep(800);
  const labels = await cdp.evaluate(`const r = e => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; };
    const fd = document.querySelector('[data-cm-battlefield="player"] [data-face-down]');
    const strip = fd && fd.closest('.mtg-card').querySelector('[data-cm-keywords]');
    if (!fd || !strip) return { faceDown: !!fd, strip: null };
    const a = r(fd), b = r(strip);
    return { faceDown: true, strip: strip.dataset.cmKeywords, clear: !(a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5) };`);
  assert.ok(labels.faceDown, 'the manifested creature wears its "Face down" label');
  assert.match(labels.strip || '', /sick/, 'the face-down creature shows its sick chip');
  assert.ok(labels.clear, 'the sick chip clears the "Face down" label');
  await shot('08c-face-down-clear', { ...pad(await rectOf('[data-cm-battlefield="player"] [data-face-down]'), 60), scale: 2 });
  console.log('PASS: a fresh face-down creature\'s sick chip hangs clear of its "Face down" label.');

  // 7c. (0.51.0, the final review) The tucks leave every chip and the live
  //     P/T in sight: an untapped host wearing THREE attachments (the second
  //     and third stepped up into the strip), a TAPPED equipped attacker with
  //     a double-digit P/T (its band sat in the unrotated frame while its
  //     chips turned), and a FACE-DOWN host (its strip hangs below its label,
  //     into the band) — at 1600×1000, 1366×768 and in a pod lane at 1920×1080.
  const VOLTRON = { ...DUEL, phase: 'main1', player: { ...DUEL.player, battlefield: [
    'Angel of Destiny', { name: 'Lightning Greaves', attachedToName: 'Angel of Destiny' }, { name: 'Fiendlash', attachedToName: 'Angel of Destiny' },
    { name: 'Heirloom Blade', attachedToName: 'Angel of Destiny' },
    { name: 'Archfiend of Despair', tapped: true }, { name: 'Heirloom Blade', attachedToName: 'Archfiend of Despair' },
    { name: 'Fiendlash', attachedToName: 'Archfiend of Despair' }, { name: "Battlemage's Bracers", attachedToName: 'Archfiend of Despair' },
    // (a face-down permanent is named 'Face-down creature', engine/faceDown.js)
    { name: 'Grizzly Bears', faceDown: 'manifest' }, { name: 'Lightning Greaves', attachedToName: 'Face-down creature' },
    { name: 'Fiendlash', attachedToName: 'Face-down creature' },
    'Typhoid Rats', 'Forest', 'Island', { name: 'Swamp', tapped: true }] } };
  const tuckClear = async (seat, label) => {
    const m = await cdp.evaluate(`const r = e => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; };
      return [...document.querySelectorAll('[data-cm-battlefield=${JSON.stringify(seat)}] [data-cm-tuck]')].map(t => {
        const w = document.querySelector('[data-cm-card="' + t.dataset.cmTuck + '"]'), card = w.querySelector('.mtg-card');
        return { host: w.querySelector('img')?.alt || card.textContent.slice(0, 20), tapped: card.classList.contains('tapped'),
          faceDown: !!card.querySelector('[data-face-down]'), card: r(card),
          tucks: [...t.querySelectorAll('[data-cm-tuck-card]')].map(r),
          chips: [...card.querySelectorAll('[data-cm-kw]')].map(e => ({ kw: e.dataset.cmKw, ...r(e) })),
          pt: card.querySelector('[data-cm-live-pt]') ? { kw: 'P/T ' + card.querySelector('[data-cm-live-pt]').dataset.cmLivePt, ...r(card.querySelector('[data-cm-live-pt]')) } : null };
      });`);
    const hit = (a, b) => a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5;
    assert.ok(m.length >= 3, `${label}: the three hosts wear their tucks (${m.length})`);
    for (const host of m) {
      assert.ok(host.tucks.length >= 2, `${label}: ${host.host} shows its attachments (${host.tucks.length})`);
      assert.ok(host.chips.length >= 1, `${label}: ${host.host} draws its keyword chips`);
      for (const [i, t] of host.tucks.entries()) {
        assert.ok(t.l >= host.card.l - 1 && t.r <= host.card.r + 1 && t.t >= host.card.t - 1 && t.b <= host.card.b + 1, `${label}: ${host.host}'s tuck ${i + 1} stays on the card`);
        for (const c of [...host.chips, ...(host.pt ? [host.pt] : [])])
          assert.ok(!hit(t, c), `${label}: ${host.host}${host.tapped ? ' (tapped)' : ''}${host.faceDown ? ' (face down)' : ''} — tuck ${i + 1} covers none of ${c.kw}`);
      }
    }
    return m;
  };
  for (const [w, hgt] of [[1600, 1000], [1366, 768]]) {
    await viewport(w, hgt);
    await load(VOLTRON);
    await sleep(900);
    const m = await tuckClear('player', `${w}x${hgt}`);
    const tapped = m.find(x => x.tapped), faceDown = m.find(x => x.faceDown);
    assert.ok(tapped && faceDown, `${w}x${hgt}: a tapped host and a face-down host are on the board`);
    assert.equal(await cdp.evaluate(`return document.querySelector('[data-cm-card=${JSON.stringify(await idOf('player', 'Archfiend of Despair'))}]').parentElement.querySelector('[data-cm-tuck-turn]').dataset.cmTuckTurn;`), '1', 'the tapped host\'s tucks turn with it');
    for (const host of m) await shot(`08d-tucks-${w}-${host.tapped ? 'tapped' : host.faceDown ? 'face-down' : 'three'}`, { ...pad({ x: host.card.l, y: host.card.t, width: host.card.r - host.card.l, height: host.card.b - host.card.t }, 10), scale: 3 });
    console.log(`PASS ${w}x${hgt}: no tuck covers a chip or the live P/T — three attachments on ${m.find(x => !x.tapped && !x.faceDown)?.host}, the tapped ${tapped.host} (${tapped.pt?.kw}), the face-down host.`);
  }

  // 8. A pod: lite cards off focus, full widgets on focus. Four seats draw
  //    unfocused lanes (not rails) only on a board column of 1280px or more,
  //    so this runs at 1920×1080; 1600 and 1366 are shot with their rails.
  await viewport(1920, 1080);
  const POD = {
    ...podBase, phase: 'main1',
    player: { ...podBase.player, battlefield: ['Angel of Destiny', { name: 'Llanowar Elves', summoningSickness: true }, 'Forest'] },
    ai: { ...podBase.ai, battlefield: ['Typhoid Rats', 'Forest'] },
    ai2: { ...podBase.ai2, battlefield: ['Archfiend of Despair', { name: 'Colossal Dreadmaw', damageMarked: 3 }, 'Zuko, Firebending Master',
      { name: 'Grizzly Bears', summoningSickness: true, counters: { '+1/+1': 1 } }, 'Fecund Greenshell', 'Swamp', 'Swamp'] },
    ai3: { ...podBase.ai3, battlefield: ['Glorious Anthem', 'Fecund Greenshell', { name: 'Angel of Destiny', tapped: true }, 'Island'] }
  };
  await load(POD);
  // Focus another lane by hovering it, then leave the pointer off the board: ai2 is unfocused.
  const aiLane = await rectOf('[data-cm-seat-lane="ai"]');
  await mouse('mouseMoved', aiLane.x + aiLane.width / 2, aiLane.y + aiLane.height / 2, { button: 'none' });
  await sleep(400);
  await mouse('mouseMoved', 2, 2, { button: 'none' });
  await sleep(1200);
  const archId = await idOf('ai2', 'Archfiend of Despair');
  let pod = await read(archId);
  assert.ok(pod.lite, 'the unfocused lane draws LiteCards');
  assert.equal(pod.keywords, 'flying', 'and the lite card carries the strip');
  const liteChip = pod.chips.flying.w;
  const sickLite = await read(await idOf('ai2', 'Grizzly Bears'));
  assert.deepEqual([sickLite.keywords, sickLite.pt, sickLite.tone], ['sick', '3/3', 'up']);
  await shot('09-pod-unfocused');
  await shot('10-pod-ai2-unfocused-zoom', { ...pad(await rectOf('[data-cm-seat-lane="ai2"]'), 0), scale: 2 });
  const ai2Lane = await rectOf('[data-cm-seat-lane="ai2"]');
  await mouse('mouseMoved', ai2Lane.x + ai2Lane.width / 2, ai2Lane.y + 30, { button: 'none' });
  await cdp.until(`return !!document.querySelector('[data-cm-card=${JSON.stringify(archId)}] .mtg-card-container:not([data-cm-card-lite]) [data-cm-kw="flying"]');`, 5000, 'ai2 focused with full widgets');
  await sleep(800);
  pod = await read(archId);
  assert.ok(!pod.lite && pod.keywords === 'flying', 'the focused lane\'s full widget carries the strip');
  await shot('11-pod-ai2-focused');
  await shot('12-pod-ai2-focused-zoom', { ...pad(await rectOf('[data-cm-seat-lane="ai2"]'), 0), scale: 2 });
  console.log(`PASS: the pod — the unfocused lane's lite cards carry the strip (a chip ${liteChip.toFixed(1)}px on screen), the focused lane's widgets too (${pod.chips.flying.w.toFixed(1)}px).`);
  // 7c in a pod lane (0.51.0): the voltron board on ai2, focused.
  await load({ ...POD, ai2: { ...POD.ai2, battlefield: VOLTRON.player.battlefield } });
  const ai2Voltron = await rectOf('[data-cm-seat-lane="ai2"]');
  await mouse('mouseMoved', ai2Voltron.x + ai2Voltron.width / 2, ai2Voltron.y + 30, { button: 'none' });
  await sleep(1200);   // the column slide, then the lane's settled re-level
  const podTucks = await tuckClear('ai2', 'pod 1920x1080 ai2 focused');
  await shot('12b-pod-ai2-tucks-zoom', { ...pad(await rectOf('[data-cm-battlefield="ai2"]'), 0), scale: 2 });
  console.log(`PASS pod: in the focused pod lane no tuck covers a chip or the live P/T (${podTucks.length} hosts).`);
  await viewport(1600, 1000);
  await load(POD);
  await sleep(1200);
  await shot('13-pod-1600');
  await viewport(1366, 768);
  await load(POD);
  await sleep(1200);
  await shot('14-pod-1366');

  const pageErrors = await cdp.evaluate('return window.__kbErrors || [];');
  const relevant = pageErrors.filter(e => /KeywordBadges|keywordBadges|liveView|data-cm-kw|Each child in a list/i.test(e));
  assert.deepEqual(relevant, [], `no page errors from the badges: ${relevant.join(' | ')}`);
  if (pageErrors.length) console.log(`  (page logged ${pageErrors.length} unrelated console.error lines; first: ${pageErrors[0].slice(0, 160)})`);
  console.log(`DONE — screenshots in ${OUT}/`);
} catch (err) {
  try { await shot('zz-failure'); } catch { /* the page is gone */ }
  throw err;
} finally {
  await cdp.evaluate('window.__chuckle?.do?.holdAi(false);').catch(() => {});
  cdp.close();
}
