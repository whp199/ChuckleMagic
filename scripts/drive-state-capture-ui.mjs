// UI-local state and load-order regressions for exact game captures.
// Uses the local public corpus and held fetch replies; no live provider calls.
import assert from 'node:assert/strict';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {connect, openApp} from './lib/cdp.mjs';

const corpus = JSON.parse(await readFile(new URL('../src/engine/__tests__/fixtures/included-precons.json', import.meta.url), 'utf8'));
const base = JSON.parse(await readFile(new URL('../scenarios/vrondiss-pod.json', import.meta.url), 'utf8'));
const storage = {ai_config: JSON.stringify({provider: 'practice', apiKey: ''}), player_seat_ai: '0', table_speed: 'instant', taunts_enabled: 'false', priority_stops: JSON.stringify({mode: 'full'})};
for (const card of corpus.cards) storage['scryfall_card_v3_' + card.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = JSON.stringify({...card, imageUrl: null});
const empty = {library: Array.from({length: 24}, (_, i) => ['Forest', 'Swamp', 'Island', 'Mountain', 'Plains'][i % 5])};
const scenario = extra => ({...base, name: 'state-capture-ui', phase: 'main1', player: empty, ai: empty, ai2: empty, ai3: empty, ...extra});
const cdp = await connect();
const raw = () => cdp.evaluate('return JSON.parse(JSON.stringify(window.__chuckle.state));');
const load = spec => cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(spec)});`);
const capture = () => cdp.evaluate("return window.__chuckle.do.capture('ui-capture');");
const click = label => cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)});if(!b||b.disabled)throw Error('button unavailable '+${JSON.stringify(label)});b.click();`);
const textArea = 'textarea[aria-label="Scenario or game capture JSON"]';
const panelState = () => cdp.evaluate(`const t=document.querySelector(${JSON.stringify(textArea)});return {text:t.value,status:t.parentElement.querySelector('[role="status"]')?.textContent};`);
const typeSpec = spec => cdp.evaluate(`const t=document.querySelector(${JSON.stringify(textArea)});Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(t,${JSON.stringify(JSON.stringify(spec))});t.dispatchEvent(new Event('input',{bubbles:true}));`);
const panelLoaded = () => cdp.until(`return document.querySelector(${JSON.stringify(textArea)}).parentElement.querySelector('[role="status"]')?.textContent==='Loaded.';`, 5000, 'panel load success');
const holdBundled = spec => cdp.evaluate(`
  const originalFetch=window.fetch;window.__restoreCaptureUiFetch=()=>{window.fetch=originalFetch;};
  window.__releaseCaptureUiFetch=null;window.__captureUiFetchConsumed=false;
  window.fetch=(url,...args)=>{
    const parsed=new URL(String(url),location.href);
    if(parsed.origin===location.origin&&parsed.pathname==='/scenarios/combat-priority-deadlock.json')return new Promise(resolve=>{
      window.__releaseCaptureUiFetch=()=>resolve({ok:true,status:200,json:async()=>{window.__captureUiFetchConsumed=true;return ${JSON.stringify(spec)};}});
    });
    return originalFetch(url,...args);
  };`);
const releaseFetch = async () => {
  await cdp.evaluate('window.__releaseCaptureUiFetch();');
  await cdp.until('return window.__captureUiFetchConsumed;', 5000, 'held reply consumed');
  // Let the panel continuation and its React status update commit.
  await cdp.evaluate('await new Promise(resolve=>setTimeout(resolve,150));');
};
const restoreFetch = () => cdp.evaluate('window.__releaseCaptureUiFetch?.();window.__restoreCaptureUiFetch?.();');
const selectMulligan = name => cdp.evaluate(`
  const heading=[...document.querySelectorAll('h2')].find(n=>n.textContent.trim()==='Mulligan Decisions');
  const modal=heading?.parentElement.parentElement;
  const card=[...modal.querySelectorAll('.mtg-card-container')].find(n=>[...n.querySelectorAll('span')].some(s=>s.textContent.trim()===${JSON.stringify(name)}));
  if(!card)throw Error('mulligan card unavailable');card.click();`);
const keepEnabled = enabled => cdp.until(`return [...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Confirm Keep')?.disabled===${!enabled};`, 5000, `Confirm Keep ${enabled ? 'enabled' : 'disabled'}`);

