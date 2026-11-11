// The top-5,000 dead rows through the table (EDHREC clusters 539–548).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster539';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-539-548', fixtures: ['edhrec-votes-539', 'edhrec-attach-540', 'edhrec-turnover-541', 'edhrec-phases-542', 'edhrec-ultimates-543', 'edhrec-sieges-544', 'edhrec-craft-545', 'edhrec-prepared-546', 'edhrec-returns-547', 'edhrec-transformers-548'] });
const shot = async name => { const r = await t.cdp.send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${OUT}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
try {
  await t.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  let s;

  // 539a — Wheel of Misfortune: the human casts it and is asked for a secret
  // number before any engine seat has chosen — nothing is logged, nothing
  // rides the question. They name 3 on the table. AI (three cards) named 4
  // and is dealt 4; AI3 (five cards) named 2; AI2 (seven cards) named 0, the
  // lowest, and keeps its hand. Everyone else discards and draws seven.
  {
    const button = re => t.cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();return b.textContent.trim();`);
    await t.act('holdAi(true)');
    await t.load({ hand: ['Wheel of Misfortune', 'Grizzly Bears', 'Craw Wurm'], battlefield: [], mana: { R: 1, C: 2 }, library: Array(9).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, hand: Array(3).fill('Mountain') }, ai2: { ...t.base.ai2, hand: Array(7).fill('Island') }, ai3: { ...t.base.ai3, hand: Array(5).fill('Swamp') } });
    await t.act("cast('Wheel of Misfortune')");
    await t.progress(`p?.kind==='resolutionChoice'&&p.resumeKey==='poll'`, '539a: the secret number');
    const p = await t.prompt();
    s = await t.raw();
    assert.deepEqual([p.choiceKind, p.who, p.labels.length, p.labels.slice(0, 4), p.payload.votes, p.payload.queue.map(q => q.seat)], ['options', 'player', 41, ['0', '1', '2', '3'], [], ['player', 'ai', 'ai2', 'ai3']],
      'the human is asked first, for a number up to the highest life total, with no answer recorded');
    assert.ok(!s.logHistory.some(l => /\[Choice\]/.test(l)), 'no choice is logged before the reveal');
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /secretly choose a number/i, 'the question is on the table');
    await shot('539-votes');
    await button('/^3$/');
    await t.cdp.until(`return [...document.querySelectorAll('button:not(:disabled)')].some(b=>/^Resolve [(]1/.test(b.textContent.trim()));`, 5000, 'Resolve');
    await button('/^Resolve [(]1/');
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Wheel of Misfortune')`, '539a: the Wheel resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual(s.logHistory.filter(l => /revealed\.$/.test(l)).map(l => l.replace(/ for .*/, '')), ['[Choice] PLAYER chose 3', '[Choice] AI chose 4', '[Choice] AI2 chose 0', '[Choice] AI3 chose 2'], 'the numbers are revealed together');
    assert.deepEqual([[s.playerLife, s.aiLife, s.ai2Life, s.ai3Life], [s.playerHand, s.aiHand, s.ai2Hand, s.ai3Hand].map(h => h.length), s.ai2Hand.every(c => c.name === 'Island'), s.playerGraveyard.map(c => c.name).sort()],
      [[40, 36, 40, 40], [7, 7, 7, 7], true, ['Craw Wurm', 'Grizzly Bears', 'Wheel of Misfortune']], 'AI is dealt 4; all but AI2 discard and draw seven');
    console.log('PASS 539a: Wheel of Misfortune — the human is asked for a secret number before any engine seat has chosen and names 3; the reveal shows AI 4, AI3 2, AI2 0: AI is dealt 4, AI2 keeps its hand, and the other three discard theirs and draw seven.');
  }

  // 539b — Seize the Spotlight: the human casts it. AI (Llanowar Elves and a
  // tapped Grizzly Bears) and AI3 (no creature) choose fame, AI2 (Craw Wurm)
  // fortune. The human is asked which of AI's creatures to take, takes the
  // Bears — untapped, hasty, until end of turn — and draws a card and makes a
  // Treasure for AI2's fortune.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Seize the Spotlight'], battlefield: [], mana: { R: 1, C: 2 }, library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Llanowar Elves', { name: 'Grizzly Bears', tapped: true }] }, ai2: { ...t.base.ai2, battlefield: ['Craw Wurm'] } });
    await t.act("cast('Seize the Spotlight')");
    await t.progress(`p?.kind==='resolutionChoice'&&p.resumeKey==='poll'`, '539b: the creature to take');
    const p = await t.prompt();
    s = await t.raw();
    assert.deepEqual([p.choiceKind, p.cards.map(c => c.name), p.min, p.max, p.payload.stage, s.playerBattlefield.length], ['cards', ['Llanowar Elves', 'Grizzly Bears'], 1, 1, 'picks', 0], "AI's creatures are offered; nothing has changed hands yet");
    assert.deepEqual(s.logHistory.filter(l => /\[Choice\]/.test(l)).map(l => l.replace(/ for .*/, '')), ['[Choice] AI chooses fame', '[Choice] AI2 chooses fortune', '[Choice] AI3 chooses fame'], 'each opponent chose in turn order, in public');
    await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(p.cards[1].instanceId)}).click();`);
    await t.cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Seize the Spotlight')`, '539b: the Spotlight resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.map(c => [c.name, !!c.tapped, !!c.haste, !!c.controlUntilEndOfTurn]), s.aiBattlefield.map(c => c.name), s.ai2Battlefield.map(c => c.name), s.playerHand.length],
      [[['Grizzly Bears', false, true, true], ['Treasure Token', false, false, false]], ['Llanowar Elves'], ['Craw Wurm'], 1], 'the Bears are borrowed untapped with haste; a card and a Treasure for the fortune');
    console.log("PASS 539b: Seize the Spotlight — AI and AI3 choose fame and AI2 fortune; the human is asked which of AI's creatures to take, borrows the Grizzly Bears untapped and hasty until end of turn, and draws a card and creates a Treasure.");
  }

  // 539c — Expropriate: the human casts it, votes time first, and reads the
  // other votes as they are cast: AI (a Grizzly Bears and a Mountain) money,
  // AI2 (a Craw Wurm) time, AI3 (nothing) money. Asked for a permanent AI
  // owns, they take the Bears for good; two extra turns are owed, and
  // Expropriate is exiled.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Expropriate'], battlefield: [], mana: { U: 2, C: 7 }, library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears', 'Mountain'] }, ai2: { ...t.base.ai2, battlefield: ['Craw Wurm'] } });
    await t.act("cast('Expropriate')");
    await t.progress(`p?.kind==='resolutionChoice'&&p.resumeKey==='poll'`, '539c: the vote');
    let p = await t.prompt();
    assert.deepEqual([p.choiceKind, p.labels, p.choiceLabel, p.choiceNote], ['options', ['Time', 'Money'], 'vote', '"Expropriate": vote for time or money.'], 'the caster votes first');
    await t.act('resolutionChoice(0)');
    await t.progress(`p?.kind==='resolutionChoice'&&p.resumeKey==='poll'&&p.choiceKind==='cards'`, '539c: the permanent to take');
    p = await t.prompt();
    s = await t.raw();
    assert.deepEqual([p.cards.map(c => c.name), p.min, p.max, /choose a permanent AI owns/.test(p.prompt)], [['Grizzly Bears', 'Mountain'], 1, 1, true], "AI's money vote: a permanent it owns, its land too");
    assert.deepEqual(s.logHistory.filter(l => /\[Choice\]/.test(l)).map(l => l.replace(/ for .*/, '')), ['[Choice] PLAYER votes time', '[Choice] AI votes money', '[Choice] AI2 votes time', '[Choice] AI3 votes money'], 'the votes, in turn order from the caster');
    await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(p.cards[0].instanceId)}).click();`);
    await t.cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
    await t.progress(`!s.stack.length&&!p&&s.playerExile.some(c=>c.name==='Expropriate')`, '539c: Expropriate resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.map(c => [c.name, c.owner, !!c.controlUntilEndOfTurn]), s.aiBattlefield.length, (s.extraTurns || []).map(x => x.seat), s.playerGraveyard.length],
      [[['Grizzly Bears', 'ai', false]], 1, ['player', 'player'], 0], "AI's Bears for good, two extra turns, and the spell in exile");
    console.log("PASS 539c: Expropriate — the human votes time, AI and AI3 vote money and AI2 time; asked for a permanent AI owns, the human takes its Grizzly Bears for good, is owed two extra turns, and Expropriate is exiled.");
  }

  // 539d — Master of Ceremonies, AI's: at AI's upkeep the trigger asks each
  // opponent in turn. AI2 and AI3, with empty hands, choose secrets; the
  // human reads that and chooses friends: a Citizen for them and one for AI,
  // and AI has drawn two cards beside the two its opponents drew.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: [], mana: {}, library: Array(8).fill('Plains') },
      { phase: 'untap', activePlayer: 'ai', priority: 'ai', ai: { ...t.base.ai, battlefield: ['Master of Ceremonies'] } });
    await t.act('holdAi(false)');
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(p?.kind==='resolutionChoice'&&p.resumeKey==='poll')return true;if(!p&&s.priorityPlayer==='player'&&s.stack.length)window.__chuckle.do.pass();return false;`, 45000, "539d: the Master's question");
    await t.act('holdAi(true)');
    const p = await t.prompt();
    s = await t.raw();
    assert.deepEqual([p.choiceKind, p.labels, p.who, p.controller, p.choiceNote], ['options', ['Money', 'Friends', 'Secrets'], 'player', 'ai',
      '"Master of Ceremonies": choose money, friends or secrets. So far: AI2 chooses secrets; AI3 chooses secrets.'], 'asked last, with the earlier choices in the question');
    assert.deepEqual([s.currentPhase, s.stack.map(i => i.card.name), s.aiHand.length], ['upkeep', ['Master of Ceremonies Upkeep Trigger'], 0], "the trigger is resolving in AI's upkeep; nothing has been handed out");
    await t.act('resolutionChoice(1)');
    await t.cdp.until(`const s=window.__chuckle.state;return !s.stack.some(i=>/Master of Ceremonies/.test(i.card.name))&&!s.pendingResolutionChoice;`, 15000, '539d: the trigger resolves');
    s = await t.raw(); t.noFallback(s);
    const citizens = seat => s[seat + 'Battlefield'].filter(c => c.name === 'Citizen Token').map(c => [c.power, c.toughness, c.colors.join('')]);
    assert.deepEqual([citizens('player'), citizens('ai'), s.ai2Hand.length, s.ai3Hand.length, s.aiHand.length >= 2], [[[1, 1, 'WG']], [[1, 1, 'WG']], 1, 1, true],
      'a Citizen each for the human and AI; a card each for AI2, AI3 and — twice — AI');
    console.log("PASS 539d: Master of Ceremonies — at AI's upkeep AI2 and AI3 choose secrets and the human, asked last with those choices shown, chooses friends: the human and AI each get a 1/1 green and white Citizen, and AI draws a card with each of AI2 and AI3.");
  }

  // 539e — Selective Obliteration, AI's, on the stack: AI names white for its
  // Serra Angel, AI2 green for its Craw Wurm, AI3 white, and the human — a
  // Grizzly Bears, a Black Knight, a Watchwolf, a Sol Ring — is asked last
  // and names green. The Bears, the Sol Ring and the lands stay; the Knight
  // and the two-colored Watchwolf are exiled, as is AI2's Wind Drake.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Grizzly Bears', 'Black Knight', 'Watchwolf', 'Sol Ring', 'Forest'], mana: {}, library: Array(8).fill('Plains') },
      { phase: 'main1', activePlayer: 'ai', priority: 'player', ai: { ...t.base.ai, battlefield: ['Serra Angel'] }, ai2: { ...t.base.ai2, battlefield: ['Wind Drake', 'Craw Wurm'] },
        stack: [{ card: 'Selective Obliteration', controller: 'ai' }] });
    await t.progress(`p?.kind==='resolutionChoice'&&p.resumeKey==='poll'`, '539e: the color');
    const p = await t.prompt();
    assert.deepEqual([p.choiceKind, p.labels, p.choiceLabel, / So far: AI chooses white; AI2 chooses green; AI3 chooses white\.$/.test(p.choiceNote)], ['options', ['White', 'Blue', 'Black', 'Red', 'Green'], 'color', true],
      'the five colors, after the seats before named theirs');
    await t.act('resolutionChoice(4)');
    await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==='Selective Obliteration')`, '539e: the Obliteration resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.map(c => c.name), s.playerExile.map(c => c.name), s.aiBattlefield.map(c => c.name), s.ai2Battlefield.map(c => c.name), s.ai2Exile.map(c => c.name)],
      [['Grizzly Bears', 'Sol Ring', 'Forest'], ['Black Knight', 'Watchwolf'], ['Serra Angel'], ['Craw Wurm'], ['Wind Drake']], 'only the chosen colors, the colorless and the lands remain');
    console.log("PASS 539e: Selective Obliteration — AI's, as it resolves the human is asked for a color after the three engine seats named theirs, names green, and keeps the Grizzly Bears, the Sol Ring and the Forest while the Black Knight, the two-colored Watchwolf and AI2's Wind Drake are exiled.");
  }

  // 539f — Council's Judgment: the human casts it and votes first, from every
  // nonland permanent they don't control — AI2's hexproof Plated Slagwurm
  // among them. They vote for it; AI and AI3 join that vote, AI2 votes for
  // AI's Craw Wurm, and the Slagwurm alone is exiled.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ["Council's Judgment"], battlefield: ['Serra Angel'], mana: { W: 2, C: 1 }, library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Craw Wurm', 'Mountain'] }, ai2: { ...t.base.ai2, battlefield: ['Plated Slagwurm'] }, ai3: { ...t.base.ai3, battlefield: ['Grizzly Bears'] } });
    await t.act(`cast("Council's Judgment")`);
    await t.progress(`p?.kind==='resolutionChoice'&&p.resumeKey==='poll'`, '539f: the vote');
    const p = await t.prompt();
    assert.deepEqual([p.choiceKind, p.cards.map(c => c.name), p.min, p.max, p.choiceLabel], ['cards', ['Craw Wurm', 'Plated Slagwurm', 'Grizzly Bears'], 1, 1, 'vote for a permanent'], 'every nonland permanent the caster does not control, hexproof or not');
    await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(p.cards[1].instanceId)}).click();`);
    await t.cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==="Council's Judgment")`, '539f: the Judgment resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual(s.logHistory.filter(l => /\[Choice\]/.test(l)).map(l => l.replace(/ for "Council.*/, '')),
      ['[Choice] PLAYER votes for "Plated Slagwurm"', '[Choice] AI votes for "Plated Slagwurm"', '[Choice] AI2 votes for "Craw Wurm"', '[Choice] AI3 votes for "Plated Slagwurm"'], 'the votes');
    assert.deepEqual([s.ai2Exile.map(c => c.name), s.ai2Battlefield.length, s.aiBattlefield.map(c => c.name), s.ai3Battlefield.map(c => c.name)], [['Plated Slagwurm'], 0, ['Craw Wurm', 'Mountain'], ['Grizzly Bears']], 'the most voted permanent is exiled');
    console.log("PASS 539f: Council's Judgment — the human votes first, for AI2's hexproof Plated Slagwurm; AI and AI3 join the vote, AI2 votes for AI's Craw Wurm, and the Slagwurm is exiled.");
  }

  // 539g — Prisoner's Dilemma, AI's, on the stack: the human is asked for
  // silence or snitch before the other opponents have chosen. They keep
  // silence; AI2 and AI3 snitched: 12 damage to the human alone.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: [], mana: {}, library: Array(8).fill('Plains') },
      { phase: 'main1', activePlayer: 'ai', priority: 'player', stack: [{ card: "Prisoner's Dilemma", controller: 'ai' }] });
    await t.progress(`p?.kind==='resolutionChoice'&&p.resumeKey==='poll'`, '539g: the secret word');
    const p = await t.prompt();
    s = await t.raw();
    assert.deepEqual([p.choiceKind, p.labels, p.payload.votes, s.logHistory.filter(l => /\[Choice\]/.test(l))], ['options', ['Silence', 'Snitch'], [], []], 'asked before any other choice exists');
    await t.act('resolutionChoice(0)');
    await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.some(c=>c.name==="Prisoner's Dilemma")`, '539g: the Dilemma resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([[s.playerLife, s.aiLife, s.ai2Life, s.ai3Life], s.logHistory.filter(l => /revealed\.$/.test(l)).map(l => l.replace(/ for .*/, ''))],
      [[28, 40, 40, 40], ['[Choice] PLAYER chose silence', '[Choice] AI2 chose snitch', '[Choice] AI3 chose snitch']], 'silence among snitches: 12 to the human');
    console.log("PASS 539g: Prisoner's Dilemma — AI's, the human is asked for silence or snitch before any other choice is made and keeps silence; AI2 and AI3 are revealed to have snitched, and the human alone is dealt 12.");
  }

  // 539h — Minds Aglow: the human casts it and is offered every amount their
  // five Islands and one floating mana can pay. They pay {4}: four Islands
  // are tapped, the engine opponents pay nothing, and every player draws four.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Minds Aglow'], battlefield: Array(5).fill('Island'), mana: { U: 2 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
    await t.act("cast('Minds Aglow')");
    await t.progress(`p?.kind==='resolutionChoice'&&p.resumeKey==='poll'`, '539h: the payment');
    const p = await t.prompt();
    assert.deepEqual([p.choiceKind, p.labels, p.choiceLabel], ['options', ['Pay nothing', 'Pay {1}', 'Pay {2}', 'Pay {3}', 'Pay {4}', 'Pay {5}', 'Pay {6}'], 'payment'], 'every amount up to six');
    await t.act('resolutionChoice(4)');
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Minds Aglow')`, '539h: Minds Aglow resolves');
    s = await t.raw(); t.noFallback(s);
    const left = s.playerBattlefield.filter(c => !c.tapped).length + Object.values(s.playerManaPool).reduce((n, v) => n + (Number(v) || 0), 0);
    assert.deepEqual([left, [s.playerHand, s.aiHand, s.ai2Hand, s.ai3Hand].map(h => h.length), s.logHistory.filter(l => /paid in total/.test(l))], [2, [4, 4, 4, 4], ['[Spell] "Minds Aglow": 4 mana paid in total.']],
      'four of the six mana are spent and every player draws four');
    console.log('PASS 539h: Minds Aglow — the human is offered every amount their mana can pay, pays {4} from their pool and Islands while the engine opponents pay nothing, and every player draws four cards.');
  }

  // 539i — Consuming Tide: the human casts it and is asked which of their
  // nonland permanents to keep; they keep the Sol Ring over the Serra Angel.
  // AI keeps its Craw Wurm. Every other nonland permanent goes to its owner's
  // hand, the lands stay, and the human — AI now holding more cards — draws.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Consuming Tide'], battlefield: ['Sol Ring', 'Serra Angel', 'Island'], mana: { U: 2, C: 2 }, library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Craw Wurm', 'Grizzly Bears', 'Darksteel Ingot', 'Mountain'] } });
    await t.act("cast('Consuming Tide')");
    await t.progress(`p?.kind==='resolutionChoice'&&p.resumeKey==='poll'`, '539i: the permanent to keep');
    const p = await t.prompt();
    assert.deepEqual([p.choiceKind, p.cards.map(c => c.name), p.min, p.max], ['cards', ['Sol Ring', 'Serra Angel'], 1, 1], 'their nonland permanents');
    await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(p.cards[0].instanceId)}).click();`);
    await t.cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Consuming Tide')`, '539i: the Tide resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.map(c => c.name), s.playerHand.map(c => c.name), s.aiBattlefield.map(c => c.name), s.aiHand.map(c => c.name)],
      [['Sol Ring', 'Island'], ['Serra Angel', 'Plains'], ['Craw Wurm', 'Mountain'], ['Grizzly Bears', 'Darksteel Ingot']], 'one nonland permanent each stays; the human draws for AI holding more');
    console.log("PASS 539i: Consuming Tide — the human keeps their Sol Ring and AI its Craw Wurm; every other nonland permanent returns to its owner's hand, the lands stay, and the human draws a card for AI holding more cards than they do.");
  }

  // 539j — Tivit, Seller of Secrets: the human casts it; its entering asks
  // for their vote and then offers the additional one, which may be passed
  // up. They vote evidence, then bribery; the three engine seats vote
  // evidence: four Clues and a Treasure.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Tivit, Seller of Secrets'], battlefield: [], mana: { W: 1, U: 1, B: 1, C: 3 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
    await t.act("cast('Tivit, Seller of Secrets')");
    await t.progress(`p?.kind==='resolutionChoice'&&p.resumeKey==='poll'`, "539j: Tivit's vote");
    let p = await t.prompt();
    s = await t.raw();
    assert.deepEqual([p.labels, p.choiceLabel, s.stack.map(i => i.card.name), s.playerBattlefield.map(c => c.name)], [['Evidence', 'Bribery'], 'vote', ['Tivit, Seller of Secrets ETB Trigger'], ['Tivit, Seller of Secrets']], 'the entering trigger asks for the first vote');
    await t.act('resolutionChoice(0)');
    await t.progress(`p?.kind==='resolutionChoice'&&p.resumeKey==='poll'&&p.labels.length===3`, '539j: the additional vote');
    p = await t.prompt();
    assert.deepEqual([p.labels, /This is an additional vote — you may cast none\. So far: PLAYER votes evidence\.$/.test(p.choiceNote)], [['Evidence', 'Bribery', 'No additional vote'], true], 'the additional vote, with a way to pass it up');
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /No additional vote/, 'the question is on the table');
    await t.act('resolutionChoice(1)');
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Treasure Token')`, '539j: the trigger resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.map(c => c.name).sort(), s.logHistory.filter(l => /\[Choice\]/.test(l)).map(l => l.replace(/ for .*/, ''))],
      [['Clue Token', 'Clue Token', 'Clue Token', 'Clue Token', 'Tivit, Seller of Secrets', 'Treasure Token'], ['[Choice] PLAYER votes evidence', '[Choice] PLAYER votes bribery', '[Choice] AI votes evidence', '[Choice] AI2 votes evidence', '[Choice] AI3 votes evidence']],
      'two votes for its controller, one for each other player');
    console.log('PASS 539j: Tivit, Seller of Secrets — entering, it asks the human for a vote and then offers the additional one; they vote evidence and bribery, the engine seats vote evidence, and the human gets four Clues and a Treasure.');
  }

  // 540a — Mantle of the Ancients: the human casts it on their Grizzly Bears
  // and its entry trigger asks for its targets: the Aura and Equipment cards
  // in their own graveyard (not the Hill Giant, not AI's Warhammer), any
  // number of them. They pick the Bonesplitter and the Rancor and leave the
  // Pacifism; both return attached to the Bears.
  {
    const pick = id => t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(id)}).click();`);
    await t.act('holdAi(true)');
    await t.load({ hand: ['Mantle of the Ancients'], battlefield: ['Grizzly Bears'], graveyard: ['Bonesplitter', 'Pacifism', 'Rancor', 'Hill Giant'], mana: { W: 5 }, library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, graveyard: ['Loxodon Warhammer'] } });
    await t.act("cast('Mantle of the Ancients')");
    await t.aimAt('Grizzly Bears', 'player');
    await t.progress(`p?.kind==='zoneTarget'&&s.stack.some(i=>/Mantle of the Ancients/.test(i.card.name)&&i.card.isTrigger)`, "the Mantle's targets");
    s = await t.raw();
    assert.deepEqual([(await t.prompt()).candidates, s.playerBattlefield.map(c => c.name)], [['Bonesplitter', 'Pacifism', 'Rancor'], ['Grizzly Bears', 'Mantle of the Ancients']],
      "only the human's own Aura and Equipment cards are offered");
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /Aura and\/or Equipment cards in your graveyard/i, 'the session names what it takes');
    await shot('540-attach');
    const id = name => s.playerGraveyard.find(c => c.name === name).instanceId;
    await pick(id('Bonesplitter'));
    await pick(id('Rancor'));
    await t.cdp.until(`const b=document.getElementById('btn-cost-confirm');if(b&&!b.disabled){b.click();return true;}return false;`, 5000, 'confirm');
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Rancor')`, 'the cards return');
    s = await t.raw(); t.noFallback(s);
    const bears = s.playerBattlefield.find(c => c.name === 'Grizzly Bears').instanceId;
    assert.deepEqual([s.playerBattlefield.filter(c => c.attachedTo === bears).map(c => c.name).sort(), s.playerGraveyard.map(c => c.name), s.aiGraveyard.map(c => c.name)],
      [['Bonesplitter', 'Mantle of the Ancients', 'Rancor'], ['Pacifism', 'Hill Giant'], ['Loxodon Warhammer']], 'the Bonesplitter and the Rancor are on the Bears; the rest stay');
    assert.ok(s.logHistory.some(l => /"Mantle of the Ancients": PLAYER returns "Bonesplitter", "Rancor" to the battlefield attached to "Grizzly Bears"\./.test(l)), 'the return is logged');
    console.log("PASS 540a: Mantle of the Ancients — cast on the human's Grizzly Bears, its trigger offers the Aura and Equipment cards in their graveyard (not the Hill Giant, not AI's Warhammer); they target the Bonesplitter and the Rancor, and both return attached to the Bears.");
  }

  // 540b — Ardenn, Intrepid Archaeologist: at the beginning of the human's
  // combat the trigger asks for its target among every permanent and player.
  // They name AI's Hill Giant, are asked which of their Auras and Equipment
  // to move there (the Bonesplitter and the Rancor), and move the Bonesplitter
  // alone: it is on the Giant, still theirs, and the Rancor stays on the Bears.
  {
    const walk = (condition, label, timeout = 30000) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p||document.querySelector('[role="dialog"]'))return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, timeout, label);
    const pick = id => t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(id)}).click();`);
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Ardenn, Intrepid Archaeologist', 'Grizzly Bears', 'Bonesplitter', { name: 'Rancor', attachedToName: 'Grizzly Bears' }], mana: {}, library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
    await walk(`p?.kind==='zoneTarget'`, "Ardenn's target");
    s = await t.raw();
    let p = await t.prompt();
    assert.equal(s.currentPhase, 'beginCombat', 'at the beginning of combat');
    assert.ok(['Ardenn, Intrepid Archaeologist', 'Grizzly Bears', 'Bonesplitter', 'Rancor', 'Hill Giant'].every(n => p.candidates.includes(n)) && p.candidates.length === 9,
      'every permanent and each of the four players is offered');
    await t.act("zoneTarget('Hill Giant')");
    await t.progress(`p?.kind==='resolutionChoice'&&p.resumeKey==='attachMove'`, 'which to attach');
    p = await t.prompt();
    assert.deepEqual([p.choiceKind, p.cards.map(c => c.name), p.min, p.max, p.prompt], ['cards', ['Bonesplitter', 'Rancor'], 0, 2,
      '"Ardenn, Intrepid Archaeologist": choose any number of your Auras and Equipment to attach to Hill Giant.'], 'both may move, or neither');
    await pick(p.cards[0].instanceId);
    await t.cdp.until(`const b=document.getElementById('btn-cost-confirm');if(b&&!b.disabled){b.click();return true;}return false;`, 5000, 'confirm');
    await t.progress(`!s.stack.length&&!p&&!!s.playerBattlefield.find(c=>c.name==='Bonesplitter')?.attachedTo`, 'the attach');
    s = await t.raw(); t.noFallback(s);
    const giant = s.aiBattlefield.find(c => c.name === 'Hill Giant').instanceId, bears = s.playerBattlefield.find(c => c.name === 'Grizzly Bears').instanceId;
    assert.deepEqual([s.playerBattlefield.find(c => c.name === 'Bonesplitter').attachedTo, s.playerBattlefield.find(c => c.name === 'Rancor').attachedTo, s.aiBattlefield.map(c => c.name)],
      [giant, bears, ['Hill Giant']], "the Bonesplitter is on AI's Giant and still the human's; the Rancor stays");
    console.log("PASS 540b: Ardenn, Intrepid Archaeologist — at the beginning of combat the human names AI's Hill Giant among every permanent and player, is asked which of their Bonesplitter and Rancor to move there, and moves the Bonesplitter alone.");
  }

  // 540c — Sunforger: the human pays {R}{W} and unattaches it from the Bears.
  // The search offers the red and white instants of mana value 4 or less in
  // their library — the Lightning Helix and the Lightning Bolt, not the
  // Counterspell — and they cast the Bolt at AI's Hill Giant for free. The
  // Helix is back in the library, which is shuffled.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Grizzly Bears', { name: 'Sunforger', attachedToName: 'Grizzly Bears' }], mana: { R: 1, W: 1 },
      library: ['Island', 'Lightning Bolt', 'Counterspell', 'Lightning Helix', ...Array(6).fill('Plains')] }, { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Hill Giant'] } });
    await t.act("activate('Sunforger')");
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.stack.length||p?.kind==='resolutionCast')return true;if(p?.kind!=='abilityPicker')return false;const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>/Search your library/i.test(b.textContent));if(!b)return false;b.click();return false;`, 10000, 'the search ability');
    s = await t.raw();
    assert.deepEqual([s.playerBattlefield.find(c => c.name === 'Sunforger').attachedTo ?? null, s.playerManaPool.R + s.playerManaPool.W], [null, 0], 'the cost: {R}{W}, and Sunforger off the Bears');
    assert.ok(s.logHistory.some(l => /\[Cost\] PLAYER unattaches "Sunforger" from "Grizzly Bears"\./.test(l)), 'the unattach is logged as a cost');
    await t.progress(`p?.kind==='resolutionCast'`, 'the cast window');
    s = await t.raw();
    assert.deepEqual([(await t.prompt()).cards, s.playerLibrary.length], [['Lightning Helix', 'Lightning Bolt'], 8], 'the two instants the search finds, the biggest first; the Counterspell is not one');
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /Cast Lightning Bolt without paying its mana cost/, 'the cast is offered for free');
    await t.act('chooseModes(1)');
    await t.aimAt('Hill Giant', 'ai');
    await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionCast&&s.playerGraveyard.some(c=>c.name==='Lightning Bolt')`, 'the Bolt resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerGraveyard.map(c => c.name), s.playerLibrary.map(c => c.name).sort().filter(n => n !== 'Plains'), s.playerLibrary.length, s.playerExile.length, s.aiGraveyard.map(c => c.name)],
      [['Lightning Bolt'], ['Counterspell', 'Island', 'Lightning Helix'], 9, 0, ['Hill Giant']], 'the Bolt was cast from the library at the Giant; the Helix is back in it');
    assert.ok(s.logHistory.some(l => /\[Search\] "Sunforger": PLAYER searches their library, casts a card from it and shuffles\./.test(l)), 'the search is logged without naming what it found');
    console.log("PASS 540c: Sunforger — the human pays {R}{W} and unattaches it; the search offers the Lightning Helix and the Lightning Bolt from their library (not the Counterspell), and they cast the Bolt at AI's Hill Giant without paying its mana cost; the Helix is shuffled back.");
  }

  // 540d — Halvar, God of Battle: at the beginning of combat the human names
  // the Bonesplitter on their Bears (the one piece on a creature of theirs),
  // then the creature it goes onto among their three, and is asked as the
  // trigger resolves whether to attach. They do: it is on the Craw Wurm.
  {
    const walk = (condition, label, timeout = 30000) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p||document.querySelector('[role="dialog"]'))return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, timeout, label);
    const HALVAR = 'Halvar, God of Battle // Sword of the Realms';
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: [HALVAR, 'Grizzly Bears', 'Craw Wurm', { name: 'Bonesplitter', attachedToName: 'Grizzly Bears' }, 'Loxodon Warhammer'], mana: {}, library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: [] } });
    await walk(`p?.kind==='zoneTarget'`, "Halvar's first target");
    assert.deepEqual((await t.prompt()).candidates, ['Bonesplitter'], 'only what is attached to a creature of theirs: not the loose Warhammer');
    await t.act("zoneTarget('Bonesplitter')");
    await t.cdp.until(`const p=window.__chuckle.do.prompt();return p?.kind==='zoneTarget'&&p.candidates.includes('Craw Wurm');`, 10000, "Halvar's second target");
    assert.deepEqual((await t.prompt()).candidates, [HALVAR, 'Grizzly Bears', 'Craw Wurm'], 'then a creature the human controls');
    await t.act("zoneTarget('Craw Wurm')");
    await t.progress(`p?.kind==='resolutionChoice'&&p.resumeKey==='attachMove'`, 'the attach question');
    const p = await t.prompt();
    assert.deepEqual([p.choiceKind, p.labels, p.choiceNote], ['options', ['Attach Bonesplitter', 'Leave as is'], 'Attach Bonesplitter to Craw Wurm?'], 'asked as it resolves');
    await t.act('resolutionChoice(0)');
    await t.progress(`!s.stack.length&&!p`, 'the attach');
    s = await t.raw(); t.noFallback(s);
    assert.equal(s.playerBattlefield.find(c => c.name === 'Bonesplitter').attachedTo, s.playerBattlefield.find(c => c.name === 'Craw Wurm').instanceId, 'the Bonesplitter is on the Wurm');
    console.log('PASS 540d: Halvar, God of Battle — at the beginning of combat the human names the Bonesplitter on their Grizzly Bears, then their Craw Wurm, and is asked whether to attach as the trigger resolves; the Bonesplitter moves to the Wurm.');
  }

  // 540e — Armored Skyhunter: attacking, the human looks at six cards, puts
  // the Bonesplitter among them onto the battlefield (the Rancor is offered
  // too, the lands and creatures are not), and is then asked which creature
  // it goes onto. They choose the Grizzly Bears; the other five cards go to
  // the bottom of the library.
  {
    const walk = (condition, label, timeout = 30000) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p||document.querySelector('[role="dialog"]'))return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, timeout, label);
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Armored Skyhunter', 'Grizzly Bears'], mana: {}, library: ['Island', 'Bonesplitter', 'Craw Wurm', 'Rancor', 'Forest', 'Hill Giant', ...Array(4).fill('Plains')] },
      { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
    await t.act("attack('Armored Skyhunter','ai')");
    await walk(`p?.kind==='resolutionChoice'&&p.resumeKey==='libraryDig'`, "the Skyhunter's look");
    let p = await t.prompt();
    assert.deepEqual([p.cards.map(c => c.name), p.cards.filter(c => p.selectableIds.includes(c.instanceId)).map(c => c.name), p.min, p.max],
      [['Island', 'Bonesplitter', 'Craw Wurm', 'Rancor', 'Forest', 'Hill Giant'], ['Bonesplitter', 'Rancor'], 0, 1], 'six cards; the Equipment and the Aura may be taken');
    await t.act(`resolutionChoice(${JSON.stringify([p.cards[1].instanceId])})`);
    await t.progress(`p?.kind==='resolutionChoice'&&p.resumeKey==='attachDug'`, 'the creature it goes onto');
    p = await t.prompt();
    s = await t.raw();
    assert.deepEqual([p.cards.map(c => c.name), p.min, p.max, p.prompt, s.playerBattlefield.map(c => c.name)],
      [['Armored Skyhunter', 'Grizzly Bears'], 0, 1, '"Armored Skyhunter": you may attach Bonesplitter to a creature you control.', ['Armored Skyhunter', 'Grizzly Bears', 'Bonesplitter']],
      'the Bonesplitter is on the battlefield; a creature of theirs, or none');
    await t.act(`resolutionChoice(${JSON.stringify([p.cards[1].instanceId])})`);
    await t.progress(`!s.stack.length&&!p&&!!s.playerBattlefield.find(c=>c.name==='Bonesplitter')?.attachedTo`, 'the attach');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.find(c => c.name === 'Bonesplitter').attachedTo, s.playerLibrary.slice(0, 4).map(c => c.name), s.playerLibrary.slice(4).map(c => c.name).sort()],
      [s.playerBattlefield.find(c => c.name === 'Grizzly Bears').instanceId, Array(4).fill('Plains'), ['Craw Wurm', 'Forest', 'Hill Giant', 'Island', 'Rancor']], 'on the Bears; the other five at the bottom');
    assert.ok(!s.logHistory.some(l => /Rancor|Craw Wurm|Hill Giant/.test(l)), 'the cards only looked at are never named');
    console.log('PASS 540e: Armored Skyhunter — attacking, the human looks at six cards, puts the Bonesplitter onto the battlefield, is asked which creature it goes onto and chooses the Grizzly Bears; the other five go to the bottom of the library.');
  }

  // 541a — Ojer Axonil, Deepest Might // Temple of Power: the human controls
  // the Temple (the back face up) with three Mountains and {R}{R} floating.
  // Its transform is refused while red sources have dealt no noncombat damage
  // this turn. They cast Lightning Bolt at AI (3) and Shock at AI's Craw Wurm
  // (2) — five by red sources — and the Temple, tapped with the three
  // Mountains, turns back into Ojer Axonil: the same permanent, still tapped.
  {
    const TEMPLE = 'Temple of Power', OJER = 'Ojer Axonil, Deepest Might // Temple of Power';
    // Casts `spell` at what `aim` picks, pays for it and passes until it has resolved.
    const castAt = async (spell, aim, done) => {
      await t.act(`cast(${JSON.stringify(spell)})`);
      await aim();
      await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${done})return true;const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(b&&!b.disabled){b.click();return false;}if(s.stack.length&&s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, `${spell} resolves`);
    };
    // Opens the Temple's abilities and takes the one that transforms it; pays through the dialog when one opens.
    const turnIt = async () => {
      await t.act(`activate(${JSON.stringify(TEMPLE)})`);
      await t.cdp.until(`const pick=[...document.querySelectorAll('button:not(:disabled)')].find(b=>/Transform this land/i.test(b.textContent));if(pick){pick.click();return true;}return !!window.__chuckle.state.stack.length||window.__chuckle.state.logHistory.some(l=>/Activate only if red sources/.test(l));`, 8000, 'the transform ability');
    };
    await t.act('holdAi(true)');
    await t.load({ hand: ['Lightning Bolt', 'Shock'], battlefield: [{ name: OJER, transformed: true, counters: { charge: 1 } }, ...Array(3).fill('Mountain')], mana: { R: 2 }, library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Craw Wurm'] } });
    s = await t.raw();
    const temple = s.playerBattlefield[0];
    assert.deepEqual([temple.name, temple.typeLine, temple.transformFaceIndex, !!temple.tapped], [TEMPLE, 'Land', 1, false], 'the Temple is on the table, its back face up');
    await turnIt();
    await t.cdp.until(`return window.__chuckle.state.logHistory.some(l=>/Activate only if red sources you controlled dealt 4 or more noncombat damage this turn \\(they dealt 0\\)/.test(l));`, 8000, 'the refusal');
    s = await t.raw();
    assert.deepEqual([s.stack.length, s.playerBattlefield[0].name, s.playerBattlefield.filter(c => c.tapped).length], [0, TEMPLE, 0], 'refused: nothing was paid, nothing turned');
    await t.cdp.evaluate(`const close=[...document.querySelectorAll('[role=dialog] button')].find(b=>/^(Cancel|Close)$/i.test(b.textContent.trim()));if(close)close.click();return true;`);
    await castAt('Lightning Bolt', () => t.aimAt('AI', 'ai', 1), `!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Lightning Bolt')`);
    await castAt('Shock', () => t.aimAt('Craw Wurm', 'ai', 1), `!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Shock')`);
    s = await t.raw();
    assert.deepEqual([s.noncombatDamageByColorThisTurn, s.aiLife, s.aiBattlefield.find(c => c.name === 'Craw Wurm').damageMarked], [{ player: { red: 5 } }, 37, 2], 'three to AI and two to its Wurm: five by red sources');
    await turnIt();
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length&&!p&&s.playerBattlefield[0].transformFaceIndex===0)return true;const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/^(Pay|Activate|Pay & Activate|Confirm)/.test(b.textContent.trim()));if(b&&!b.disabled){b.click();return false;}if(s.stack.length&&s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, 'the Temple turns');
    s = await t.raw(); t.noFallback(s);
    const ojer = s.playerBattlefield[0];
    assert.deepEqual([ojer.name, ojer.typeLine, ojer.instanceId, ojer.enteredAt, ojer.counters, !!ojer.tapped, s.playerBattlefield.filter(c => c.tapped).length],
      [OJER, 'Legendary Creature — God', temple.instanceId, temple.enteredAt, temple.counters, true, 4], 'Ojer Axonil again — the same permanent with its counter, tapped; every land paid');
    assert.ok(s.logHistory.some(l => /^\[Transform\] "Temple of Power" transforms into "Ojer Axonil, Deepest Might \/\/ Temple of Power"\.$/.test(l)), 'the transform is logged');
    await shot('541-turnover');
    console.log("PASS 541a: Ojer Axonil, Deepest Might // Temple of Power — the Temple's transform is refused with no red noncombat damage dealt this turn; after the human's Lightning Bolt at AI and Shock at AI's Craw Wurm (five by red sources) it is paid with {2}{R} and the Temple's own tap, and the land turns back into Ojer Axonil, the same permanent, tapped.");
  }

  // 541b — Thousand Moons Smithy // Barracks of the Thousand: as the human's
  // first main phase begins the Smithy's trigger asks which five untapped
  // artifacts and/or creatures to tap — their six are offered (not the
  // tapped Hill Giant, not the Plains), and exactly five or none must be
  // chosen. With four picked the choice cannot be confirmed; with the four
  // Grizzly Bears and the Sol Ring it is, and the Smithy becomes Barracks of
  // the Thousand, untapped.
  {
    const SMITHY = 'Thousand Moons Smithy // Barracks of the Thousand';
    const pick = id => t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(id)}).click();return true;`);
    const confirmable = () => t.cdp.evaluate(`const b=document.getElementById('btn-cost-confirm');return !!b&&!b.disabled;`);
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: [SMITHY, 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Sol Ring', { name: 'Hill Giant', tapped: true }, 'Plains', 'Plains'], mana: {}, library: Array(8).fill('Plains') },
      { phase: 'draw' });
    await t.cdp.evaluate('window.__chuckle.do.nextStep();');
    await t.progress(`s.pendingResolutionChoice?.resumeKey==='tapGate'`, "the Smithy's question");
    const p = await t.prompt();
    s = await t.raw();
    assert.deepEqual([s.currentPhase, p.choiceKind, p.min, p.max, p.cards.map(c => c.name)],
      ['main1', 'cards', 0, 5, [SMITHY, 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Sol Ring']], 'the six untapped artifacts and creatures are offered, five at most');
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /you may tap 5 untapped artifacts and\/or creatures you control/i, 'the question is on the table');
    const bears = p.cards.filter(c => c.name === 'Grizzly Bears'), ring = p.cards.find(c => c.name === 'Sol Ring');
    for (const c of bears) await pick(c.instanceId);
    assert.equal(await confirmable(), false, 'four is no answer: exactly five, or none');
    await pick(ring.instanceId);
    await t.cdp.until(`const b=document.getElementById('btn-cost-confirm');if(b&&!b.disabled){b.click();return true;}return false;`, 5000, 'confirm five');
    await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionChoice&&s.playerBattlefield[0].transformFaceIndex===1`, 'the Smithy turns');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield[0].name, s.playerBattlefield[0].typeLine, !!s.playerBattlefield[0].tapped, s.playerBattlefield.filter(c => c.tapped).map(c => c.name).sort()],
      ['Barracks of the Thousand', 'Legendary Artifact Land', false, ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Hill Giant', 'Sol Ring']], 'five tapped, and the Smithy is Barracks of the Thousand, untapped');
    console.log('PASS 541b: Thousand Moons Smithy // Barracks of the Thousand — at the human\'s first main phase the table offers their six untapped artifacts and creatures (not the tapped Hill Giant or the Plains); four cannot be confirmed, the four Grizzly Bears and the Sol Ring are tapped, and the Smithy becomes Barracks of the Thousand.');
  }

  // 541c — Brass's Tunnel-Grinder // Tecutlan, the Searing Rift: the human
  // controls Tecutlan (the back face up) and three Mountains and casts a Hill
  // Giant with all four. Tecutlan's mana paid for a permanent spell, so its
  // trigger goes on the stack above the Giant and discovers 4: the Plains and
  // the Craw Wurm (6) are passed over, the Grizzly Bears is offered, and the
  // human casts it without paying; the other two go to the bottom.
  {
    const GRINDER = "Brass's Tunnel-Grinder // Tecutlan, the Searing Rift", TECUTLAN = 'Tecutlan, the Searing Rift';
    await t.act('holdAi(true)');
    await t.load({ hand: ['Hill Giant'], battlefield: [{ name: GRINDER, transformed: true }, 'Mountain', 'Mountain', 'Mountain'], mana: {}, library: ['Plains', 'Craw Wurm', 'Grizzly Bears', ...Array(5).fill('Plains')] },
      { phase: 'main1' });
    await t.act("cast('Hill Giant')");
    await t.cdp.until(`const s=window.__chuckle.state;if(s.stack.some(i=>i.card.name==='Hill Giant'))return true;const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(b&&!b.disabled)b.click();return false;`, 15000, 'the Hill Giant is cast');
    s = await t.raw();
    assert.deepEqual([s.stack.map(i => i.card.name), s.playerBattlefield.map(c => [c.name, !!c.tapped]), s.stack[0].card.castManaRiders.map(r => [r.kind, r.source])],
      [['Hill Giant', `${TECUTLAN} Cast Trigger`], [[TECUTLAN, true], ['Mountain', true], ['Mountain', true], ['Mountain', true]], [['producedBy', TECUTLAN]]], "Tecutlan's mana is on the Giant, and its trigger above it");
    await t.progress(`!!s.pendingResolutionCast?.discover`, 'the discover');
    s = await t.raw();
    assert.deepEqual([s.pendingResolutionCast.discover.amount, s.pendingResolutionCast.discover.candidateName, (await t.prompt())?.kind], [4, 'Grizzly Bears', 'resolutionCast'], 'discover 4 found the Grizzly Bears');
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /Cast Grizzly Bears without paying its mana cost/, 'the offer is on the table');
    await t.act('chooseModes(0)');
    await t.progress(`!s.stack.length&&!p&&!s.pendingResolutionCast&&s.playerBattlefield.some(c=>c.name==='Hill Giant')`, 'both creatures resolve');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.map(c => c.name).filter(n => n !== 'Mountain').sort(), s.playerLibrary.length, s.playerLibrary.slice(-2).map(c => c.name).sort(), s.playerExile.length, s.playerHand.length],
      [['Grizzly Bears', 'Hill Giant', TECUTLAN], 7, ['Craw Wurm', 'Plains'], 0, 0], 'the Bears cast free, the Giant resolved, the two passed over on the bottom');
    console.log("PASS 541c: Brass's Tunnel-Grinder // Tecutlan, the Searing Rift — the human casts a Hill Giant with Tecutlan and three Mountains; Tecutlan's trigger discovers 4 past a Plains and a Craw Wurm, and the human casts the Grizzly Bears it found without paying.");
  }

  // 542a — Sphinx of the Second Sun: the human's postcombat main phase begins,
  // the Sphinx's trigger resolves, and the ribbon puts Untap, Upkeep and Draw
  // ahead of the turn again. A click on the Upkeep chip walks into the
  // additional beginning phase: the lands untap, Phyrexian Arena triggers in
  // the additional upkeep, the draw step draws, and the end step follows —
  // still the human's turn, in the same round.
  {
    // Passes priority (and steps on) for the human until `condition` holds.
    const walk = (condition, label, timeout = 30000) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p||document.querySelector('[role="dialog"]'))return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, timeout, label);
    const chips = () => t.cdp.evaluate(`return Object.fromEntries([...document.querySelectorAll('[data-cm-phase-chip]')].map(b=>[b.dataset.cmPhaseChip,b.classList.contains('active')?'active':b.classList.contains('clickable')?'ahead':b.classList.contains('done')?'done':'idle']));`);
    const turnLine = () => t.cdp.evaluate(`return document.querySelector('[data-cm-turn-line]').innerText;`);
    await t.act('holdAi(true)');
    await t.load({ hand: ['Opt'], battlefield: ['Sphinx of the Second Sun', 'Phyrexian Arena', { name: 'Island', tapped: true }, { name: 'Forest', tapped: true }], mana: {},
      library: ['Grizzly Bears', 'Craw Wurm', 'Hill Giant', ...Array(8).fill('Plains')] }, { phase: 'endCombat' });
    await walk(`s.currentPhase==='main2'`, 'the postcombat main phase');
    await t.progress(`s.currentPhase==='main2'&&!s.stack.length&&(s.extraPhases||[]).length===1`, "the Sphinx's trigger");
    s = await t.raw();
    assert.deepEqual(s.extraPhases, [{ phase: 'beginning', after: 'main2', source: 'Sphinx of the Second Sun', controller: 'player' }], 'the additional beginning phase waits behind this main phase');
    assert.ok(s.logHistory.some(l => /An additional beginning phase is created after this main phase \("Sphinx of the Second Sun"\)/.test(l)), 'the grant is logged');
    assert.deepEqual(await chips(), { untap: 'ahead', upkeep: 'ahead', draw: 'ahead', main1: 'done', combat: 'done', main2: 'active', end: 'ahead' }, 'the ribbon puts the beginning phase ahead again');
    // The human's own upkeep stop holds the additional upkeep as it holds the
    // first: with the Island untapped again, Opt can be cast there.
    const stops = await t.act('stops()');
    try {
      await t.act(`setStops(${JSON.stringify({ mode: 'auto', steps: { ...stops.steps, upkeep: true } })})`);
      await t.cdp.evaluate(`document.querySelector('[data-cm-phase-chip="upkeep"]').click();`);
      await t.cdp.until(`const s=window.__chuckle.state;return s.currentPhase==='upkeep'&&s.beginningOrdinal===2&&!s.stack.length&&s.playerHand.length===2&&s.priorityPlayer==='player';`, 15000, 'the additional upkeep');
      await t.sleep(500);
      s = await t.raw(); t.noFallback(s);
      assert.deepEqual([s.currentPhase, s.activePlayer, s.turnNumber, s.upkeepOrdinal, s.phaseQueue, s.extraPhases ?? null], ['upkeep', 'player', 5, 2, ['draw', 'end'], null], 'the same turn, held in its additional upkeep by the stop');
      assert.deepEqual(s.playerBattlefield.map(c => [c.name, !!c.tapped]), [['Sphinx of the Second Sun', false], ['Phyrexian Arena', false], ['Island', false], ['Forest', false]], 'the lands untapped');
      assert.deepEqual([s.playerHand.map(c => c.name), s.playerLife], [['Opt', 'Grizzly Bears'], 39], 'the Arena drew a card and took a life in the additional upkeep');
      assert.match(await turnLine(), /Extra beginning phase/i, 'the turn line names the additional phase');
      assert.deepEqual(await chips(), { untap: 'done', upkeep: 'active', draw: 'ahead', main1: 'done', combat: 'done', main2: 'done', end: 'ahead' }, 'only Draw and End are still ahead');
      await shot('542-phases');
      // On from the stop: the draw step draws, and the End stop holds the end step that follows.
      await t.act('nextStep()');
      await t.cdp.until(`const s=window.__chuckle.state;return s.currentPhase==='end'&&s.activePlayer==='player'&&s.priorityPlayer==='player';`, 15000, 'the end step');
      await t.sleep(300);
      s = await t.raw(); t.noFallback(s);
      assert.deepEqual([s.currentPhase, s.activePlayer, s.turnNumber, s.phaseQueue, /Extra/i.test(await turnLine())], ['end', 'player', 5, [], false], 'the end step follows, the additional phase over');
      assert.deepEqual(s.playerHand.map(c => c.name), ['Opt', 'Grizzly Bears', 'Craw Wurm'], 'the additional draw step drew');
      assert.deepEqual(s.logHistory.filter(l => /Additional beginning phase|\(additional\)/.test(l)), ['--- Additional beginning phase ---', 'PLAYER entering UNTAP Phase (additional).'], 'one additional beginning phase');
      assert.deepEqual(await chips(), { untap: 'done', upkeep: 'done', draw: 'done', main1: 'done', combat: 'done', main2: 'done', end: 'active' }, 'nothing is ahead of the end step');
    } finally { await t.act(`setStops(${JSON.stringify({ mode: stops.mode, steps: stops.steps })})`); }
    console.log("PASS 542a: Sphinx of the Second Sun — as the human's postcombat main phase begins the trigger grants an additional beginning phase and the ribbon puts Untap, Upkeep and Draw ahead again; a click on Upkeep walks into it — the lands untap, the human's upkeep stop holds the additional upkeep, Phyrexian Arena triggers in it, the draw step draws a second card — and the end step of the same turn follows.");
  }

  // 542b — Winter Orb: AI's untapped Orb, and the human's untap step with
  // three tapped lands. Everything else untaps, and the step waits on the
  // question which land to untap; the human picks the Command Tower through
  // the picker, the other two stay tapped, and the turn moves on to upkeep.
  {
    const walk = (condition, label, timeout = 30000) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p||document.querySelector('[role="dialog"]'))return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, timeout, label);
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: [{ name: 'Forest', tapped: true }, { name: 'Command Tower', tapped: true }, { name: 'Island', tapped: true }, { name: 'Grizzly Bears', tapped: true }, { name: 'Sol Ring', tapped: true }],
      mana: {}, library: Array(8).fill('Plains') },
      { phase: 'end', activePlayer: 'ai3', priority: 'ai3', ai: { ...t.base.ai, battlefield: ['Winter Orb'] } });
    await walk(`s.pendingResolutionChoice?.resumeKey==='untapLimit'`, 'the untap question', 45000);
    s = await t.raw();
    let p = await t.prompt();
    assert.deepEqual([s.activePlayer, s.currentPhase, p.choiceKind, p.cards.map(c => c.name), p.min, p.max, p.prompt, p.sourceCardName],
      ['player', 'untap', 'cards', ['Forest', 'Command Tower', 'Island'], 1, 1, 'Choose the land to untap.', 'Winter Orb'], 'asked which of the three lands untaps');
    assert.deepEqual(s.playerBattlefield.map(c => [c.name, !!c.tapped]), [['Forest', true], ['Command Tower', true], ['Island', true], ['Grizzly Bears', false], ['Sol Ring', false]], 'everything but the lands has untapped');
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /choose the land to untap\.\s+for Winter Orb/i, 'the question is on the table, naming its source');
    // The step waits on the answer: nothing moves while the picker is open.
    await t.sleep(600);
    assert.equal((await t.raw()).currentPhase, 'untap', 'the untap step holds for the answer');
    const tower = p.cards.find(c => c.name === 'Command Tower').instanceId;
    await t.cdp.evaluate(`document.getElementById('cost-pick-${tower}').click();`);
    await t.cdp.until(`const b=document.getElementById('btn-cost-confirm');if(b&&!b.disabled){b.click();return true;}return false;`, 5000, 'confirm');
    await t.cdp.until(`const s=window.__chuckle.state;return !s.pendingResolutionChoice&&s.currentPhase!=='untap';`, 15000, 'the step moving on');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual(s.playerBattlefield.map(c => [c.name, !!c.tapped]), [['Forest', true], ['Command Tower', false], ['Island', true], ['Grizzly Bears', false], ['Sol Ring', false]], 'the Tower alone untapped');
    assert.ok(s.logHistory.some(l => /\[Untap\] PLAYER untaps "Command Tower" — "Forest", "Island" stay tapped \(Winter Orb\)\./.test(l)), 'the choice is logged');
    assert.equal(s.activePlayer, 'player', "it is the human's turn");
    console.log("PASS 542b: Winter Orb — in the human's untap step under AI's untapped Orb the creature and the Sol Ring untap and the step waits on which of three tapped lands to untap; the human picks the Command Tower, the Forest and the Island stay tapped, and the turn moves on.");
  }

  // 542c — Sundial of the Infinite: the human, holding nine cards, ends their
  // own turn with AI's Lightning Bolt on the stack. The Bolt is exiled, no
  // priority is given, the cleanup discard is asked at once, and with two
  // cards discarded the next player's turn begins.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: Array(9).fill('Plains'), battlefield: ['Sundial of the Infinite'], mana: { C: 1 }, library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, hand: ['Lightning Bolt'], battlefield: ['Mountain'] } });
    await t.act(`aiActions('ai',[{type:'CAST_SPELL',cardId:window.__chuckle.state.aiHand[0].instanceId,targetCardId:'player'}])`);
    await t.cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Lightning Bolt');`, 15000, "AI's Lightning Bolt on the stack");
    await t.act("activate('Sundial of the Infinite')");
    await t.progress(`s.pendingResolutionChoice?.resumeKey==='cleanupDiscard'`, 'the cleanup discard');
    s = await t.raw();
    const p = await t.prompt();
    assert.deepEqual([s.currentPhase, s.priorityPlayer, s.stack.length, s.aiExile.map(c => c.name), s.playerLife, p.min, p.max], ['cleanup', null, 0, ['Lightning Bolt'], 40, 2, 2], 'the Bolt is exiled and the turn is at its cleanup step');
    assert.ok(s.logHistory.some(l => /\[Turn\] "Sundial of the Infinite" ends the turn — "Lightning Bolt" is exiled from the stack\./.test(l)), 'the ended turn is logged');
    for (const id of p.cards.slice(0, 2).map(c => c.instanceId)) await t.cdp.evaluate(`document.getElementById('cost-pick-${id}').click();`);
    await t.cdp.until(`const b=document.getElementById('btn-cost-confirm');if(b&&!b.disabled){b.click();return true;}return false;`, 5000, 'confirm');
    await t.cdp.until(`const s=window.__chuckle.state;return s.activePlayer==='ai'&&!s.pendingResolutionChoice;`, 15000, "AI's turn");
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerHand.length, s.playerGraveyard.length, s.playerLife, s.stack.length], [7, 2, 40, 0], 'seven cards kept, and the Bolt never resolved');
    console.log("PASS 542c: Sundial of the Infinite — the human ends their turn with AI's Lightning Bolt on the stack: the Bolt is exiled, the cleanup discard is asked with no priority in between, and after two discards AI's turn begins.");
  }

  // 543a — Tezzeret, Cruel Captain's −7: the human takes the emblem (Tezzeret
  // is spent and gone; the emblem stays), and at the beginning of their
  // combat its trigger asks for an artifact they control — AI's Mind Stone is
  // not one. They name Sol Ring: three +1/+1 counters, and it becomes a 3/3
  // Artifact Creature — Robot that still taps for mana.
  {
    // Passes priority (and steps on) for the human until `condition` holds.
    const walk = (condition, label, timeout = 30000) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p||document.querySelector('[role="dialog"]'))return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, timeout, label);
    const pickAbility = async (name, pattern, label) => {
      await t.cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);
      await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind!=='abilityPicker')return !!window.__chuckle.state.stack.length||p?.kind==='zoneTarget'||p?.kind==='choosePlayer';const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>${pattern}.test(b.textContent));if(!b)return false;b.click();return false;`, 8000, label);
    };
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: [{ name: 'Tezzeret, Cruel Captain', counters: { loyalty: 7 } }, 'Sol Ring', 'Ornithopter'], library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Mind Stone'] } });
    await pickAbility('Tezzeret, Cruel Captain', '/You get an emblem/i', 'the −7');
    await t.progress(`!s.stack.length&&!p&&(s.emblems||[]).some(e=>e.controller==='player'&&e.kind==='quoted')`, 'the emblem');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.emblems.map(e => [e.controller, e.name, /^At the beginning of combat on your turn, put three \+1\/\+1 counters on target artifact you control\. If it's not a creature, it becomes a 0\/0 Robot artifact creature\.$/.test(e.text)]),
      s.playerGraveyard.map(c => c.name), s.playerBattlefield.map(c => c.name)],
    [[['player', 'Tezzeret, Cruel Captain Emblem', true]], ['Tezzeret, Cruel Captain'], ['Sol Ring', 'Ornithopter']], 'the emblem is the human\'s; Tezzeret is gone');
    await walk(`s.currentPhase==='beginCombat'&&(p?.kind==='zoneTarget'||p?.kind==='targeting'||!!window.__chuckleFlags?.targeting)`, "the emblem's target");
    const aim = await t.prompt();
    if (aim?.kind === 'zoneTarget') { assert.deepEqual([...aim.candidates].sort(), ['Ornithopter', 'Sol Ring'], 'only the human\'s artifacts are offered'); await t.act("zoneTarget('Sol Ring')"); }
    else {
      await t.act("target('Mind Stone','ai')");
      s = await t.raw();
      assert.ok(!s.aiBattlefield.some(c => c.counters?.['+1/+1']) && s.stack.length === 1, "AI's Mind Stone is refused: not an artifact the human controls");
      await t.act("target('Sol Ring','player')");
    }
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Sol Ring'&&/Creature/.test(c.typeLine))`, 'the Robot');
    s = await t.raw(); t.noFallback(s);
    const robot = s.playerBattlefield.find(c => c.name === 'Sol Ring'), thopter = s.playerBattlefield.find(c => c.name === 'Ornithopter');
    assert.deepEqual([robot.typeLine, robot.power, robot.toughness, robot.counters['+1/+1'], /Add \{C\}\{C\}/.test(robot.rulesText), thopter.counters?.['+1/+1'] ?? 0, s.aiBattlefield.map(c => c.typeLine)],
      ['Artifact Creature — Robot', 0, 0, 3, true, 0, ['Artifact']], 'Sol Ring is a 0/0 Robot artifact creature with three counters and its mana ability; nothing else changed');
    assert.ok(await t.cdp.evaluate(`return !!document.querySelector('[data-earthbent="0"]');`), 'the Robot is marked on the table');
    await shot('543-ultimates');
    console.log("PASS 543a: Tezzeret, Cruel Captain — the human's −7 leaves an emblem behind; at the beginning of their combat it asks for an artifact they control (AI's Mind Stone is not offered), and Sol Ring gets three +1/+1 counters and becomes a 3/3 Artifact Creature — Robot that still taps for mana.");
  }

  // 543b — Liliana of the Veil's −6: the human aims at AI, is shown AI's six
  // permanents and puts three of them in pile 1 (more than the six is no
  // answer; an empty pile would be). AI gives up the pile worth less — the
  // Craw Wurm, the Sol Ring and an Island — and keeps the other three.
  {
    const pickAbility = async (name, pattern, label) => {
      await t.cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);
      await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind!=='abilityPicker')return !!window.__chuckle.state.stack.length||p?.kind==='zoneTarget'||p?.kind==='choosePlayer';const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>${pattern}.test(b.textContent));if(!b)return false;b.click();return false;`, 8000, label);
    };
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: [{ name: 'Liliana of the Veil', counters: { loyalty: 6 } }], library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Craw Wurm', 'Grizzly Bears', 'Sol Ring', 'Island', 'Forest', 'Serra Angel'] } });
    await pickAbility('Liliana of the Veil', '/Separate all permanents/i', 'the −6 target');
    const aim = await t.prompt();
    if (aim?.kind === 'zoneTarget') { assert.deepEqual(aim.candidates, ['PLAYER', 'AI', 'AI2', 'AI3'], 'any player may be named'); await t.act("zoneTarget('AI','ai')"); }
    else await t.cdp.evaluate("window.__chuckle.do.choosePlayer('ai');");
    await t.progress(`s.pendingResolutionChoice?.resumeKey==='permanentPiles'`, 'the piles');
    let p = await t.prompt();
    assert.deepEqual([p.choiceKind, p.cards.map(c => c.name), p.min, p.max, /^Choose AI's permanents for pile 1; the rest form pile 2/.test(p.prompt)],
      ['cards', ['Craw Wurm', 'Grizzly Bears', 'Sol Ring', 'Island', 'Forest', 'Serra Angel'], 0, 6, true], "AI's six permanents, any number of them for pile 1");
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /pile 1/i, 'the question is on the table');
    await t.cdp.evaluate(`const q=window.__chuckle.state.pendingResolutionChoice;window.__chuckle.do.resolutionChoice(['Craw Wurm','Sol Ring','Island'].map(n=>q.cards.find(c=>c.name===n).instanceId));return true;`);
    await t.progress(`!s.stack.length&&!p&&s.aiGraveyard.length>=3`, 'the sacrifice');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.aiBattlefield.map(c => c.name), s.aiGraveyard.map(c => c.name).sort(), s.playerGraveyard.map(c => c.name)],
      [['Grizzly Bears', 'Forest', 'Serra Angel'], ['Craw Wurm', 'Island', 'Sol Ring'], ['Liliana of the Veil']], 'AI sacrifices pile 1 whole and keeps pile 2');
    assert.ok(s.logHistory.some(l => /^\[Pile 1\] Craw Wurm, Sol Ring, Island$/.test(l)) && s.logHistory.some(l => /^\[Pile 2\] Grizzly Bears, Forest, Serra Angel$/.test(l)), 'both piles are public');
    console.log("PASS 543b: Liliana of the Veil — the human's −6 names AI, separates its six permanents into two piles by picking the first, and AI sacrifices the pile worth less (Craw Wurm, Sol Ring, Island) and keeps the other.");
  }

  // 543c — Ugin, Eye of the Storms' −11: the human searches for any number of
  // colorless nonland cards — the Island and the Grizzly Bears cannot be
  // taken — and takes Sol Ring and Wurmcoil Engine, leaving Mind Stone.
  // Both are exiled face up; Sol Ring is then cast from exile for no mana.
  {
    const pickAbility = async (name, pattern, label) => {
      await t.cdp.evaluate(`window.__chuckle.do.activate(${JSON.stringify(name)});`);
      await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind!=='abilityPicker')return !!window.__chuckle.state.stack.length||p?.kind==='zoneTarget'||p?.kind==='choosePlayer';const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>${pattern}.test(b.textContent));if(!b)return false;b.click();return false;`, 8000, label);
    };
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: [{ name: 'Ugin, Eye of the Storms', counters: { loyalty: 11 } }], mana: {}, library: ['Sol Ring', 'Island', 'Wurmcoil Engine', 'Grizzly Bears', 'Mind Stone', ...Array(6).fill('Plains')] },
      { phase: 'main1' });
    await pickAbility('Ugin, Eye of the Storms', '/Search your library for any number of colorless nonland cards/i', 'the −11');
    await t.progress(`p?.kind==='librarySearch'||!!s.isSearchingLibrary`, 'the search');
    await t.cdp.until(`return document.querySelectorAll('[data-search-card]').length>0;`, 5000, 'the search cards');
    for (const name of ['Sol Ring', 'Wurmcoil Engine'])
      await t.cdp.evaluate(`const c=document.querySelector('[data-search-card=${JSON.stringify(name)}]');if(!c)throw Error(${JSON.stringify(name + ' unavailable')});c.click();`);
    // A click on a card the search cannot take — a land, a card of a colour — takes nothing, where the window shows one.
    for (const name of ['Island', 'Grizzly Bears'])
      await t.cdp.evaluate(`document.querySelector('[data-search-card=${JSON.stringify(name)}]')?.click();return true;`);
    await t.cdp.until(`const b=[...document.querySelectorAll('button')].find(b=>/^Confirm Selection/.test(b.textContent.trim()));if(b&&!b.disabled){b.click();return true;}return false;`, 5000, 'the confirm');
    await t.progress(`!s.stack.length&&!p&&!s.isSearchingLibrary&&s.playerExile.length===2`, 'the exile');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerExile.map(c => [c.name, !!c.faceDown, c.castPermission?.by, c.castPermission?.free]).sort(), s.playerLibrary.length, s.playerLibrary.some(c => c.name === 'Mind Stone')],
      [[['Sol Ring', false, 'player', true], ['Wurmcoil Engine', false, 'player', true]], 9, true], 'the two taken are exiled face up, free to cast; Mind Stone stays in the library');
    await t.act("cast('Sol Ring')");
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Sol Ring')`, 'the free cast');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.map(c => c.name), s.playerExile.map(c => c.name), Object.values(s.playerManaPool).filter(n => typeof n === 'number').reduce((a, b) => a + b, 0)],
      [['Sol Ring'], ['Wurmcoil Engine'], 0], 'Sol Ring is cast from exile for no mana; the Engine waits in exile');
    console.log("PASS 543c: Ugin, Eye of the Storms — the human's −11 searches for any number of colorless nonland cards, takes Sol Ring and Wurmcoil Engine (Mind Stone is left; the Island and the Bears cannot be taken), exiles them face up, and casts Sol Ring from exile for no mana.");
  }

  // 544a — Invasion of Zendikar // Awakened Skyclave: the human casts the
  // Siege and is asked which opponent protects it; they name Jace, and it
  // enters with three defense counters and fetches two basic lands. In
  // combat the attack choice offers the three opponents and their own Siege;
  // the Craw Wurm goes at the Siege, Jace has nothing to block with, and the
  // six damage removes its last counter: it is exiled, and the human casts
  // Awakened Skyclave, its other face, without paying its mana cost.
  {
    const button = re => t.cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();return b.textContent.trim();`);
    const option = async re => { await button(re); await t.cdp.until(`return [...document.querySelectorAll('button:not(:disabled)')].some(b=>/^Resolve [(]1/.test(b.textContent.trim()));`, 5000, 'Resolve'); await button('/^Resolve [(]1/'); };
    const walk = (condition, label, timeout = 30000) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p||document.querySelector('[role="dialog"]'))return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, timeout, label);
    const siegeOf = st => st.playerBattlefield.find(c => /^Invasion of Zendikar/.test(c.name));
    await t.act('holdAi(true)');
    await t.load({ hand: ['Invasion of Zendikar'], battlefield: ['Craw Wurm'], mana: { G: 4 }, library: ['Forest', 'Island', 'Grizzly Bears', ...Array(8).fill('Plains')] },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: ['Grizzly Bears'] }, ai3: { ...t.base.ai3, battlefield: ['Hill Giant'] } });
    await t.act("cast('Invasion of Zendikar')");
    await t.progress(`s.pendingAsEntersChoice?.kind==='player'`, '544a: the protector');
    s = await t.raw();
    assert.deepEqual([s.pendingAsEntersChoice.protector, s.pendingAsEntersChoice.playerOptions, s.playerBattlefield.map(c => c.name), s.stack.length],
      [true, ['ai', 'ai2', 'ai3'], ['Craw Wurm'], 0], 'the three opponents are offered before the Siege is on the battlefield');
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /choose an opponent to protect it/i, 'the question is on the table');
    await option('/^Jace$/');
    await t.progress(`p?.kind==='librarySearch'||!!s.isSearchingLibrary`, '544a: the search');
    await t.cdp.until(`return document.querySelectorAll('[data-search-card]').length>0;`, 5000, 'the search cards');
    for (const name of ['Forest', 'Island'])
      await t.cdp.evaluate(`const c=document.querySelector('[data-search-card=${JSON.stringify(name)}]');if(!c)throw Error(${JSON.stringify(name + ' unavailable')});c.click();`);
    await t.cdp.until(`const b=[...document.querySelectorAll('button')].find(b=>/^Confirm Selection/.test(b.textContent.trim()));if(b&&!b.disabled){b.click();return true;}return false;`, 5000, 'the confirm');
    await t.progress(`!s.stack.length&&!p&&!s.isSearchingLibrary&&s.playerBattlefield.length===4`, '544a: the lands');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([siegeOf(s).typeLine, siegeOf(s).counters, siegeOf(s).protector, s.playerBattlefield.filter(c => /Land/.test(c.typeLine)).map(c => [c.name, !!c.tapped]).sort()],
      ['Battle — Siege', { defense: 3 }, 'ai2', [['Forest', true], ['Island', true]]], 'the Siege has three defense under Jace; the two basic lands enter tapped');
    assert.ok(s.logHistory.some(l => /^\[Battle\] "Invasion of Zendikar \/\/ Awakened Skyclave" enters with 3 defense — AI2 protects it\.$/.test(l)), 'the entry is logged');
    await t.cdp.until(`return !!document.querySelector('[data-battle-protector="ai2"]');`, 5000, 'the protector on the card');
    assert.deepEqual(await t.cdp.evaluate(`const e=document.querySelector('[data-battle-protector="ai2"]');return [e.textContent.trim(),e.dataset.battleDefense];`), ['Protector: Jace', '3'], 'the table names the protector on the battle');
    await shot('544-sieges');
    // Combat: the Wurm may attack any opponent, or the human's own Siege.
    await walk(`s.currentPhase==='declareAttackers'&&s.activePlayer==='player'`, '544a: the declare attackers step');
    await t.act("mark('Craw Wurm')");
    const siegeId = siegeOf(await t.raw()).instanceId;
    await t.cdp.until(`return !!document.getElementById(${JSON.stringify('btn-attack-target-' + siegeId)});`, 5000, 'the attack choice');
    assert.deepEqual(await t.cdp.evaluate(`return [...document.querySelectorAll('[id^="btn-attack-target-"]')].map(b=>b.id.replace('btn-attack-target-',''));`), ['ai', 'ai2', siegeId, 'ai3'], 'three opponents, and the Siege under its protector');
    assert.match(await t.cdp.evaluate(`return document.getElementById(${JSON.stringify('btn-attack-target-' + siegeId)}).textContent;`), /Battle · 3 defense · yours · Jace protects it/, 'the Siege row says whose it is and who protects it');
    await t.cdp.evaluate(`document.getElementById(${JSON.stringify('btn-attack-target-' + siegeId)}).click();return true;`);
    await t.cdp.until(`return !!window.__chuckle.state.playerBattlefield.find(c=>c.name==='Craw Wurm')?.proposedAttack;`, 5000, 'the mark');
    await t.act('confirmAttackers()');
    await t.cdp.until(`return !!window.__chuckle.state.playerBattlefield.find(c=>c.name==='Craw Wurm')?.attacking;`, 5000, 'the declaration');
    s = await t.raw();
    assert.deepEqual([s.playerBattlefield.find(c => c.name === 'Craw Wurm').attackingPlayer, s.playerBattlefield.find(c => c.name === 'Craw Wurm').attackingWalkerId], ['ai2', siegeId], 'the Wurm attacks the Siege; Jace is the defending player');
    await walk(`p?.kind==='resolutionCast'`, '544a: the defeat');
    const p = await t.prompt();
    s = await t.raw();
    assert.deepEqual([p.cards, s.playerExile.map(c => c.name), !!siegeOf(s), s.ai2Life], [['Invasion of Zendikar // Awakened Skyclave'], ['Invasion of Zendikar // Awakened Skyclave'], false, 40], 'the Siege is exiled and offered; Jace took no damage');
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /Cast Awakened Skyclave \(the other face of Invasion of Zendikar\) without paying its mana cost/, 'the window names the back face');
    await t.act('chooseModes(0)');
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Awakened Skyclave')`, '544a: Awakened Skyclave');
    s = await t.raw(); t.noFallback(s);
    const skyclave = s.playerBattlefield.find(c => c.name === 'Awakened Skyclave');
    assert.deepEqual([skyclave.typeLine, skyclave.transformFaceIndex, skyclave.protector ?? null, s.playerExile.length, s.stack.length], ['Creature — Elemental', 1, null, 0, 0], 'the back face is on the battlefield, cast from exile for nothing');
    console.log('PASS 544a: Invasion of Zendikar // Awakened Skyclave — the human names Jace its protector as it enters with three defense and fetches two basic lands; the attack choice offers their own Siege, the Craw Wurm removes its last counter, and they cast Awakened Skyclave, its other face, without paying its mana cost.');
  }

  // 544b — Invasion of Dominaria // Serra Faithkeeper, on the other side of
  // the table: Chandra controls the Siege and the human protects it. Out-
  // muscled by every board, Chandra holds back from the players and sends
  // her Craw Wurm at her own Siege. The human is the defending player: their
  // Grizzly Bears may block, and they let it through. The Siege is defeated
  // and Chandra casts Serra Faithkeeper without paying its mana cost.
  {
    const walls = { battlefield: ['Craw Wurm', 'Craw Wurm', 'Craw Wurm'] };
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Grizzly Bears', 'Craw Wurm', 'Craw Wurm'], mana: {}, library: Array(8).fill('Plains') },
      { turn: 3, activePlayer: 'ai', priority: 'ai', phase: 'untap',
        ai: { ...t.base.ai, battlefield: [{ name: 'Invasion of Dominaria', protector: 'player' }, 'Craw Wurm'] }, ai2: { ...t.base.ai2, ...walls }, ai3: { ...t.base.ai3, ...walls } });
    s = await t.raw();
    const siege = s.aiBattlefield[0];
    assert.deepEqual([siege.counters, siege.protector], [{ defense: 5 }, 'player'], 'the Siege loads with its printed defense under the human');
    assert.equal(await t.cdp.evaluate(`return document.querySelector('[data-battle-protector="player"]')?.textContent.trim()||null;`), 'Protector: you', 'the human is named its protector');
    await t.act('holdAi(false)');
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.aiBattlefield.some(c=>c.attacking)&&s.currentPhase==='declareBlockers')return true;if(!p&&s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`, 45000, '544b: the attack');
    s = await t.raw();
    const wurm = s.aiBattlefield.find(c => c.name === 'Craw Wurm');
    assert.deepEqual([wurm.attackingPlayer, wurm.attackingWalkerId, s.playerLife], ['player', siege.instanceId, 40], "Chandra's Wurm attacks her own Siege; the human is the defending player");
    assert.ok(s.logHistory.some(l => /^Combat: AI declares attackers: "Craw Wurm" → attacking "Invasion of Dominaria \/\/ Serra Faithkeeper" \(PLAYER\)\.$/.test(l)), 'the declaration names the battle and its protector');
    await t.act('confirmBlocks()');
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(s.aiBattlefield.some(c=>c.name==='Serra Faithkeeper')&&!s.stack.length)return true;if(!p&&s.priorityPlayer==='player')window.__chuckle.do.pass();return false;`, 45000, '544b: Serra Faithkeeper');
    await t.act('holdAi(true)');
    s = await t.raw(); t.noFallback(s);
    const angel = s.aiBattlefield.find(c => c.name === 'Serra Faithkeeper');
    assert.deepEqual([angel.typeLine, angel.transformFaceIndex, s.aiExile.length, s.playerLife, s.aiBattlefield.some(c => /^Invasion/.test(c.name))], ['Creature — Angel', 1, 0, 40, false], 'the Siege is gone and its back face is on the battlefield; the human took no damage');
    assert.ok(s.logHistory.some(l => /^\[Battle\] "Invasion of Dominaria \/\/ Serra Faithkeeper" is defeated — its last defense counter is removed\.$/.test(l)), 'the defeat is logged');
    console.log("PASS 544b: Invasion of Dominaria // Serra Faithkeeper — Chandra holds back from the players and sends her Craw Wurm at her own Siege; the human, its protector, is offered the block and lets it through; the Siege is defeated and Chandra casts Serra Faithkeeper without paying its mana cost.");
  }

  // 545a — Tithing Blade // Consuming Sepulcher: the human crafts it with
  // {4}{B}. One picker offers the creatures among their other permanents and
  // their graveyard — the Craw Wurm on the battlefield, the Grizzly Bears
  // card in the graveyard; not the Sol Ring, not the Lightning Bolt — each
  // under where it is. They exile the Bears card. The Blade and the Bears are
  // exiled as the ability is activated; Consuming Sepulcher returns, a new
  // permanent that remembers what it was crafted with.
  {
    const BLADE = 'Tithing Blade // Consuming Sepulcher';
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: [BLADE, 'Craw Wurm', 'Sol Ring'], graveyard: ['Grizzly Bears', 'Lightning Bolt'], mana: { B: 1, C: 4 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
    await t.act(`activate(${JSON.stringify(BLADE)})`);
    await t.cdp.until(`return window.__chuckle.do.prompt()?.kind==='abilityCost'&&!!document.querySelector('[role=dialog][aria-label$="Exile to craft"]');`, 8000, '545a: the materials picker');
    const p = await t.prompt();
    s = await t.raw();
    assert.deepEqual([p.candidates, s.stack.length, s.playerBattlefield.map(c => c.name)], [['Craw Wurm', 'Grizzly Bears'], 0, [BLADE, 'Craw Wurm', 'Sol Ring']], 'the creatures of both zones are offered; nothing is paid yet');
    const dialog = await t.cdp.evaluate(`return document.querySelector('[role=dialog][aria-label$="Exile to craft"]').innerText;`);
    assert.match(dialog, /Craft — exile creature/i, 'the picker says what the craft takes');
    assert.match(dialog, /On the battlefield[\s\S]*In your graveyard/, 'each material is shown under where it is');
    assert.equal(await t.cdp.evaluate(`return document.getElementById('btn-cost-confirm').disabled;`), true, 'nothing picked: no confirm');
    const bears = s.playerGraveyard.find(c => c.name === 'Grizzly Bears'), wurm = s.playerBattlefield.find(c => c.name === 'Craw Wurm');
    // Two creatures are one too many for "creature": the second click takes nothing.
    await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(bears.instanceId)}).click();`);
    await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(wurm.instanceId)}).click();`);
    await t.cdp.until(`return document.getElementById('btn-cost-confirm').disabled===false;`, 5000, '545a: the confirm');
    assert.match(await t.cdp.evaluate(`return document.querySelector('[role=dialog][aria-label$="Exile to craft"]').innerText;`), /1\/1 chosen/, 'one material is chosen');
    await shot('545-craft');
    await t.cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
    await t.cdp.until(`return window.__chuckle.state.stack.length===1;`, 8000, '545a: the craft on the stack');
    s = await t.raw();
    assert.deepEqual([s.playerExile.map(c => c.name), s.playerBattlefield.map(c => c.name), s.playerGraveyard.map(c => c.name), s.playerManaPool.B + s.playerManaPool.C, s.stack[0].card.name],
      [[BLADE, 'Grizzly Bears'], ['Craw Wurm', 'Sol Ring'], ['Lightning Bolt'], 0, `${BLADE} Ability`], 'the costs: {4}{B}, the Blade exiled, the Bears card exiled');
    assert.ok(s.logHistory.some(l => /\[Cost\] PLAYER exiles "Grizzly Bears" to craft "Tithing Blade \/\/ Consuming Sepulcher"\./.test(l)), 'the material is logged as a cost');
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Consuming Sepulcher')`, '545a: the Sepulcher returns');
    s = await t.raw(); t.noFallback(s);
    const sepulcher = s.playerBattlefield.find(c => c.name === 'Consuming Sepulcher');
    assert.deepEqual([s.playerBattlefield.map(c => c.name), sepulcher.typeLine, sepulcher.transformFaceIndex, s.playerExile.map(c => [c.name, c.exiledBy?.craft === sepulcher.craftedWith]), s.playerGraveyard.map(c => c.name)],
      [['Craw Wurm', 'Sol Ring', 'Consuming Sepulcher'], 'Artifact', 1, [['Grizzly Bears', true]], ['Lightning Bolt']], 'Consuming Sepulcher is on the battlefield, crafted with the Bears card still in exile');
    console.log('PASS 545a: Tithing Blade — the human crafts it for {4}{B}: one picker offers the Craw Wurm on the battlefield and the Grizzly Bears card in the graveyard, each under where it is; they exile the Bears, the Blade is exiled with it as the cost, and Consuming Sepulcher returns transformed, remembering what it was crafted with.');
  }

  // 545b — Altar of the Wretched // Wretched Bonemass: "one or more
  // creatures" is sized by the picks. The human takes the Grizzly Bears off
  // their battlefield and the Serra Angel card from their graveyard and
  // leaves the Craw Wurm card: Wretched Bonemass is 6/6, the two powers. The
  // table saved as a scenario and loaded again keeps the Bonemass and what
  // it was crafted with.
  {
    const ALTAR = 'Altar of the Wretched // Wretched Bonemass';
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: [ALTAR, 'Grizzly Bears', 'Sol Ring'], graveyard: ['Serra Angel', 'Craw Wurm'], mana: { B: 2, C: 2 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
    await t.act(`activate(${JSON.stringify(ALTAR)})`);
    await t.cdp.until(`return window.__chuckle.do.prompt()?.kind==='abilityCost'&&!!document.querySelector('[role=dialog][aria-label$="Exile to craft"]');`, 8000, '545b: the materials picker');
    s = await t.raw();
    assert.deepEqual((await t.prompt()).candidates, ['Grizzly Bears', 'Serra Angel', 'Craw Wurm'], 'the creatures of both zones are offered');
    assert.match(await t.cdp.evaluate(`return document.querySelector('[role=dialog][aria-label$="Exile to craft"]').innerText;`), /Craft — exile one or more creatures/i, 'the picker says what the craft takes');
    for (const id of [s.playerBattlefield.find(c => c.name === 'Grizzly Bears').instanceId, s.playerGraveyard.find(c => c.name === 'Serra Angel').instanceId])
      await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(id)}).click();`);
    await t.cdp.until(`return document.getElementById('btn-cost-confirm').disabled===false;`, 5000, '545b: the confirm');
    await t.cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Wretched Bonemass')`, '545b: the Bonemass returns');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.map(c => c.name), s.playerExile.map(c => c.name), s.playerGraveyard.map(c => c.name)], [['Sol Ring', 'Wretched Bonemass'], ['Grizzly Bears', 'Serra Angel'], ['Craw Wurm']], 'the two picked are exiled; the Wurm card stays');
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /\b6\s*\/\s*6\b/, 'the Bonemass shows 6/6: the Bears and the Angel');
    // The table saved as a scenario and loaded again: the same Bonemass, the same materials.
    const saved = await t.cdp.evaluate(`return window.__chuckle.do.save('545b', '');`);
    assert.deepEqual(saved.player.exile.map(e => [e.name, e.craftSource?.name]), [['Grizzly Bears', 'Wretched Bonemass'], ['Serra Angel', 'Wretched Bonemass']], 'the scenario names the permanent each material crafted');
    await t.cdp.evaluate(`return await window.__chuckle.do.load(${JSON.stringify(saved)});`);
    s = await t.raw();
    const again = s.playerBattlefield.find(c => c.name === 'Wretched Bonemass');
    assert.deepEqual([s.playerExile.map(c => [c.name, c.exiledBy?.craft === again.craftedWith]), !!again.craftedWith], [[['Grizzly Bears', true], ['Serra Angel', true]], true], 'reloaded, the materials are linked to the Bonemass again');
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /\b6\s*\/\s*6\b/, 'and it is still 6/6');
    console.log('PASS 545b: Altar of the Wretched — "one or more creatures" is sized by the picks: the human exiles the Grizzly Bears from the battlefield and the Serra Angel card from the graveyard, leaves the Craw Wurm, and Wretched Bonemass returns as a 6/6; saved as a scenario and loaded again it is still crafted with the same two cards.');
  }

  // 545c — Throne of the Grim Captain // The Grim Captain: four different
  // objects, one for each type. With the Dreadmaw, the Merfolk and the
  // Frigate picked, a Grizzly Bears is no material at all and the picker
  // cannot be confirmed with three; the changeling on the battlefield
  // stands in for the Vampire, and The Grim Captain returns.
  {
    const THRONE = 'Throne of the Grim Captain // The Grim Captain';
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: [THRONE, 'Colossal Dreadmaw', 'Universal Automaton', 'Grizzly Bears'], graveyard: ['Coral Merfolk', 'Steam Frigate', 'Craw Wurm'], mana: { C: 4 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
    await t.act(`activate(${JSON.stringify(THRONE)})`);
    // The Throne has two abilities: the craft is picked from the list.
    await t.cdp.until(`const p=window.__chuckle.do.prompt();if(p?.kind==='abilityCost')return true;const b=[...document.querySelectorAll('[id^="btn-ability-"]')].find(b=>/Return this card to the battlefield transformed/i.test(b.textContent));if(b){b.click();}return false;`, 8000, '545c: the craft, then its picker');
    s = await t.raw();
    assert.deepEqual((await t.prompt()).candidates, ['Colossal Dreadmaw', 'Universal Automaton', 'Coral Merfolk', 'Steam Frigate'], 'a Dinosaur, a changeling, a Merfolk and a Pirate are offered; the Bears and the Wurm are not');
    const id = name => [...s.playerBattlefield, ...s.playerGraveyard].find(c => c.name === name).instanceId;
    for (const name of ['Colossal Dreadmaw', 'Coral Merfolk', 'Steam Frigate'])
      await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(id(name))}).click();`);
    await t.cdp.until(`return /3\\/4 chosen/.test(document.querySelector('[role=dialog][aria-label$="Exile to craft"]').innerText);`, 5000, '545c: three picked');
    assert.equal(await t.cdp.evaluate(`return document.getElementById('btn-cost-confirm').disabled;`), true, 'three of the four: no confirm');
    await t.cdp.evaluate(`document.getElementById('cost-pick-'+${JSON.stringify(id('Universal Automaton'))}).click();`);
    await t.cdp.until(`return document.getElementById('btn-cost-confirm').disabled===false;`, 5000, '545c: the confirm');
    await t.cdp.evaluate(`document.getElementById('btn-cost-confirm').click();`);
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='The Grim Captain')`, '545c: the Captain returns');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield.map(c => c.name), s.playerExile.map(c => c.name).sort(), s.playerGraveyard.map(c => c.name), s.playerBattlefield.find(c => c.name === 'The Grim Captain').typeLine],
      [['Grizzly Bears', 'The Grim Captain'], ['Colossal Dreadmaw', 'Coral Merfolk', 'Steam Frigate', 'Universal Automaton'], ['Craw Wurm'], 'Legendary Creature — Skeleton Spirit Pirate'], 'the four are exiled and The Grim Captain is on the battlefield');
    console.log('PASS 545c: Throne of the Grim Captain — the picker offers the Dinosaur, the changeling, the Merfolk and the Pirate (not the Bears, not the Wurm card); three picks cannot be confirmed, the changeling stands in for the Vampire, and The Grim Captain returns with the four exiled.');
  }

  // 546a — Stensian Sanguinist // Exsanguinate: the human attacks AI with a
  // Grizzly Bears beside the Sanguinist. Its trigger asks for a creature; they
  // name the Bears, which gain deathtouch and are watched for this combat.
  // The Bears connect, the delayed trigger resolves and the Sanguinist is
  // PREPARED; in the second main phase the human casts its Exsanguinate copy
  // from exile with X = 2: each opponent loses 2 and they gain 6. The copy
  // ceases to exist and the Sanguinist is no longer prepared.
  {
    const walk = (condition, label, timeout = 30000) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p||document.querySelector('[role="dialog"]'))return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, timeout, label);
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: ['Stensian Sanguinist', 'Grizzly Bears', ...Array(4).fill('Swamp')], mana: {}, library: Array(8).fill('Plains') },
      { phase: 'declareAttackers', ai: { ...t.base.ai, battlefield: [] } });
    await t.act("attack('Grizzly Bears','ai')");
    await t.progress(`p?.kind==='targeting'||!!window.__chuckleFlags?.targeting||p?.kind==='zoneTarget'`, "546a: the Sanguinist's target");
    s = await t.raw();
    assert.deepEqual([s.stack.map(i => i.card.name), !!s.playerBattlefield.find(c => c.name === 'Grizzly Bears').combatHitPrepares], [['Stensian Sanguinist // Exsanguinate Attack Trigger'], false], 'the attack trigger waits for its creature');
    await t.aimAt('Grizzly Bears', 'player');
    await walk(`!s.stack.length&&!!s.playerBattlefield.find(c=>c.name==='Grizzly Bears')?.combatHitPrepares?.length`, '546a: the watch');
    s = await t.raw();
    const bears = s.playerBattlefield.find(c => c.name === 'Grizzly Bears'), sanguinist = s.playerBattlefield.find(c => /^Stensian Sanguinist/.test(c.name));
    assert.deepEqual([bears.combatHitPrepares.map(w => [w.controller, w.sourceId]), !!sanguinist.prepared, s.aiLife], [[['player', sanguinist.instanceId]], false, 40], 'the Bears are watched for this combat; nothing is prepared yet');
    assert.ok(s.logHistory.some(l => /^"Grizzly Bears": whenever it deals combat damage to a player this combat, "Stensian Sanguinist" becomes prepared\.$/.test(l)), 'the watch is logged');
    await walk(`s.currentPhase==='main2'&&!s.stack.length&&!!s.playerBattlefield.find(c=>/^Stensian Sanguinist/.test(c.name))?.prepared&&s.playerExile.some(c=>c.name==='Exsanguinate')`, '546a: the hit prepares it');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.aiLife, s.playerExile.map(c => [c.name, c.manaCost, !!c.isCopy]), s.logHistory.some(l => /^\[Trigger\] "Stensian Sanguinist": "Grizzly Bears" dealt combat damage to a player\.$/.test(l))],
      [38, [['Exsanguinate', '{X}{B}{B}', true]], true], 'the Bears connect for 2, the delayed trigger resolves and the copy waits in exile');
    await t.cdp.until(`return !!document.querySelector('[data-prepared]');`, 5000, 'the PREPARED badge');
    await shot('546-prepared');
    await t.act("cast('Exsanguinate')");
    await t.progress(`p?.kind==='manaPayment'`, '546a: the payment');
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /Pay for Exsanguinate/, 'the copy asks for its X');
    await t.act('payX(2)');
    await t.progress(`!s.stack.length&&!p&&s.playerLife===46`, '546a: Exsanguinate resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([[s.playerLife, s.aiLife, s.ai2Life, s.ai3Life], s.playerExile.length, s.playerGraveyard.length, !!s.playerBattlefield.find(c => /^Stensian Sanguinist/.test(c.name)).prepared],
      [[46, 36, 38, 38], 0, 0, false], 'each opponent loses 2, the human gains 6; the copy ceases to exist and the Sanguinist is unprepared');
    console.log('PASS 546a: Stensian Sanguinist // Exsanguinate — attacking with Grizzly Bears, the human names the Bears for deathtouch; they connect, the delayed trigger prepares the Sanguinist, and its Exsanguinate copy is cast from exile with X = 2: each opponent loses 2 and the human gains 6.');
  }

  // 546b — Budoka Gardener // Dokai, Weaver of Life: with nine lands the
  // human taps the Gardener and is asked which land to put from their hand;
  // the Forest is the tenth, and the Gardener flips — the same permanent, its
  // +1/+1 counter kept, now the legendary Dokai. Its own ability then makes a
  // 10/10 Elemental.
  {
    await t.act('holdAi(true)');
    await t.load({ hand: ['Forest', 'Grizzly Bears'], battlefield: [{ name: 'Budoka Gardener', counters: { '+1/+1': 1 } }, ...Array(9).fill('Forest')], mana: {}, library: Array(8).fill('Plains') }, { phase: 'main1' });
    s = await t.raw();
    const gardener = s.playerBattlefield.find(c => /^Budoka Gardener/.test(c.name));
    await t.act("activate('Budoka Gardener // Dokai, Weaver of Life')");
    await t.progress(`p?.kind==='cardPick'`, '546b: the land pick');
    assert.deepEqual((await t.prompt()).candidates, ['Forest'], 'the Forest is the only land to put');
    await t.act("pickCards('Forest')");
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Dokai, Weaver of Life')`, '546b: the flip');
    s = await t.raw(); t.noFallback(s);
    const dokai = s.playerBattlefield.find(c => c.name === 'Dokai, Weaver of Life');
    assert.deepEqual([dokai.instanceId, dokai.typeLine, dokai.power, dokai.toughness, dokai.counters, dokai.flipped, dokai.manaCost, s.playerBattlefield.filter(c => c.name === 'Forest').length, s.playerHand.map(c => c.name)],
      [gardener.instanceId, 'Legendary Creature — Human Monk', '3', '3', { '+1/+1': 1 }, true, '{1}{G}', 10, ['Grizzly Bears']], 'the same permanent, flipped, with its counter');
    assert.ok(s.logHistory.some(l => /^\[Flip\] "Budoka Gardener" flips into "Dokai, Weaver of Life"\.$/.test(l)), 'the flip is logged');
    assert.equal(await t.cdp.evaluate(`return !!document.querySelector('[data-flipped]');`), true, 'the table marks it flipped');
    // Dokai's own ability, on a later turn: six Forests for {4}{G}{G}, and its tap.
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: [{ name: 'Budoka Gardener', flipped: true }, ...Array(10).fill('Forest')], mana: { G: 6 }, library: Array(8).fill('Plains') }, { phase: 'main1' });
    s = await t.raw();
    assert.deepEqual(s.playerBattlefield.filter(c => c.flipped).map(c => [c.name, c.typeLine]), [['Dokai, Weaver of Life', 'Legendary Creature — Human Monk']], 'a saved board brings Dokai back flipped');
    await t.act("activate('Dokai, Weaver of Life')");
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.isToken)`, '546b: the Elemental');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual(s.playerBattlefield.filter(c => c.isToken).map(c => [c.name, c.power, c.toughness]), [['Elemental Token', 10, 10]], 'an X/X Elemental, X its ten lands');
    console.log('PASS 546b: Budoka Gardener // Dokai, Weaver of Life — with nine lands the human puts the Forest from their hand, and the Gardener flips into the legendary Dokai, the same permanent with its counter; Dokai then makes a 10/10 Elemental.');
  }

  // 546c — Callow Jushi // Jaraku the Interloper: at the human's end step
  // with two ki counters on it, the table asks whether to flip it. They say
  // yes, and it is Jaraku, its counters kept.
  {
    const walk = (condition, label, timeout = 30000) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${condition})return true;if(p||document.querySelector('[role="dialog"]'))return false;if(s.priorityPlayer==='player'){if(s.stack.length)window.__chuckle.do.pass();else window.__chuckle.do.nextStep();}return false;`, timeout, label);
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: [{ name: 'Callow Jushi', counters: { ki: 2 } }], mana: {}, library: Array(8).fill('Plains') }, { phase: 'main2' });
    await walk(`p?.kind==='mayGate'||!!s.pendingMayGate||/flip it/i.test(document.body.innerText)&&!!document.querySelector('[role="dialog"]')`, '546c: the offer');
    const offer = await t.prompt();
    assert.equal(offer?.kind, 'mayGate', 'the table asks whether to flip');
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /you may flip it/i, 'the question names the flip');
    await t.act('chooseModes(0)');
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name==='Jaraku the Interloper')`, '546c: the flip');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual(s.playerBattlefield.map(c => [c.name, c.typeLine, c.power, c.counters, c.flipped]), [['Jaraku the Interloper', 'Legendary Creature — Spirit', '3', { ki: 2 }, true]], 'Jaraku, with both ki counters');
    console.log('PASS 546c: Callow Jushi // Jaraku the Interloper — at the end step with two ki counters the human is asked whether to flip it, says yes, and it is Jaraku the Interloper with its counters.');
  }

  // 547a — Ojer Pakpatiq, Deepest Epoch // Temple of Cyclical Time: AI's
  // Murder kills the human's Ojer Pakpatiq and it returns tapped as the
  // Temple, a new object with three time counters. With one counter left the
  // Temple's transform is refused; tapped by hand it floats {U} and the
  // counter comes off, and taking the tap back puts both back; a Divination
  // paid with it and two Islands removes the counter for good. With none
  // left, {2}{U} and its own tap turn it back into Ojer Pakpatiq.
  {
    const OJER = 'Ojer Pakpatiq, Deepest Epoch // Temple of Cyclical Time', TEMPLE = 'Temple of Cyclical Time';
    const temple = st => st.playerBattlefield.find(c => c.name === TEMPLE);
    // Opens the Temple's abilities and takes the one that transforms it.
    const turnIt = async () => {
      await t.act(`activate(${JSON.stringify(TEMPLE)})`);
      await t.cdp.until(`const pick=[...document.querySelectorAll('button:not(:disabled)')].find(b=>/Transform this land/i.test(b.textContent));if(pick){pick.click();return true;}return !!window.__chuckle.state.stack.length||window.__chuckle.state.logHistory.some(l=>/Activate only if it has no time counters/.test(l));`, 8000, 'the transform ability');
    };
    // Pays through the dialog when one opens and passes priority until `done` holds.
    const settle = (done, label) => t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${done})return true;const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/^(Pay|Activate|Pay & Activate|Pay & Cast|Confirm)/.test(b.textContent.trim()));if(b&&!b.disabled){b.click();return false;}if(s.stack.length&&s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, label);
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: [OJER], library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, hand: ['Murder'], battlefield: Array(3).fill('Swamp') } });
    s = await t.raw();
    const ojer = s.playerBattlefield[0];
    await t.act(`aiActions('ai',[{type:'CAST_SPELL',cardId:window.__chuckle.state.aiHand[0].instanceId,targetCardId:${JSON.stringify(ojer.instanceId)}}])`);
    await t.cdp.until(`return window.__chuckle.state.stack.some(i=>i.card.name==='Murder');`, 15000, "AI's Murder on the stack");
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield.some(c=>c.name===${JSON.stringify(TEMPLE)})`, '547a: the Temple returns');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([temple(s).typeLine, temple(s).counters, !!temple(s).tapped, temple(s).transformFaceIndex, temple(s).enteredAt !== ojer.enteredAt, s.playerGraveyard.length, s.aiGraveyard.map(c => c.name)],
      ['Land', { time: 3 }, true, 1, true, 0, ['Murder']], 'Ojer Pakpatiq returned tapped as the Temple, a new object with three time counters');
    assert.ok(s.logHistory.some(l => /^\[Return\] "Ojer Pakpatiq, Deepest Epoch \/\/ Temple of Cyclical Time" returns to the battlefield\.$/.test(l)), 'the return is logged');
    await shot('547-returns');
    // One counter left: the transform is refused, and the Temple's mana takes it off.
    await t.load({ hand: ['Divination'], battlefield: [{ name: OJER, transformed: true, counters: { time: 1 } }, 'Island', 'Island'], library: Array(8).fill('Plains') }, { phase: 'main1' });
    await turnIt();
    await t.cdp.until(`return window.__chuckle.state.logHistory.some(l=>/Activate only if it has no time counters on it \\(it has 1\\)/.test(l));`, 8000, 'the refusal');
    await t.cdp.evaluate(`const close=[...document.querySelectorAll('[role=dialog] button')].find(b=>/^(Cancel|Close)$/i.test(b.textContent.trim()));if(close)close.click();return true;`);
    s = await t.raw();
    assert.deepEqual([s.stack.length, temple(s).counters, !!temple(s).tapped], [0, { time: 1 }, false], 'refused: nothing was paid, nothing turned');
    await t.act(`tap(${JSON.stringify(TEMPLE)})`);
    await t.cdp.until(`return window.__chuckle.state.playerManaPool.U===1;`, 5000, 'the floated {U}');
    s = await t.raw();
    assert.deepEqual([temple(s).counters, !!temple(s).tapped, s.playerManaPool.U], [{}, true, 1], 'tapped by hand: {U} floats and the time counter is removed');
    await t.act(`tap(${JSON.stringify(TEMPLE)})`);
    await t.cdp.until(`return window.__chuckle.state.playerManaPool.U===0;`, 5000, 'the tap taken back');
    s = await t.raw();
    assert.deepEqual([temple(s).counters, !!temple(s).tapped, s.playerManaPool.U], [{ time: 1 }, false, 0], 'the tap taken back: the mana is refunded and the counter put back');
    await t.act("cast('Divination')");
    await settle(`!s.stack.length&&!p&&s.playerGraveyard.some(c=>c.name==='Divination')`, 'Divination resolves');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([temple(s).counters, s.playerBattlefield.filter(c => c.tapped).length, s.playerHand.length], [{}, 3, 2], 'paid with the Temple and both Islands: the counter is gone, two cards drawn');
    // No counter left: {2}{U} and its own tap turn it back.
    await t.load({ hand: [], battlefield: [{ name: OJER, transformed: true }, 'Island', 'Island', 'Island'], library: Array(8).fill('Plains') }, { phase: 'main1' });
    s = await t.raw();
    const before = temple(s);
    await turnIt();
    await settle(`!s.stack.length&&!p&&s.playerBattlefield[0].transformFaceIndex===0`, 'the Temple turns');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield[0].name, s.playerBattlefield[0].typeLine, s.playerBattlefield[0].enteredAt === before.enteredAt, !!s.playerBattlefield[0].tapped, s.playerBattlefield.filter(c => c.tapped).length],
      [OJER, 'Legendary Creature — God', true, true, 4], 'Ojer Pakpatiq again — the same permanent, tapped; every land paid');
    console.log("PASS 547a: Ojer Pakpatiq, Deepest Epoch // Temple of Cyclical Time — AI's Murder kills Ojer Pakpatiq and it returns tapped as the Temple with three time counters; with one counter left the transform is refused, a tap by hand floats {U} and removes it (taken back, both return), and a Divination paid with it removes it for good; with none left {2}{U} and its own tap turn the Temple back into Ojer Pakpatiq, the same permanent.");
  }

  // 547b — Ral, Monsoon Mage // Ral, Leyline Prodigy: the human casts two
  // Shocks in their own turn. The first flip is lost and Ral deals 1 damage
  // to them. The second is won: they are asked whether to exile Ral, take
  // it, and he returns as Ral, Leyline Prodigy with his printed 2 loyalty
  // and one more for each of the two instants cast this turn.
  {
    const RAL = 'Ral, Monsoon Mage // Ral, Leyline Prodigy', WALKER = 'Ral, Leyline Prodigy';
    // The page's coin: Math.random below one half wins a flip (services/gameEngine flipCoin).
    const coin = async value => t.cdp.evaluate(`window.__chuckleRandom=window.__chuckleRandom||Math.random;Math.random=${value === null ? 'window.__chuckleRandom' : `()=>${value}`};return true;`);
    const button = re => t.cdp.evaluate(`const b=[...document.querySelectorAll('button:not(:disabled)')].find(b=>${re}.test(b.textContent.trim()));if(!b)throw Error('button missing: ${re}');b.click();return b.textContent.trim();`);
    // Casts a Shock at AI and waits for it and Ral's trigger above it.
    const shock = async () => {
      await t.act("cast('Shock')");
      await t.aimAt('AI', 'ai', 1);
      await t.cdp.until(`const s=window.__chuckle.state;if(s.stack.some(i=>/Cast Trigger$/.test(i.card.name)))return true;const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(b&&!b.disabled)b.click();return false;`, 15000, "Ral's trigger above the Shock");
    };
    await t.act('holdAi(true)');
    await t.load({ hand: ['Shock', 'Shock'], battlefield: [RAL, 'Mountain', 'Mountain'], library: Array(8).fill('Plains') }, { phase: 'main1' });
    await shock();
    s = await t.raw();
    assert.deepEqual(s.stack.map(i => i.card.name), ['Shock', `${RAL} Cast Trigger`], "Ral's trigger waits above the Shock");
    await coin(0.9);
    await t.progress(`s.logHistory.some(l=>/flips a coin for "Ral, Monsoon Mage/.test(l))`, '547b: the lost flip');
    await coin(null);
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.length===1`, '547b: the first Shock');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerLife, s.aiLife, s.playerBattlefield[0].name, s.logHistory.filter(l => /flips a coin for "Ral, Monsoon Mage/.test(l)).map(l => /: (won|lost)\.$/.exec(l)?.[1])], [39, 38, RAL, ['lost']], 'the flip is lost: Ral deals 1 damage to the human, and the Shock 2 to AI');
    await shock();
    await coin(0.1);
    await t.progress(`p?.kind==='resolutionChoice'&&p.resumeKey==='acceptOffer'`, '547b: the offer');
    await coin(null);
    const p = await t.prompt();
    s = await t.raw();
    assert.deepEqual([p.who, p.labels, s.playerBattlefield[0].name, s.playerExile.length, s.stack.map(i => i.card.name)], ['player', [`Return as ${WALKER}`, 'Leave it'], RAL, 0, ['Shock']], 'the flip is won and the human is asked; Ral has not moved yet');
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /you may exile it, then return it to the battlefield transformed into "Ral, Leyline Prodigy"/i, 'the question is on the table');
    await button('/^Return as Ral, Leyline Prodigy$/');
    await t.cdp.until(`return [...document.querySelectorAll('button:not(:disabled)')].some(b=>/^Resolve [(]1/.test(b.textContent.trim()));`, 5000, 'Resolve');
    await button('/^Resolve [(]1/');
    await t.progress(`!s.stack.length&&!p&&s.playerGraveyard.length===2`, '547b: the second Shock');
    s = await t.raw(); t.noFallback(s);
    const walker = s.playerBattlefield.find(c => c.name === WALKER);
    assert.deepEqual([walker.typeLine, walker.counters, walker.transformFaceIndex, s.playerExile.length, s.playerLife, s.aiLife], ['Legendary Planeswalker — Ral', { loyalty: 4 }, 1, 0, 39, 36],
      'Ral, Leyline Prodigy: 2 printed loyalty and one more for each of the two instants cast this turn');
    console.log('PASS 547b: Ral, Monsoon Mage — the human casts two Shocks in their turn: the first flip is lost and Ral deals 1 damage to them; the second is won, the table asks whether to exile Ral, and taken, he returns as Ral, Leyline Prodigy with loyalty 4 (2 printed, and one for each instant cast this turn).');
  }

  // 547c — Jace, Vryn's Prodigy // Jace, Telepath Unbound: the human taps
  // Jace with four cards in their graveyard, draws, and is asked to discard.
  // The condition waits on that choice: the Shock they discard is the fifth
  // card, and Jace is exiled and returns as Jace, Telepath Unbound, loyalty 5.
  {
    const JACE = "Jace, Vryn's Prodigy // Jace, Telepath Unbound", WALKER = 'Jace, Telepath Unbound';
    await t.act('holdAi(true)');
    await t.load({ hand: ['Shock'], battlefield: [JACE], graveyard: Array(4).fill('Opt'), library: ['Island', ...Array(8).fill('Plains')] }, { phase: 'main1' });
    s = await t.raw();
    const jace = s.playerBattlefield[0];
    assert.equal(s.playerGraveyard.length, 4, 'four cards in the graveyard');
    await t.act(`activate(${JSON.stringify(JACE)})`);
    await t.progress('!!s.pendingDiscardRequest', '547c: the discard');
    s = await t.raw();
    assert.deepEqual([s.playerBattlefield[0].name, !!s.playerBattlefield[0].tapped, s.playerHand.map(c => c.name).sort(), s.playerGraveyard.length, s.pendingDiscardRequest.count, s.pendingDiscardRequest.thenMutations.map(m => m.type)],
      [JACE, true, ['Island', 'Shock'], 4, 1, ['CONDITIONAL']], 'a card drawn, one to discard, and the condition waiting on it — Jace is still a creature');
    await t.act("discard('Shock')");
    await t.progress(`!s.stack.length&&!p&&!s.pendingDiscardRequest&&s.playerBattlefield.some(c=>c.name===${JSON.stringify(WALKER)})`, '547c: Jace returns');
    s = await t.raw(); t.noFallback(s);
    const walker = s.playerBattlefield[0];
    assert.deepEqual([walker.name, walker.typeLine, walker.counters, walker.transformFaceIndex, walker.enteredAt !== jace.enteredAt, !!walker.tapped, s.playerGraveyard.length, s.playerHand.map(c => c.name), s.playerExile.length],
      [WALKER, 'Legendary Planeswalker — Jace', { loyalty: 5 }, 1, true, false, 5, ['Island'], 0], 'the discarded Shock is the fifth card: Jace returns as Jace, Telepath Unbound, a new object with loyalty 5');
    console.log("PASS 547c: Jace, Vryn's Prodigy — the human taps Jace with four cards in their graveyard, draws and is asked to discard; the Shock they choose is the fifth card there, and Jace is exiled and returns as Jace, Telepath Unbound with loyalty 5.");
  }

  // 548a — Sephiroth, Fabled SOLDIER // Sephiroth, One-Winged Angel: the human
  // controls Sephiroth and casts Pyroclasm at a table where AI has four Grizzly
  // Bears. The four die together and Sephiroth (a 3/3) lives: four of its
  // triggers go on the stack, and each asks the human for the opponent who
  // loses 1 life. Three resolve and nothing turns; the fourth transforms him
  // into Sephiroth, One-Winged Angel — the same permanent — and as he turns
  // the human gets the emblem. A Shock on AI2's Hill Giant afterwards is a
  // death for the emblem, which asks for its own opponent.
  {
    const FRONT = 'Sephiroth, Fabled SOLDIER // Sephiroth, One-Winged Angel', ANGEL = 'Sephiroth, One-Winged Angel';
    const EMBLEM = 'Whenever a creature dies, target opponent loses 1 life and you gain 1 life.';
    // Casts `spell`, aims it when it asks, pays for it and passes until `done` holds; a trigger's "target opponent" is answered with `foe`.
    const castUntil = async (spell, aim, done, foe) => {
      await t.act(`cast(${JSON.stringify(spell)})`);
      if (aim) await aim();
      await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(${done})return true;const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/Pay & Cast/.test(b.textContent));if(b&&!b.disabled){b.click();return false;}if(s.pendingResolutionChoice?.resumeKey==='triggerOrder'){const req=s.pendingResolutionChoice,confirm=document.getElementById('btn-cost-confirm');if(confirm&&!confirm.disabled)confirm.click();else document.getElementById('cost-pick-'+req.cards[0].instanceId)?.click();return false;}if(s.pendingPlayerChoice){window.__chuckle.do.choosePlayer(${JSON.stringify(foe)});return false;}if(s.stack.length&&s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 40000, `${spell} and what it kills`);
    };
    await t.act('holdAi(true)');
    await t.load({ hand: ['Pyroclasm', 'Shock'], battlefield: [{ name: FRONT, counters: { '+1/+1': 1 } }, 'Mountain', 'Mountain', 'Mountain'], mana: {}, library: Array(8).fill('Plains') },
      { phase: 'main1', ai: { ...t.base.ai, battlefield: Array(4).fill('Grizzly Bears') }, ai2: { ...t.base.ai2, battlefield: ['Hill Giant'] } });
    s = await t.raw();
    const front = s.playerBattlefield[0];
    assert.deepEqual([front.name, front.typeLine, front.transformFaceIndex ?? 0, s.emblems?.length ?? 0], [FRONT, 'Legendary Creature — Human Avatar Soldier', 0, 0], 'Sephiroth is on the table, his front face up');
    // Three of the four triggers resolve: three drains, and he is still the SOLDIER.
    await castUntil('Pyroclasm', null, `s.playerLife===43&&s.stack.length===1&&!s.pendingPlayerChoice`, 'ai');
    s = await t.raw();
    assert.deepEqual([s.playerBattlefield[0].name, s.aiLife, s.aiBattlefield.length, s.aiGraveyard.length, s.emblems?.length ?? 0], [FRONT, 37, 0, 4, 0], 'three resolutions: AI lost 3, nothing has turned');
    // The fourth: the drain, the transform, and the emblem as he turns.
    await t.progress(`!s.stack.length&&!p&&!s.pendingPlayerChoice&&s.playerBattlefield[0].transformFaceIndex===1||(s.pendingPlayerChoice&&(window.__chuckle.do.choosePlayer('ai'),false))`, 'the fourth resolution');
    s = await t.raw(); t.noFallback(s);
    const angel = s.playerBattlefield[0];
    assert.deepEqual([angel.name, angel.typeLine, angel.instanceId, angel.enteredAt, angel.counters, angel.transformCount, s.playerLife, s.aiLife],
      [ANGEL, 'Legendary Creature — Angel Nightmare Avatar', front.instanceId, front.enteredAt, { '+1/+1': 1 }, 1, 44, 36], 'the same permanent, its counter kept, turned over on the fourth resolution');
    assert.deepEqual(s.emblems.map(e => [e.controller, e.kind, e.text]), [['player', 'quoted', EMBLEM]], 'the emblem is the human\'s, given as he transformed');
    assert.ok(s.logHistory.some(l => /^\[Transform\] "Sephiroth, Fabled SOLDIER \/\/ Sephiroth, One-Winged Angel" transforms into "Sephiroth, One-Winged Angel"\.$/.test(l)), 'the transform is logged');
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /Sephiroth, One-Winged Angel/, 'the Angel is on the table');
    await shot('548-transformers');
    // A fifth creature dies — the emblem's trigger, with its own target.
    await castUntil('Shock', () => t.aimAt('Hill Giant', 'ai2', 2), `!s.stack.length&&!p&&!s.pendingPlayerChoice&&s.ai2Graveyard.some(c=>c.name==='Hill Giant')&&s.playerLife===45`, 'ai3');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerLife, s.ai3Life, s.emblems.length, s.playerBattlefield[0].name], [45, 39, 1, ANGEL], 'the emblem drains AI3 for the Hill Giant\'s death');
    console.log("PASS 548a: Sephiroth, Fabled SOLDIER // Sephiroth, One-Winged Angel — the human's Pyroclasm kills AI's four Grizzly Bears; each of Sephiroth's four triggers asks which opponent loses 1 life, the fourth resolution turns him into Sephiroth, One-Winged Angel (the same permanent, its counter kept) and gives the human the emblem as he transforms, and a Shock on AI2's Hill Giant then triggers the emblem, which drains AI3.");
  }

  // 548b — Arguel's Blood Fast // Temple of Aclazotz: the human is at 5 life
  // as their upkeep begins. The trigger's "if you have 5 or less life" holds,
  // and the table offers the transform as a yes or no; they take it and the
  // enchantment becomes Temple of Aclazotz, a land. At 6 life nothing triggers.
  {
    const FAST = "Arguel's Blood Fast // Temple of Aclazotz", TEMPLE = 'Temple of Aclazotz';
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: [FAST, 'Swamp'], mana: {}, life: 6, library: Array(8).fill('Plains') }, { phase: 'untap' });
    await t.cdp.evaluate('window.__chuckle.do.nextStep();');
    await t.cdp.until(`const s=window.__chuckle.state;return s.currentPhase!=='untap'&&s.logHistory.some(l=>/entering UPKEEP/.test(l));`, 8000, 'the upkeep at 6 life');
    s = await t.raw();
    assert.deepEqual([s.stack.length, s.playerBattlefield[0].name, !!(await t.prompt()), s.logHistory.some(l => /\[Trigger\].*Blood Fast/.test(l))], [0, FAST, false, false], 'at 6 life the upkeep passes and nothing triggers');
    await t.load({ hand: [], battlefield: [FAST, 'Swamp'], mana: {}, life: 5, library: Array(8).fill('Plains') }, { phase: 'untap' });
    await t.cdp.evaluate('window.__chuckle.do.nextStep();');
    await t.progress(`p?.kind==='mayGate'`, "the Blood Fast's offer");
    const p = await t.prompt();
    assert.match(p.source || '', /Arguel's Blood Fast/, 'the offer is the Blood Fast\'s');
    assert.match(await t.cdp.evaluate('return document.body.innerText;'), /you may transform Arguel's Blood Fast/i, 'the question is on the table');
    s = await t.raw();
    assert.deepEqual([s.currentPhase, s.playerBattlefield[0].name, s.playerLife], ['upkeep', FAST, 5], 'asked at the upkeep, before anything turns');
    await t.act('chooseModes(0)');
    await t.progress(`!s.stack.length&&!p&&s.playerBattlefield[0].transformFaceIndex===1`, 'the Blood Fast turns');
    s = await t.raw(); t.noFallback(s);
    assert.deepEqual([s.playerBattlefield[0].name, s.playerBattlefield[0].typeLine, s.playerLife], [TEMPLE, 'Legendary Land', 5], 'Temple of Aclazotz, a land');
    console.log("PASS 548b: Arguel's Blood Fast // Temple of Aclazotz — at 6 life the human's upkeep raises no trigger; at 5 the table offers \"you may transform\" as a yes or no, the human takes it, and the enchantment becomes Temple of Aclazotz.");
  }

  // 548c — Ambitious Farmhand // Seasoned Cathar: coven. With the Farmhand (1)
  // and two Grizzly Bears (2, 2) there are two different powers and the
  // transform is refused, saying so; with a Craw Wurm (6) in a Bears' place
  // there are three, {1}{W}{W} is paid, and the Farmhand becomes Seasoned
  // Cathar.
  {
    const FARMHAND = 'Ambitious Farmhand // Seasoned Cathar', CATHAR = 'Seasoned Cathar';
    const turnIt = async () => {
      await t.act(`activate(${JSON.stringify(FARMHAND)})`);
      await t.cdp.until(`const pick=[...document.querySelectorAll('button:not(:disabled)')].find(b=>/Transform this creature/i.test(b.textContent));if(pick){pick.click();return true;}return !!window.__chuckle.state.stack.length||window.__chuckle.state.logHistory.some(l=>/Activate only if you control 3 or more creatures with different powers/.test(l))||!!document.querySelector('[role=dialog]');`, 8000, 'the coven ability');
    };
    await t.act('holdAi(true)');
    await t.load({ hand: [], battlefield: [FARMHAND, 'Grizzly Bears', 'Grizzly Bears', 'Plains', 'Plains', 'Plains'], mana: {}, library: Array(8).fill('Plains') }, { phase: 'main1' });
    await turnIt();
    await t.cdp.until(`return window.__chuckle.state.logHistory.some(l=>/Activate only if you control 3 or more creatures with different powers \\(you control 2\\)/.test(l));`, 8000, 'the refusal');
    s = await t.raw();
    assert.deepEqual([s.stack.length, s.playerBattlefield[0].name, s.playerBattlefield.filter(c => c.tapped).length], [0, FARMHAND, 0], 'refused: nothing was paid, nothing turned');
    await t.cdp.evaluate(`const close=[...document.querySelectorAll('[role=dialog] button')].find(b=>/^(Cancel|Close)$/i.test(b.textContent.trim()));if(close)close.click();return true;`);
    await t.load({ hand: [], battlefield: [FARMHAND, 'Grizzly Bears', 'Craw Wurm', 'Plains', 'Plains', 'Plains'], mana: {}, library: Array(8).fill('Plains') }, { phase: 'main1' });
    s = await t.raw();
    const farmhand = s.playerBattlefield[0];
    await turnIt();
    await t.cdp.until(`const s=window.__chuckle.state,p=window.__chuckle.do.prompt();if(!s.stack.length&&!p&&s.playerBattlefield[0].transformFaceIndex===1)return true;const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>/^(Pay|Activate|Pay & Activate|Confirm)/.test(b.textContent.trim()));if(b&&!b.disabled){b.click();return false;}if(s.stack.length&&s.priorityPlayer==='player'&&!p)window.__chuckle.do.pass();return false;`, 30000, 'the Farmhand turns');
    s = await t.raw(); t.noFallback(s);
    const cathar = s.playerBattlefield[0];
    assert.deepEqual([cathar.name, cathar.typeLine, cathar.instanceId, cathar.enteredAt, s.playerBattlefield.filter(c => c.tapped).map(c => c.name)],
      [CATHAR, 'Creature — Human Knight', farmhand.instanceId, farmhand.enteredAt, ['Plains', 'Plains', 'Plains']], 'Seasoned Cathar — the same permanent; three Plains paid');
    console.log('PASS 548c: Ambitious Farmhand // Seasoned Cathar — with two different powers among the human\'s creatures the coven transform is refused, saying they control 2; with a Craw Wurm beside the Bears there are three, {1}{W}{W} is paid, and the Farmhand becomes Seasoned Cathar, the same permanent.');
  }

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
