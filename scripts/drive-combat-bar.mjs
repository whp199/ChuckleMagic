// scripts/drive-combat-bar.mjs — the combat bar and the table's keys (0.51.0)
// through the REAL table, with real keyboard and mouse events.
//
// Reported: the attack phase needed streamlining. Checked here, with the
// rules on unless noted:
//   1. The human's attack at two seats: the bar is one row; Space moves
//      beginCombat on; a double-click marks Grizzly Bears (dashed ring);
//      Space attacks; the AI blocks by itself — "AI Declare Blockers" never
//      shows — and "Pass to Damage" deals the damage.
//   2. The early press: "AI Declare Blockers" before the declaration is
//      refused, and the AI still blocks the attack that follows.
//   3. The AI's attack: "Confirm Blocks" (exact text) is the primary; a
//      double-click arms a blocker, Escape cancels it, the attacker is
//      clicked, Space confirms, and Space again passes to damage.
//   4. A four-seat pod where the human is not attacked: "nothing is aimed at
//      you" and nothing to press; with the defender's automatic declaration
//      held up, the "AI Declare Blockers" nudge appears after the stall delay
//      and declares for that seat.
//   5. Space outside combat is the ribbon's Next Step; Space in the chat box
//      types; Escape closes the zone browser.
//   6. Sandbox: "Resolve Damage & Clash" and "AI Declare Blockers" on the
//      human's turn, and "AI Attack All" on a pod AI's turn attacking with
//      THAT seat's creatures.
// And, from the 0.51.0 review:
//   3b. After Confirm Blocks a double-click on a mana creature is its tap
//       again: the blocking Llanowar Elves floats {G} and keeps its block,
//       an idle one taps instead of arming a late block.
//   7. Default stops: the beginning of combat walks itself and the bar never
//      offers "To attackers" for the moment before the walk; a Space landing
//      just after "No attacks" appears is held, a later one declares.
//   8. An AI in the player's chair: Space neither passes for it nor declares
//      "no attackers" for it.
// And, from the final review (in 3): the armed blocker's ring frames the
// card's drawn box; the block arrow passes under the combat bar (the layer's
// mask cuts the bar's box out).
// Screenshots go to output/combat-bar/ at 1600x1000 and 1366x768.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { connect, openApp, sleep } from './lib/cdp.mjs';

const fixture = async name => JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/' + name + '.json', import.meta.url), 'utf8')).cards;
const pod = JSON.parse(await readFile(new URL('../scenarios/card-menu.json', import.meta.url), 'utf8'));
const lib = (land) => ({ library: Array(8).fill(land) });
// The two-seat table: a spec with no `seats` list is the classic duel.
const duel = { name: 'combat-bar', turn: 5, phase: 'beginCombat', activePlayer: 'player', priority: 'player', player: lib('Forest'), ai: lib('Forest') };
const cards = [...await fixture('included-precons'), ...await fixture('cleanup-priority'), ...await fixture('edhrec-arrivals-167')];
const storageFor = (sandbox, extra = {}) => {
  const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), ai_seat_configs_v1: '{}', player_seat_ai: '0',
    table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: sandbox ? 'true' : 'false', ...extra };
  for (const c of cards) storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });
  return storage;
};

