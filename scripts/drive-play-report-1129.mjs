// Play report 2026-11-29 through the table: Theater of Horrors and Chaos Wand
// aimed at a player by a model seat (both fizzled), and Perplexing Chimera
// taking the spell an opponent casts (it compiled to nothing).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/play-report-1129';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'play-report-1129', fixtures: ['play-report-1129'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
// The seat's queue finishes one fed list before the next is fed.
const idle = label => t.cdp.until('const f=window.__chuckleFlags;return !f.isAiThinking&&!f.isAiExecuting&&!f.isResolvingSpell;', 10000, label);
const aiDoes = async actions => { await idle('the queue before a fed list');
  await t.cdp.evaluate(`const s=window.__chuckle.state,id=(zone,name)=>s[zone].find(c=>c.name===name).instanceId;return window.__chuckle.do.aiActions('ai',${actions});`); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 1129a — Theater of Horrors on AI's battlefield. The model names its
  // target with the prompt's own capitalised token, "Player": the human's
  // face takes the 1 damage (it fizzled). Then at the human's Chandra
  // Nalaar: she loses a loyalty, as before.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: [{ name: 'Chandra Nalaar', counters: { loyalty: 6 } }], library: Array(8).fill('Plains') },
      { phase: 'main1', activePlayer: 'ai', priority: 'ai', ai: { ...t.base.ai, hand: [], battlefield: ['Theater of Horrors'], mana: { R: 2, C: 6 } } });
    s = await t.raw();
    const life = s.playerLife;
    await aiDoes("[{type:'ACTIVATE_ABILITY',cardId:id('aiBattlefield','Theater of Horrors'),targetCardId:'Player'}]");
    await t.progress(`!s.stack.length&&s.playerLife<${life}`, '1129a: the face');
    s = await t.raw(); t.noFallback(s);
    assert.equal(s.playerLife, life - 1, 'the human takes 1 damage');
    assert.ok(!s.logHistory.some(l => /\[Fizzle\] "Theater of Horrors Ability"/.test(l)), 'no fizzle');
    await aiDoes("[{type:'ACTIVATE_ABILITY',cardId:id('aiBattlefield','Theater of Horrors'),targetCardId:id('playerBattlefield','Chandra Nalaar')}]");
    await t.progress(`!s.stack.length&&s.playerBattlefield.find(c=>c.name==='Chandra Nalaar')?.counters?.loyalty===5`, '1129a: the planeswalker');
    s = await t.raw(); t.noFallback(s);
    assert.equal(s.playerLife, life - 1, 'the face is not hit again');
    console.log('PASS 1129a: Theater of Horrors — a model seat aiming it at "Player" deals 1 damage to the human instead of fizzling; aimed at Chandra Nalaar, she drops from 6 to 5 loyalty.');
  }

  // 1129b — Chaos Wand on AI's battlefield, aimed at the human by seat id:
  // the human's library is dug for an instant (it fizzled).
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: [], library: ['Island', 'Opt', ...Array(6).fill('Plains')] },
      { phase: 'main1', activePlayer: 'ai', priority: 'ai', ai: { ...t.base.ai, hand: [], battlefield: ['Chaos Wand'], mana: { C: 4 } } });
    await aiDoes("[{type:'ACTIVATE_ABILITY',cardId:id('aiBattlefield','Chaos Wand'),targetCardId:'player'}]");
    await t.progress(`!s.stack.length&&s.logHistory.some(l=>/Chaos Wand/.test(l)&&/digs for an instant or sorcery|Fizzle/.test(l))`, '1129b: the dig');
    s = await t.raw(); t.noFallback(s);
    assert.ok(s.logHistory.some(l => /\[Ability\] "Chaos Wand": PLAYER digs for an instant or sorcery\./.test(l)), 'the human\'s library is dug');
    assert.ok(!s.logHistory.some(l => /\[Fizzle\] "Chaos Wand Ability"/.test(l)), 'no fizzle');
    console.log("PASS 1129b: Chaos Wand — a model seat aiming it at the human digs the human's library for an instant (Opt) instead of fizzling.");
  }

  // 1129c — Perplexing Chimera on the human's battlefield; AI casts Grave
  // Titan. The human is asked, takes the exchange: the Titan resolves under
  // the human's control (still AI's card) and AI gets the Chimera.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Perplexing Chimera'], library: Array(8).fill('Plains') },
      { phase: 'main1', activePlayer: 'ai', priority: 'ai', ai: { ...t.base.ai, hand: ['Grave Titan'], battlefield: [], mana: { B: 2, C: 4 } } });
    await aiDoes("[{type:'CAST_SPELL',cardId:id('aiHand','Grave Titan')}]");
    await t.progress(`p?.kind==='resolutionChoice'&&s.pendingResolutionChoice?.resumeKey==='spellExchange'`, "1129c: the Chimera's question");
    s = await t.raw();
    assert.deepEqual([s.pendingResolutionChoice.labels, s.stack.map(i => i.card.name)],
      [['Exchange — you take "Grave Titan", AI takes "Perplexing Chimera"', 'Keep "Perplexing Chimera"'], ['Grave Titan', 'Perplexing Chimera Cast Trigger']], 'asked above AI\'s spell');
    await shot('1129-chimera');
    await t.act('resolutionChoice(0)');
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Grave Titan')`, '1129c: the Titan resolves for the human');
    s = await t.raw(); t.noFallback(s);
    const titan = s.playerBattlefield.find(c => c.name === 'Grave Titan');
    assert.deepEqual([titan.owner, s.aiBattlefield.map(c => c.name), s.playerBattlefield.filter(c => /Zombie/.test(c.name)).length],
      ['ai', ['Perplexing Chimera'], 2], "the Titan and its Zombies are the human's; the Chimera is AI's");
    assert.ok(s.logHistory.some(l => /\[Exchange\] PLAYER and AI exchange control of "Perplexing Chimera" and the spell "Grave Titan"/.test(l)), 'the exchange is logged');
    console.log("PASS 1129c: Perplexing Chimera — AI casts Grave Titan, the human is asked and exchanges: the Titan resolves under the human's control with its two Zombies, still AI's card, and AI gains the Chimera.");
  }

  // 1129d — Perplexing Chimera on AI's battlefield; the human casts Murder
  // at AI's Grave Titan. AI takes the spell and turns it away from its Titan.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Murder'], battlefield: ['Grizzly Bears'], mana: { B: 2, C: 1 }, library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, hand: [], battlefield: ['Perplexing Chimera', 'Grave Titan'] } });
    await t.act("cast('Murder')");
    await t.aimAt('Grave Titan', 'ai');
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Murder')`, '1129d: Murder resolves');
    s = await t.raw(); t.noFallback(s);
    assert.ok(s.aiBattlefield.some(c => c.name === 'Grave Titan'), 'AI keeps its Titan');
    assert.ok(s.logHistory.some(l => /\[Exchange\] AI and PLAYER exchange control of "Perplexing Chimera" and the spell "Murder"/.test(l)), 'AI takes the spell');
    assert.ok(s.logHistory.some(l => /PLAYER gains control of "Perplexing Chimera"/.test(l)), 'the human gets the Chimera');
    // The most valuable permanent the human now controls is the Chimera itself
    // (the exchange came first), so that is where AI sends the Murder.
    assert.ok(s.logHistory.some(l => /"Murder": target 1 changes from "Grave Titan" to "Perplexing Chimera"/.test(l)), 'and aims it at the Chimera');
    assert.deepEqual([s.aiGraveyard.map(c => c.name), s.playerBattlefield.map(c => c.name)], [['Perplexing Chimera'], ['Grizzly Bears']], 'the Chimera dies in its owner\'s graveyard; the Bears live');
    console.log("PASS 1129d: Perplexing Chimera — the human casts Murder at AI's Grave Titan; AI takes the spell, hands the human the Chimera and turns Murder on it, so the Titan survives and the Chimera cannot take the next spell back.");
  }
} catch (e) {
  console.error('FAIL', e?.stack || e);
  const s = await t.raw().catch(() => null);
  if (s) console.error('LOG TAIL\n' + s.logHistory.slice(-12).join('\n'), '\nSTACK', JSON.stringify(s.stack.map(i => [i.card.name, i.targetCardId])), '\nREFUSALS', JSON.stringify(s.devRefusals || []));
  process.exitCode = 1;
} finally {
  await t.close();
}
