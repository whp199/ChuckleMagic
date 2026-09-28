// scripts/drive-loyalty-174.mjs — EDHREC cluster 174 (planeswalker abilities)
// through the REAL table.
// (1) Liliana of the Dark Realms' +1: the search modal opens, a Swamp goes to
//     hand, loyalty 3 → 4.
// (2) Tyvar, Jubilant Brawler's +1: a tapped Grizzly Bears untaps.
import assert from 'node:assert/strict';
import { openTable } from './lib/table-drive.mjs';

const t = await openTable({ scenario: 'loyalty-174', fixtures: ['edhrec-loyalty-174'] });
const activate = async (name, textRe) => {
  await t.cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind!=='abilityPicker')return true;const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>${textRe}.test(b.textContent));if(!b)return false;b.click();return true;`, 8000, name + ' ability');
  await t.sleep(300);
};
try {
  await t.load({ battlefield: [{ name: 'Liliana of the Dark Realms', counters: { loyalty: 3 } }], hand: [], library: ['Island', 'Swamp', 'Island'], life: 40 });
  await activate('Liliana of the Dark Realms', '/Search/');
  await t.progress('s.isSearchingLibrary', 'the Swamp search');
  await t.cdp.evaluate("document.querySelector('[data-search-card=Swamp]').click();");
  await t.cdp.until("return [...document.querySelectorAll('button')].some(b=>/Confirm Selection/.test(b.textContent)&&!b.disabled);", 10000, 'the Swamp selected');
  await t.cdp.evaluate("[...document.querySelectorAll('button')].find(b=>/Confirm Selection/.test(b.textContent)).click();");
  await t.progress("!s.stack.length&&!p&&!s.isSearchingLibrary&&s.playerHand.some(c=>c.name==='Swamp')", 'the Swamp in hand');
  let s = await t.raw();
  assert.equal(s.playerBattlefield.find(c => /Liliana/.test(c.name)).counters.loyalty, 4, 'loyalty 4');
  t.noFallback(s);
  console.log('PASS: Liliana of the Dark Realms +1 — a Swamp searched to hand, loyalty 4.');

  await t.load({ battlefield: [{ name: 'Tyvar, Jubilant Brawler', counters: { loyalty: 3 } }, { name: 'Grizzly Bears', tapped: true }], hand: [], library: Array(4).fill('Swamp'), life: 40 });
  await activate('Tyvar, Jubilant Brawler', '/Untap/');
  await t.aimAt('Grizzly Bears', 'player');
  await t.progress("!s.stack.length&&!p&&s.playerBattlefield.find(c=>c.name==='Grizzly Bears')?.tapped===false", 'the Bears untap');
  s = await t.raw();
  t.noFallback(s);
  console.log('PASS: Tyvar +1 — the tapped Grizzly Bears untapped.');
} finally { await t.close(); }
