// scripts/drive-lane-polish.mjs — the 0.51.0 lane and board polish through
// the REAL table (scenarios/lane-polish.json).
//
// Checked, with the rules on:
//   1. the two-seat board — seven non-land permanents and five lands a side,
//      some tapped, a tapped land stack — at 1366x768, 1600x1000 and
//      1920x1080: every permanent of BOTH lanes is inside its lane's visible
//      battlefield (no scrolling: laneDensity.js picks the scale), no two
//      cards overlap (a tapped card gets `tapPad` more room), and the
//      nameplate covers none of the zone piles; my own lane in a pod fits too;
//      1b. (0.51.0 fix pass) a BUSY board — ten non-lands with an equipped and
//      an enchanted creature, seven lands with a tapped stack — in a duel and
//      in a pod at the same three sizes: every permanent of EVERY lane (mine
//      and each opponent's, pod lanes included; a pod's 64px rails scroll by
//      design and are skipped) is inside its lane's visible box, no nameplate
//      covers a card or a pile, each tucked attachment sits inside its host's
//      drawn card below its art, and the keyword chips draw at 13px or more;
//      1c. the block arrow follows its cards through a re-level with no window
//      resize (an attachment fanned out) and through window resizes;
//      1d. (0.51.0, final review) my piles two rows of two at 1600 and 1920,
//      one row at 1366; the battlefield boxes keep their size and level when
//      the turn passes; a pod focus change re-renders each lane a few times
//      and re-levels it once; four seats at 1366x768 keep a table-talk
//      message area; the table speed reads the same in the menu and settings;
//   2. my lane outside sandbox: two columns (no Untap all, no Exit, no
//      Appearance), the library pile opens the library tools instead of
//      drawing, and the tools' "Draw 1 (manual)" draws one card;
//   3. the manual life ± buttons show on the nameplate's hover, and a run of
//      clicks logs ONE line with its start and end;
//   4. "Settings & Judge": turning the rules off asks first;
//   5. a stack with a trigger and two spells: the tiles do not overlap, the
//      trigger shows its source's art and a TRIGGER chip, the hint is calm,
//      and "Resolve manually…" asks first;
//   6. the game log through an AI turn: step dividers in persona names, no
//      raw "DECLAREATTACKERS", and a log scrolled up stays where it is with a
//      "↓ N new" pill;
//   7. the library search's input clear of its checkbox, the VALID TARGET
//      badge only while the list also shows cards you cannot take;
//   8. a pay gate (Piru's ransom) reads "Pay {R}{W}{B}" and a double-click on
//      the option resolves it;
//   9. the mulligan screen's short rule and its land / spell count.
// Screenshots go to output/lane-polish/ — LOOK at them.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { connect, openApp, sleep, REPO_ROOT } from './lib/cdp.mjs';

const fixture = async name => JSON.parse(await readFile(new URL(`../src/engine/__tests__/fixtures/${name}.json`, import.meta.url), 'utf8')).cards;
// 0.51.0 (fix pass) — the busy board's cards, from the fixtures that carry them.
const BUSY_FIXTURES = ['edhrec-trigger-doublers-191', 'edhrec-cast-conditions', 'edhrec-arrivals-167', 'edhrec-conditions-144', 'edhrec-banding',
  'cleanup-priority', 'edhrec-bending-217', 'edhrec-conditional-148', 'edhrec-attached-damage', 'edhrec-casualties-139', 'edhrec-attacks-166',
  'edhrec-lands-170', 'edhrec-activations-186'];
const scenario = async name => JSON.parse(await readFile(new URL(`../scenarios/${name}.json`, import.meta.url), 'utf8'));
const base = await scenario('lane-polish');
const piru = await scenario('piru-ransom');
const OUT = `${REPO_ROOT}/output/lane-polish`;

