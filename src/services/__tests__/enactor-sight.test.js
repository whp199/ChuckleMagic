import { describe, it, expect } from 'vitest';
import { enactorSight, publicDetails, publicFailure, publicSubject, readEnactorReply, resolveHiddenPlaces, shownLibrary } from '../enactorSight';
import { compileEnactResolutionPrompt, compileJudgePrompt } from '../gemini';
import { applyEnactorResolution } from '../../engine/resolution';
import { bears, bolt, card, chandraWalker, forest, fourSeatState, island, murder, plains, swamp, twoSeatState } from './seats-prompts.fixture';

const pile = (seat, ...names) => names.map((n, i) => card(`${seat}_${n.replace(/\W/g, '')}_${i}`, seat, n, i % 2 ? 'Creature — Beast' : 'Instant'));
const table = (over = {}) => fourSeatState({
  playerHand: pile('player', 'Pale Lantern', 'Copper Wolf'), aiHand: pile('ai', 'Iron Gale', 'Silver Fox'), ai2Hand: pile('ai2', 'Night Ledger', 'Bog Heron'), ai3Hand: pile('ai3', 'Ember Oath', 'Cinder Ape'),
  aiLibrary: [...pile('ai', 'Zephyr Coil', 'Moss Giant', 'Azure Gate', 'Reed Stalker', 'Kelp Shrine'), forest('ai_f', 'ai')],
  ai2Library: pile('ai2', 'Grave Tithe', 'Marrow Rat', 'Bitter Chime'),
  ai2Battlefield: [bears('ai2_bear', 'ai2')], ...over
});
const spell = (rulesText, over = {}, itemOver = {}) => ({ instanceId: 'st', controller: 'ai', card: card('sp', 'ai', 'Tested Spell', 'Sorcery', { rulesText, ...over }), ...itemOver });
const trigger = (rulesText, triggerContext, over = {}) => ({ instanceId: 'st', controller: 'ai', isTrigger: true, triggerContext, card: card('tr', 'ai', 'Tested Trigger', 'Triggered Ability', { isTrigger: true, rulesText, ...over }) });
const seen = (item, state = table()) => {
  const s = enactorSight(state, item);
  return [...s.hands.map(h => `${h.seat} hand${h.open ? ' open' : ''}`), ...s.libraries.map(l => `${l.seat} ${l.kind}${l.kind === 'search' ? '' : ` ${l.count}`}${l.sure ? '' : '?'}${l.open ? ' open' : l.takenOpen ? ' taken' : ''}`)];
};

