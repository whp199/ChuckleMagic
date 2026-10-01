// scripts/drive-opponent-stops.mjs — 0.51.0: stops on OPPONENTS' turns and
// the header that always fits, through the REAL table, at two seats and at
// four.
//
// The human controls The Beamtown Bullies with a nonlegendary creature card
// (Ebonblade Reaper) in their graveyard. Its {T} targets "opponent whose turn
// it is", so it is legal only on an opponent's turn — the reported case.
//   (1) The stops are set through the UI on an opponent's turn: the ribbon's
//       Upkeep chip, the Main 2 chip on and off again (persisted), and the
//       combat chip opening the Stops panel, where Begin Combat is marked.
//   (2) The turn is handed to the AI. The table STOPS at the AI's upkeep with
//       the "Your stop" pill and Pass Priority enabled, and stays there for
//       three seconds — the passive upkeep walk used to end the step 800 ms
//       later (50 ms at 'instant') whatever the stop said. Passing continues.
//   (3) No Main 1 stop is set, so none fires there. The table STOPS at the
//       AI's beginning of combat and stays (the empty-combat auto-advance used
//       to walk it before priority reached the human at 'instant'); the
//       Bullies is activated there, the AI seat takes the Reaper — hasty, and
//       goaded by the human — and the turn walks on. At four seats a goaded
//       Reaper that attacks attacks somebody other than the human.
//   (4) The opponents' End stop (the default) holds the AI's end step — the
//       1-second AI end-step walk used to close it — until the human passes.
//   (5) No stop with the stops off, and none with a stop set but nothing the
//       human could do (no target in the graveyard).
//   (6) The header fits at 1600x1000, 1366x768 and 1280x800: the strip never
//       overflows, Next Step / Pass Priority is never clipped, and the ⋯
//       table menu opens with the speed control, settings, appearance, leave
//       and concede, and closes on Escape.
//   (7) The header keeps ONE height while the stopped pill comes and goes
//       (Full control: it shows whenever priority reaches the human on an
//       opponent's turn) — sampled every frame through a pass, at all three
//       sizes. The pill used to add a 20px row and re-fit every lane.
//   (8) A choice overlay that opens (an opponent's Annihilator trigger
//       resolving) CLOSES an open Stops panel — it drew over the low dialogs,
//       could not be dismissed during a board peek and ate the dialog's
//       first Escape — the header drops back to its own layer, the ⋯ menu
//       will not open while the choice is up, and an Escape reaches the
//       dialog. Peeking, the "Viewing the battlefield" bar covers neither the
//       turn controls nor a scoreboard name, stays over the sidebar, and the
//       ring around a TAPPED permanent is landscape, around the turned card.
// Runs at table speed 'instant' (the worst timer race) and the two-seat legs
// again at 'normal'. Screenshots go to output/opponent-stops/.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { connect, openApp, sleep } from './lib/cdp.mjs';

const fixture = async name => JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/' + name + '.json', import.meta.url), 'utf8')).cards;
const cards = [...await fixture('included-precons'), ...await fixture('opponent-reanimation')];
const FOUR = JSON.parse(await readFile(new URL('../scenarios/opponent-reanimation.json', import.meta.url), 'utf8'));
const TWO = {
  name: 'opponent-stops-two', turn: 6, phase: 'main1', activePlayer: 'ai', priority: 'ai',
  player: { library: ['Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp'] },
  ai: { library: ['Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain'] }
};
// (8) A card with Annihilator: its attack trigger asks the human which
// permanents to sacrifice, through a choice overlay.
const ELDRAZI = { name: 'It That Betrays', typeLine: 'Creature — Eldrazi', manaCost: '{12}', cmc: 12, power: '11', toughness: '11',
  rulesText: 'Annihilator 2 (Whenever this creature attacks, defending player sacrifices two permanents.)' };
const storageFor = speed => {
  const storage = {
    ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), ai_seat_configs_v1: '{}', player_seat_ai: '0',
    table_speed: speed, taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'auto' }), sandbox_mode: 'false'
  };
  for (const c of [...cards, ELDRAZI]) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });
  return storage;
};
const OUT = 'output/opponent-stops';
const BULLIES = 'The Beamtown Bullies', REAPER = 'Ebonblade Reaper';
const BOARD = { battlefield: [BULLIES, 'Swamp', 'Swamp'], graveyard: [REAPER] };
const rectsMeet = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