// The board draws IMAGES, the way a real game does: each of this board's
// cards gets a small generated face (its name, type and P/T on a tint of its
// colours), so the scales and the art paths are the ones a player sees.
const TINT = { W: '#d6cfa8', U: '#2f6fd0', B: '#5b4a6e', R: '#c8553a', G: '#3c8a4c' };
const esc = s => String(s || '').replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const face = card => {
  const colours = (card.colors?.length ? card.colors : card.colorIdentity) || [];
  const a = TINT[colours[0]] || '#6b7280', b = TINT[colours[1]] || '#110d18';
  const pt = card.power != null && card.toughness != null ? `<rect x="88" y="160" width="36" height="16" rx="4" fill="rgba(0,0,0,0.6)"/><text x="106" y="172" text-anchor="middle" font-size="10" font-weight="700" fill="#f8fafc">${esc(card.power)}/${esc(card.toughness)}</text>` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 182"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>`
    + `<rect width="130" height="182" rx="8" fill="url(#g)"/><rect x="5" y="5" width="120" height="17" rx="3" fill="rgba(0,0,0,0.55)"/>`
    + `<text x="9" y="17" font-family="sans-serif" font-size="9" font-weight="700" fill="#f1f5f9">${esc(card.name.slice(0, 22))}</text>`
    + `<rect x="5" y="104" width="120" height="14" rx="3" fill="rgba(0,0,0,0.45)"/><text x="9" y="114" font-family="sans-serif" font-size="7" fill="#e2e8f0">${esc((card.typeLine || '').slice(0, 30))}</text>${pt}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};
const named = new Set();
const collect = spec => {
  for (const section of Object.values(spec)) {
    if (!section || typeof section !== 'object') continue;
    for (const zone of ['battlefield', 'hand', 'graveyard', 'library']) for (const c of section[zone] || []) named.add(typeof c === 'string' ? c : c.name);
    if (section.commander) named.add(section.commander);
  }
};
collect(base);
// 0.51.0 (fix pass) — the BUSY board (1b, 1c): ten non-lands, Aesi wearing
// Lightning Greaves and a Fecund Greenshell under Darksteel Mutation among
// them, and seven lands — a tapped stack of two Swamps among them.
const lib = l => ({ library: Array(30).fill(l) });
const BUSY_MINE = [{ name: 'Aesi, Tyrant of Gyre Strait', isCommander: true }, { name: 'Lightning Greaves', attachedToName: 'Aesi, Tyrant of Gyre Strait' },
  { name: 'Llanowar Elves', summoningSickness: true }, { name: 'Archfiend of Despair', tapped: true }, 'Angel of Destiny', 'Typhoid Rats',
  { name: 'Colossal Dreadmaw', damageMarked: 2 }, { name: 'Grizzly Bears', counters: { '+1/+1': 2 } }, 'Zuko, Firebending Master', 'Sol Ring',
  'Fecund Greenshell', { name: 'Darksteel Mutation', attachedToName: 'Fecund Greenshell' },
  'Forest', 'Forest', { name: 'Swamp', tapped: true }, { name: 'Swamp', tapped: true }, 'Island', 'Island', 'Command Tower'];
const BUSY_THEIRS = ['Glorious Anthem', 'Fecund Greenshell', { name: 'Grizzly Bears', summoningSickness: true }, 'Archfiend of Despair',
  { name: 'Darksteel Mutation', attachedToName: 'Archfiend of Despair' }, 'Serra Angel', 'Shivan Dragon',
  'Forest', 'Forest', 'Swamp', { name: 'Swamp', tapped: true }, 'Mountain', 'Plains'];
const HAND = ['Faithless Looting', 'Rampant Growth', 'Mountain', 'Chaos Dragon', 'Shivan Hellkite', 'Sol Ring', 'Forest'];
const busyDuel = { name: 'lane-polish-busy', turn: 7, phase: 'main1', activePlayer: 'player', priority: 'player',
  player: { ...lib('Forest'), hand: HAND, battlefield: BUSY_MINE }, ai: { ...lib('Swamp'), hand: ['Swamp', 'Swamp', 'Swamp'], battlefield: BUSY_THEIRS } };
const busyPod = { ...busyDuel, seats: [{ id: 'player', kind: 'human' }, { id: 'ai', kind: 'ai', personaId: 'chandra' }, { id: 'ai2', kind: 'ai', personaId: 'jace' }, { id: 'ai3', kind: 'ai', personaId: 'liliana' }],
  ai: { ...lib('Swamp'), hand: ['Swamp'], battlefield: BUSY_THEIRS },
  ai2: { ...lib('Swamp'), battlefield: ['Typhoid Rats', { name: 'Grizzly Bears', tapped: true }, 'Llanowar Elves', 'Colossal Dreadmaw', 'Swamp', 'Swamp', 'Mountain', 'Plains'] },
  ai3: { ...lib('Island'), battlefield: ['Zuko, Firebending Master', 'Angel of Destiny', { name: 'Colossal Dreadmaw', counters: { '+1/+1': 1 } }, 'Sol Ring', 'Island', 'Island', 'Forest'] } };
collect({ a: busyDuel.player, b: busyDuel.ai, c: busyPod.ai2, d: busyPod.ai3 });
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), ai_seat_configs_v1: '{}', player_seat_ai: '0',
  table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false' };
// 0.51.0 (fix pass) — a long name and title on my plate, which must shorten to its column rather than cover a card.
storage.chucklemagic_preferences_v1 = JSON.stringify({ theme: 'obsidian', playerProfile: { name: 'Planeswalker Extraordinaire', title: 'Keeper of Questionable Combos' } });
const stored = new Set();
for (const c of [...await fixture('included-precons'), ...await fixture('deck-d-ransom'), ...(await Promise.all(BUSY_FIXTURES.map(fixture))).flat()]) {
  const key = 'scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (stored.has(key)) continue;
  stored.add(key);
  storage[key] = JSON.stringify({ ...c, imageUrl: named.has(c.name) ? face(c) : null });
}

const cdp = await connect();
const raw = () => cdp.evaluate('return window.__chuckle.state;');
const act = js => cdp.evaluate(`return window.__chuckle.do.${js};`);
const load = async (spec) => {
  const r = await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(spec)});`);
  assert.equal(r?.ok, true, `the board loads (${JSON.stringify(r?.errors || r)})`);
  await act('holdAi(true)');
  await sleep(500);
};
const viewport = async (width, height) => {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await sleep(400);
};
const shot = async name => {
  await mkdir(OUT, { recursive: true });
  const r = await cdp.send('Page.captureScreenshot', { format: 'png' });
  await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64'));
};
const mouse = (x, y, type = 'mouseMoved', extra = {}) => cdp.send('Input.dispatchMouseEvent', { type, x, y, ...extra });
const click = text => cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith(${JSON.stringify(text)}));if(!b)throw Error('no button '+${JSON.stringify(text)});b.click();`);
const intersects = (a, b, slack = 1) => a.l < b.r - slack && b.l < a.r - slack && a.t < b.b - slack && b.t < a.b - slack;

// Every permanent's DRAWN box (the rotated `.mtg-card`), the lane's VISIBLE
// box (its battlefield cut by every ancestor that clips — the lane itself, a
// pod row — and by the window), how far it would scroll, the drawn scale;
// for a column lane, its nameplate and zone piles; each tucked attachment
// with its host's drawn box; each keyword chip's on-screen size.
// 0.51.0 (fix pass) — every lane, pod lanes included (they carry
// `data-cm-battlefield` now); the plate is in the lane's side column.
const measure = seat => cdp.evaluate(`
  const rect = e => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; };
  const field = document.querySelector('[data-cm-battlefield="${seat}"]');
  if (!field) return null;
  let vis = { l: 0, t: 0, r: innerWidth, b: innerHeight };
  for (let p = field; p && p !== document.body; p = p.parentElement) {
    const cs = getComputedStyle(p);
    if (p === field || cs.overflowX !== 'visible' || cs.overflowY !== 'visible') {
      const b = rect(p); vis = { l: Math.max(vis.l, b.l), t: Math.max(vis.t, b.t), r: Math.min(vis.r, b.r), b: Math.min(vis.b, b.b) };
    }
  }
  const nameOf = w => w.querySelector('img')?.alt || w.textContent.slice(0, 24);
  const cards = [...field.querySelectorAll('[data-cm-card]')].map(w => {
    const card = w.querySelector('.mtg-card');
    return { id: w.dataset.cmCard, name: nameOf(w), tapped: card.classList.contains('tapped'), transform: w.style.transform, ...rect(card) };
  });
  const tucks = [...field.querySelectorAll('[data-cm-tuck-card]')].map(t => {
    const host = field.querySelector('[data-cm-card="' + t.closest('[data-cm-tuck]').dataset.cmTuck + '"] .mtg-card');
    return { name: t.querySelector('img')?.alt || '?', host: host ? { name: nameOf(host.closest('[data-cm-card]')), ...rect(host) } : null, ...rect(t) };
  });
  // (a tapped card is drawn at 0.92 — .mtg-card.tapped — so its chips are measured against that)
  const chips = [...field.querySelectorAll('[data-cm-kw]')].map(e => { const b = e.getBoundingClientRect();
    return Math.min(b.width, b.height) / (e.closest('.mtg-card')?.classList.contains('tapped') ? 0.92 : 1); });
  const lane = field.closest('[data-cm-seat-lane]') || field.parentElement;
  const side = lane.querySelector('[data-cm-lane-side]');
  const plate = side ? side.querySelector('.player-nameplate') : null;
  const piles = side ? [...side.querySelectorAll('[data-cm-zone-piles] > *')].map(rect) : [];
  return { box: rect(field), vis, scroll: field.scrollHeight - field.clientHeight, cards, tucks, chips,
    columns: getComputedStyle(lane).gridTemplateColumns.split(' ').length, plate: plate ? rect(plate) : null, piles };`);

const checkLane = async (seat, label, { overlap = true } = {}) => {
  const m = await measure(seat);
  assert.ok(m, `${label}: ${seat}'s battlefield is drawn`);
  assert.ok(m.cards.length > 0, `${label}: ${seat}'s lane has permanents`);
  assert.ok(m.scroll <= 1, `${label}: ${seat}'s battlefield does not scroll (overflow ${m.scroll}px)`);
  const v = m.vis;
  for (const c of m.cards) {
    assert.ok(c.l >= v.l - 1 && c.r <= v.r + 1 && c.t >= v.t - 1 && c.b <= v.b + 1,
      `${label}: ${seat}'s ${c.name} (${Math.round(c.l)},${Math.round(c.t)})–(${Math.round(c.r)},${Math.round(c.b)}) is inside the lane's visible box (${Math.round(v.l)},${Math.round(v.t)})–(${Math.round(v.r)},${Math.round(v.b)})`);
  }
  if (overlap) for (let i = 0; i < m.cards.length; i += 1) for (let j = i + 1; j < m.cards.length; j += 1) {
    const a = m.cards[i], b = m.cards[j];
    assert.ok(!intersects(a, b), `${label}: ${seat}'s ${a.name}${a.tapped ? ' (tapped)' : ''} and ${b.name}${b.tapped ? ' (tapped)' : ''} do not overlap`);
  }
  if (m.plate) {
    for (const p of m.piles) assert.ok(!intersects(m.plate, p), `${label}: ${seat}'s nameplate covers none of the zone piles`);
    for (const c of m.cards) assert.ok(!intersects(m.plate, c), `${label}: ${seat}'s nameplate covers none of the cards (${c.name})`);
  }
  for (const t of m.tucks) {
    assert.ok(t.host, `${label}: ${seat}'s tucked ${t.name} has its host`);
    const h = t.host, hh = h.b - h.t;
    assert.ok(t.l >= h.l - 1 && t.r <= h.r + 1 && t.b <= h.b + 1, `${label}: ${seat}'s tucked ${t.name} stays inside ${h.name}'s card`);
    assert.ok(t.t >= h.t + hh * 0.45, `${label}: ${seat}'s tucked ${t.name} leaves ${h.name}'s name and art clear (top ${Math.round(t.t - h.t)} of ${Math.round(hh)})`);
  }
  return m;
};
// Every lane on the table: the column lanes and a pod's lanes (its rails
// scroll their thumbnails by design).
const checkAllLanes = async (label, opts) => {
  const seats = await cdp.evaluate(`return [...document.querySelectorAll('[data-cm-battlefield]')].map(e => e.dataset.cmBattlefield);`);
  const out = {};
  for (const seat of seats) out[seat] = await checkLane(seat, label, opts);
  return out;
};