describe('enactorSight — the hidden cards a text looks at', () => {
  it.each([
    ['Draw three cards.', []],
    ['Counter target spell. Its controller mills three cards.', []],
    ["Put target creature on the bottom of its owner's library.", []],
    ['Shuffle your hand and graveyard into your library, then draw seven cards.', []],
    ['Each player discards their hand, then draws seven cards.', []],
    ['Target player discards two cards.', []],
    ['Exile the top card of your library face down.', []],
    ['Put the top two cards of your library into your graveyard.', []],
    ['You may look at the top card of your library any time.', []],
    ['Whenever an opponent searches their library, you gain 2 life.', []],
    ['Exile target player\'s graveyard. Create a Treasure token. (Then search your library for a card.)', []],
    ['Create a token with "When this creature dies, search your library for a card."', []],
    ['You may put a land card from your hand onto the battlefield.', []],
    ['Search your library for a basic land card, reveal it, put it into your hand, then shuffle.', ['ai search taken']],
    ['Search your library for a card, put it into your hand, then shuffle.', ['ai search']],
    ['Search your library and/or graveyard for a card named Copper Wolf.', ['ai search']],
    ['Look at the top four cards of your library. Put one into your hand.', ['ai top 4']],
    ['Look at the top four cards of your library. You may reveal a land card from among them and put it into your hand.', ['ai top 4 taken']],
    ['Reveal the top five cards of your library.', ['ai top 5 open']],
    ['Scry 2, then draw a card.', ['ai top 2']],
    ['Mill three cards. You may put a creature card from among them into your hand.', ['ai top 3 open']],
    ['Reveal cards from the top of your library until you reveal a land card. Put that card into your hand.', ['ai until 6 open']],
    ['Reveal cards from the top of your library until you reveal two creature cards.', ['ai until 4 open']],
    ['Reveal the cards in your library.', ['ai search open']],
    ['Draw two cards, then discard an artifact card.', ['ai hand']],
    ['Draw a card, then discard a card at random. If you discard a creature card this way, you gain 2 life.', []],
    ['Put a card from your hand on top of your library.', ['ai hand']],
    ['Reveal your hand.', ['ai hand open']]
  ])('%s', (text, expected) => expect(seen(spell(text))).toEqual(expected));

  it('reads whose zone it is', () => {
    const at = { targetCardId: 'ai2', targetCardIds: ['ai2'] };
    expect(seen(spell('Target player reveals their hand. You choose a card from it.', {}, at))).toEqual(['ai2 hand open']);
    expect(seen(spell("Look at target opponent's hand and the top card of that player's library.", {}, at))).toEqual(['ai2 hand', 'ai2 top 1']);
    expect(seen(spell("Search target opponent's graveyard, hand, and library for any number of cards with that name and exile them.", {}, at))).toEqual(['ai2 hand', 'ai2 search']);
    expect(seen(spell('Each opponent reveals the top card of their library.'))).toEqual(['ai2 top 1 open']);
    expect(seen(spell('Destroy target creature. Its controller may search their library for a basic land card.', {}, { targetCardId: 'ai2_bear' }))).toEqual(['ai2 search']);
    expect(seen(trigger("Whenever this deals combat damage to a player, look at that player's hand.", { eventType: 'combatDamageToPlayer', payload: { defender: 'ai3' } }))).toEqual(['ai3 hand']);
    // Nobody was named: nobody's cards are shown.
    expect(seen(spell('Target player reveals their hand.'))).toEqual([]);
  });

  // The library is that of whoever controlled the card, not of the one opponent there happens to be.
  const TRANSMOGRIFY = "Exile target creature. That creature's controller reveals cards from the top of their library until they reveal a creature card. That player puts that card onto the battlefield, then shuffles the rest into their library.";
  const REWEAVE = "Target permanent's controller sacrifices it. If the player does, they reveal cards from the top of their library until they reveal a permanent card that shares a card type with the sacrificed permanent, put that card onto the battlefield, then shuffle.";
  const DAGSSON = "Target artifact creature's controller sacrifices it. That player may search their library for a noncreature artifact card, put it onto the battlefield, then shuffle.";
  it.each([['Transmogrify', TRANSMOGRIFY, 'until'], ['Reweave', REWEAVE, 'until'], ['Arcum Dagsson', DAGSSON, 'search']])("%s looks at the library of the card's controller", (_, text, kind) => {
    const own = { aiBattlefield: [bears('ai_bear', 'ai')] }, looksAt = (id, state) => enactorSight(state, spell(text, {}, { targetCardId: id })).libraries.map(l => `${l.seat} ${l.kind}`);
    expect(looksAt('ai_bear', table(own))).toEqual([`ai ${kind}`]);
    expect(looksAt('ai2_bear', table(own))).toEqual([`ai2 ${kind}`]);
    const two = twoSeatState({ aiBattlefield: [bears('ai_bear', 'ai')], playerBattlefield: [bears('p_bear', 'player')], aiLibrary: pile('ai', 'Zephyr Coil', 'Moss Giant'), playerLibrary: pile('player', 'Reed Pike', 'Kelp Troll') });
    expect(looksAt('ai_bear', two)).toEqual([`ai ${kind}`]);
    expect(looksAt('p_bear', two)).toEqual([`player ${kind}`]);
  });
  it('a target that cannot be found names nobody', () => {
    const two = twoSeatState({ aiLibrary: pile('ai', 'Zephyr Coil', 'Moss Giant'), playerLibrary: pile('player', 'Reed Pike', 'Kelp Troll') });
    expect(seen(spell(TRANSMOGRIFY, {}, { targetCardId: 'gone' }), two)).toEqual([]);
  });

  it('reads the amounts "twice X" and "X plus one", "that library", and the hand Scroll Rack exiles from', () => {
    expect(seen(spell('Look at twice X cards from the top of your library. Put X cards from among them into your hand and the rest into your graveyard. You lose X life.', {}, { xValue: 2 }))).toEqual(['ai top 4']);
    expect(seen(spell('Reveal the top X plus one cards of your library.', {}, { xValue: 2 }))).toEqual(['ai top 3 open']);
    expect(seen(spell('Look at twice X cards from the top of your library.'))).toEqual(['ai top 6?']);
    expect(seen(trigger('Whenever an opponent shuffles their library, you may look at the top two cards of that library.', { eventType: 'libraryShuffled', payload: { player: 'ai2' } }))).toEqual(['ai2 top 2']);
    expect(seen(spell('Exile any number of cards from your hand face down. Put that many cards from the top of your library into your hand. Then look at the exiled cards and put them on top of your library in any order.'))).toEqual(['ai hand']);
  });

  it('reads X from the spell and says when it cannot', () => {
    expect(seen(spell('Look at the top X cards of your library.', {}, { xValue: 3 }))).toEqual(['ai top 3']);
    expect(seen(spell('Look at the top X cards of your library, where X is the number of Islands you control.', {}, { xValue: 3 }))).toEqual(['ai top 6?']);
    expect(compileEnactResolutionPrompt(table(), spell('Look at the top X cards of your library, where X is the number of Islands you control.'))).toContain('could not read how many');
  });

  it('a modal spell looks only for its chosen modes, and a permanent spell not at all', () => {
    const modal = 'Choose one —\n• Search your library for a card.\n• Draw a card.';
    expect(seen(spell(modal, {}, { chosenModes: [1] }))).toEqual([]);
    expect(seen(spell(modal, {}, { chosenModes: [0] }))).toEqual(['ai search']);
    expect(seen(spell('When this creature enters, search your library for a card.', { typeLine: 'Creature — Elf' }))).toEqual([]);
  });

  it('an activated ability\'s cost has been paid; a placeholder trigger reads its card', () => {
    const ability = { ...spell('{T}, Reveal a card from your hand: You gain 1 life.', { typeLine: 'Activated Ability', isAbility: true }) };
    expect(seen(ability)).toEqual([]);
    const placeholder = trigger('Enters the battlefield ability of Seeker.', { eventType: 'etb' }, { originalCard: { name: 'Seeker', rulesText: 'Flying\nWhen Seeker enters, search your library for a card.' } });
    expect(seen(placeholder)).toEqual(['ai search']);
  });

  it('lists a searched library by name and the top cards in order', () => {
    const state = table();
    expect(shownLibrary(state, { seat: 'ai', kind: 'search' }).map(c => c.name)).toEqual(['Azure Gate', 'Forest', 'Kelp Shrine', 'Moss Giant', 'Reed Stalker', 'Zephyr Coil']);
    expect(shownLibrary(state, { seat: 'ai', kind: 'top', count: 2 }).map(c => c.name)).toEqual(['Zephyr Coil', 'Moss Giant']);
  });
});