const cdp = await connect();
const raw = () => cdp.evaluate('return window.__chuckle.state;');
const act = js => cdp.evaluate(`return window.__chuckle.do.${js};`);
const stops = () => act('stops()');
const stored = () => cdp.evaluate("return JSON.parse(localStorage.getItem('priority_stops')||'{}');");
const trace = () => cdp.evaluate('return window.__chuckleTrace || [];');
const clearTrace = () => cdp.evaluate('window.__chuckleTrace = []; return true;');
const exists = sel => cdp.evaluate(`return !!document.querySelector(${JSON.stringify(sel)});`);
const click = sel => cdp.evaluate(`const e=document.querySelector(${JSON.stringify(sel)});if(!e)throw new Error('missing '+${JSON.stringify(sel)});if(e.disabled)throw new Error('disabled '+${JSON.stringify(sel)});e.click();return true;`);
const key = async (k, code, vk) => {
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk });
};
const viewport = async (width, height) => {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await sleep(400);
};
const shot = async name => {
  await mkdir(OUT, { recursive: true });
  const r = await cdp.send('Page.captureScreenshot', { format: 'png' });
  await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64'));
  return `${OUT}/${name}.png`;
};
const shots = [];
// The ribbon's main button: its text, and whether it can be pressed.
const mainButton = () => cdp.evaluate(`const b=document.querySelector('.phase-tracker .pt-controls button.btn-premium');return b?{text:b.innerText.trim(),disabled:b.disabled}:null;`);
// Nothing in the header is clipped: the strip, the chips and the main button.
const headerFit = () => cdp.evaluate(`
  const h=document.querySelector('.phase-tracker'),r=h.querySelector('.phase-ribbon'),b=h.querySelector('.pt-controls button.btn-premium');
  const hr=h.getBoundingClientRect(),br=b.getBoundingClientRect(),col=h.parentElement.getBoundingClientRect();
  return {width:Math.round(hr.width),scroll:h.scrollWidth,client:h.clientWidth,ribbonScroll:r.scrollWidth,ribbonClient:r.clientWidth,
    buttonRight:Math.round(br.right),headerRight:Math.round(hr.right),columnRight:Math.round(col.right),button:b.innerText.trim()};`);
const assertFits = async label => {
  const f = await headerFit();
  assert.ok(f.scroll <= f.client + 1, `${label}: the header overflows (${f.scroll} > ${f.client})`);
  assert.ok(f.ribbonScroll <= f.ribbonClient + 1, `${label}: the chips overflow the strip (${f.ribbonScroll} > ${f.ribbonClient})`);
  assert.ok(f.buttonRight <= f.headerRight - 8 && f.headerRight <= f.columnRight, `${label}: "${f.button}" is clipped (${f.buttonRight} / ${f.headerRight} / ${f.columnRight})`);
  return f;
};
const wait = (cond, label, timeout = 30000) => cdp.until(`const s=window.__chuckle.state;return !!(${cond});`, timeout, label, { every: 100 });

