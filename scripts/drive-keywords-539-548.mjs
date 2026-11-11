// The top-5,000 dead rows through the table (EDHREC clusters 539–548).
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { openTable } from './lib/table-drive.mjs';
const OUT = process.env.DRIVE_OUT || 'output/cluster539';
await mkdir(OUT, { recursive: true });
const t = await openTable({ scenario: 'keywords-539-548', fixtures: ['edhrec-votes-539'] });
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

} catch (error) { await writeFile(`${OUT}/browser-failure.json`, JSON.stringify({ state: await t.raw(), prompt: await t.prompt(), text: await t.cdp.evaluate('return document.body.innerText;') }, null, 2)); throw error; } finally { await t.close(); }