describe('the prompt', () => {
  it('counts what it does not show, whatever word the card has in it', () => {
    // "library" anywhere in the text used to print the whole library in order.
    const prompt = compileEnactResolutionPrompt(table(), spell('Shuffle target card from your graveyard into your library.', { name: 'Reaching Growth' }));
    expect(prompt).toContain('-- AI HAND --\n2 cards, hidden');
    expect(prompt).toContain('AI Library: 6 cards\n');
    for (const name of ['Zephyr Coil', 'Moss Giant', 'Iron Gale', 'Copper Wolf', 'Night Ledger']) expect(prompt).not.toContain(name);
    expect(prompt).not.toContain('SECRET:');
  });

  it('does not find a target that has gone back to a hand', () => {
    const prompt = compileEnactResolutionPrompt(table(), spell('Destroy target creature.', {}, { targetCardId: 'ai2_BogHeron_1' }));
    expect(prompt).not.toContain('Bog Heron');
  });

  it('a face-down spell on the stack is face down to the judge and the enactor', () => {
    const state = table({ stack: [{ instanceId: 'fd', controller: 'ai2', card: { ...murder('fdc', 'ai2'), name: 'Glass Widow', faceDown: true } }] });
    expect(compileJudgePrompt(state, [], 'q')).not.toContain('Glass Widow');
    expect(compileEnactResolutionPrompt(state, spell('Draw a card.'))).not.toContain('Glass Widow');
  });

  it('the judge is told nothing about a hand', () => {
    const dig = card('dig', 'ai', 'Deep Survey', 'Sorcery', { rulesText: 'Look at the top four cards of your library. Put one of them into your hand and the rest on the bottom of your library in any order.' });
    expect(compileJudgePrompt(table({ aiHand: [dig] }), [], 'q')).toBe(compileJudgePrompt(table({ aiHand: [bolt('b', 'ai')] }), [], 'q'));
  });

  it('a trigger names the card everyone saw, not the one that was drawn', () => {
    const state = table(), drawn = state.playerHand[0];
    expect(publicSubject(state, trigger('x', { eventType: 'draw', subjectName: drawn.name, subject: drawn }))).toBe("a card in PLAYER's hand");
    expect(publicSubject(state, trigger('x', { eventType: 'etb', subjectName: 'Grizzly Bears', subject: state.ai2Battlefield[0] }))).toBe('Grizzly Bears');
    const details = publicDetails(state, { drawIndex: 2, cards: [drawn, state.ai2Battlefield[0]] });
    expect(details).not.toContain('Pale Lantern');
    expect(JSON.parse(details)).toMatchObject({ drawIndex: 2, cards: [{ name: 'a hidden card' }, { name: 'Grizzly Bears', power: '2' }] });
  });
});