const play = async ({ seats, speed, legs }) => {
  const base = seats === 4 ? FOUR : TWO;
  const opp = 'ai';                                 // the seat after the human: the next turn's
  const lastOpp = seats === 4 ? 'ai3' : 'ai';       // the seat before the human: the 'last' end-step policy's
  const tag = `${seats}seat-${speed}`;
  const load = (player, extra = {}) => cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({ ...base, ...extra, player: { ...base.player, ...player } })});`);
  await openApp(cdp, storageFor(speed));
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');
  await act('holdAi(true)');
  await viewport(1600, 1000);
  assert.deepEqual((await stops()).opponentSteps, { upkeep: false, draw: false, main1: false, beginCombat: false, declareAttackers: false, declareBlockers: false, combatDamage: false, endCombat: false, main2: false, end: true }, 'the defaults: only the opponents\' End');

  if (legs.includes('setup')) {
    // (1) Set the stops through the UI, on an opponent's turn (its main
    // phase, parked: the decision effect asks nothing while holdAi is on).
    await load(BOARD, { phase: 'main1', activePlayer: opp, priority: opp });
    await wait(`s.activePlayer===${JSON.stringify(opp)}&&s.currentPhase==='main1'`, 'the opponent\'s main phase');
    await sleep(300);
    assert.ok(await exists('[data-cm-phase-chip=upkeep]:not(:disabled)'), 'on an opponent\'s turn the Upkeep chip is a stop toggle');
    await click('[data-cm-phase-chip=upkeep]');
    await sleep(200);
    assert.equal((await stops()).opponentSteps.upkeep, true, 'the chip set the opponents\' Upkeep stop');
    assert.equal((await stored()).opponentSteps.upkeep, true, '…and it is persisted');
    assert.ok(await exists('[data-cm-phase-chip=upkeep] [data-cm-stop-pip]'), 'the Upkeep chip wears a stop pip');
    await click('[data-cm-phase-chip=main2]');
    await sleep(150);
    assert.equal((await stops()).opponentSteps.main2, true, 'Main 2 on');
    assert.equal((await stored()).opponentSteps.main2, true, 'Main 2 on, persisted');
    await click('[data-cm-phase-chip=main2]');
    await sleep(150);
    assert.equal((await stops()).opponentSteps.main2, false, 'Main 2 off again');
    assert.equal((await stored()).opponentSteps.main2, false, 'Main 2 off, persisted');
    assert.equal((await stops()).opponentSteps.upkeep, true, 'the other choices survive a toggle');
    // The combat chip holds five steps: it opens the Stops panel.
    await click('[data-cm-phase-chip=combat]');
    await sleep(200);
    assert.ok(await exists('[data-cm-stops-panel]'), 'the combat chip opens the Stops panel');
    assert.ok(await exists("[data-cm-stop-cell='theirs:upkeep'][aria-pressed=true]"), 'the panel shows the Upkeep stop');
    assert.ok(await exists("[data-cm-stop-cell='theirs:beginCombat'][aria-pressed=false]"), 'Begin Combat starts unmarked');
    await click("[data-cm-stop-cell='theirs:beginCombat']");
    await sleep(200);
    assert.ok(await exists("[data-cm-stop-cell='theirs:beginCombat'][aria-pressed=true]"), 'Begin Combat marked in the panel');
    assert.equal((await stops()).opponentSteps.beginCombat, true);
    assert.ok(await exists('[data-cm-phase-chip=combat] [data-cm-stop-pip][data-cm-stop-on=some]'), 'the combat chip wears a partial pip');
    if (seats === 4 && speed === 'instant') shots.push(await shot('stops-panel-1600'));
    await key('Escape', 'Escape', 27);
    await sleep(200);
    assert.ok(!(await exists('[data-cm-stops-panel]')), 'Escape closes the Stops panel');
    // The ⋯ table menu, and the header at both sizes on an opponent's turn.
    for (const [w, h] of [[1600, 1000], [1366, 768], [1280, 800]]) {
      await viewport(w, h);
      await assertFits(`${tag} opponent's main phase ${w}`);
      await click('[data-cm-table-menu-button]');
      await sleep(200);
      const items = await cdp.evaluate("return [...document.querySelectorAll('[data-cm-table-menu] button')].map(b=>b.textContent.trim());");
      for (const want of ['Settings & Judge…', 'Appearance & profile', 'Leave table (progress is saved)', 'Concede (Scoop)'])
        assert.ok(items.includes(want), `the table menu offers "${want}" (${items.join(' | ')})`);
      assert.ok(await exists('[data-cm-table-menu] [data-cm-speed] [data-cm-speed-option=instant]'), 'the speed control lives in the menu');
      if (seats === 4 && speed === 'instant') shots.push(await shot(`table-menu-${w}`));
      await key('Escape', 'Escape', 27);
      await sleep(150);
      assert.ok(!(await exists('[data-cm-table-menu]')), 'Escape closes the table menu');
    }
    await viewport(1600, 1000);
    // "Settings & Judge…" opens the settings pop-out — the panel the sidebar
    // button of the same name opens — whose two stop rows show the same
    // choices; a cell there toggles the same row.
    assert.match(await cdp.evaluate("return document.querySelector('[data-cm-settings-button]')?.textContent.trim()||'';"), /^Settings & Judge/, 'the sidebar button has the menu item\'s name');
    await click('[data-cm-table-menu-button]');
    await sleep(150);
    await cdp.evaluate("[...document.querySelectorAll('[data-cm-table-menu] button')].find(b=>b.textContent.trim()==='Settings & Judge…').click();return true;");
    await sleep(300);
    assert.ok(!(await exists('[data-cm-table-menu]')), 'the menu closes on a choice');
    assert.ok(await cdp.evaluate("return [...document.querySelectorAll('div')].some(d=>d.textContent.trim().startsWith('Settings & Judge')&&d.querySelector('button[title=\"Close (or click outside)\"]'));"), 'the panel it opens is headed "Settings & Judge"');
    assert.ok(await exists("[data-cm-stop-settings] [data-cm-stop-row=theirs] [data-cm-stop-step=beginCombat][aria-pressed=true]"), 'the settings show the opponents\' Begin Combat stop');
    assert.ok(await exists("[data-cm-stop-settings] [data-cm-stop-row=mine] [data-cm-stop-step=upkeep][aria-pressed=false]"), 'your own row offers Upkeep, unmarked');
    await click("[data-cm-stop-settings] [data-cm-stop-row=theirs] [data-cm-stop-step=draw]");
    await sleep(150);
    assert.equal((await stops()).opponentSteps.draw, true, 'the settings row toggles the opponents\' row');
    await click("[data-cm-stop-settings] [data-cm-stop-row=theirs] [data-cm-stop-step=draw]");
    await sleep(150);
    assert.equal((await stops()).opponentSteps.draw, false);
    assert.equal((await stops()).steps.main1, true, 'your own row is untouched');
    if (seats === 2 && speed === 'instant') shots.push(await shot('settings-stop-rows'));
    await click('button[title="Close (or click outside)"]');
    await sleep(200);
    // The header on the human's own turn, in the widest combat label.
    await load(BOARD, { phase: 'main1', activePlayer: 'player', priority: 'player' });
    await wait("s.activePlayer==='player'&&s.currentPhase==='main1'", 'your main phase');
    await sleep(300);
    for (const [w, h] of [[1600, 1000], [1366, 768], [1280, 800]]) {
      await viewport(w, h);
      const f = await assertFits(`${tag} your main phase ${w}`);
      assert.equal(f.button, 'Next Step');
      if (seats === 2 && speed === 'instant') shots.push(await shot(`header-own-turn-${w}`));
    }
    await load({ battlefield: ['Grizzly Bears', 'Swamp'], graveyard: [] }, { phase: 'declareAttackers', activePlayer: 'player', priority: 'player' });
    await wait("s.currentPhase==='declareAttackers'", 'your declare attackers step');
    await sleep(300);
    for (const [w, h] of [[1600, 1000], [1366, 768], [1280, 800]]) {
      await viewport(w, h);
      await assertFits(`${tag} your declare attackers ${w}`);
      if (seats === 4 && speed === 'instant' && w === 1280) shots.push(await shot('header-declare-attackers-1280'));
    }
    // (7) One header height while the stopped pill comes and goes. Full
    // control shows it whenever priority reaches the human on an opponent's
    // turn; a pass hands priority on (and the table may give it straight
    // back, pill and all). Every frame of that is sampled.
    await act("setStops({ mode: 'full' })");
    const heights = [];
    for (const [w, h] of [[1600, 1000], [1366, 768], [1280, 800]]) {
      await viewport(w, h);
      await load(BOARD, { phase: 'main1', activePlayer: opp, priority: opp });
      await wait(`s.activePlayer===${JSON.stringify(opp)}&&s.currentPhase==='main1'&&s.priorityPlayer===${JSON.stringify(opp)}`, 'the opponent holding priority');
      await sleep(300);
      const quiet = await cdp.evaluate("const pt=document.querySelector('.phase-tracker'),lane=pt.nextElementSibling;return {h:Math.round(pt.getBoundingClientRect().height),lane:Math.round(lane.getBoundingClientRect().top),pill:!!document.querySelector('[data-cm-stopped-at]')};");
      assert.equal(quiet.pill, false, `${tag} ${w}: no pill while the opponent holds priority`);
      await load(BOARD, { phase: 'main1', activePlayer: opp, priority: 'player' });
      await cdp.until("return !!document.querySelector('[data-cm-stopped-at]');", 8000, 'the stopped pill');
      await assertFits(`${tag} the stopped pill ${w}`);
      const track = await cdp.evaluate(`const pt=document.querySelector('.phase-tracker'),lane=pt.nextElementSibling;
        const hs=new Set(),lanes=new Set(),pills=new Set(),t0=performance.now();let pressed=false;
        await new Promise(res=>{const f=()=>{hs.add(Math.round(pt.getBoundingClientRect().height));lanes.add(Math.round(lane.getBoundingClientRect().top));pills.add(!!document.querySelector('[data-cm-stopped-at]'));
          if(!pressed&&performance.now()-t0>120){pressed=true;document.querySelector('.phase-tracker .pt-controls button.btn-premium').click();}
          if(performance.now()-t0<1500)requestAnimationFrame(f);else res();};requestAnimationFrame(f);});
        return {heights:[...hs],lanes:[...lanes],pills:[...pills]};`);
      assert.ok(track.pills.includes(true), `${tag} ${w}: the pill was sampled`);
      assert.deepEqual(track.heights, [quiet.h], `${tag} ${w}: the header keeps one height with and without the pill (${track.heights} vs ${quiet.h})`);
      assert.deepEqual(track.lanes, [quiet.lane], `${tag} ${w}: the lanes never move (${track.lanes} vs ${quiet.lane})`);
      heights.push(`${w}: ${quiet.h}px${track.pills.includes(false) ? ', the pill came and went' : ''}`);
      if (seats === 2 && speed === 'instant' && w === 1366) {
        await load(BOARD, { phase: 'main1', activePlayer: opp, priority: 'player' });
        await cdp.until("return !!document.querySelector('[data-cm-stopped-at]');", 8000, 'the stopped pill');
        shots.push(await shot('header-stopped-pill-1366'));
      }
    }
    await act("setStops({ mode: 'auto' })");
    await viewport(1600, 1000);
    console.log(`PASS [${tag}]: the header keeps one height through the stopped pill — ${heights.join('; ')}.`);
    console.log(`PASS [${tag}]: the stops were set through the ribbon and the Stops panel, persisted; the settings rows match; the header fits at 1600, 1366 and 1280 and the ⋯ menu opens and closes.`);
  } else {
    await act("setStops({ opponentSteps: { upkeep: true, beginCombat: true } })");
    await sleep(200);
  }

  if (legs.includes('turn')) {
    // (2) Hand the turn to the AI: the human's end step, then Next Step.
    await clearTrace();
    await act('holdAi(false)');
    await load(BOARD, { phase: 'end', activePlayer: 'player', priority: 'player' });
    // Next Step — but only while the human's end step is still the one open:
    // `load` resolves after the table has already moved, and at 'instant' a
    // late press lands on the AI's upkeep stop and passes it.
    await cdp.evaluate("const s=window.__chuckle.state;if(s.activePlayer==='player'&&s.currentPhase==='end'&&s.priorityPlayer==='player')window.__chuckle.do.nextStep();return true;");
    await wait(`s.activePlayer===${JSON.stringify(opp)}&&s.currentPhase==='upkeep'&&s.priorityPlayer==='player'`, 'the stop at the AI\'s upkeep', 30000);
    await sleep(3000);
    let s = await raw();
    assert.equal(s.currentPhase, 'upkeep', 'the upkeep stop HOLDS — the passive walk did not end the step');
    assert.equal(s.priorityPlayer, 'player');
    assert.ok(await exists('[data-cm-stopped-at=upkeep]'), 'the "Your stop" pill names Upkeep');
    assert.ok(await exists('[data-cm-phase-chip=upkeep].is-stopped'), 'the stopped chip is ringed');
    assert.deepEqual(await mainButton(), { text: 'Pass Priority', disabled: false }, 'Pass Priority is enabled');
    assert.ok((await trace()).some(l => /player stops: stop set for upkeep/.test(l)), 'the loop traced the stop');
    if (speed === 'instant') {
      await viewport(1366, 768);
      await assertFits(`${tag} upkeep stop 1366`);
      shots.push(await shot(`upkeep-stop-${tag}-1366`));
      await viewport(1600, 1000);
      shots.push(await shot(`upkeep-stop-${tag}-1600`));
    }
    await click('.phase-tracker .pt-controls button.btn-premium');
    await wait("s.currentPhase!=='upkeep'", 'Pass Priority continues the turn', 10000);
    // (3) Nothing stops in Main 1 (no stop set there); Begin Combat does.
    await wait(`s.activePlayer===${JSON.stringify(opp)}&&s.currentPhase==='beginCombat'&&s.priorityPlayer==='player'`, 'the stop at the AI\'s beginning of combat', 60000);
    assert.ok(!(await trace()).some(l => /player stops: stop set for (draw|main1)/.test(l)), 'no stop in the draw step or Main 1');
    await sleep(3000);
    s = await raw();
    assert.equal(s.currentPhase, 'beginCombat', 'the begin-combat stop HOLDS — the combat auto-advance did not walk it');
    assert.equal(s.priorityPlayer, 'player');
    assert.ok(await exists('[data-cm-stopped-at=beginCombat]'), 'the pill names Begin Combat');
    const pillTitle = await cdp.evaluate("return document.querySelector('[data-cm-stopped-at]').title;");
    assert.match(pillTitle, /you can activate The Beamtown Bullies/, 'the pill says what you could do');
    if (speed === 'instant') shots.push(await shot(`begin-combat-stop-${tag}`));
    // The Bullies, exactly when wanted: before attackers are declared.
    await act(`activate(${JSON.stringify(BULLIES)})`);
    await cdp.until("return window.__chuckle.do.prompt()?.kind==='zoneTarget';", 8000, 'the graveyard target');
    await act(`zoneTarget(${JSON.stringify(REAPER)})`);
    await wait(`!s.stack.length&&s[${JSON.stringify(opp + 'Battlefield')}].some(c=>c.name===${JSON.stringify(REAPER)})`, 'the Reaper under the AI seat', 20000);
    s = await raw();
    const reaper = s[opp + 'Battlefield'].find(c => c.name === REAPER);
    assert.equal(reaper.owner, 'player', 'still the human\'s card');
    assert.ok(reaper.putHaste, 'it gained haste');
    assert.ok((reaper.goads || []).some(g => g.controller === 'player'), 'goaded by the human');
    await wait(`s.activePlayer!==${JSON.stringify(opp)}||!['beginCombat'].includes(s.currentPhase)`, 'the turn walks on past beginning of combat', 15000);
    await wait(`s.logHistory.some(l=>/${opp.toUpperCase()} declares (no )?attack/i.test(l))||s.activePlayer!==${JSON.stringify(opp)}`, 'the declaration', 30000);
    s = await raw();
    const attacking = s[opp + 'Battlefield'].find(c => c.name === REAPER && c.attacking);
    if (seats === 4 && attacking) assert.notEqual(attacking.attackingPlayer, 'player', 'goaded: it attacks somebody other than the human');
    console.log(`PASS [${tag}]: stopped and HELD at ${opp}'s upkeep and beginning of combat (3 s each), none in Main 1; the Bullies gave ${opp} the Reaper there — hasty, goaded${attacking ? `, attacking ${attacking.attackingPlayer}` : ''}.`);
    if (seats === 4) {
      // The Bullies is tapped now: nothing to do, so the next opponent's
      // upkeep and combat pass without a stop.
      await clearTrace();
      await wait("s.activePlayer==='ai2'&&['main1','beginCombat','declareAttackers','main2','end'].includes(s.currentPhase)", 'ai2\'s turn walks past its upkeep', 60000);
      assert.ok(!(await trace()).some(l => /player stops: stop set for upkeep/.test(l)), 'no upkeep stop with the Bullies tapped');
      console.log(`PASS [${tag}]: with the Bullies tapped, ai2's upkeep passed without a stop.`);
    }
    await act('holdAi(true)');
  }

  if (legs.includes('end')) {
    // (4) The opponents' End stop — the default — holds the AI's end step.
    await clearTrace();
    await act('holdAi(false)');
    await load(BOARD, { phase: 'end', activePlayer: lastOpp, priority: lastOpp });
    await wait(`s.currentPhase==='end'&&s.activePlayer===${JSON.stringify(lastOpp)}&&s.priorityPlayer==='player'`, 'the stop at the AI\'s end step', 20000);
    await sleep(2500);
    let s = await raw();
    assert.equal(s.currentPhase, 'end', 'the end-step stop HOLDS — the AI end-step walk did not close it');
    assert.equal(s.activePlayer, lastOpp);
    assert.ok(await exists('[data-cm-stopped-at=end]'));
    await click('.phase-tracker .pt-controls button.btn-premium');
    await wait("s.activePlayer==='player'", 'passing hands the turn to the human', 20000);
    console.log(`PASS [${tag}]: the opponents' End stop held ${lastOpp}'s end step until the human passed.`);
    await act('holdAi(true)');
  }

  if (legs.includes('negative')) {
    // (5a) Stops off: the table walks past beginning of combat by itself.
    await act("setStops({ opponentSteps: { upkeep: false, beginCombat: false } })");
    await sleep(200);
    await clearTrace();
    await act('holdAi(false)');
    const t0 = Date.now();
    await load(BOARD, { phase: 'upkeep', activePlayer: opp, priority: opp });
    await wait(`s.activePlayer!==${JSON.stringify(opp)}||['declareAttackers','declareBlockers','combatDamage','endCombat','main2','end'].includes(s.currentPhase)`, 'the table walks past beginning of combat', speed === 'instant' ? 8000 : 30000);
    assert.ok(!(await trace()).some(l => /player stops: stop set for (upkeep|beginCombat)/.test(l)), 'no stop with the stops off');
    console.log(`PASS [${tag}]: stops off — past beginning of combat in ${Date.now() - t0} ms with no stop.`);
    await act('holdAi(true)');
    // (5b) A stop set, nothing to do: the graveyard holds no target.
    await act("setStops({ opponentSteps: { upkeep: true, beginCombat: true } })");
    await sleep(200);
    await clearTrace();
    await act('holdAi(false)');
    await load({ battlefield: [BULLIES, 'Swamp', 'Swamp'], graveyard: [] }, { phase: 'upkeep', activePlayer: opp, priority: opp });
    await wait(`s.activePlayer!==${JSON.stringify(opp)}||['declareAttackers','declareBlockers','combatDamage','endCombat','main2','end'].includes(s.currentPhase)`, 'the table walks past beginning of combat', speed === 'instant' ? 8000 : 30000);
    assert.ok(!(await trace()).some(l => /player stops: stop set for (upkeep|beginCombat)/.test(l)), 'no stop when nothing can be done');
    console.log(`PASS [${tag}]: stops set but no legal play — no stop.`);
    await act('holdAi(true)');
  }

  if (legs.includes('overlay')) {
    // (8) The Stops panel is open when an opponent's Annihilator trigger
    // resolves into a choice. The passes go through the dev API, so nothing
    // clicks outside the panel first; the Reaper in the graveyard gives the
    // Bullies a legal activation, so the human holds priority until then.
    const headerZ = () => cdp.evaluate("return getComputedStyle(document.querySelector('.phase-tracker')).zIndex;");
    await act('holdAi(true)');
    await load({ battlefield: [BULLIES, { name: 'Fiend of the Shadows', tapped: true }, 'Swamp', 'Swamp'], graveyard: [REAPER] },
      { phase: 'declareAttackers', activePlayer: opp, priority: 'player', [opp]: { ...base[opp], battlefield: [ELDRAZI.name] },
        stack: [{ card: ELDRAZI.name, controller: opp, triggerEvent: 'attack', defender: 'player' }] });
    await wait("s.stack.length>0&&s.priorityPlayer==='player'", 'the trigger on the stack, the human holding priority');
    await sleep(300);
    await click('[data-cm-stops-button]');
    await sleep(200);
    assert.ok(await exists('[data-cm-stops-panel]'), 'the Stops panel is open');
    assert.equal(await headerZ(), '1500', 'an open popover lifts the header over the lanes');
    await cdp.evaluate("window.__escSeen=0;if(!window.__escProbe){window.__escProbe=true;document.body.addEventListener('keydown',e=>{if(e.key==='Escape')window.__escSeen+=1;},true);}return true;");
    await cdp.until("const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.pendingResolutionChoice?.resumeKey==='annihilator')return true;if(s.priorityPlayer==='player'&&!p&&!s.pendingResolutionChoice)window.__chuckle.do.pass();return false;", 25000, 'the annihilator choice');
    await cdp.until("return !!document.querySelector('[data-cm-choice-overlay]')&&!!document.getElementById('btn-board-peek');", 5000, 'the choice overlay and its peek handle');
    await sleep(200);
    assert.ok(!(await exists('[data-cm-stops-panel]')), 'the choice overlay CLOSED the Stops panel');
    assert.equal(await headerZ(), 'auto', '…and the header is back on its own layer, under every dialog');
    assert.ok(await exists('[data-cm-stops-button][aria-expanded=false]'), 'the Stops button says closed');
    await click('[data-cm-table-menu-button]');
    await sleep(200);
    assert.ok(!(await exists('[data-cm-table-menu]')), 'the ⋯ menu does not open while a choice is up');
    // Peeking: the bar hides nothing that matters; the ring follows the
    // tapped Fiend as drawn.
    const fiend = (await raw()).playerBattlefield.find(c => c.name === 'Fiend of the Shadows')?.instanceId;
    assert.ok(fiend, 'the tapped Fiend is on the battlefield');
    await click('#btn-board-peek');
    await cdp.until("return !!document.querySelector('[data-cm-board-peek=bar]');", 3000, 'the peek bar');
    const peeks = [];
    for (const [w, h] of [[1600, 1000], [1366, 768], [1280, 800]]) {
      await viewport(w, h);
      await sleep(350);
      const g = await cdp.evaluate(`const r=e=>{const b=e.getBoundingClientRect();return {left:b.left,top:b.top,right:b.right,bottom:b.bottom,width:b.width,height:b.height};};
        const bar=document.querySelector('[data-cm-board-peek=bar]'),pt=document.querySelector('.phase-tracker');
        const card=document.querySelector('[data-cm-card=${JSON.stringify(fiend)}]'),ring=document.querySelector('[data-cm-peek-ring=${JSON.stringify(fiend)}]');
        return {bar:r(bar),controls:[...pt.querySelectorAll('.pt-controls button')].map(r),names:[...document.querySelectorAll('[data-cm-score-name],[data-cm-score-row]')].map(r),
          column:r(pt.parentElement),vw:innerWidth,vh:innerHeight,ring:ring?r(ring):null,drawn:card?r(card.querySelector('.mtg-card')||card):null,tapped:!!card?.querySelector('.mtg-card.tapped')};`);
      assert.ok(g.bar.left >= g.column.right && g.bar.right <= g.vw && g.bar.bottom <= g.vh && g.bar.top >= 0, `${tag} ${w}: the peek bar sits over the sidebar, on screen (${JSON.stringify(g.bar)})`);
      for (const c of g.controls) assert.ok(!rectsMeet(g.bar, c), `${tag} ${w}: the peek bar covers no turn control`);
      assert.ok(g.names.length >= 2, `${tag} ${w}: the scoreboard names are measured`);
      for (const n of g.names) assert.ok(!rectsMeet(g.bar, n), `${tag} ${w}: the peek bar covers no scoreboard name`);
      assert.ok(g.tapped && g.drawn, `${tag} ${w}: the Fiend is drawn tapped`);
      // A pod at 1366x768 with a stack pushes the human's lane under the
      // hand (a lane-layout matter): a card nobody can see gets no ring.
      if (g.ring) {
        assert.ok(g.ring.width > g.ring.height, `${tag} ${w}: the tapped Fiend's ring is landscape (${Math.round(g.ring.width)}x${Math.round(g.ring.height)})`);
        assert.ok(Math.abs(g.ring.width - 6 - g.drawn.width) <= 2 && Math.abs(g.ring.height - 6 - g.drawn.height) <= 2,
          `${tag} ${w}: the ring hugs the card as drawn (ring ${Math.round(g.ring.width)}x${Math.round(g.ring.height)}, card ${Math.round(g.drawn.width)}x${Math.round(g.drawn.height)})`);
      }
      peeks.push(`${w}: ${g.ring ? `ring ${Math.round(g.ring.width)}x${Math.round(g.ring.height)}` : 'the lane is off screen, no ring'}`);
      if (speed === 'instant' && w === 1366) shots.push(await shot(`peek-${tag}-1366`));
    }
    assert.ok(peeks.some(p => p.includes('ring ')), `${tag}: the tapped Fiend's ring was measured at some size (${peeks.join('; ')})`);
    await viewport(1600, 1000);
    await key('Escape', 'Escape', 27);
    await cdp.until("return document.querySelector('[data-cm-choice-overlay]')?.dataset.cmChoiceOverlay==='open';", 3000, 'back from the peek');
    // An Escape now belongs to the dialog: nothing above it swallows it.
    await cdp.evaluate('window.__escSeen=0;return true;');
    await key('Escape', 'Escape', 27);
    await sleep(150);
    assert.equal(await cdp.evaluate('return window.__escSeen;'), 1, 'the Escape reached the dialog (no hidden popover ate it)');
    console.log(`PASS [${tag}]: a choice overlay closed the open Stops panel (header back to its layer, ⋯ held shut, Escape reaches the dialog); peeking, the bar covers no turn control or score name, and the tapped Fiend's ring is landscape — ${peeks.join('; ')}.`);
  }
};

