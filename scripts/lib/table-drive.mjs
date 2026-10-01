// scripts/lib/table-drive.mjs — the boilerplate every cluster's table drive
// shares (EDHREC clusters 164+): the practice storage seeded with the fixture
// cards, the scenario boot, a `load` for each board, a `progress` loop that
// passes priority while the stack resolves, and the target answers.
//
// Needs the dev server on APP_URL and headless Chrome on CDP_PORT (cdp.mjs).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { connect, openApp, sleep } from './cdp.mjs';

const root = new URL('../../', import.meta.url);
const fixtureCards = async name => JSON.parse(await readFile(new URL(`src/engine/__tests__/fixtures/${name}.json`, root), 'utf8')).cards;

/** Boot the table on `scenario` (a scenarios/*.json name) with `fixtures` cached; returns the drive verbs. */
export const openTable = async ({ scenario, fixtures }) => {
  const base = JSON.parse(await readFile(new URL(`scenarios/${scenario}.json`, root), 'utf8'));
  const storage = { ai_config: JSON.stringify({ provider: 'practice', apiKey: '' }), ai_seat_configs_v1: '{}', player_seat_ai: '0',
    table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({ mode: 'full' }), sandbox_mode: 'false' };
  for (const c of [...await fixtureCards('included-precons'), ...(await Promise.all(fixtures.map(fixtureCards))).flat()])
    storage['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({ ...c, imageUrl: null });
  const cdp = await connect();
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');
  await cdp.evaluate('window.__chuckle.do.holdAi(true);');
  const raw = () => cdp.evaluate('return window.__chuckle.state;');
  const act = js => cdp.evaluate(`return window.__chuckle.do.${js};`);
  const load = (player, extra = {}) => cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify({ ...base, ...extra, player: { ...base.player, ...player } })});`);
  // A trigger-order question (two of the human's triggers at once) is answered
  // in printed order through the panel, as a player clicks it.
  const progress = (condition, label, timeout = 30000) => cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(s.pendingResolutionChoice?.resumeKey==='triggerOrder'){const req=s.pendingResolutionChoice,confirm=document.getElementById('btn-cost-confirm');if(confirm&&!confirm.disabled)confirm.click();else document.getElementById('cost-pick-'+req.cards[0].instanceId)?.click();return false;}if(s.priorityPlayer==='player'&&!p&&!s.pendingZoneTarget&&s.stack.length)window.__chuckle.do.pass();return false;`, timeout, label);
  const prompt = () => cdp.evaluate('return window.__chuckle.do.prompt();');
  // A player target is a cast modal (one option per seat in turn order, AI
  // the second); an any-target spell is a zone target or a board click.
  const aimAt = async (name, side = 'ai', seatIndex = 1) => {
    await progress("p?.kind==='castModalChoice'||p?.kind==='zoneTarget'||p?.kind==='targeting'||!!window.__chuckleFlags?.targeting", 'the target');
    const p = await prompt();
    if (p?.kind === 'castModalChoice') await act(`chooseModes(${seatIndex})`);
    else if (p?.kind === 'zoneTarget') await act(`zoneTarget(${JSON.stringify(name)})`);
    else await act(`target(${JSON.stringify(name)},${JSON.stringify(side)})`);
  };
  const noFallback = s => assert.ok(!s.logHistory.some(l => /\[Enactor\]|\[Validator\]|Could not resolve/.test(l))&&!(s.devRefusals||[]).length, 'no fallback, no refusal');
  const close = async () => { await cdp.evaluate('window.__chuckle?.do?.holdAi(false);').catch(() => {}); cdp.close(); await sleep(10); };
  return { base, cdp, raw, act, load, progress, prompt, aimAt, noFallback, close, sleep };
};