describe('a hidden card by its place', () => {
  const state = table();
  const move = (cardId, to = 'hand') => ({ type: 'MOVE_CARD', cardId, to });
  const ids = (muts, random) => resolveHiddenPlaces(state, muts, random).map(m => m.cardId);

  it('reads a position, a random card and a whole hand', () => {
    expect(ids([move('aiLibrary#1'), move('aiLibrary#2'), move('ai2Library#3')])).toEqual(['ai_ZephyrCoil_0', 'ai_MossGiant_1', 'ai2_BitterChime_2']);
    expect(ids([move('playerHand#random', 'graveyard')], () => 0.9)).toEqual(['player_CopperWolf_1']);
    expect(ids([move('ai3Hand#all', 'exile')])).toEqual(['ai3_EmberOath_0', 'ai3_CinderApe_1']);
  });

  it('never takes one card twice, and leaves a place that is not there to the validator', () => {
    expect(ids([move('aiLibrary#1'), move('aiLibrary#1')])).toEqual(['ai_ZephyrCoil_0', 'ai_MossGiant_1']);
    expect(ids([move('ai2Library#9'), move('aiLibrary#all'), move('ai9Hand#1')])).toEqual(['ai2Library#9', 'aiLibrary#all', 'ai9Hand#1']);
    expect(resolveHiddenPlaces(state, null)).toEqual([]);
  });
});