try {
  await viewport(1600, 1000);
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');
  await act('holdAi(true)');

  // 1. The board fits, at three window sizes.
  for (const [w, h] of [[1366, 768], [1600, 1000], [1920, 1080]]) {
    await viewport(w, h);
    await load(base);
    await mouse(4, 4);
    await sleep(300);
    await shot(`01-board-${w}x${h}`);
    const { player: mine, ai: theirs } = await checkAllLanes(`${w}x${h}`);
    const tappedCount = [...mine.cards, ...theirs.cards].filter(c => c.tapped).length;
    assert.ok(tappedCount >= 5, `${w}x${h}: the tapped cards are drawn tapped (${tappedCount})`);
    console.log(`PASS ${w}x${h}: both lanes fit without scrolling (mine ${mine.cards[0].transform}, theirs ${theirs.cards[0].transform}); ${mine.cards.length + theirs.cards.length} permanents, ${tappedCount} tapped, none overlapping; the nameplates clear the piles.`);
  }
  // …and my lane in a pod (the camera seat keeps the column layout).
  await viewport(1600, 1000);
  await load({ ...base, seats: [{ id: 'player', kind: 'human' }, { id: 'ai', kind: 'ai', personaId: 'chandra' }, { id: 'ai2', kind: 'ai', personaId: 'jace' }, { id: 'ai3', kind: 'ai', personaId: 'liliana' }],
    ai2: { library: ['Island', 'Island', 'Island'], battlefield: ['Island', 'Island', 'Dream Pillager'] }, ai3: { library: ['Plains', 'Plains'], battlefield: ['Plains', 'Sun Titan'] } });
  await mouse(4, 4);
  await sleep(300);
  await shot('02-pod-1600x1000');
  const podLanes = await checkAllLanes('pod 1600x1000');
  console.log(`PASS pod: every lane fits (${Object.keys(podLanes).join(', ')}).`);

  // 1b. (0.51.0 fix pass) The busy board, in a duel and in a pod, at three sizes.
  for (const [mode, spec] of [['duel', busyDuel], ['pod', busyPod]]) {
    for (const [w, h] of [[1366, 768], [1600, 1000], [1920, 1080]]) {
      await viewport(w, h);
      await load(spec);
      await mouse(4, 4);
      await sleep(500);
      await shot(`01b-busy-${mode}-${w}x${h}`);
      const lanes = await checkAllLanes(`busy ${mode} ${w}x${h}`);
      const all = Object.values(lanes);
      const tucks = all.reduce((n, m) => n + m.tucks.length, 0);
      const chips = all.flatMap(m => m.chips);
      assert.ok(tucks >= 3, `busy ${mode} ${w}x${h}: the tucked attachments are drawn (${tucks})`);
      assert.ok(Math.min(...chips) >= 13 - 0.3, `busy ${mode} ${w}x${h}: every keyword chip is at least 13px on screen (smallest ${Math.min(...chips).toFixed(1)})`);
      console.log(`PASS busy ${mode} ${w}x${h}: ${all.reduce((n, m) => n + m.cards.length, 0)} permanents in ${all.length} lanes all visible (${Object.entries(lanes).map(([seat, m]) => `${seat} ${m.cards[0].transform}`).join(', ')}); ${tucks} tucks inside their hosts; chips ≥ ${Math.min(...chips).toFixed(1)}px; no plate over a card or pile.`);
    }
  }

  // …and with the combat bar up (my declare attackers) at 1366x768: the
  // mutated Archfiend's top edge was cut by its lane's border there.
  await viewport(1366, 768);
  await load({ ...busyDuel, phase: 'declareAttackers' });
  await mouse(4, 4);
  await sleep(500);
  assert.ok(await cdp.evaluate(`return !!document.querySelector('[data-cm-combat-bar]');`), 'the combat bar is up');
  await shot('01b-busy-declare-attackers-1366x768');
  await checkAllLanes('busy declare attackers 1366x768');
  console.log('PASS busy declare attackers 1366x768: with the combat bar up, every permanent of both lanes is visible — the mutated Archfiend included.');

  // 1c. The block arrow follows its cards: a re-level with no window resize
  //     (an attachment fanned out under my lane's Aesi), then window resizes.
  await viewport(1600, 1000);
  await load({ ...busyDuel, phase: 'declareBlockers', activePlayer: 'ai', priority: 'player', attackersDeclared: true,
    ai: { ...busyDuel.ai, battlefield: [...BUSY_THEIRS.filter(c => (c.name || c) !== 'Serra Angel'), { name: 'Serra Angel', attacking: true, tapped: true, blockedBy: ['Angel of Destiny'] }] } });
  await mouse(4, 4);
  await sleep(600);
  const ids = await cdp.evaluate(`const s=window.__chuckle.state;return {blocker:s.playerBattlefield.find(c=>c.name==='Angel of Destiny').instanceId,attacker:s.aiBattlefield.find(c=>c.name==='Serra Angel').instanceId,aesi:s.playerBattlefield.find(c=>c.name==='Aesi, Tyrant of Gyre Strait').instanceId};`);
  const arrowOff = () => cdp.evaluate(`const l=document.querySelector('svg line[marker-end="url(#cm-block-arrow)"]');if(!l)return null;
    const c=id=>{const b=document.querySelector('[data-cm-card="'+id+'"]').getBoundingClientRect();return {x:b.left+b.width/2,y:b.top+b.height/2};};
    const a=c(${JSON.stringify(ids.attacker)}),f=c(${JSON.stringify(ids.blocker)});
    return {head:Math.round(Math.hypot(+l.getAttribute('x2')-a.x,+l.getAttribute('y2')-a.y)),tail:Math.round(Math.hypot(+l.getAttribute('x1')-f.x,+l.getAttribute('y1')-f.y)),scale:document.querySelector('[data-cm-card="'+${JSON.stringify(ids.blocker)}+'"]').style.transform};`);
  const arrowFollows = async label => {
    await sleep(700);
    const off = await arrowOff();
    assert.ok(off, `${label}: the block arrow is drawn`);
    assert.ok(off.head <= 3 && off.tail <= 3, `${label}: the block arrow ends on its cards (head ${off.head}px, tail ${off.tail}px off at ${off.scale})`);
    return off;
  };
  const first = await arrowFollows('1600x1000');
  await cdp.evaluate(`[...document.querySelector('[data-cm-card=${JSON.stringify(ids.aesi)}]').querySelectorAll('span')].find(e=>/✦/.test(e.textContent)).click();`);
  const fanned = await arrowFollows('an attachment fanned out (no window resize)');
  assert.notEqual(fanned.scale, first.scale, `fanning the attachment out re-levelled my lane (${first.scale} → ${fanned.scale})`);
  await shot('01c-block-arrow-fanned');
  await cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.title==='Collapse').click();`);
  await arrowFollows('the attachment collapsed');
  await viewport(1366, 768);
  await arrowFollows('resized to 1366x768');
  await shot('01c-block-arrow-1366x768');
  await viewport(1600, 1000);
  await arrowFollows('back to 1600x1000');
  console.log(`PASS arrows: the block arrow stays on Angel of Destiny → Serra Angel through a re-level with no window resize (${first.scale} → ${fanned.scale}) and two window resizes.`);

  // 1d. (0.51.0, the final review)
  //   - my full-size piles are two rows of two at 1600 and 1920 (Exile
  //     dropped alone onto a second row), one row on the short 1366 lane;
  //   - a lane's battlefield box keeps its size when the turn passes (the
  //     active border went 1px → 2px, so a board at a level boundary
  //     re-levelled every turn);
  //   - a pod focus change re-levels each lane ONCE, to its settled box (the
  //     observer fired on every frame of the 0.4 s column slide: ~12 renders
  //     a lane and two or three sizes on the way);
  //   - four seats at 1366x768: the table talk keeps a message area (the
  //     seat chips wrapped and squeezed it to ~20px);
  //   - the table speed reads the same in the ⋯ menu and in the settings.
  // (rows by the items' vertical centres: they are centred in their row)
  const pileRows = () => cdp.evaluate(`const mids=[...document.querySelectorAll('[data-cm-zone-piles="player"] > *')].map(e=>{const b=e.getBoundingClientRect();return b.top+b.height/2;}).sort((a,b)=>a-b);
    const rows=[];let last=-Infinity;for(const m of mids){if(m-last>8)rows.push(0);rows[rows.length-1]+=1;last=m;}return rows;`);
  for (const [w, h, want] of [[1600, 1000, [2, 2]], [1920, 1080, [2, 2]], [1366, 768, [4]]]) {
    await viewport(w, h);
    await load(busyDuel);
    await mouse(4, 4);
    await sleep(300);
    assert.deepEqual(await pileRows(), want, `${w}x${h}: my piles sit ${want.length === 1 ? 'in one row' : 'two rows of two'}`);
  }
  await viewport(1600, 1000);
  const fieldBoxes = () => cdp.evaluate(`return Object.fromEntries([...document.querySelectorAll('[data-cm-battlefield]')].map(e=>[e.dataset.cmBattlefield, e.clientWidth+'x'+e.clientHeight+' '+e.querySelector('[data-cm-card]')?.style.transform]));`);
  await load(busyDuel);
  await mouse(4, 4);
  await sleep(500);
  const myTurn = await fieldBoxes();
  await load({ ...busyDuel, activePlayer: 'ai', priority: 'ai' });
  await mouse(4, 4);
  await sleep(500);
  const theirTurn = await fieldBoxes();
  assert.deepEqual(theirTurn, myTurn, `the battlefield boxes keep their size and level when the turn passes (${JSON.stringify(myTurn)} vs ${JSON.stringify(theirTurn)})`);
  // the focus change, on a pod whose three opponents are all busy
  const HEAVY = [...BUSY_THEIRS, 'Typhoid Rats', 'Llanowar Elves', 'Angel of Destiny', 'Island'];
  await viewport(1920, 1080);
  await load({ ...busyPod, ai: { ...busyPod.ai, battlefield: HEAVY }, ai2: { ...busyPod.ai2, battlefield: HEAVY }, ai3: { ...busyPod.ai3, battlefield: HEAVY } });
  const laneMid = seat => cdp.evaluate(`const b=document.querySelector('[data-cm-battlefield=${JSON.stringify(seat)}]').getBoundingClientRect();return {x:b.left+b.width/2,y:b.top+b.height/2};`);
  const fromLane = await laneMid('ai');
  await mouse(fromLane.x, fromLane.y);
  await sleep(1200);
  await cdp.evaluate(`window.__lp={on:true,scales:{ai:[],ai2:[]}};const tick=()=>{for(const s of ['ai','ai2']){const t=document.querySelector('[data-cm-battlefield='+JSON.stringify(s)+'] [data-cm-card]')?.style.transform;const a=window.__lp.scales[s];if(a[a.length-1]!==t)a.push(t);}if(window.__lp.on)requestAnimationFrame(tick);};tick();
    window.__lpBefore={...window.__chuckle.perf.rendersByLane};`);
  const toLane = await laneMid('ai2');
  await mouse(toLane.x, toLane.y);
  await sleep(1500);
  const focusRun = await cdp.evaluate(`window.__lp.on=false;const a=window.__chuckle.perf.rendersByLane,b=window.__lpBefore;return {renders:Object.fromEntries(Object.keys(a).map(k=>[k,a[k]-(b[k]||0)])),scales:window.__lp.scales,focus:document.querySelector('[data-cm-seat-lane="ai2"]').dataset.cmSeatFocus};`);
  assert.equal(focusRun.focus, '1', 'the hovered lane took the focus');
  for (const seat of ['ai', 'ai2']) {
    assert.ok(focusRun.renders[seat] <= 4, `a focus change re-renders ${seat}'s lane a few times, not once a frame (${focusRun.renders[seat]})`);
    assert.ok(focusRun.scales[seat].length <= 2, `${seat}'s cards change size once, to the settled box (${focusRun.scales[seat].join(' → ')})`);
  }
  await shot('01d-pod-focus-settled-1920');
  console.log(`PASS 1d: my piles two rows of two at 1600/1920 and one row at 1366; the boxes keep their size when the turn passes; a pod focus change re-rendered ai ${focusRun.renders.ai}× / ai2 ${focusRun.renders.ai2}× and re-levelled once (${focusRun.scales.ai.join(' → ')} | ${focusRun.scales.ai2.join(' → ')}).`);
  // four seats at 1366x768: the table talk's message area
  await viewport(1366, 768);
  await load(busyPod);
  await mouse(4, 4);
  await sleep(400);
  const talk = await cdp.evaluate(`const p=document.querySelector('[data-cm-table-talk]');const msgs=p.children[1].getBoundingClientRect().height;
    const tops=new Set([...p.querySelectorAll('[data-cm-talk-seat]')].map(e=>Math.round(e.getBoundingClientRect().top)));return {msgs,rows:tops.size};`);
  assert.equal(talk.rows, 1, 'the three seats keep one row');
  assert.ok(talk.msgs >= 40, `the message area keeps its room (${Math.round(talk.msgs)}px; it was ~20)`);
  await shot('01d-pod-talk-1366x768');
  // the table speed, in the ⋯ menu and in Settings & Judge
  await viewport(1600, 1000);
  await load(busyDuel);
  await cdp.evaluate(`document.querySelector('[data-cm-table-menu-button]').click();`);
  await cdp.until(`return !!document.querySelector('[data-cm-table-menu] [data-cm-speed]');`, 3000, 'the table menu');
  const menuSpeeds = await cdp.evaluate(`return [...document.querySelectorAll('[data-cm-speed-option]')].map(b=>b.textContent.trim());`);
  await shot('01d-table-menu-speed');
  await cdp.evaluate(`document.querySelector('[data-cm-table-menu-button]').click();`);
  await click('Settings & Judge');
  await cdp.until(`return !!document.querySelector('[data-cm-setting="tableSpeed"]');`, 3000, 'the settings panel');
  const settingSpeeds = await cdp.evaluate(`return [...document.querySelectorAll('[data-cm-setting="tableSpeed"] button')].map(b=>b.textContent.trim());`);
  await cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.title==='Close (or click outside)').click();`);
  assert.deepEqual(menuSpeeds, ['1× normal', '3× brisk', '⚡ instant'], 'the menu says the multiplier and the word');
  assert.deepEqual(settingSpeeds, menuSpeeds, 'the settings say the same');
  console.log(`PASS 1d: the table talk keeps a ${Math.round(talk.msgs)}px message area with the seats on one row at 1366x768; the table speed reads "${menuSpeeds.join(' / ')}" in the menu and the settings.`);

  // 2. My lane with the rules on: two columns, the library opens its tools.
  await load(base);
  const lane = await measure('player');
  assert.equal(lane.columns, 2, 'my lane has two columns outside sandbox');
  for (const gone of ['Untap all (sandbox)', 'Untap All', 'Exit Arena'])
    assert.equal(await cdp.evaluate(`return [...document.querySelectorAll('[data-cm-zone-piles="player"] ~ * button, [data-cm-battlefield="player"] ~ * button')].some(b=>b.textContent.trim()===${JSON.stringify(gone)});`), false, `no "${gone}" in my lane`);
  const handBefore = (await raw()).playerHand.length;
  await cdp.evaluate(`document.querySelector('[data-cm-zone-piles="player"] .card-back').click();`);
  await cdp.until(`return !!document.querySelector('[data-cm-library-tools]');`, 3000, 'the library tools');
  assert.equal((await raw()).playerHand.length, handBefore, 'a click on the library pile draws nothing with the rules on');
  const pop = await cdp.evaluate(`const p=document.querySelector('[data-cm-library-tools]').getBoundingClientRect(),l=document.querySelector('[data-cm-battlefield="player"]').parentElement.getBoundingClientRect();return {p:{l:p.left,t:p.top,r:p.right,b:p.bottom},l:{l:l.left,t:l.top,r:l.right,b:l.bottom}};`);
  assert.ok(pop.p.b <= pop.l.b && pop.p.t >= pop.l.t, 'the library tools sit inside my lane (nothing clipped)');
  await shot('03-library-tools');
  await cdp.evaluate(`document.querySelector('[data-cm-library-draw]').click();`);
  await cdp.until(`return window.__chuckle.state.playerHand.length===${handBefore + 1};`, 3000, 'the manual draw');
  assert.equal(await cdp.evaluate(`return !!document.querySelector('[data-cm-library-tools]');`), false, 'the tools close after the draw');
  assert.ok((await raw()).logHistory.at(-1).includes('PLAYER draws manual card.'));
  console.log('PASS my lane: two columns with the rules on; the library pile opens the tools, and "Draw 1 (manual)" draws one card.');

  // 3. Life ± — hidden until the plate is hovered; a run of clicks is one line.
  const opacity = () => cdp.evaluate(`return getComputedStyle(document.querySelector('[data-cm-seat="ai"] .life-step-btn')).opacity;`);
  assert.equal(await opacity(), '0', 'the life buttons are hidden off hover');
  const plate = await cdp.evaluate(`const b=document.querySelector('[data-cm-seat="ai"] .player-nameplate').getBoundingClientRect();return {x:b.left+b.width/2,y:b.top+b.height/2};`);
  await mouse(plate.x, plate.y);
  await sleep(300);
  assert.equal(await opacity(), '1', 'the life buttons show on the nameplate\'s hover');
  await shot('04-life-buttons-hover');
  for (const sign of ['+', '+', '−']) {
    await cdp.evaluate(`[...document.querySelectorAll('[data-cm-seat="ai"] .life-step-btn')].find(b=>b.textContent===${JSON.stringify(sign)}).click();`);
    await sleep(120);
  }
  let s = await raw();
  assert.equal(s.aiLife, 30);
  assert.equal(s.logHistory.filter(l => l.startsWith('PLAYER manually changes')).length, 1, 'one line for the run');
  assert.equal(s.logHistory.at(-1), "PLAYER manually changes AI's life: 29 → 30.");
  await mouse(4, 4);
  console.log('PASS life: the ± buttons show on hover; +1 +1 −1 logged once as "29 → 30".');

  // 4. Turning the rules off asks first.
  await click('Settings & Judge');
  await cdp.until(`return [...document.querySelectorAll('span')].some(e=>e.textContent.includes('Undo, call a judge, table settings and manual tools.'));`, 3000, 'the settings panel');
  await shot('05-settings-judge');
  await cdp.evaluate(`window.__confirmAsked=null;window.confirm=(m)=>{window.__confirmAsked=m;return false;};`);
  await click('RULES ENFORCED');
  await sleep(200);
  assert.match(await cdp.evaluate('return window.__confirmAsked;') || '', /Turn rules enforcement off/);
  assert.ok(await cdp.evaluate(`return [...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='RULES ENFORCED');`), 'declining keeps the rules on');
  await cdp.evaluate(`[...document.querySelectorAll('button')].find(b=>b.title==='Close (or click outside)').click();`);
  console.log('PASS settings: "Settings & Judge" opens the panel; turning the rules off asks, and a "no" keeps them on.');

  // 5. The stack: a trigger among spells.
  await load({ ...base, activePlayer: 'ai', priority: 'player', stack: [
    { card: 'Chaos Dragon', controller: 'ai' },
    { card: 'Faithless Looting', controller: 'player' },
    { card: 'Gonti, Lord of Luxury', controller: 'player', etbTrigger: true }
  ] });
  await mouse(4, 4);
  await sleep(300);
  await shot('06-stack');
  const tiles = await cdp.evaluate(`return [...document.querySelectorAll('[data-cm-stack-item]')].map(e=>{const b=e.getBoundingClientRect();return {l:b.left,t:b.top,r:b.right,b:b.bottom,img:!!e.querySelector('img[src^="data:image/svg"]'),kind:e.querySelector('[data-cm-stack-kind]')?.textContent||null};});`);
  assert.equal(tiles.length, 3);
  for (let i = 1; i < tiles.length; i += 1) assert.ok(!intersects(tiles[i - 1], tiles[i]), 'stack tiles do not overlap on a short stack');
  assert.equal(tiles[2].kind, 'Trigger', 'the trigger tile carries a TRIGGER chip');
  assert.ok(tiles[2].img, 'the trigger tile shows its source\'s art');
  assert.equal(tiles[0].kind, null, 'a spell carries no chip');
  assert.equal(await cdp.evaluate(`return document.body.innerText.includes('Priority open!');`), false);
  assert.match(await cdp.evaluate(`return document.querySelector('[data-cm-stack-hint]').textContent;`), /^Your priority: respond/);
  await cdp.evaluate(`window.__confirmAsked=null;window.confirm=(m)=>{window.__confirmAsked=m;return false;};document.querySelector('[data-cm-resolve-manually]').click();`);
  await sleep(200);
  assert.match(await cdp.evaluate('return window.__confirmAsked;') || '', /off the stack and apply its effects yourself/);
  assert.equal((await raw()).stack.length, 3, 'declining keeps the stack');
  await viewport(1366, 768);
  await shot('06b-stack-1366x768');
  const tiles1366 = await cdp.evaluate(`return [...document.querySelectorAll('[data-cm-stack-item]')].map(e=>{const b=e.getBoundingClientRect();return {l:b.left,t:b.top,r:b.right,b:b.bottom};});`);
  for (let i = 1; i < tiles1366.length; i += 1) assert.ok(!intersects(tiles1366[i - 1], tiles1366[i]), 'stack tiles do not overlap at 1366x768');
  await viewport(1600, 1000);
  console.log('PASS stack: tiles spaced on a short stack; the trigger shows Gonti\'s art and a TRIGGER chip; the hint is calm; "Resolve manually…" asks first.');

  // 6. The game log through an AI turn.
  const aiTurn = { ...base, phase: 'upkeep', activePlayer: 'ai', priority: 'ai',
    player: { ...base.player, battlefield: base.player.battlefield.filter(c => /Swamp|Mountain|Tower|Carnarium|Sol Ring/.test(c.name || c)) } };
  // The hold is released BEFORE the board loads: a seat decides on a state
  // change, and one released after the load would wait for the next.
  await act('holdAi(false)');
  assert.equal((await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(aiTurn)});`))?.ok, true);
  // While the AI plays: answer what the human is asked (pass on its stack,
  // advance its empty-stack windows, confirm no blocks).
  const serve = `const s=window.__chuckle.state,p=window.__chuckle.do.prompt();
    const b=[...document.querySelectorAll('button')].find(b=>b.innerText==='Confirm Blocks'&&!b.disabled);if(b)b.click();
    else if(s.priorityPlayer==='player'&&!p&&!(s.activePlayer==='player'&&s.currentPhase==='main1')){if(s.stack.length||s.activePlayer!=='player')window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}`;
  const logBox = () => cdp.evaluate(`const e=document.querySelector('[data-cm-game-log]');return {top:e.scrollTop,height:e.scrollHeight,client:e.clientHeight};`);
  await cdp.until(`{${serve}}const t=window.__chuckle.state;return t.activePlayer==='player'&&t.currentPhase==='main1'&&!t.stack.length;`, 90000, 'the AI turn to finish');
  await act('holdAi(true)');
  await sleep(400);
  let box = await logBox();
  assert.ok(box.height - box.top - box.client < 24, 'the log followed the AI turn to its newest line');
  await shot('07-log-after-ai-turn');
  // A reader scrolls up to read back; new lines (the library shuffle's, a
  // real control) arrive below and must not move them.
  const shuffle = `document.querySelector('[data-cm-zone-piles="player"] button[title="Shuffle Library"]').click();`;
  await cdp.until(`const e=document.querySelector('[data-cm-game-log]');if(e.scrollHeight>e.clientHeight+120)return true;${shuffle}return false;`, 20000, 'a scrollable log', { every: 150 });
  await cdp.evaluate(`const e=document.querySelector('[data-cm-game-log]');e.scrollTop=e.scrollHeight-e.clientHeight-100;e.dispatchEvent(new Event('scroll'));`);
  await sleep(200);
  const parked = (await logBox()).top;
  for (let i = 0; i < 3; i += 1) { await cdp.evaluate(shuffle); await sleep(150); }
  box = await logBox();
  assert.ok(Math.abs(box.top - parked) <= 2, `a log scrolled up stays put (${parked} → ${box.top})`);
  const pill = await cdp.evaluate(`return document.querySelector('[data-cm-log-new]')?.textContent||null;`);
  assert.equal(pill, '↓ 3 new', 'the pill counts the lines that arrived below');
  await shot('08-log-scrolled-up');
  await cdp.evaluate(`document.querySelector('[data-cm-log-new]').click();`);
  await sleep(200);
  box = await logBox();
  assert.ok(box.height - box.top - box.client < 24, 'the pill jumps to the newest line');
  assert.equal(await cdp.evaluate(`return !!document.querySelector('[data-cm-log-new]');`), false, 'and goes away');
  const logText = await cdp.evaluate(`return document.querySelector('[data-cm-game-log]').innerText;`);
  const dividers = await cdp.evaluate(`return [...document.querySelectorAll('[data-cm-log-divider]')].map(e=>e.textContent.trim());`);
  assert.ok(dividers.length >= 3, 'step changes draw as dividers');
  assert.ok(!/DECLAREATTACKERS|entering [A-Z0-9]+ Phase/.test(logText), 'no raw engine step keys in the log');
  assert.ok(dividers.every(d => !/^AI\d* · /.test(d)), `dividers name the persona, not the seat label (${dividers.slice(-3).join(' | ')})`);
  assert.ok(dividers.some(d => /^You · /.test(d)), 'the human\'s steps read "You · …"');
  console.log(`PASS log: ${dividers.length} step dividers (e.g. "${dividers.find(d => !/^You/.test(d))}"); a scrolled-up log stayed put with "${pill}" and the pill jumped to the newest line.`);

  // 7. The library search modal.
  // (no extort creatures here: each would put a pay gate in front of the search)
  await load({ ...base, player: { ...base.player, battlefield: ['Swamp', 'Mountain'], mana: { G: 2 } } });
  await act('cast("Rampant Growth")');
  await cdp.until(`const s=window.__chuckle.state;if(s.isSearchingLibrary)return true;if(s.priorityPlayer==='player'&&s.stack.length&&!window.__chuckle.do.prompt())window.__chuckle.do.pass();return false;`, 20000, 'the library search');
  await sleep(400);
  const search = await cdp.evaluate(`const i=document.querySelector('input[placeholder="Search cards by name..."]');const l=[...document.querySelectorAll('label')].find(e=>e.textContent.includes('Show Valid Search Targets Only'));return {input:i.getBoundingClientRect().right,label:l.getBoundingClientRect().left,badges:[...document.querySelectorAll('[data-search-card]')].filter(e=>/Valid Target/i.test(e.textContent)).length};`);
  assert.ok(search.input <= search.label, `the search input (right ${search.input}) ends before the checkbox label (left ${search.label})`);
  assert.equal(search.badges, 0, 'no VALID TARGET badge while the list shows valid targets only');
  await shot('09-library-search');
  await cdp.evaluate(`[...document.querySelectorAll('label')].find(e=>e.textContent.includes('Show Valid Search Targets Only')).querySelector('input').click();`);
  await sleep(200);
  assert.ok(await cdp.evaluate(`return [...document.querySelectorAll('[data-search-card]')].some(e=>/Valid Target/i.test(e.textContent));`), 'the badge marks the takeable cards once the list shows everything');
  console.log('PASS library search: the input stays clear of the checkbox; VALID TARGET shows only when the filter is off.');

  // 8. A pay gate: the label, and a double-click resolves it.
  await load(piru);
  await cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(p?.kind==='payGate')return true;if(p)return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, 30000, 'the ransom pay gate');
  await sleep(300);
  const gate = await cdp.evaluate(`const d=document.querySelector('[role=dialog]');const b=[...d.querySelectorAll('button[aria-pressed]')].find(b=>/^Pay [{]/.test(b.textContent.trim()));const r=b.getBoundingClientRect();return {label:b.textContent.trim(),line:d.querySelector('p').textContent.trim(),x:r.left+r.width/2,y:r.top+r.height/2};`);
  assert.equal(gate.label, 'Pay {R}{W}{B}');
  assert.equal(gate.line, 'Choose 1 option');
  await shot('10-pay-gate');
  await mouse(gate.x, gate.y);
  await mouse(gate.x, gate.y, 'mousePressed', { button: 'left', clickCount: 1 });
  await mouse(gate.x, gate.y, 'mouseReleased', { button: 'left', clickCount: 1 });
  await mouse(gate.x, gate.y, 'mousePressed', { button: 'left', clickCount: 2 });
  await mouse(gate.x, gate.y, 'mouseReleased', { button: 'left', clickCount: 2 });
  await cdp.until(`return window.__chuckle.do.prompt()?.kind!=='payGate';`, 5000, 'the double-click to resolve the gate');
  s = await raw();
  assert.ok(s.playerBattlefield.some(c => c.name === 'Piru, the Volatile'), 'paying keeps Piru');
  console.log('PASS pay gate: "Pay {R}{W}{B}" under "Choose 1 option"; a double-click on it paid the ransom.');

  // 9. The mulligan screen.
  await load({ ...base, mulligans: true, player: { ...base.player, hand: ['Swamp', 'Mountain', 'Command Tower', 'Faithless Looting', 'Chaos Dragon', 'Rampant Growth', 'Sol Ring'] } });
  await cdp.until(`return !!document.querySelector('[data-cm-mulligan-count]');`, 5000, 'the mulligan screen');
  await mouse(4, 4);
  await sleep(300);
  assert.equal(await cdp.evaluate(`return document.querySelector('[data-cm-mulligan-count]').textContent;`), '3 lands · 4 spells');
  assert.ok(await cdp.evaluate(`return document.body.innerText.includes('First mulligan is free; after that, draw seven and put one card on the bottom for each extra mulligan.');`));
  await shot('11-mulligan');
  await viewport(1366, 768);
  await shot('11b-mulligan-1366x768');
  console.log('PASS mulligan: the one-sentence rule and "3 lands · 4 spells".');
} finally {
  cdp.close();
}
