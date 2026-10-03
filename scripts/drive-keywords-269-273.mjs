// The last top-1,000 holdouts and the top-3,000 dead rows through the table
// (EDHREC clusters 269–273).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster269';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-269-273', fixtures: ['edhrec-stones-and-bestow-269', 'edhrec-next-cast-270', 'edhrec-protection-types-271', 'edhrec-copies-272', 'edhrec-summons-273'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const clickExact = label => t.cdp.evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)});if(!b||b.disabled)throw Error('button unavailable '+${JSON.stringify(label)});b.click();`);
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

  // 270a — Sword of Wealth and Power: the equipped Bears connect (a
  // Treasure), then the next Lightning Bolt is copied and the player aims the
  // copy at the opponent's second creature.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt'], battlefield: ['Grizzly Bears', { name: 'Sword of Wealth and Power', attachedToName: 'Grizzly Bears' }, 'Mountain'], library: Array(8).fill('Island') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: ['Hill Giant', 'Llanowar Elves'] } });
  await t.act("attack('Grizzly Bears','ai2')");
  await t.act('holdAi(false)');
  await walk(`s.currentPhase==='main2'&&!s.stack.length`, 'combat over');
  s = await t.raw();
  assert.ok(s.playerBattlefield.some(c => c.isToken && /Treasure/.test(c.name)), 'a Treasure');
  await t.act('holdAi(true)');
  await t.act("cast('Lightning Bolt')");
  await t.progress(`p?.kind==='zoneTarget'||p?.kind==='targeting'||!!window.__chuckleFlags?.targeting`, 'the Bolt target');
  if ((await t.prompt())?.kind === 'zoneTarget') await t.act("zoneTarget('Hill Giant')"); else await t.act("target('Hill Giant','ai')");
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='stackCopyChoice'`, 'the copy target');
  await shot('270-copy-target');
  await button('/Llanowar Elves/');
  await t.cdp.until(`return [...document.querySelectorAll('button:not(:disabled)')].some(b=>/^Resolve [(]1/.test(b.textContent.trim()));`, 5000, 'Resolve');
  await button('/^Resolve [(]1/');
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice&&!s.aiBattlefield.some(c=>c.name==='Hill Giant')`, 'both Bolts resolve');
  s = await t.raw(); t.noFallback(s);
  assert.ok(!s.aiBattlefield.some(c => c.name === 'Llanowar Elves'), 'the copy killed the Elves');
  console.log('PASS 270a: Sword of Wealth and Power — a Treasure, then the next Lightning Bolt is copied and the copy kills the Llanowar Elves.');

  // 270b — Delay counters the opponent's Divination, exiled with three time
  // counters and suspended.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Delay'], battlefield: ['Island', 'Island'], library: Array(8).fill('Island') },
    { phase: 'main1', activePlayer: 'ai', priority: 'ai', ai: { ...t.base.ai, hand: ['Divination'], mana: { U: 1, C: 2 }, battlefield: [], library: Array(8).fill('Mountain') } });
  s = await t.raw();
  await t.act(`aiActions('ai',[{type:'CAST_SPELL',cardId:${JSON.stringify(s.aiHand[0].instanceId)}}])`);
  await t.cdp.until(`const s=window.__chuckle.state;return s.stack.some(i=>i.card.name==='Divination')&&s.priorityPlayer==='player';`, 15000, 'Divination on the stack');
  await t.act("cast('Delay')");
  await t.progress(`!s.stack.length&&!p&&s.aiExile.some(c=>c.name==='Divination')`, 'Divination suspended');
  s = await t.raw(); t.noFallback(s);
  const delayed = s.aiExile.find(c => c.name === 'Divination');
  assert.equal(delayed.counters?.time, 3, 'three time counters');
  assert.ok((delayed.keywords || []).some(k => /suspend/i.test(k)), 'it gained suspend');
  console.log("PASS 270b: Delay counters the opponent's Divination; it is exiled with three time counters and gains suspend.");

  // 271a — Serra's Emissary: the human names Creature as it enters; the
  // nameplate shows the protection, and the opponent's Hill Giant cannot
  // block the Grizzly Bears.
  await t.act('holdAi(true)');
  await t.load({ hand: ["Serra's Emissary"], battlefield: ['Grizzly Bears'], mana: { W: 3, C: 4 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
  await t.act(`cast(${JSON.stringify("Serra's Emissary")})`);
  await t.progress(`s.pendingAsEntersChoice?.kind==='cardType'`, "the Emissary's card type", 20000);
  await clickExact('Creature');
  await clickExact('Resolve (1 / 1)');
  await t.progress(`!s.stack.length&&!p&&!s.pendingAsEntersChoice&&s.playerBattlefield.some(c=>c.name==="Serra's Emissary"&&c.chosenType==='Creature')`, 'the Emissary settles');
  await t.cdp.until(`return [...document.querySelectorAll('.nameplate-chip')].some(c=>c.textContent.trim()==='PROT: CREATURES');`, 5000, 'the protection chip');
  await shot('271-emissary');
  await walk(`s.currentPhase==='declareAttackers'`, 'declare attackers');
  await t.act("attack('Grizzly Bears','ai')");
  await t.act('holdAi(false)');
  await walk(`s.currentPhase==='main2'&&!s.stack.length`, 'combat over');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.aiLife, 38, 'the Bears were unblockable by the Hill Giant');
  console.log("PASS 271a: Serra's Emissary — the human names Creature; the nameplate shows it, and the Hill Giant cannot block the Grizzly Bears.");

  // 271b — Sword of Wealth and Power on the opponent's Grizzly Bears: the
  // human's Lightning Bolt cannot aim at them; it kills the Hill Giant.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Lightning Bolt'], battlefield: ['Mountain'], library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears', { name: 'Sword of Wealth and Power', attachedToName: 'Grizzly Bears' }, 'Hill Giant'] } });
  await t.act("cast('Lightning Bolt')");
  await t.progress(`p?.kind==='zoneTarget'||p?.kind==='targeting'||!!window.__chuckleFlags?.targeting`, 'the Bolt target');
  const aim = await t.prompt();
  if (aim?.kind === 'zoneTarget') {
    assert.ok(!aim.candidates.includes('Grizzly Bears') && aim.candidates.includes('Hill Giant'), 'the equipped Bears are no target');
    await t.act("zoneTarget('Hill Giant')");
  } else {
    await t.act("target('Grizzly Bears','ai')").catch(() => {});
    s = await t.raw();
    assert.ok(!s.stack.some(i => i.card.name === 'Lightning Bolt'), 'the click on the equipped Bears was refused');
    await t.act("target('Hill Giant','ai')");
  }
  await t.progress(`!s.stack.length&&!p&&!s.aiBattlefield.some(c=>c.name==='Hill Giant')`, 'the Bolt resolves');
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.aiBattlefield.some(c => c.name === 'Grizzly Bears'), 'the Bears are untouched');
  console.log('PASS 271b: Sword of Wealth and Power — the equipped Bears are no target for Lightning Bolt, which kills the Hill Giant.');

  // 271c — Galvanic Iteration, then a Lightning Bolt: the copy is aimed at
  // the Llanowar Elves.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Galvanic Iteration', 'Lightning Bolt'], battlefield: [], mana: { U: 1, R: 2 }, library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant', 'Llanowar Elves'] } });
  await t.act("cast('Galvanic Iteration')");
  await t.progress(`!s.stack.length&&!p&&(s.nextCastDelayed||[]).length===1`, 'the record');
  await t.act("cast('Lightning Bolt')");
  await t.progress(`p?.kind==='zoneTarget'||p?.kind==='targeting'||!!window.__chuckleFlags?.targeting`, 'the Bolt target');
  if ((await t.prompt())?.kind === 'zoneTarget') await t.act("zoneTarget('Hill Giant')"); else await t.act("target('Hill Giant','ai')");
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='stackCopyChoice'`, 'the copy target');
  await button('/Llanowar Elves/');
  await t.cdp.until(`return [...document.querySelectorAll('button:not(:disabled)')].some(b=>/^Resolve [(]1/.test(b.textContent.trim()));`, 5000, 'Resolve');
  await button('/^Resolve [(]1/');
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice&&!s.aiBattlefield.some(c=>c.name==='Hill Giant'||c.name==='Llanowar Elves')`, 'both Bolts resolve');
  s = await t.raw(); t.noFallback(s);
  console.log('PASS 271c: Galvanic Iteration — the next Lightning Bolt is copied, and the copy kills the Llanowar Elves.');

  // 271d — Spirit Mantle: the enchanted Grizzly Bears attack past the Hill
  // Giant, which cannot block a creature with protection from creatures.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Grizzly Bears', { name: 'Spirit Mantle', attachedToName: 'Grizzly Bears' }], library: Array(8).fill('Island') },
    { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
  await t.act("attack('Grizzly Bears','ai')");
  await t.act('holdAi(false)');
  await walk(`s.currentPhase==='main2'&&!s.stack.length`, 'combat over');
  s = await t.raw(); t.noFallback(s);
  assert.equal(s.aiLife, 37, 'the Mantled 3/3 Bears connected');
  console.log('PASS 271d: Spirit Mantle — the Hill Giant cannot block the enchanted Grizzly Bears, which connect for 3.');

  // 272a — Rings of Brighthearth: the human pings the Llanowar Elves with
  // Prodigal Pyromancer, pays {2} to copy the ability and aims the copy at
  // the Hill Giant.
  const option = async re => { await button(re); await t.cdp.until(`return [...document.querySelectorAll('button:not(:disabled)')].some(b=>/^Resolve [(]1/.test(b.textContent.trim()));`, 5000, 'Resolve'); await button('/^Resolve [(]1/'); };
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Rings of Brighthearth', 'Prodigal Pyromancer', 'Mountain', 'Mountain'], library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Llanowar Elves', 'Hill Giant'] } });
  await t.act("activate('Prodigal Pyromancer')");
  await t.aimAt('Llanowar Elves', 'ai');
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='stackCopyChoice'`, 'the Rings question');
  await shot('272-rings');
  await option('/^Pay \\{2\\} and copy/');
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='stackCopyChoice'||!s.stack.length`, 'the copy target');
  if ((await t.raw()).pendingResolutionChoice) await option('/Hill Giant/');
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice`, 'both pings resolve');
  s = await t.raw(); t.noFallback(s);
  assert.ok(!s.aiBattlefield.some(c => c.name === 'Llanowar Elves'), 'the Elves died');
  assert.equal(s.aiBattlefield.find(c => c.name === 'Hill Giant')?.damageMarked, 1, 'the copy pinged the Giant');
  assert.ok(s.playerBattlefield.filter(c => c.name === 'Mountain').every(c => c.tapped), 'the Mountains paid {2}');
  console.log('PASS 272a: Rings of Brighthearth — the human pays {2} to copy Prodigal Pyromancer\'s ping and aims the copy at the Hill Giant.');

  // 272b — Wandering Archaic: the opponent's Lightning Bolt at the human goes
  // untaxed; the human copies it at the opponent's Hill Giant.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: ['Wandering Archaic // Explore the Vastlands'], library: Array(8).fill('Island') },
    { phase: 'main1', activePlayer: 'ai', priority: 'ai', ai: { ...t.base.ai, hand: ['Lightning Bolt'], mana: { R: 1 }, battlefield: ['Hill Giant'], library: Array(8).fill('Mountain') } });
  s = await t.raw();
  await t.act(`aiActions('ai',[{type:'CAST_SPELL',cardId:${JSON.stringify(s.aiHand.find(c => c.name === 'Lightning Bolt').instanceId)},targetCardId:'player'}])`);
  await t.cdp.until(`const s=window.__chuckle.state;return s.stack.some(i=>i.card.copyInstruction?.kind==='mayCopy')&&s.priorityPlayer==='player';`, 15000, 'the Archaic trigger');
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='stackCopyChoice'`, 'the copy question');
  await shot('272-archaic');
  await option('/^Copy this spell/');
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='stackCopyChoice'`, 'the copy target');
  await option('/Hill Giant/');
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice`, 'both Bolts resolve');
  s = await t.raw(); t.noFallback(s);
  assert.ok(!s.aiBattlefield.some(c => c.name === 'Hill Giant'), 'the copy killed the Giant');
  assert.equal(s.playerLife, 37, 'the original Bolt hit the human');
  console.log("PASS 272b: Wandering Archaic — the opponent's Lightning Bolt goes untaxed, and the human's copy kills the Hill Giant.");

  // 272c — Vantress Visions copies the human's own Prodigal Pyromancer ping
  // on the stack; the copy is aimed at the Hill Giant.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Virtue of Knowledge // Vantress Visions'], battlefield: ['Prodigal Pyromancer', 'Island', 'Island'], library: Array(8).fill('Island') },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Llanowar Elves', 'Hill Giant'] } });
  await t.act("activate('Prodigal Pyromancer')");
  await t.aimAt('Llanowar Elves', 'ai');
  await t.cdp.until(`const s=window.__chuckle.state;return s.stack.some(i=>i.card?.originalCard?.name==='Prodigal Pyromancer')&&s.priorityPlayer==='player';`, 10000, 'the ping on the stack');
  s = await t.raw();
  const ping = s.stack.find(i => i.card?.originalCard?.name === 'Prodigal Pyromancer');
  await t.act(`cast(${JSON.stringify('Virtue of Knowledge // Vantress Visions')})`);
  // Its one legal target, the ping, is taken without a click.
  await t.cdp.until(`const p=window.__chuckle.do.prompt(),s=window.__chuckle.state;if(p?.kind==='faceChoice'){window.__chuckle.do.chooseFace(1);return false;}if(p?.kind==='targeting'||window.__chuckleFlags?.targeting){document.querySelector('[data-cm-stack-item="${ping.instanceId}"]')?.click();return false;}return s.stack.some(i=>i.card.name==='Vantress Visions'&&i.targetCardId===${JSON.stringify(ping.instanceId)});`, 10000, 'Vantress Visions aimed at the ping');
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='stackCopyChoice'`, 'the copy target');
  await shot('272-visions');
  await option('/Hill Giant/');
  await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice`, 'the copy and the ping resolve');
  s = await t.raw(); t.noFallback(s);
  assert.ok(!s.aiBattlefield.some(c => c.name === 'Llanowar Elves'), 'the ping killed the Elves');
  assert.equal(s.aiBattlefield.find(c => c.name === 'Hill Giant')?.damageMarked, 1, 'the copy pinged the Giant');
  assert.ok(s.playerExile.some(c => /Virtue of Knowledge/.test(c.name)), 'on an adventure');
  console.log("PASS 272c: Vantress Visions copies the human's Prodigal Pyromancer ping, aimed at the Hill Giant; the card goes on an adventure.");

  // 272d — Nalfeshnee: Light Up the Stage from the hand is not copied; the
  // Lightning Bolt cast from exile is, and the human aims the copy.
  await t.act('holdAi(true)');
  await t.load({ hand: ['Light Up the Stage'], battlefield: ['Nalfeshnee', 'Mountain', 'Mountain', 'Mountain', 'Mountain'], library: ['Lightning Bolt', 'Island', ...Array(6).fill('Island')] },
    { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant', 'Llanowar Elves'] } });
  await t.act("cast('Light Up the Stage')");
  await t.progress(`!s.stack.length&&!p&&s.playerExile.some(c=>c.name==='Lightning Bolt')`, 'the exiled Bolt');
  s = await t.raw();
  assert.ok(!s.logHistory.some(l => /copies "Light Up the Stage"/.test(l)), 'no copy of a spell cast from the hand');
  await t.act("cast('Lightning Bolt')");
  await t.aimAt('Hill Giant', 'ai');
  await t.progress(`s.pendingResolutionChoice?.resumeKey==='stackCopyChoice'`, 'the copy target');
  await shot('272-nalfeshnee');
  await option('/Llanowar Elves/');
  await t.progress(`!s.stack.length&&!p&&!s.aiBattlefield.some(c=>c.name==='Hill Giant')`, 'both Bolts resolve');
  s = await t.raw(); t.noFallback(s);
  assert.ok(!s.aiBattlefield.some(c => c.name === 'Llanowar Elves'), 'the copy killed the Elves');
  console.log('PASS 272d: Nalfeshnee — Light Up the Stage from the hand is not copied; the Lightning Bolt cast from exile is, and its copy kills the Llanowar Elves.');

  // 273a — Summon: Bahamut's fourth chapter after the draw step: Serra Angel
  // and Sol Ring are six mana value, dealt to each opponent.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Summon: Bahamut', counters: { lore: 3 } }, 'Serra Angel', 'Sol Ring'], library: Array(8).fill('Island') }, { phase: 'draw' });
  await walk(`s.currentPhase==='main1'&&!s.stack.length&&s.aiLife<40`, 'Mega Flare');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual([s.aiLife, s.ai2Life, s.ai3Life, s.playerLife], [34, 34, 34, 40], 'six to each opponent');
  await shot('273-bahamut');
  console.log("PASS 273a: Summon: Bahamut's Mega Flare deals 6 — Serra Angel and Sol Ring's mana value — to each opponent.");

  // 273b — Summon: Yojimbo's second chapter: until the human's next turn,
  // creatures pay {2} each to attack the human.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Summon: Yojimbo', counters: { lore: 1 } }], library: Array(8).fill('Island') }, { phase: 'draw' });
  await walk(`s.currentPhase==='main1'&&!s.stack.length&&(s.temporaryAttackTaxes||[]).length>0`, 'the tax');
  s = await t.raw(); t.noFallback(s);
  assert.deepEqual(s.temporaryAttackTaxes.map(x => [x.seat, x.amount]), [['player', 2]]);
  assert.ok(s.logHistory.some(l => /can't attack PLAYER unless their controller pays \{2\}/.test(l)), 'the log says so');
  console.log("PASS 273b: Summon: Yojimbo — until the human's next turn, creatures pay {2} each to attack the human.");

  // 273c — Summon: Primal Odin's Zantetsuken: its combat damage to the
  // opponent makes that player lose the game.
  await t.act('holdAi(true)');
  await t.load({ hand: [], battlefield: [{ name: 'Summon: Primal Odin', counters: { lore: 1 } }], library: Array(8).fill('Island') }, { phase: 'draw' });
  await walk(`s.currentPhase==='main1'&&!s.stack.length&&s.playerBattlefield.some(c=>c.name==='Summon: Primal Odin'&&c.gainedTextOf!==undefined)`, 'Zantetsuken');
  await walk(`s.currentPhase==='declareAttackers'`, 'declare attackers');
  await t.act("attack('Summon: Primal Odin','ai2')");
  await t.act('holdAi(false)');
  await walk(`s.currentPhase==='main2'&&!s.stack.length`, 'combat over', 45000);
  s = await t.raw(); t.noFallback(s);
  assert.ok(s.logHistory.some(l => /AI2\b.*loses the game|AI2 leaves the game/.test(l)), 'AI2 lost the game');
  console.log('PASS 273c: Summon: Primal Odin — Zantetsuken gained, its combat damage makes AI2 lose the game.');
} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