describe('readEnactorReply — what the table may read of the reply', () => {
  const play = (item, response, board = table()) => {
    const state = { ...board, stack: [item] };
    const reply = readEnactorReply(state, item, { dialogue: '', ...response });
    const after = applyEnactorResolution(state, item, reply.accepted, {});
    return { ...reply, after, lines: after.logHistory.slice(state.logHistory.length) };
  };
  const done = { type: 'MOVE_CARD', cardId: 'sp', from: 'stack', to: 'graveyard' };
  const log = (message) => ({ type: 'LOG_MESSAGE', message });

  it('a secret tutor moves its card without naming it, and the judge keeps quiet', () => {
    const { lines, dialogue, after } = play(spell('Search your library for a card, put it into your hand, then shuffle.'), {
      dialogue: 'The Moss Giant answers the call!', mutations: [{ type: 'MOVE_CARD', cardId: 'ai_MossGiant_1', to: 'hand' }, log('AI finds Moss Giant.'), log('AI shuffles.'), done]
    });
    expect(after.aiHand.map(c => c.name)).toContain('Moss Giant');
    expect(lines).toEqual(['AI puts a searched card into their hand.', '"Tested Spell" moves to AI\'s graveyard.']);
    expect(dialogue).toBe('');
  });

  it('a trigger after a private look says what the engine says, and no more', () => {
    const { lines } = play(trigger('Whenever you gain life, look at the top two cards of your library. Put one into your hand.', { eventType: 'lifegain' }), {
      mutations: [log('Two cards seen: Zephyr Coil and Moss Giant.'), { type: 'MOVE_CARD', cardId: 'ai_MossGiant_1', to: 'hand' }, log('AI keeps the creature.')]
    });
    expect(lines).toEqual(['AI puts a card from their library into their hand.', '[Ability/Trigger] "Tested Trigger" resolves and is removed from the Stack.']);
  });

  it('a tutor that says "reveal it" names it', () => {
    const { lines, dialogue } = play(spell('Search your library for a creature card, reveal it, put it into your hand, then shuffle.'), {
      dialogue: 'The Moss Giant answers the call!', mutations: [{ type: 'MOVE_CARD', cardId: 'ai_MossGiant_1', to: 'hand' }, log('AI finds Moss Giant.'), done]
    });
    expect(lines.slice(0, 2)).toEqual(['"Moss Giant" moves to AI\'s hand.', 'AI finds Moss Giant.']);
    expect(dialogue).toBe('The Moss Giant answers the call!');
  });

  it('…but not the ones it looked past', () => {
    const { lines, dialogue } = play(spell('Search your library for a creature card, reveal it, put it into your hand, then shuffle.'), {
      dialogue: 'Not the kelp shrine, but the Moss Giant!', mutations: [{ type: 'MOVE_CARD', cardId: 'ai_MossGiant_1', to: 'hand' }, log('Passing over Azure Gate for Moss Giant.'), done]
    });
    expect(lines.join()).not.toContain('Azure Gate');
    expect(dialogue).toBe('');
  });

  it('of a revealed pick, the card taken is named and the ones put back are not', () => {
    const { lines } = play(spell('Look at the top three cards of your library. You may reveal a creature card from among them and put it into your hand. Put the rest on the bottom of your library in any order.'), {
      mutations: [{ type: 'MOVE_CARD', cardId: 'ai_MossGiant_1', to: 'hand' }, { type: 'MOVE_CARD', cardId: 'ai_ZephyrCoil_0', to: 'library', position: 'bottom' }, { type: 'MOVE_CARD', cardId: 'ai_AzureGate_2', to: 'library', position: 1 }, done]
    });
    expect(lines.slice(0, 3)).toEqual(['"Moss Giant" moves to AI\'s hand.', "A card moves to bottom of AI's library.", "A card is put into AI's library beneath the top 1 card(s)."]);
  });

  it('refuses a hidden card the text does not look at, in words that do not name it', () => {
    const { lines, rejected, after } = play(spell('Draw a card.'), { mutations: [{ type: 'MOVE_CARD', cardId: 'ai2_NightLedger_0', to: 'graveyard' }, { type: 'ADD_COUNTER', cardId: 'ai2_NightLedger_0', counterType: 'x', amount: 1 }, { type: 'ADD_COUNTER', cardId: 'Night Ledger', counterType: 'x', amount: 1 }, done] });
    expect(after.ai2Hand).toHaveLength(2);
    expect(lines.join()).not.toMatch(/Night Ledger/);
    const reasons = rejected.map(r => r.reason);
    expect(reasons).toContain('This effect does not look at that card, so it was not moved.');
    expect(reasons.join()).not.toMatch(/Night ?Ledger/);
    expect(reasons.filter(r => /is not on any battlefield/.test(r))).toHaveLength(2);
  });

  it('a hidden card moved by its place is moved and not named', () => {
    const { lines, after, dialogue } = play(spell('Put the top card of your library into your hand.'), { dialogue: 'Unseen, it slips away.', mutations: [{ type: 'MOVE_CARD', cardId: 'aiLibrary#1', to: 'hand' }, done] });
    expect(after.aiHand.at(-1).name).toBe('Zephyr Coil');
    expect(lines[0]).toBe('AI puts a card from their library into their hand.');
    expect(dialogue).toBe('');
  });

  it('a card exiled face down is face down, and its controller alone may look', () => {
    const { lines, after } = play(spell('Search your library for a card, exile it face down, then shuffle.'), { mutations: [{ type: 'MOVE_CARD', cardId: 'ai_MossGiant_1', to: 'exile' }, done] });
    expect(lines[0]).toBe("A card moves to AI's exile face down.");
    expect(after.aiExile.at(-1)).toMatchObject({ name: 'Moss Giant', faceDown: true, hiddenBy: 'ai' });
    const top = play(spell('Exile the top two cards of your library face down.'), { mutations: [{ type: 'EXILE_TOP', from: 'ai', amount: 2 }, done] });
    expect(top.lines[0]).toBe('AI exiles 2 card(s) from the top of their library face down.');
  });

  it('the model cannot say for itself whether a move is named', () => {
    const { lines } = play(spell('Look at the top two cards of your library. Put one into your hand.'), { mutations: [{ type: 'MOVE_CARD', cardId: 'ai_MossGiant_1', to: 'hand', unrevealed: false }, done] });
    expect(lines[0]).toBe('AI puts a card from their library into their hand.');
    const shown = play(spell('Reveal the top two cards of your library. Put one into your hand.'), { mutations: [{ type: 'MOVE_CARD', cardId: 'ai_MossGiant_1', to: 'hand', unrevealed: true }, done] });
    expect(shown.lines[0]).toBe('"Moss Giant" moves to AI\'s hand.');
  });

  it('nobody picks from another player\'s hand unless the text looks at it', () => {
    const pick = { type: 'REQUEST_CHOICE', controller: 'player', zone: 'ai2Hand', action: 'returnToBattlefield', count: 1 };
    expect(play(spell('Draw a card.', {}, { controller: 'player' }), { mutations: [pick, done] }).after.pendingCardPick).toBeFalsy();
    const own = play(spell('Put a creature card from your hand onto the battlefield.', {}, { controller: 'player' }), { mutations: [{ ...pick, zone: 'playerHand', filterTypes: ['creature'], candidateIds: ['ai2_BogHeron_1'], prompt: 'Not the Night Ledger' }, done] });
    expect(own.after.pendingCardPick.zone).toBe('playerHand');
    expect(own.accepted[0].candidateIds).toBe(null);
    expect(own.after.pendingCardPick.label).toBe('Not the card');
  });

  it('an empty choice from a hand does not say what the hand lacks', () => {
    const state = table({ aiHand: [bolt('b', 'ai')] });
    const { lines } = play(spell('Put a creature card from your hand onto the battlefield.'), { mutations: [{ type: 'REQUEST_CHOICE', controller: 'ai', zone: 'aiHand', action: 'returnToBattlefield', filterTypes: ['creature'], count: 1, sourceName: 'Tested Spell' }, done] }, state);
    expect(lines[0]).toBe("\"Tested Spell\": no card is chosen from AI's hand.");
  });

  it('public cards keep their names in the judge\'s line', () => {
    const state = table({ playerBattlefield: [plains('p', 'player'), chandraWalker('w', 'player', 4)] });
    const line = 'Grizzly Bears falls, and Chandra, Torch of Defiance watches it burn.';
    const { dialogue, lines } = play(spell('Destroy target creature.'), { dialogue: line, mutations: [log('Grizzly Bears is destroyed.'), done] }, state);
    expect(dialogue).toBe(line);
    expect(lines[0]).toBe('Grizzly Bears is destroyed.');
  });

  it('a guess that happens to be in somebody\'s library is not printed', () => {
    const { dialogue } = play(spell('Destroy target creature.'), { dialogue: 'They must be holding a Bitter Chime.', mutations: [done] });
    expect(dialogue).toBe('They must be holding a card.');
  });

  it('a milled card may be named, since everyone sees it land', () => {
    const { dialogue } = play(spell('Target player mills two cards.'), { dialogue: 'Grave Tithe and Marrow Rat sink out of sight.', mutations: [{ type: 'MILL', controller: 'ai2', amount: 2 }, done] });
    expect(dialogue).toBe('Grave Tithe and Marrow Rat sink out of sight.');
  });

  it('two seats, and a reply with nothing in it', () => {
    const state = twoSeatState({ stack: [] });
    expect(readEnactorReply(state, spell('Draw a card.'), {})).toEqual({ accepted: [], rejected: [], dialogue: '' });
    expect(readEnactorReply(state, spell('Draw a card.'), { dialogue: 'He still has the Lightning Bolt.' }).dialogue).toBe('He still has the Lightning Bolt.');
    expect(readEnactorReply({ ...state, aiExile: [] }, spell('Draw a card.'), { dialogue: 'He still has the Lightning Bolt.' }).dialogue).toBe('He still has the card.');
  });
});

describe('publicFailure', () => {
  it('never quotes a reply it could not read, and takes names out of the rest', () => {
    const state = table({ aiHand: [island('i', 'ai'), swamp('s', 'ai')] });
    expect(publicFailure(state, new Error('Unexpected token \'P\', "…Pale Lan" is not valid JSON'))).toBe("the model's reply could not be read");
    expect(publicFailure(state, new Error('the validator rejected all 2 proposed mutations'))).toBe('the validator rejected all 2 proposed mutations');
    expect(publicFailure(state, new Error('no such card: Pale Lantern'))).toBe('no such card: a card');
    expect(publicFailure(state, null)).toBe('unknown error');
  });
});
