// The last top-1,000 holdouts and the top-3,000 dead rows through the table
// (EDHREC clusters 269–273).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster269';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-269-273', fixtures: ['edhrec-stones-and-bestow-269'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const button = async re => t.cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();return b.textContent.trim();`);
// Pass with a stack, step without one, stop on `condition`.
const walk = (condition, label, timeout = 30000) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p||document.querySelector('[role="dialog"]'))return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, timeout, label);
const pickAbility = async (name, needle) => {
  await t.act(`activate(${JSON.stringify(name)})`);
  await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind!=='abilityPicker')return true;const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>b.textContent.includes(${JSON.stringify(needle)}));if(!b)return false;b.click();return true;`, 8000, `${name}'s ability`);
};
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 269a — The Soul Stone: harnessed by exiling the Grizzly Bears, then at
  // the player's next upkeep its ∞ ability returns Serra Angel.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['The Soul Stone', 'Grizzly Bears'], graveyard: ['Serra Angel'], mana: { B: 1, C: 6 }, library: Array(8).fill('Island') }, { phase: 'main1' });
  await pickAbility('The Soul Stone', 'Harness');
  await t.progress(`p?.kind==='castCost'||p?.kind==='abilityCost'||!!document.getElementById('btn-cost-confirm')`, 'the exile pick');
  s = await t.raw();
  await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(s.playerBattlefield.find(c => c.name === 'Grizzly Bears').instanceId)}).click();`);
  await t.cdp.until("const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;", 5000, 'the exile confirm');
  await t.cdp.evaluate("document.getElementById('btn-cost-confirm').click();");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='The Soul Stone'&&c.harnessed)`, 'the harness');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.playerExile.some(c => c.name === 'Grizzly Bears'), 'the Bears paid the cost');
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'The Soul Stone', harnessed: true }], graveyard: ['Serra Angel'], library: Array(8).fill('Island') }, { phase: 'untap' });
  await walk(`p?.kind==='zoneTarget'||p?.kind==='targeting'||s.playerBattlefield.some(c=>c.name==='Serra Angel')`, 'the ∞ upkeep trigger');
  if (['zoneTarget', 'targeting'].includes((await t.prompt())?.kind)) await t.act("zoneTarget('Serra Angel')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Serra Angel')`, 'Serra Angel returns');
  s = await t.raw(); t.noFallback(s);
  await shot('269-soul-stone');
  console.log('PASS 269a: The Soul Stone is harnessed by exiling the Grizzly Bears; at the upkeep its ∞ ability returns Serra Angel.');

  // 269b — Springheart Nantuko bestowed on the Grizzly Bears; a Forest's
  // landfall pays {1}{G} for a token copy of the Bears.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Springheart Nantuko', 'Forest'], battlefield: ['Grizzly Bears', 'Forest', 'Forest', 'Forest', 'Forest'], library: Array(8).fill('Island') }, { phase: 'main1' });
  await t.act("cast('Springheart Nantuko')");
  await t.cdp.until(`return window.__chuckle.do.prompt()?.kind==='bestowChoice';`, 5000, 'the bestow question');
  await t.act('chooseModes(0)');
  await t.cdp.until(`return window.__chuckle.do.prompt()?.kind==='targeting';`, 5000, 'the bestow host');
  await t.act("target('Grizzly Bears','player')");
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Springheart Nantuko'&&c.bestowed)`, 'the bestow resolves');
  await t.act("playLand('Forest')");
  await t.progress(`p?.kind==='payGate'||!!document.querySelector('[role="dialog"]')`, 'the landfall pay');
  await shot('269-nantuko-pay');
  await button('/^Pay/');
  await t.cdp.until(`return [...document.querySelectorAll('button:not(:disabled)')].some(b=>/^Resolve [(]1/.test(b.textContent.trim()))||!document.querySelector('[role="dialog"]');`, 5000, 'pay chosen');
  await t.cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>/^Resolve [(]1/.test(b.textContent.trim()));if(b)b.click();`);
  await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.isToken&&c.name==='Grizzly Bears')`, 'the token copy');
  s = await t.raw(); t.noFallback(s);
  console.log('PASS 269b: Springheart Nantuko bestowed on the Grizzly Bears pays {1}{G} at landfall for a token copy of the Bears.');
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