try {
  await cdp.send('Emulation.setDeviceMetricsOverride', {width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false});
  await openApp(cdp, storage);
  await cdp.evaluate(`return await window.__chuckleBoot(${JSON.stringify(base)});`);
  await cdp.until('return !!window.__chuckle?.do;', 10000, 'boot');
  await load(scenario({player: {...empty, battlefield: ['Sol Ring']}}));
  const first = await capture();
  await load(scenario({player: {...empty, battlefield: ['Arcane Signet'], life: 31}}));
  const second = await capture();
  await load(first);
  await click('Scenario');

  try {
    await holdBundled(scenario({player: {...empty, life: 12}}));
    await click('combat-priority-deadlock');
    await cdp.until("return typeof window.__releaseCaptureUiFetch==='function';", 5000, 'held bundled fetch');
    await click('Capture game');
    await cdp.until(`return document.querySelector(${JSON.stringify(textArea)}).value.includes('chucklemagic-state');`, 5000, 'newer panel capture');
    const captured = await panelState();
    assert.deepEqual(JSON.parse(captured.text).state, first.state);
    assert.match(captured.status, /Captured the full game/);
    await releaseFetch();
    assert.deepEqual(await panelState(), captured);
    assert.deepEqual(await raw(), first.state);
    console.log('PASS: An older bundled fetch cannot overwrite a newer panel capture, its JSON, or its success message.');
  } finally { await restoreFetch(); }

  try {
    await holdBundled(scenario({player: {...empty, life: 13}}));
    await click('combat-priority-deadlock');
    await cdp.until("return typeof window.__releaseCaptureUiFetch==='function';", 5000, 'second held bundled fetch');
    await typeSpec(second);await click('Load');await panelLoaded();
    assert.deepEqual(await raw(), second.state);
    const loaded = await panelState();
    await releaseFetch();
    assert.deepEqual(await raw(), second.state);
    assert.deepEqual(await panelState(), loaded);
    console.log('PASS: A newer typed capture wins over an older bundled fetch and keeps its original object IDs.');
  } finally { await restoreFetch(); }

  // A malformed legacy trigger fails only after its held card lookup finishes.
  // This exercises a genuinely rejected older load, not just a late success.
  const ring = corpus.cards.find(card => card.name === 'Sol Ring');
  const lookup = {name: ring.name, type_line: ring.typeLine, oracle_text: ring.rulesText, mana_cost: ring.manaCost, cmc: ring.cmc, keywords: ring.keywords};
  const rejected = scenario({player: {...empty, hand: ['Sol Ring']}, stack: [{card: null, controller: 'player', etbTrigger: true}]});
  try {
    await cdp.evaluate(`
      const originalFetch=window.fetch;window.__restoreCaptureUiFetch=()=>{window.fetch=originalFetch;};
      window.__releaseCaptureUiFetch=null;window.__captureUiFetchConsumed=false;
      localStorage.removeItem('scryfall_card_v3_solring');
      window.fetch=(url,...args)=>{
        const parsed=new URL(String(url),location.href);
        if(parsed.hostname!=='api.scryfall.com')return originalFetch(url,...args);
        if(parsed.pathname==='/cards/named'&&parsed.searchParams.get('exact')==='Sol Ring')return new Promise(resolve=>{
          window.__releaseCaptureUiFetch=()=>resolve({ok:true,status:200,json:async()=>{window.__captureUiFetchConsumed=true;return ${JSON.stringify(lookup)};}});
        });
        throw Error('Unexpected external fixture lookup: '+parsed.pathname);
      };`);
    await typeSpec(rejected);await click('Load');
    await cdp.until("return typeof window.__releaseCaptureUiFetch==='function';", 5000, 'held failing named load');
    await typeSpec(first);await click('Load');await panelLoaded();
    const loaded = await panelState();
    await releaseFetch();
    assert.deepEqual(await raw(), first.state);
    assert.deepEqual(await panelState(), loaded);
    // Confirm the fixture actually rejects when it is the current request.
    assert.match(await cdp.evaluate(`try{await window.__chuckle.do.load(${JSON.stringify(rejected)});return '';}catch(e){return e.message;}`), /name|undefined/i);
    assert.deepEqual(await raw(), first.state);
    console.log('PASS: A rejected older named load cannot replace the newer load’s success status or restored game.');
  } finally { await restoreFetch(); }

  // The settings panel's button, by its data attribute (its title and label
  // have both been renamed since this was written).
  await cdp.evaluate("document.querySelector('[data-cm-settings-button]').click();");
  await click('Call Judge');
  await cdp.until("return [...document.querySelectorAll('h3')].some(n=>n.textContent.trim()==='AI COURT: L3 TOURNAMENT JUDGE');", 5000, 'Judge opens');
  await cdp.evaluate(`const t=document.querySelector('textarea[placeholder^="Ask the Judge"]');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(t,'Draft from the previous board');t.dispatchEvent(new Event('input',{bubbles:true}));`);
  await load(second);
  await cdp.until("return !document.querySelector('textarea[placeholder^=\"Ask the Judge\"]');", 5000, 'restore closes Judge');
  assert.deepEqual(await raw(), second.state);
  await click('Call Judge');
  assert.equal(await cdp.evaluate("return document.querySelector('textarea[placeholder^=\"Ask the Judge\"]')?.value;"), '');
  await load(first);
  console.log('PASS: Restoring a capture closes the Judge and clears its previous-board draft.');

  await load(scenario({player: {...empty, hand: ['Sol Ring', 'Forest', 'Swamp', 'Island', 'Mountain', 'Plains', 'Burnished Hart']}}));
  const oldMulligan = await capture();
  await load(scenario({player: {...empty, hand: ['Arcane Signet', 'Forest', 'Swamp', 'Island', 'Mountain', 'Plains', 'Burnished Hart']}}));
  const newMulligan = await capture();
  for (const saved of [oldMulligan, newMulligan]) {
    saved.state.mulliganPhase = true;
    saved.state.playerMulliganCount = 2;
    saved.state.playerMulliganState = 'putting_back';
    for (const seat of ['ai', 'ai2', 'ai3']) saved.state[seat + 'MulliganState'] = 'kept';
  }
  const oldId = oldMulligan.state.playerHand.find(c => c.name === 'Sol Ring').instanceId;
  const newId = newMulligan.state.playerHand.find(c => c.name === 'Arcane Signet').instanceId;
  await load(oldMulligan);await keepEnabled(false);
  await selectMulligan('Sol Ring');await keepEnabled(true);
  assert.match(await cdp.evaluate("try{window.__chuckle.do.capture();return '';}catch(e){return e.message;}"), /Finish or cancel/);
  await load(newMulligan);await keepEnabled(false);
  assert.equal(await cdp.evaluate("return [...document.querySelectorAll('h3')].some(n=>n.textContent.includes('(0 of 1 selected)'));"), true);
  await selectMulligan('Arcane Signet');await keepEnabled(true);await click('Confirm Keep');
  await cdp.until("return window.__chuckle.state.playerMulliganState==='kept';", 5000, 'new hand kept');
  const kept = await raw();
  assert.equal(kept.playerLibrary.at(-1).instanceId, newId);
  assert.equal(kept.playerHand.some(c => c.instanceId === newId), false);
  assert.equal(kept.playerHand.length + kept.playerLibrary.length, 31);
  assert.equal(Object.entries(kept).some(([key, value]) => /(?:Hand|Library|Battlefield|Graveyard|Exile)$/.test(key) && Array.isArray(value) && value.some(c => c.instanceId === oldId)), false);
  console.log('PASS: Restore clears an unconfirmed mulligan selection; keeping the new hand bottoms only its own card and preserves the card count.');

  await load(first);
  await cdp.evaluate("window.__chuckle.do.tap('Sol Ring');");
  await cdp.until("return [...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Undo (1)'&&!b.disabled);", 5000, 'old undo history');
  await load(first);
  await cdp.until("return [...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Undo (0)'&&b.disabled);", 5000, 'restore clears undo history');
  for (let iteration = 0; iteration < 2; iteration++) {
    await cdp.evaluate("window.__chuckle.do.tap('Sol Ring');");
    await cdp.until("return [...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Undo (1)'&&!b.disabled);", 5000, 'new action recorded');
    assert.equal(await cdp.evaluate("return window.__chuckle.state.playerBattlefield[0].tapped;"), true);
    await click('Undo (1)');
    await cdp.until("return [...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Undo (0)'&&b.disabled);", 5000, 'new action undone');
    const undone = await raw();
    assert.deepEqual(undone.playerBattlefield, first.state.playerBattlefield);
    assert.deepEqual(undone.playerManaPool, first.state.playerManaPool);
  }
  console.log('PASS: Restore clears the previous undo history; new actions create fresh history and undo returns to the restored board.');
  console.log('PASS: 6 state-capture UI regression cases.');
} catch (error) {
  await mkdir('tmp/state-capture', {recursive: true});
  await writeFile('tmp/state-capture/ui-failure.png', Buffer.from((await cdp.send('Page.captureScreenshot', {format: 'png'})).result.data, 'base64'));
  throw error;
} finally {
  await restoreFetch().catch(() => {});
  cdp.close();
}
