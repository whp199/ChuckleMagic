// scripts/drive-ai-declare-round.mjs — the declare attackers step has its
// priority round after an AI seat attacks (0.51.0 fix pass, CR 508.2).
//
// The AI's PASS_PHASE after its declaration used to walk the table straight
// into declare blockers, so after a real attack nobody ever held priority in
// declare attackers: the human's opponents' Declare Attackers stop (0.51.0's
// second stop row) fired only after "no attackers", where it is useless, and
// an attacked seat never had its removal-before-blocks window. The seat
// passes priority there now and the round is the priority loop's.
//
// Two seats, practice mode, AUTO stops, the 'normal' table speed. The AI's
// declaration is fed as a model would reply it (`aiActions`: DECLARE_ATTACK,
// PASS_PHASE) on a board where the AI's Dragonspeaker Shaman attacks and
// the human holds Lightning Bolt with a Mountain up:
//
//   A. the opponents' Declare Attackers stop ON: the human gets priority in
//      the AI's declare attackers step with the Shaman attacking, Bolts it
//      there, and the game goes on — no combat damage, the AI not asked to
//      declare again (no thinking beat in the step but the AI poker face's
//      own pause — 0.51.0: a window the table answers looks like a decision
//      — each one a 'pokerFace' capture entry), the turn reaches the human;
//   B. the stop OFF: the human is never stopped there (the round passes
//      itself), the table walks into declare blockers on its own, the human
//      confirms no blocks and takes the Shaman's damage.
//   C. (0.51.0 fix pass 2) B with the declaration fed WITHOUT a trailing
//      PASS_PHASE — the prompt allows a list of DECLARE_ATTACK actions alone.
//      Its end is the declaration's end: the round is handed over as the
//      PASS_PHASE would have, instead of the table freezing in declare
//      attackers with priority on the attacker.
//
// Screenshots go to output/ai-declare-round/.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (lib/cdp.mjs).
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { connect, openApp, sleep } from './lib/cdp.mjs';

const OUT = 'output/ai-declare-round';
const fixture = async name => JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/' + name + '.json', import.meta.url), 'utf8')).cards;
const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), ai_seat_configs_v1: '{}', player_seat_ai: '0',
  table_speed: 'normal', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'auto' }), sandbox_mode: 'false', debug_capture: 'true' };
for (const c of [...await fixture('included-precons'), ...await fixture('cleanup-priority')]) {
  storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });
}
const lib = land => Array(12).fill(land);
const board = { name: 'ai-declare-round', turn: 4, phase: 'declareAttackers', activePlayer: 'ai', priority: 'ai', passedInSuccession: 0,
  hasPlayedLandThisTurn: true, landsPlayedThisTurn: 1,
  player: { library: lib('Mountain'), hand: ['Lightning Bolt'], battlefield: ['Mountain'] },
  ai: { library: lib('Mountain'), hand: [], battlefield: ['Mountain', 'Mountain', 'Dragonspeaker Shaman'] } };