const cdp = await connect();
const raw = () => cdp.evaluate('return window.__chuckle.state;');
const load = (spec) => cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(spec)});`);
const boot = async (sandbox, spec, extra = {}) => {
  await openApp(cdp, storageFor(sandbox, extra));
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(spec)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');
  await cdp.evaluate('window.__chuckle.do.holdAi(true);');
};
const size = (width, height) => cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
// Every step at both sizes: the layout reads the window width, so the second
// capture waits for the re-render.
const shot = async (name, sizes = [[1600, 1000], [1366, 768]]) => {
  await mkdir('output/combat-bar', { recursive: true });
  for (const [w, h] of sizes) {
    await size(w, h); await sleep(350);
    const r = await cdp.send('Page.captureScreenshot', { format: 'png' });
    await writeFile(`output/combat-bar/${name}-${w}.png`, Buffer.from(r.result.data, 'base64'));
  }
  await size(1600, 1000); await sleep(250);
};
// One card, doubled, to review a badge by eye.
const zoom = async (name, id) => {
  const r0 = await cdp.evaluate(`const b=document.querySelector('[data-cm-card=${JSON.stringify(id)}]').getBoundingClientRect();return {x:b.x-12,y:b.y-12,width:b.width+24,height:b.height+24};`);
  const r = await cdp.send('Page.captureScreenshot', { format: 'png', clip: { ...r0, scale: 2 } });
  await writeFile(`output/combat-bar/${name}.png`, Buffer.from(r.result.data, 'base64'));
};
const bar = () => cdp.evaluate(`const b=document.querySelector('[data-cm-combat-bar]');if(!b)return null;
  return {tone:b.dataset.cmCombatBar,primary:b.dataset.cmCombatPrimary,step:b.dataset.cmCombatStep,height:b.offsetHeight,
    hint:b.querySelector('.combat-bar__hint')?.textContent||'',title:b.querySelector('.combat-bar__title')?.textContent||'',
    buttons:[...b.querySelectorAll('button')].map(x=>({id:x.id,text:x.innerText,disabled:x.disabled}))};`);
const key = async (which) => {
  const def = which === 'Space' ? { key: ' ', code: 'Space', windowsVirtualKeyCode: 32 } : { key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 };
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', ...def });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...def });
};
const idOf = async (seat, name, pick = '') => cdp.evaluate(`return window.__chuckle.state[${JSON.stringify(seat + 'Battlefield')}].find(c=>c.name===${JSON.stringify(name)}${pick})?.instanceId;`);
// The card is on screen in every board here; no scrollIntoView, which would
// scroll the table's overflow-hidden frame and shift every later screenshot.
const centre = (id) => cdp.evaluate(`const el=document.querySelector('[data-cm-card=${JSON.stringify(id)}] .mtg-card-container');if(!el)throw Error('no card '+${JSON.stringify(id)});
  const b=el.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2};`);
// Real mouse events: a double-click is press/release twice, the second with
// clickCount 2, which the browser turns into click, click, dblclick. The
// pointer then leaves for an empty corner, so no hover preview covers the bar.
const mouse = async (id, clicks) => {
  const { x, y } = await centre(id);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  for (let clickCount = 1; clickCount <= clicks; clickCount += 1) {
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount });
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount });
  }
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 4, y: 4 });
  await sleep(250);
};
const press = (text) => cdp.evaluate(`const b=[...document.querySelectorAll('[data-cm-combat-bar] button')].find(b=>b.innerText===${JSON.stringify(text)});
  if(!b)throw Error('no bar button '+${JSON.stringify(text)});if(b.disabled)throw Error('disabled: '+${JSON.stringify(text)});b.click();return true;`);
const noFallback = s => assert.ok(!s.logHistory.some(l => /\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length, 'no fallback, no refusal');
const OLD_CONTROLS = /AI Attack All|Clear AI Attackers|AI Declare Blockers|Attack with Everything|Clear Marks|Resolve Damage/;

try {
  await size(1600, 1000);
  await boot(false, duel);

  // 1. The human's attack, two seats.
  await load({ ...duel, player: { ...lib('Forest'), battlefield: ['Grizzly Bears', 'Llanowar Elves', 'Forest'] }, ai: { ...lib('Forest'), battlefield: ['Grizzly Bears'] } });
  await cdp.until("return !!document.querySelector('[data-cm-combat-bar]');", 8000, 'the combat bar');
  // Record every moment "AI Declare Blockers" is on screen from here on.
  await cdp.evaluate(`window.__aiBlocksSeen=[];window.__aiBlocksObs?.disconnect();window.__aiBlocksObs=new MutationObserver(()=>{
    if([...document.querySelectorAll('[data-cm-combat-bar] button')].some(b=>b.innerText==='AI Declare Blockers'))window.__aiBlocksSeen.push(window.__chuckle.state.currentPhase);});
    window.__aiBlocksObs.observe(document.body,{subtree:true,childList:true,characterData:true});return true;`);
  let b = await bar();
  assert.equal(b.tone, 'attack');
  assert.ok(b.height <= 44, `the bar is one row (${b.height}px)`);
  assert.equal(b.primary, 'pass');
  assert.deepEqual(b.buttons.map(x => x.text), ['To attackers']);
  let body = await cdp.evaluate('return document.body.innerText;');
  assert.ok(!/Active Combat Arena|Combat Operations|Damage reduces life/.test(body), 'no dashboard copy');
  assert.ok(!(await cdp.evaluate('return [...document.querySelectorAll("button")].map(b=>b.innerText).join("|");')).match(OLD_CONTROLS), 'no dashboard controls');
  await shot('01-begin-combat');
  await key('Space');
  await cdp.until("return window.__chuckle.state.currentPhase==='declareAttackers'&&!!document.getElementById('btn-confirm-attackers');", 8000, 'Space moves on to declare attackers');
  b = await bar();
  assert.equal(await cdp.evaluate("return document.getElementById('btn-confirm-attackers').innerText;"), 'No attacks');
  assert.equal(await cdp.evaluate("return document.getElementById('btn-attack-all').innerText;"), 'Attack with all (2)');
  assert.equal(b.primary, 'confirmAttackers');
  await shot('02-declare-nothing-marked');
  const bearsId = await idOf('player', 'Grizzly Bears');
  await mouse(bearsId, 2);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.find(c=>c.name==='Grizzly Bears').proposedAttack===true;`, 5000, 'a double-click marks Grizzly Bears');
  assert.equal(await cdp.evaluate("return document.getElementById('btn-confirm-attackers').innerText;"), 'Attack (1)');
  assert.ok(await cdp.evaluate(`return !!document.querySelector('[data-cm-card=${JSON.stringify(bearsId)}] [data-cm-marked-attack]');`), 'the marked ring is drawn');
  assert.equal(await cdp.evaluate("return document.querySelector('[data-cm-card-menu]');"), null, 'the double-click leaves no menu open');
  await shot('03-declare-one-marked');
  await zoom('03z-marked-attacker', bearsId);
  await key('Space');
  await cdp.until("const s=window.__chuckle.state;return s.attackersDeclared&&s.playerBattlefield.find(c=>c.name==='Grizzly Bears').attacking;", 8000, 'Space attacks with the mark');
  let s = await raw();
  assert.ok(!s.playerBattlefield.find(c => c.name === 'Llanowar Elves').attacking, 'the unmarked Elves stay home');
  await cdp.until("const s=window.__chuckle.state;if(s.currentPhase==='declareBlockers'&&s.blocksDeclared)return true;if(s.priorityPlayer==='player'&&!s.stack.length&&s.currentPhase==='declareAttackers')window.__chuckle.do.nextStep();return false;", 15000, 'the AI blocks by itself');
  await cdp.until("return [...document.querySelectorAll('[data-cm-combat-bar] button')].some(b=>b.innerText==='Pass to Damage'&&!b.disabled);", 8000, 'Pass to Damage');
  await shot('04-blocks-declared');
  assert.deepEqual(await cdp.evaluate('return window.__aiBlocksSeen;'), [], '"AI Declare Blockers" never showed');
  await press('Pass to Damage');
  await cdp.until("const s=window.__chuckle.state;return s.combatDamageComplete||s.currentPhase==='endCombat'||s.currentPhase==='main2';", 10000, 'combat damage');
  s = await raw();
  assert.ok(s.aiLife < 40 || s.playerGraveyard.some(c => c.name === 'Grizzly Bears'), 'the attack connected or traded');
  noFallback(s);
  await sleep(300);
  await shot('05-after-damage');
  console.log('PASS: the human\'s attack — one row; Space to attackers; a double-click marks; Space attacks; the AI blocks by itself (no "AI Declare Blockers"); "Pass to Damage" deals damage.');

  // 2. The early press is refused, and the AI still blocks.
  await load({ ...duel, player: { ...lib('Forest'), battlefield: ['Grizzly Bears'] }, ai: { ...lib('Forest'), battlefield: ['Grizzly Bears'] } });
  assert.equal(await cdp.evaluate("return window.__chuckle.do.aiBlocks('ai');"), false, 'refused in beginCombat');
  s = await raw();
  assert.ok(!s.blocksDeclared && !s.blocksDeclaredBy?.ai, 'nothing stamped');
  await cdp.evaluate('window.__chuckle.do.nextStep();');
  await cdp.until("return window.__chuckle.state.currentPhase==='declareAttackers';", 8000, 'declare attackers');
  assert.equal(await cdp.evaluate("return window.__chuckle.do.aiBlocks('ai');"), false, 'refused in declare attackers');
  await cdp.evaluate("window.__chuckle.do.attack('Grizzly Bears');");
  await cdp.until("const s=window.__chuckle.state;if(s.currentPhase==='declareBlockers'&&s.blocksDeclaredBy?.ai)return true;if(s.priorityPlayer==='player'&&!s.stack.length&&s.currentPhase==='declareAttackers')window.__chuckle.do.pass();return false;", 15000, 'the AI declares in its window');
  s = await raw();
  assert.ok(s.logHistory.filter(l => l === 'AI is declaring blockers...').length >= 1);
  console.log('PASS: "AI Declare Blockers" before the declaration is refused; the AI declares its blockers when the attack comes.');

  // 3. The AI's attack: the human blocks.
  await load({ ...duel, phase: 'declareBlockers', activePlayer: 'ai', priority: 'player',
    player: { ...lib('Forest'), battlefield: ['Grizzly Bears', 'Llanowar Elves'] },
    ai: { ...lib('Forest'), battlefield: [{ name: 'Grizzly Bears', attacking: 'player', tapped: true }] } });
  await cdp.until("return document.querySelector('[data-cm-combat-bar]')?.dataset.cmCombatPrimary==='confirmBlocks';", 8000, 'Confirm Blocks');
  assert.ok(await cdp.evaluate("return [...document.querySelectorAll('button')].some(b=>b.innerText==='Confirm Blocks'&&!b.disabled);"), 'innerText is exactly "Confirm Blocks"');
  b = await bar();
  assert.equal(b.tone, 'defend');
  assert.ok(!b.buttons.some(x => OLD_CONTROLS.test(x.text)), 'no AI attack tools in a rules game');
  await shot('06-ai-attack-confirm-blocks');
  const mine = await idOf('player', 'Grizzly Bears');
  const theirs = await idOf('ai', 'Grizzly Bears');
  await mouse(mine, 2);
  await cdp.until(`return window.__chuckleFlags?.activeBlockingCreatureId===${JSON.stringify(mine)};`, 5000, 'a double-click arms the blocker');
  assert.match((await bar()).hint, /"Grizzly Bears" is ready — click the attacker it blocks/);
  await shot('07-blocker-armed');
  // 0.51.0 (final review) — the armed ring frames the card's drawn box at
  // any lane scale (a fixed 30–38px circle ran over the name at 1366 and cut
  // through the chips at 1920).
  await sleep(200);
  const ring = await cdp.evaluate(`const r=document.querySelector('[data-cm-armed-ring]'),c=document.querySelector('[data-cm-card=${JSON.stringify(mine)}] .mtg-card').getBoundingClientRect();
    return r?{x:+r.getAttribute('x'),y:+r.getAttribute('y'),w:+r.getAttribute('width'),h:+r.getAttribute('height'),c:{l:c.left,t:c.top,w:c.width,h:c.height}}:null;`);
  assert.ok(ring, 'the armed blocker wears its ring');
  assert.ok(Math.abs(ring.x - (ring.c.l - 5)) <= 1.5 && Math.abs(ring.y - (ring.c.t - 5)) <= 1.5 && Math.abs(ring.w - (ring.c.w + 10)) <= 1.5 && Math.abs(ring.h - (ring.c.h + 10)) <= 1.5,
    `the ring frames the card 5px out (${JSON.stringify(ring)})`);
  await key('Escape');
  await cdp.until('return !window.__chuckleFlags?.activeBlockingCreatureId;', 5000, 'Escape cancels the armed blocker');
  await mouse(mine, 2);
  await cdp.until(`return window.__chuckleFlags?.activeBlockingCreatureId===${JSON.stringify(mine)};`, 5000, 'armed again');
  await mouse(theirs, 1);
  await cdp.until(`return window.__chuckle.state.playerBattlefield.find(c=>c.instanceId===${JSON.stringify(mine)}).blocking===${JSON.stringify(theirs)};`, 5000, 'the block is assigned');
  assert.match((await bar()).hint, /1 blocker assigned/);
  await shot('08-block-assigned');
  // 0.51.0 (final review) — the block arrow crosses the bar (the attacker's
  // lane is above it, mine below) and passes UNDER it: the layer cuts the
  // bar's box out of its lines.
  await sleep(250);
  const hole = await cdp.evaluate(`const h=document.querySelector('[data-cm-bar-hole]'),b=document.querySelector('[data-cm-combat-bar]').getBoundingClientRect(),
    l=document.querySelector('svg g[mask="url(#cm-block-hole)"] line[marker-end="url(#cm-block-arrow)"]');
    return {hole:h?{x:+h.getAttribute('x'),y:+h.getAttribute('y'),w:+h.getAttribute('width'),h:+h.getAttribute('height')}:null,bar:{x:b.left,y:b.top,w:b.width,h:b.height},
      line:l?{y1:+l.getAttribute('y1'),y2:+l.getAttribute('y2')}:null};`);
  assert.ok(hole.line, 'the block arrow is drawn inside the masked group');
  assert.ok(Math.min(hole.line.y1, hole.line.y2) < hole.bar.y && Math.max(hole.line.y1, hole.line.y2) > hole.bar.y + hole.bar.h, 'the arrow runs across the bar');
  assert.ok(hole.hole && ['x', 'y', 'w', 'h'].every(k => Math.abs(hole.hole[k] - hole.bar[k]) <= 1), `the mask's hole is the bar's box (${JSON.stringify(hole)})`);
  await zoom('08z-blocker-badge', mine);
  await key('Space');
  await cdp.until('return !!window.__chuckle.state.blocksDeclaredBy?.player||!!window.__chuckle.state.blocksDeclared;', 8000, 'Space confirms the blocks');
  await cdp.until("return document.querySelector('[data-cm-combat-bar]')?.dataset.cmCombatPrimary==='passToDamage'||window.__chuckle.state.combatDamageComplete;", 10000, 'Pass to Damage after the blocks');
  await shot('09-after-blocks');
  if (!(await raw()).combatDamageComplete) await key('Space');
  await cdp.until('return window.__chuckle.state.combatDamageComplete;', 10000, 'Space passes to damage');
  s = await raw();
  assert.equal(s.playerLife, 40);
  assert.ok(s.playerGraveyard.some(c => c.name === 'Grizzly Bears') && s.aiGraveyard.some(c => c.name === 'Grizzly Bears'), 'the Bears trade');
  noFallback(s);
  console.log('PASS: the AI\'s attack — "Confirm Blocks" exactly; a double-click arms, Escape cancels, the attacker is clicked, Space confirms and Space passes to damage.');

  // 3b. After the blocks, a double-click on a mana creature taps it.
  await load({ ...duel, phase: 'declareBlockers', activePlayer: 'ai', priority: 'player',
    player: { ...lib('Forest'), battlefield: ['Llanowar Elves', 'Llanowar Elves'] },
    ai: { ...lib('Forest'), battlefield: [{ name: 'Grizzly Bears', attacking: 'player', tapped: true }] } });
  await cdp.until("return document.querySelector('[data-cm-combat-bar]')?.dataset.cmCombatPrimary==='confirmBlocks';", 8000, 'Confirm Blocks (3b)');
  const [elfA, elfB] = await cdp.evaluate("return window.__chuckle.state.playerBattlefield.filter(c=>c.name==='Llanowar Elves').map(c=>c.instanceId);");
  const bearsAttacker = await idOf('ai', 'Grizzly Bears');
  const elf = (id) => `window.__chuckle.state.playerBattlefield.find(c=>c.instanceId===${JSON.stringify(id)})`;
  // In the open window a double-click on the Elves arms its block.
  await mouse(elfA, 2);
  await cdp.until(`return window.__chuckleFlags?.activeBlockingCreatureId===${JSON.stringify(elfA)};`, 5000, 'the window\'s double-click arms the Elves');
  assert.ok(!(await cdp.evaluate(`return ${elf(elfA)}.tapped;`)), 'the Elves did not tap');
  await mouse(bearsAttacker, 1);
  await cdp.until(`return ${elf(elfA)}.blocking===${JSON.stringify(bearsAttacker)};`, 5000, 'the Elves block the Bears');
  await key('Space');
  await cdp.until('return !!window.__chuckle.state.blocksDeclaredBy?.player||!!window.__chuckle.state.blocksDeclared;', 8000, 'Space confirms the blocks (3b)');
  await cdp.until("return document.querySelector('[data-cm-combat-bar]')?.dataset.cmCombatPrimary==='passToDamage';", 10000, 'the human holds priority after the blocks');
  await mouse(elfA, 2);
  await cdp.until(`return ${elf(elfA)}.tapped===true;`, 5000, 'the blocking Elves tap for mana');
  s = await raw();
  assert.equal(s.playerBattlefield.find(c => c.instanceId === elfA).blocking, bearsAttacker, 'the Elves still block');
  assert.ok((s.aiBattlefield.find(c => c.instanceId === bearsAttacker).blockedBy || []).includes(elfA), 'the Bears are still blocked by the Elves');
  assert.ok(!(await cdp.evaluate('return window.__chuckleFlags?.activeBlockingCreatureId;')), 'nothing armed');
  await mouse(elfB, 2);
  await cdp.until(`return ${elf(elfB)}.tapped===true;`, 5000, 'the idle Elves tap for mana');
  s = await raw();
  assert.ok(!s.playerBattlefield.find(c => c.instanceId === elfB).blocking, 'no late block');
  assert.ok(!(await cdp.evaluate('return window.__chuckleFlags?.activeBlockingCreatureId;')), 'no blocker armed after the window');
  for (const id of [elfA, elfB]) assert.equal(s.playerBattlefield.find(c => c.instanceId === id).floatingFrom?.G, 1, 'each Elves floated {G}');
  await shot('09b-after-blocks-elves-tapped');
  console.log('PASS: after Confirm Blocks a double-click taps a mana creature — the blocking Elves float {G} and keep the block; an idle one taps rather than arming a late block.');

  // 4. A pod where the human is not attacked.
  await load({ ...pod, phase: 'declareBlockers', activePlayer: 'ai2', priority: 'ai2', attackersDeclared: true,
    player: { ...pod.player, battlefield: ['Grizzly Bears'] },
    ai2: { ...pod.ai2, battlefield: [{ name: 'Grizzly Bears', attacking: 'ai3', tapped: true }] },
    ai3: { ...pod.ai3, battlefield: ['Llanowar Elves'] } });
  await cdp.until("return !!window.__chuckle.state.blocksDeclaredBy?.ai3||!!window.__chuckle.state.blocksDeclared;", 10000, 'the defender declares by itself');
  await cdp.until("return /nothing is aimed at you/.test(document.querySelector('[data-cm-combat-bar] .combat-bar__hint')?.textContent||'')||window.__chuckle.state.priorityPlayer==='player';", 8000, 'the watching hint');
  b = await bar();
  assert.equal(b.tone, 'watch');
  assert.match(b.title, /→/);
  assert.ok(b.buttons.every(x => x.text === 'Pass to Damage'), 'nothing to press but a pass of your own priority');
  await shot('10-pod-not-attacked');
  // The defender's automatic declaration held up: at normal table speed the
  // attacking seat's queue runs a dozen slow actions (a life gain each), and the
  // declaration waits while any queue is executing — the shape of the real
  // stall. The nudge appears after the stall delay and declares.
  await boot(false, pod, { table_speed: 'normal' });
  await cdp.evaluate(`await window.__chuckle.do.load(${JSON.stringify({ ...pod, phase: 'declareBlockers', activePlayer: 'ai2', priority: 'ai2', attackersDeclared: true,
    player: { ...pod.player, battlefield: ['Grizzly Bears'] },
    ai2: { ...pod.ai2, battlefield: [{ name: 'Grizzly Bears', attacking: 'ai3', tapped: true }] },
    ai3: { ...pod.ai3, battlefield: ['Llanowar Elves'] } })});
    window.__chuckle.do.aiActions('ai2',Array.from({length:12},()=>({type:'CHANGE_LIFE',target:'ai',amount:1})));return true;`);
  await cdp.until("return document.querySelector('[data-cm-combat-bar]')?.textContent.includes('Waiting for');", 5000, 'the waiting hint');
  assert.ok(!(await bar()).buttons.some(x => x.text === 'AI Declare Blockers'), 'no nudge before the stall delay');
  await sleep(3600);
  b = await bar();
  assert.ok(b.buttons.some(x => x.text === 'AI Declare Blockers'), 'the nudge after the stall delay');
  await shot('11-pod-stall-nudge', [[1600, 1000]]);   // one size: the queue is still running
  await press('AI Declare Blockers');
  await cdp.until('return !!window.__chuckle.state.blocksDeclaredBy?.ai3;', 5000, 'the nudge declares for the waiting seat');
  console.log('PASS: a pod where the human is not attacked — "nothing is aimed at you"; a stalled defender gets the "AI Declare Blockers" nudge after the delay, and it declares for that seat.');

  // 5. Space and Escape outside combat.
  await load({ ...duel, phase: 'main1', player: { ...lib('Forest'), battlefield: ['Grizzly Bears'] }, ai: lib('Forest') });
  await cdp.until("return window.__chuckle.state.currentPhase==='main1'&&window.__chuckle.state.priorityPlayer==='player';", 5000, 'main phase');
  await cdp.evaluate("document.querySelector('input[placeholder^=\"Talk to\"]').focus();");
  await key('Space');
  await sleep(400);
  assert.equal((await raw()).currentPhase, 'main1', 'Space in the chat box does not advance');
  await cdp.evaluate('document.activeElement.blur();');
  await key('Space');
  await cdp.until("return window.__chuckle.state.currentPhase!=='main1';", 5000, 'Space is Next Step');
  await cdp.evaluate("window.__chuckle.do.openZone('graveyard');");
  await cdp.until("return [...document.querySelectorAll('div')].some(d=>d.style.zIndex==='2200');", 5000, 'the zone browser');
  await key('Escape');
  await cdp.until("return ![...document.querySelectorAll('div')].some(d=>d.style.zIndex==='2200');", 5000, 'Escape closes the zone browser');
  console.log('PASS: Space outside combat is Next Step (not while typing); Escape closes the zone browser.');

  // 7. Default stops: no "To attackers" before the walk; Space is held as
  //    the primary changes.
  await boot(false, duel, { priority_stops: JSON.stringify({ mode: 'auto' }) });
  await load({ ...duel, phase: 'main1', player: { ...lib('Forest'), battlefield: ['Grizzly Bears'] }, ai: lib('Forest') });
  await cdp.until("const s=window.__chuckle.state;return s.currentPhase==='main1'&&s.priorityPlayer==='player'&&!s.stack.length;", 8000, 'main phase (auto stops)');
  await cdp.evaluate(`window.__barSeen=[];window.__barObs?.disconnect();window.__barObs=new MutationObserver(()=>{const b=document.querySelector('[data-cm-combat-bar]');
    if(b)window.__barSeen.push(b.dataset.cmCombatStep+':'+[...b.querySelectorAll('button')].map(x=>x.innerText).join('|'));});
    window.__barObs.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true});return true;`);
  await key('Space');
  await cdp.until("return !!document.getElementById('btn-confirm-attackers');", 8000, 'the walk reaches declare attackers', { every: 20 });
  await key('Space');   // lands within the settle time of the new primary
  await sleep(250);
  s = await raw();
  assert.equal(s.currentPhase, 'declareAttackers');
  assert.ok(!s.attackersDeclared, 'the Space that landed as "No attacks" appeared declared nothing');
  const seen = await cdp.evaluate('return window.__barSeen;');
  assert.ok(seen.some(x => x.startsWith('beginCombat')), 'the bar was drawn in the beginning of combat');
  assert.ok(!seen.some(x => /To attackers/.test(x)), `no "To attackers" before the walk (${[...new Set(seen)].join(' / ')})`);
  await shot('14-auto-declare-held', [[1600, 1000]]);
  await sleep(400);
  await key('Space');
  await cdp.until('return window.__chuckle.state.attackersDeclared;', 5000, 'a settled Space declares');
  assert.ok(!(await raw()).playerBattlefield.some(c => c.attacking), '"No attacks" it was');
  await cdp.evaluate('window.__barObs?.disconnect();');
  console.log('PASS: default stops — the beginning of combat walks with nothing to press (no "To attackers"); a Space landing as "No attacks" appears is held; a settled Space declares.');

  // 8. An AI in the player's chair (the AI-vs-AI mirror; the AI held).
  const chair = [{ id: 'player', kind: 'ai', personaId: 'jace' }, { id: 'ai', kind: 'ai', personaId: 'chandra' }];
  await load({ ...duel, phase: 'declareAttackers', seats: chair, player: { ...lib('Forest'), battlefield: ['Grizzly Bears'] }, ai: lib('Forest') });
  await cdp.until("const s=window.__chuckle.state;return s.seats?.player?.kind==='ai'&&s.currentPhase==='declareAttackers'&&s.priorityPlayer==='player';", 8000, 'an AI in the chair, declaring');
  await sleep(600);
  await key('Space');
  await sleep(600);
  s = await raw();
  assert.equal(s.currentPhase, 'declareAttackers', 'Space did not move the AI\'s step on');
  assert.ok(!s.attackersDeclared, 'Space declared nothing for the AI in the chair');
  await load({ ...duel, phase: 'main1', seats: chair, player: { ...lib('Forest'), battlefield: ['Grizzly Bears'] }, ai: lib('Forest') });
  await cdp.until("const s=window.__chuckle.state;return s.seats?.player?.kind==='ai'&&s.currentPhase==='main1'&&s.priorityPlayer==='player';", 8000, 'an AI in the chair, main phase');
  await sleep(600);
  await key('Space');
  await sleep(600);
  s = await raw();
  assert.equal(s.currentPhase, 'main1', 'Space did not pass the AI\'s priority');
  assert.equal(s.priorityPlayer, 'player');
  console.log('PASS: an AI in the player\'s chair — Space neither declares "no attackers" for it nor passes its priority.');

  // 6. Sandbox keeps the toolbox.
  await boot(true, pod);
  await load({ ...pod, phase: 'declareAttackers', activePlayer: 'player', priority: 'player',
    player: { ...pod.player, battlefield: ['Grizzly Bears', 'Llanowar Elves'] }, ai: { ...pod.ai, battlefield: ['Grizzly Bears'] } });
  await cdp.until("return document.querySelector('[data-cm-combat-bar]')?.dataset.cmCombatBar==='sandbox';", 8000, 'the sandbox bar');
  b = await bar();
  for (const t of ['Resolve Damage & Clash', 'AI Declare Blockers', 'No attacks', 'Attack with all']) assert.ok(b.buttons.some(x => x.text === t), `sandbox offers ${t}`);
  await shot('12-sandbox-human');
  await load({ ...pod, phase: 'declareAttackers', activePlayer: 'ai2', priority: 'ai2',
    ai2: { ...pod.ai2, battlefield: ['Grizzly Bears', 'Llanowar Elves'] }, ai: { ...pod.ai, battlefield: ['Grizzly Bears'] } });
  await cdp.until("return [...document.querySelectorAll('[data-cm-combat-bar] button')].some(b=>b.innerText==='AI Attack All');", 8000, 'AI Attack All');
  await shot('13-sandbox-ai2');
  await press('AI Attack All');
  await cdp.until("return !!document.querySelector('[id^=btn-attack-target-]')||window.__chuckle.state.ai2Battlefield.some(c=>c.attacking);", 5000, 'the bulk target or the attack');
  if (await cdp.evaluate("return !!document.getElementById('btn-attack-target-ai3');")) await cdp.evaluate("document.getElementById('btn-attack-target-ai3').click();");
  await cdp.until('return window.__chuckle.state.ai2Battlefield.filter(c=>c.attacking).length===2;', 5000, 'ai2 attacks with its own creatures');
  s = await raw();
  assert.ok(!s.aiBattlefield.some(c => c.attacking), 'not the `ai` seat\'s');
  await cdp.evaluate("[...document.querySelectorAll('[data-cm-combat-bar] button')].find(b=>b.innerText==='Clear AI Attackers').click();");
  await cdp.until('return !window.__chuckle.state.ai2Battlefield.some(c=>c.attacking);', 5000, 'Clear AI Attackers clears ai2');
  console.log('PASS: sandbox — "Resolve Damage & Clash" and "AI Declare Blockers" on the human\'s turn; "AI Attack All" and "Clear AI Attackers" act for the active pod seat.');
} finally {
  await cdp.evaluate('window.__aiBlocksObs?.disconnect();window.__barObs?.disconnect();').catch(() => {});
  cdp.close();
}
