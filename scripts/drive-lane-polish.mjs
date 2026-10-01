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
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), ai_seat_configs_v1: '{}', player_seat_ai: '0',
  table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false' };
for (const c of [...await fixture('included-precons'), ...await fixture('deck-d-ransom')])
  storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: named.has(c.name) ? face(c) : null });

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

// Every permanent's DRAWN box (the rotated `.mtg-card`), the lane's visible
// battlefield, how far it would scroll, and the drawn scale.
const measure = seat => cdp.evaluate(`
  const rect = e => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; };
  const field = document.querySelector('[data-cm-battlefield="${seat}"]');
  if (!field) return null;
  const cards = [...field.querySelectorAll('[data-cm-card]')].map(w => {
    const card = w.querySelector('.mtg-card');
    return { id: w.dataset.cmCard, name: w.querySelector('img')?.alt || w.textContent.slice(0, 24), tapped: card.classList.contains('tapped'), transform: w.style.transform, ...rect(card) };
  });
  const lane = field.parentElement;
  const plate = lane.querySelector(':scope > [data-cm-seat]');
  const piles = [...lane.querySelectorAll('[data-cm-zone-piles] > *')].map(rect);
  return { box: rect(field), scroll: field.scrollHeight - field.clientHeight, cards, columns: getComputedStyle(lane).gridTemplateColumns.split(' ').length,
    plate: plate ? rect(plate.firstElementChild || plate) : null, piles };`);

const checkLane = async (seat, label) => {
  const m = await measure(seat);
  assert.ok(m, `${label}: ${seat}'s column battlefield is drawn`);
  assert.ok(m.cards.length > 0, `${label}: ${seat}'s lane has permanents`);
  assert.ok(m.scroll <= 1, `${label}: ${seat}'s battlefield does not scroll (overflow ${m.scroll}px)`);
  for (const c of m.cards) {
    assert.ok(c.l >= m.box.l - 1 && c.r <= m.box.r + 1 && c.t >= m.box.t - 1 && c.b <= m.box.b + 1,
      `${label}: ${seat}'s ${c.name} (${Math.round(c.l)},${Math.round(c.t)})–(${Math.round(c.r)},${Math.round(c.b)}) is inside the lane (${Math.round(m.box.l)},${Math.round(m.box.t)})–(${Math.round(m.box.r)},${Math.round(m.box.b)})`);
  }
  for (let i = 0; i < m.cards.length; i += 1) for (let j = i + 1; j < m.cards.length; j += 1) {
    const a = m.cards[i], b = m.cards[j];
    assert.ok(!intersects(a, b), `${label}: ${seat}'s ${a.name}${a.tapped ? ' (tapped)' : ''} and ${b.name}${b.tapped ? ' (tapped)' : ''} do not overlap`);
  }
  if (m.plate) for (const p of m.piles) assert.ok(!intersects(m.plate, p), `${label}: ${seat}'s nameplate covers none of the zone piles`);
  return m;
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
    const mine = await checkLane('player', `${w}x${h}`);
    const theirs = await checkLane('ai', `${w}x${h}`);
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
  await checkLane('player', 'pod 1600x1000');
  console.log('PASS pod: my column lane fits beside three opponent lanes.');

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