const cdp = await connect();
const shot = async name => { await mkdir(OUT, { recursive: true }); const r = await cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const raw = () => cdp.evaluate('return window.__chuckle.state;');

/**
 * Load the board with decisions held, set the opponents' Declare Attackers
 * stop, feed the AI's declaration and release. Samples, in the page, every
 * (step, priority, thinking) change; returns the samples and the human's
 * first priority in declare attackers, if any.
 */
const declare = async (stopOn, { pass = true } = {}) => {
  await cdp.evaluate('window.__chuckle.do.holdAi(true);');
  await cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(board)});`);
  await cdp.evaluate(`window.__chuckle.do.setStops({ mode: 'auto', opponentSteps: { ...window.__chuckle.do.stops().opponentSteps, declareAttackers: ${stopOn} } });return true;`);
  await sleep(200);
  await cdp.evaluate(`clearInterval(window.__drTimer);window.__drSamples=[];let last='';
    window.__drTimer=setInterval(()=>{const s=window.__chuckle?.state,f=window.__chuckleFlags||{};if(!s)return;
      const row=[s.currentPhase,s.priorityPlayer,!!f.isAiThinking,(s.aiBattlefield||[]).some(c=>c.attacking)];const k=row.join('/');
      if(k!==last){last=k;window.__drSamples.push(row);}},5);return true;`);
  await cdp.evaluate(`const shaman=window.__chuckle.state.aiBattlefield.find(c=>c.name==='Dragonspeaker Shaman');
    window.__chuckle.do.aiActions('ai',[{type:'DECLARE_ATTACK',cardId:shaman.instanceId,target:'player'}${pass ? ",{type:'PASS_PHASE'}" : ''}]);return true;`);
  await cdp.evaluate('window.__chuckle.do.holdAi(false);');
};
const samples = () => cdp.evaluate('clearInterval(window.__drTimer);return window.__drSamples;');
// Did the human hold priority in `step` while the AI's creature attacked?
const humanHeldIn = (rows, step) => rows.some(([phase, prio, , attacking]) => phase === step && prio === 'player' && attacking);

try {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false });
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(board)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');

  // A. The stop on: the human's window in declare attackers, with the attack.
  const fromA = await cdp.evaluate('return Date.now();');
  await declare(true);
  await cdp.until(`const s=window.__chuckle.state;return s.currentPhase==='declareAttackers'&&s.priorityPlayer==='player'&&s.aiBattlefield.some(c=>c.attacking);`,
    15000, 'A: the human holds priority in the AI\'s declare attackers step with the Shaman attacking');
  const traceA = await cdp.evaluate('return (window.__chuckleTrace||[]).slice(-4);');
  assert.ok(traceA.some(l => /declareAttackers\/player\/\d+ player stops: stop set for declareAttackers$/.test(l)), `A: the opponents' stop is what holds it (${traceA.join(' / ')})`);
  await shot('01-human-window-in-declare-attackers');
  await cdp.evaluate("window.__chuckle.do.cast('Lightning Bolt');");
  await cdp.until("return window.__chuckle.do.prompt()?.kind==='zoneTarget';", 5000, 'A: the Bolt asks for a target');
  await cdp.evaluate("window.__chuckle.do.zoneTarget('Dragonspeaker Shaman','ai');");
  await cdp.until(`const s=window.__chuckle.state;if(s.activePlayer==='player')return true;
    if(s.priorityPlayer==='player'&&!window.__chuckle.do.prompt())window.__chuckle.do.pass();return false;`, 60000, 'A: the turn to reach the human');
  let rows = await samples();
  let s = await raw();
  assert.ok(s.aiGraveyard.some(c => c.name === 'Dragonspeaker Shaman'), 'A: the Bolt killed the attacker before blocks');
  assert.equal(s.playerLife, 40, 'A: no combat damage');
  // 0.51.0 — the AI poker face: a thinking beat in the step is the pause the
  // table holds for a window it answered (one 'pokerFace' entry per beat),
  // never a decision — the AI is not asked to declare again.
  const skipEntries = await cdp.evaluate(`return window.__chuckle.debug.snapshot().entries.filter(e=>e.t>=${fromA}&&e.kind==='ai-skip');`);
  const beats = rows.filter(([phase, prio, thinking], i) => phase === 'declareAttackers' && prio === 'ai' && thinking && !(rows[i - 1]?.[0] === phase && rows[i - 1]?.[2])).length;
  const faces = skipEntries.filter(e => e.skip === 'pokerFace' && e.step === 'declareAttackers').length;
  assert.ok(beats <= faces, `A: the AI is not asked to declare again — ${beats} thinking beat(s) in the step, ${faces} poker-face pause(s) (${JSON.stringify(rows)})`);
  const skipped = skipEntries.map(e => e.reason).filter(Boolean);
  console.log(`PASS A: the opponents' Declare Attackers stop holds the AI's declare attackers step with its Shaman attacking; the Bolt kills it before blocks, no damage, the AI is not asked again${skipped.includes('attackers already declared') ? ' (its decision there answered "attackers already declared")' : ''}.`);

  // B. The stop off: the round passes itself; the human's first window is the blocks.
  const fromB = await cdp.evaluate('return Date.now();');
  await declare(false);
  await cdp.until(`const s=window.__chuckle.state;return s.currentPhase==='declareBlockers'&&s.aiBattlefield.some(c=>c.attacking);`, 15000, 'B: the table walks into declare blockers by itself');
  await cdp.until("if(document.querySelector('[data-cm-combat-bar]')?.dataset.cmCombatPrimary!=='confirmBlocks')return false;window.__chuckle.do.confirmBlocks();return true;", 10000, 'B: the no-blocks button');
  await cdp.until(`const s=window.__chuckle.state;if(s.activePlayer==='player')return true;
    if(s.priorityPlayer==='player'&&!window.__chuckle.do.prompt())window.__chuckle.do.pass();return false;`, 60000, 'B: the turn to reach the human');
  rows = await samples();
  s = await raw();
  // The round passes THROUGH the human (it holds priority for a beat) but
  // never stops there: the loop's decisions in the step, from the capture.
  assert.ok(humanHeldIn(rows, 'declareAttackers'), `B: the step has its round — priority reaches the human with the Shaman attacking (${JSON.stringify(rows)})`);
  const stopped = await cdp.evaluate(`return window.__chuckle.debug.snapshot().entries.filter(e=>e.t>=${fromB}&&e.kind==='priority'&&/^declareAttackers\\/player\\//.test(e.at||'')).map(e=>e.decision);`);
  assert.ok(stopped.length > 0 && !stopped.some(d => /^player stops/.test(d)), `B: the human is never stopped in declare attackers (${JSON.stringify(stopped)})`);
  assert.equal(s.playerLife, 38, 'B: the Shaman\'s two damage lands');
  await shot('02-stop-off-turn-done');
  console.log('PASS B: with the stop off the round passes itself — the table walks into declare blockers on its own and the Shaman connects.');

  // C. 0.51.0 fix pass 2 — no PASS_PHASE after the declaration.
  const fromC = await cdp.evaluate('return Date.now();');
  await declare(false, { pass: false });
  await cdp.until(`const s=window.__chuckle.state;return s.currentPhase==='declareBlockers'&&s.aiBattlefield.some(c=>c.attacking);`, 15000, 'C: the round is handed over and the table walks into declare blockers (no PASS_PHASE in the list)');
  await cdp.until("if(document.querySelector('[data-cm-combat-bar]')?.dataset.cmCombatPrimary!=='confirmBlocks')return false;window.__chuckle.do.confirmBlocks();return true;", 10000, 'C: the no-blocks button');
  await cdp.until(`const s=window.__chuckle.state;if(s.activePlayer==='player')return true;
    if(s.priorityPlayer==='player'&&!window.__chuckle.do.prompt())window.__chuckle.do.pass();return false;`, 60000, 'C: the turn to reach the human');
  rows = await samples();
  s = await raw();
  assert.ok(humanHeldIn(rows, 'declareAttackers'), `C: the step had its round (${JSON.stringify(rows)})`);
  assert.equal(s.playerLife, 38, 'C: the Shaman\'s two damage lands');
  const handed = await cdp.evaluate(`return window.__chuckle.debug.snapshot().entries.filter(e=>e.t>=${fromC}&&e.kind==='queue').map(e=>e.note);`);
  assert.ok(handed.some(n => /declaration ended its list/.test(n)), `C: the completion exit handed the round over (${JSON.stringify(handed)})`);
  console.log('PASS C: a declaration with no PASS_PHASE after it — the run\'s end hands the round over, the table walks into blocks and the Shaman connects.');
  console.log('RESULT pass: drive-ai-declare-round');
} finally {
  await cdp.evaluate('window.__chuckle?.do?.holdAi(false);').catch(() => {});
  cdp.close();
}