// LEGS=overlay,setup runs only those legs (a run for one fix); the default is all.
const ONLY = (process.env.LEGS || '').split(',').filter(Boolean);
const legsOf = legs => (ONLY.length ? legs.filter(l => ONLY.includes(l)) : legs);
try {
  await play({ seats: 2, speed: 'instant', legs: legsOf(['setup', 'turn', 'end', 'negative', 'overlay']) });
  await play({ seats: 4, speed: 'instant', legs: legsOf(['setup', 'turn', 'end', 'negative', 'overlay']) });
  if (legsOf(['turn', 'end']).length) await play({ seats: 2, speed: 'normal', legs: legsOf(['turn', 'end']) });
  await writeFile(`${OUT}/result.json`, JSON.stringify({ ok: true, screenshots: shots }, null, 2));
  console.log('PASS: opponent-turn stops and the header — all legs.');
  console.log(shots.join('\n'));
} catch (err) {
  // What the loop decided and what the log says, for a failed leg.
  const t = await trace().catch(() => []);
  const log = await cdp.evaluate('return (window.__chuckle?.state?.logHistory || []).slice(-25);').catch(() => []);
  console.log('--- trace tail ---\n' + t.slice(-40).join('\n') + '\n--- log tail ---\n' + log.join('\n'));
  await shot('failure').catch(() => {});
  throw err;
} finally {
  await cdp.evaluate('window.__chuckle?.do?.holdAi(false);').catch(() => {});
  await cdp.send('Emulation.clearDeviceMetricsOverride').catch(() => {});
  cdp.close();
  await sleep(10);
}
