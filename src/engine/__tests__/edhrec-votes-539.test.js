// EDHREC cluster 539 — votes, and choices every player makes. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-votes-539.json';
import { fourSeatState, SEATS, human, eliminated } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, solePoll, toMutations, decisionServedActivated, decisionServedTrigger } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { answerResolutionChoice } from '../resolutionChoices';
import { applyAiAction } from '../aiExecutor';
import { emitEvent } from '../events';
import { triggerEventsOf } from '../abilityTriggers';
import { staticClauseServed } from '../statics';
import { ownsExtraVote, extraVotesFor, pollVoters } from '../polls';
import { dropRequestsFor } from '../requests';
import { generateDummyActions } from '../../services/dummyAi';
import { validateAiAction } from '../../services/aiValidation';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_vt_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const cards = (list, who) => list.map(n => card(n, who));
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const cast = (s, who, c) => fromView(applyAiAction(viewFor(s, who), swapAction({ type: 'CAST_SPELL', cardId: c.instanceId, targetCardIds: [] }, who, 'ai')).state, who);
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const names = list => (list || []).map(c => c.name);
const asked = s => s.pendingResolutionChoice;
const answer = (s, pick) => answerResolutionChoice(s, typeof pick === 'number' ? pick : [asked(s).cards.find(c => c.name === pick).instanceId], {});
const said = (s, re) => s.logHistory.filter(l => re.test(l));
const table = (who, spell, over = {}) => {
  const c = card(spell, who);
  return { spell: c, s: { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Hand']: [c],
    [who + 'ManaPool']: pool({ W: 3, U: 3, B: 3, R: 3, G: 3, C: 6 }), ...over } };
};
const lives = s => SEATS.map(seat => s[seat + 'Life']);
const hands = s => SEATS.map(seat => s[seat + 'Hand'].length);
// The other seats in turn order after `who`.
const after = who => [...SEATS.slice(SEATS.indexOf(who) + 1), ...SEATS.slice(0, SEATS.indexOf(who))];

describe('Wheel of Misfortune (EDHREC cluster 539)', () => {
  const library = who => Array.from({ length: 9 }, () => card('Forest', who));
  const wheel = (who, sizes) => table(who, 'Wheel of Misfortune', Object.fromEntries(SEATS.flatMap(seat => [[seat + 'Library', library(seat)]])
    .concat(SEATS.filter(seat => seat !== who).map((seat, i) => [seat + 'Hand', cards(Array(sizes[i]).fill('Opt'), seat)]))));

  it('reads the secret number poll', () => {
    const spell = compiledSpellEffects(card('Wheel of Misfortune', 'ai'));
    expect(spell).toHaveLength(1);
    expect(solePoll(spell[0])).toMatchObject({ exileSelf: false, atom: { kind: 'poll', voters: 'each', secret: true, ask: 'number', outcome: 'misfortune', draw: 7 } });
    expect(compileAbilities(card('Wheel of Misfortune', 'ai'))[0].confidence).toBe('parsed');
  });

  it.each(ENGINE)('%s: each seat names one for each card it is short of seven; the highest is dealt that much, and all but the lowest discard and draw seven', who => {
    const { s, spell } = wheel(who, [2, 5, 7]);
    const done = drain(cast(s, who, spell));
    const others = SEATS.filter(seat => seat !== who), named = seat => (seat === who ? 7 : [5, 2, 0][others.indexOf(seat)]);
    // The caster's hand is empty once the spell is cast: it names 7 and is the highest.
    expect(said(done, /revealed/).map(l => l.replace(/ for .*/, '')).sort()).toEqual(SEATS.map(seat => `[Choice] ${seat.toUpperCase()} chose ${named(seat)}`).sort());
    expect(said(done, /highest/)).toEqual(['[Spell] "Wheel of Misfortune": the highest number is 7, the lowest 0.']);
    expect(done[who + 'Life']).toBe(33);
    expect(others.map(seat => [done[seat + 'Life'], done[seat + 'Hand'].length])).toEqual([[40, 7], [40, 7], [40, 7]]);
    expect([done[who + 'Hand'].length, names(done[who + 'Graveyard']), done.stack.length]).toEqual([7, ['Wheel of Misfortune'], 0]);
    // The seat that named the lowest keeps the hand it had; the others' went to their graveyards.
    expect(names(done[others[2] + 'Hand'])).toEqual(Array(7).fill('Opt'));
    expect(names(done[others[0] + 'Graveyard'])).toEqual(['Opt', 'Opt']);
    expect(names(done[others[0] + 'Hand'])).toEqual(Array(7).fill('Forest'));
  });

  it('the human is asked before any engine seat has answered: nothing is logged or parked until the reveal', () => {
    const { s, spell } = wheel('ai', [3, 4, 6]);
    const parked = drain(cast(human(s, 'player'), 'ai', spell));
    expect(asked(parked)).toMatchObject({ kind: 'options', who: 'player', audience: 'player', controller: 'ai', resumeKey: 'poll', sourceCardName: 'Wheel of Misfortune', min: 1, max: 1 });
    expect([asked(parked).labels.length, asked(parked).labels.slice(0, 3), asked(parked).payload.votes, said(parked, /\[Choice\]/)]).toEqual([41, ['0', '1', '2'], [], []]);
    expect(asked(parked).choiceNote).toMatch(/secretly choose a number.*No choice is shown until all are made\.$/);
    expect(JSON.parse(JSON.stringify(asked(parked)))).toEqual(asked(parked));
    // An answer that is no number on the list is not taken.
    expect(answerResolutionChoice(parked, 41, {})).toBe(parked);
    // The human names 9: the highest, 9 damage and a new hand. AI (empty hand) named 7, AI2 3, AI3 1 — the lowest, which keeps its hand.
    const done = answer(parked, 9);
    expect(said(done, /revealed/).map(l => l.replace(/ for .*/, ''))).toEqual(['[Choice] PLAYER chose 9', '[Choice] AI chose 7', '[Choice] AI2 chose 3', '[Choice] AI3 chose 1']);
    expect([lives(done), hands(done), asked(done) ?? null, done.stack.length]).toEqual([[31, 40, 40, 40], [7, 7, 7, 6], null, 0]);
  });

  it('the same number from every seat: all are dealt it and nobody is past the lowest; all zeroes do nothing', () => {
    const { s, spell } = wheel('ai', [0, 0, 0]);
    const done = drain(cast(s, 'ai', spell));
    expect([lives(done), hands(done), said(done, /highest/)]).toEqual([[33, 33, 33, 33], [0, 0, 0, 0], ['[Spell] "Wheel of Misfortune": the highest number is 7, the lowest 7.']]);
    const full = wheel('ai', [7, 7, 7]);
    const parked = drain(cast(human(full.s, 'player'), 'ai', full.spell));
    // AI's hand is empty (7); the human names 7 as well; the full hands name 0 and keep their cards.
    const tied = answer(parked, 7);
    expect([lives(tied), hands(tied)]).toEqual([[33, 33, 40, 40], [7, 7, 7, 7]]);
    expect(names(tied.ai2Hand)).toEqual(Array(7).fill('Opt'));
  });

  it('an engine seat never names a number that could kill it, and a seat that has left the game names none', () => {
    const { s, spell } = wheel('ai', [0, 0, 0]);
    const low = drain(cast({ ...eliminated(s, 'ai3'), ai2Life: 3 }, 'ai', spell));
    expect(said(low, /revealed/).map(l => l.replace(/ for .*/, ''))).toEqual(['[Choice] AI chose 7', '[Choice] AI2 chose 2', '[Choice] PLAYER chose 7']);
    expect([lives(low), hands(low)]).toEqual([[33, 33, 3, 40], [7, 7, 0, 0]]);
  });
});

describe('Seize the Spotlight (EDHREC cluster 539)', () => {
  const seize = (who, over = {}) => {
    const [a, b, c] = after(who);
    const bears = card('Grizzly Bears', a, { tapped: true }), elves = card('Llanowar Elves', a), wurm = card('Craw Wurm', b);
    return { a, b, c, bears, elves, wurm, ...table(who, 'Seize the Spotlight', { [a + 'Battlefield']: [elves, bears], [b + 'Battlefield']: [wurm],
      [who + 'Library']: cards(['Forest', 'Island', 'Swamp'], who), ...over }) };
  };

  it('reads each opponent\'s word and what each word does', () => {
    const poll = solePoll(compiledSpellEffects(card('Seize the Spotlight', 'ai'))[0]);
    expect(poll.atom).toMatchObject({ kind: 'poll', voters: 'opponents', ask: 'word', options: ['fame', 'fortune'], outcome: 'branches' });
    expect([poll.atom.secret, poll.atom.vote, poll.atom.startsWithYou]).toEqual([undefined, undefined, undefined]);
    expect(poll.atom.branches).toMatchObject([{ kind: 'threaten' }, { kind: 'effects', who: 'you', effects: [{ kind: 'draw', amount: 1 }, { kind: 'token', subtype: 'Treasure' }] }]);
  });

  it.each(ENGINE)('%s: small boards choose fame and lend their strongest creature for the turn; a board with a big creature chooses fortune', who => {
    const { s, spell, a, b, c, bears } = seize(who);
    const done = drain(cast(s, who, spell));
    expect(said(done, /\[Choice\]/)).toEqual([`[Choice] ${a.toUpperCase()} chooses fame for "Seize the Spotlight".`, `[Choice] ${b.toUpperCase()} chooses fortune for "Seize the Spotlight".`,
      `[Choice] ${c.toUpperCase()} chooses fame for "Seize the Spotlight".`]);
    // The Bears (power 2) over the Elves; untapped, hasty, and back at end of turn. The empty board lends nothing.
    expect(done[who + 'Battlefield'].map(p => [p.name, !!p.tapped, !!p.haste, !!p.summoningSickness, !!p.controlUntilEndOfTurn]))
      .toEqual([['Grizzly Bears', false, true, false, true], ['Treasure Token', false, false, expect.any(Boolean), false]]);
    expect(done[who + 'Battlefield'][0].instanceId).toBe(bears.instanceId);
    expect([names(done[a + 'Battlefield']), names(done[b + 'Battlefield']), names(done[who + 'Hand']), names(done[who + 'Graveyard'])])
      .toEqual([['Llanowar Elves'], ['Craw Wurm'], ['Forest'], ['Seize the Spotlight']]);
  });

  it('a human opponent is asked in turn, sees the choices made before theirs, and their word is carried out', () => {
    const { s, spell } = seize('ai3', { playerBattlefield: [card('Serra Angel', 'player')] });
    const parked = drain(cast(human(s, 'player'), 'ai3', spell));
    expect(asked(parked)).toMatchObject({ kind: 'options', labels: ['Fame', 'Fortune'], who: 'player', controller: 'ai3', resumeKey: 'poll', choiceLabel: 'word' });
    expect(asked(parked).choiceNote).toBe('"Seize the Spotlight": choose fame or fortune.');
    expect(said(parked, /\[Choice\]/)).toEqual([]);
    const fame = drain(answer(parked, 0));
    expect(said(fame, /\[Choice\]/).map(l => l.replace(/ for .*/, ''))).toEqual(['[Choice] PLAYER chooses fame', '[Choice] AI chooses fortune', '[Choice] AI2 chooses fame']);
    expect([names(fame.ai3Battlefield), names(fame.playerBattlefield), names(fame.ai3Hand)]).toEqual([['Serra Angel', 'Treasure Token'], [], ['Forest']]);
    const fortune = drain(answer(parked, 1));
    expect([names(fortune.ai3Battlefield), names(fortune.playerBattlefield), names(fortune.ai3Hand)]).toEqual([['Treasure Token', 'Treasure Token'], ['Serra Angel'], ['Forest', 'Island']]);
    // Asked second, the human reads the first seat's choice in the question.
    const second = seize('player', {});
    const later = drain(cast(human(second.s, 'ai2'), 'player', second.spell));
    expect([asked(later).who, asked(later).choiceNote]).toEqual(['ai2', '"Seize the Spotlight": choose fame or fortune. So far: AI chooses fame.']);
  });

  it('a human caster chooses which creature to take from each player who chose fame, one question each', () => {
    const { s, spell, elves } = seize('player', { ai3Battlefield: cards(['Wind Drake', 'Hill Giant'], 'ai3') });
    const parked = drain(cast(human(s, 'player'), 'player', spell));
    expect(asked(parked)).toMatchObject({ kind: 'cards', min: 1, max: 1, who: 'player', resumeKey: 'poll' });
    expect([names(asked(parked).cards), asked(parked).prompt]).toEqual([['Llanowar Elves', 'Grizzly Bears'],
      '"Seize the Spotlight": choose a creature AI controls — you gain control of it until end of turn, untap it, and it gains haste.']);
    expect(names(parked.playerBattlefield)).toEqual([]);
    const next = answer(parked, 'Llanowar Elves');
    expect([names(asked(next).cards), asked(next).prompt]).toEqual([['Wind Drake', 'Hill Giant'], expect.stringContaining('a creature AI3 controls')]);
    const done = answer(next, 'Hill Giant');
    expect([names(done.playerBattlefield), done.playerBattlefield[0].instanceId, names(done.aiBattlefield), names(done.ai3Battlefield), names(done.playerHand), asked(done) ?? null])
      .toEqual([['Llanowar Elves', 'Hill Giant', 'Treasure Token'], elves.instanceId, ['Grizzly Bears'], ['Wind Drake'], ['Forest'], null]);
  });
});

describe('Expropriate (EDHREC cluster 539)', () => {
  const expro = (who, over = {}) => {
    const [a, b, c] = after(who);
    return { a, b, c, ...table(who, 'Expropriate', { [who + 'ManaPool']: pool({ U: 5, C: 9 }), [a + 'Battlefield']: cards(['Grizzly Bears', 'Forest'], a), [b + 'Battlefield']: cards(['Craw Wurm'], b), ...over }) };
  };
  const turns = s => (s.extraTurns || []).map(t => [t.seat, t.source]);

  it('reads council\'s dilemma: a vote from each player starting with the caster, an effect per vote, and the spell\'s own exile', () => {
    const poll = solePoll(compiledSpellEffects(card('Expropriate', 'ai'))[0]);
    expect(poll).toMatchObject({ exileSelf: true, atom: { kind: 'poll', voters: 'each', startsWithYou: true, vote: true, ask: 'word', options: ['time', 'money'] } });
    expect(poll.atom.branches).toMatchObject([{ kind: 'effects', who: 'you', effects: [{ kind: 'extraTurn', count: 1 }] }, { kind: 'takeOwned' }]);
  });

  it.each(ENGINE)('%s: votes time itself; a seat owning nothing dearer than two mana votes money and loses its best permanent, a seat with more votes time', who => {
    const { s, spell, a, b, c } = expro(who);
    const done = drain(cast(s, who, spell));
    expect(said(done, /\[Choice\]/).map(l => l.replace(/ for .*/, ''))).toEqual([who, a, b, c].map((seat, i) => `[Choice] ${seat.toUpperCase()} votes ${['time', 'money', 'time', 'money'][i]}`));
    expect(turns(done)).toEqual([[who, 'Expropriate'], [who, 'Expropriate']]);
    expect([names(done[who + 'Battlefield']), names(done[a + 'Battlefield']), names(done[b + 'Battlefield'])]).toEqual([['Grizzly Bears'], ['Forest'], ['Craw Wurm']]);
    expect(done[who + 'Battlefield'][0]).toMatchObject({ owner: a, summoningSickness: true });
    expect(done[who + 'Battlefield'][0].controlUntilEndOfTurn).toBeUndefined();
    expect([names(done[who + 'Exile']), names(done[who + 'Graveyard']), done.stack.length]).toEqual([['Expropriate'], [], 0]);
  });

  it('a human voter is asked in turn order and reads the votes cast before theirs', () => {
    const { s, spell } = expro('ai3');
    // AI3 casts; PLAYER votes second, AI third, AI2 last.
    const parked = drain(cast(human(s, 'ai'), 'ai3', spell));
    expect(asked(parked)).toMatchObject({ kind: 'options', labels: ['Time', 'Money'], who: 'ai', controller: 'ai3', choiceLabel: 'vote' });
    expect(asked(parked).choiceNote).toBe('"Expropriate": vote for time or money. So far: AI3 votes time; PLAYER votes money.');
    const done = answer(parked, 1);
    // AI's one permanent is the Craw Wurm; AI2 owns nothing and its money vote takes nothing.
    expect([turns(done), names(done.ai3Battlefield), names(done.aiBattlefield), names(done.playerBattlefield)]).toEqual([[['ai3', 'Expropriate']], ['Grizzly Bears', 'Craw Wurm'], [], ['Forest']]);
  });

  it('a human caster votes first, then chooses a permanent the voter OWNS for each money vote — wherever it is; a voter with one permanent gives it unasked', () => {
    const stolen = card('Serra Angel', 'ai');
    const { s, spell } = expro('player', { ai3Battlefield: [stolen], ai2Battlefield: cards(['Sol Ring', 'Forest'], 'ai2') });
    const first = drain(cast(human(s, 'player'), 'player', spell));
    expect([asked(first).who, asked(first).labels, asked(first).choiceNote]).toEqual(['player', ['Time', 'Money'], '"Expropriate": vote for time or money.']);
    // The caster votes money for themselves; AI (Bears, Forest and the Angel it owns) votes time, AI2 (Sol Ring, Forest) and AI3 (nothing owned) money.
    const pickOwn = answer(first, 1);
    expect(said(pickOwn, /\[Choice\]/).map(l => l.replace(/ for .*/, ''))).toEqual(['[Choice] PLAYER votes money', '[Choice] AI votes time', '[Choice] AI2 votes money', '[Choice] AI3 votes money']);
    // The caster owns no permanent: that question is passed over, and the next is AI2's.
    expect(asked(pickOwn)).toMatchObject({ kind: 'cards', min: 1, max: 1, who: 'player', prompt: '"Expropriate": choose a permanent AI2 owns — you gain control of it.' });
    expect(names(asked(pickOwn).cards)).toEqual(['Sol Ring', 'Forest']);
    const done = answer(pickOwn, 'Forest');
    expect([names(done.playerBattlefield), turns(done), names(done.ai2Battlefield), names(done.ai3Battlefield), asked(done) ?? null, names(done.playerExile)]).toEqual([['Forest'], [['player', 'Expropriate']], ['Sol Ring'], ['Serra Angel'], null, ['Expropriate']]);
    // A permanent its owner no longer controls is still that voter's to give — and the only one it owns is no question.
    const lent = expro('player', { aiBattlefield: [], ai3Battlefield: [card('Grizzly Bears', 'ai')] });
    const taken = answer(drain(cast(human(lent.s, 'player'), 'player', lent.spell)), 0);
    expect([asked(taken) ?? null, names(taken.playerBattlefield), names(taken.ai3Battlefield), taken.stack.length]).toEqual([null, ['Grizzly Bears'], [], 0]);
    expect(said(taken, /gains control/)).toEqual(['PLAYER gains control of "Grizzly Bears".']);
  });
});

describe('Master of Ceremonies (EDHREC cluster 539)', () => {
  const library = who => cards(['Forest', 'Forest', 'Forest'], who);
  // In turn order after the controller: a holds two cards, b four with five lands, c four with six lands.
  const ceremony = (who, over = {}) => {
    const [a, b, c] = after(who), master = card('Master of Ceremonies', who);
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'upkeep' }), [who + 'Battlefield']: [master],
      ...Object.fromEntries(SEATS.map(seat => [seat + 'Library', library(seat)])),
      [a + 'Hand']: cards(['Opt', 'Opt'], a), [b + 'Hand']: cards(['Opt', 'Opt', 'Opt', 'Opt'], b), [b + 'Battlefield']: cards(Array(5).fill('Forest'), b),
      [c + 'Hand']: cards(['Opt', 'Opt', 'Opt', 'Opt'], c), [c + 'Battlefield']: cards(Array(6).fill('Forest'), c), ...over };
    return { a, b, c, master, s };
  };
  const upkeep = (s, who) => emitEvent(s, { type: 'upkeep', controller: who }, { forceStackTriggers: true }).state;
  const nonland = (s, seat) => names(s[seat + 'Battlefield']).filter(n => n !== 'Forest');

  it('reads the upkeep trigger as a poll of the opponents with three words, each shared by the controller and the chooser', () => {
    const [trigger] = compileAbilities(card('Master of Ceremonies', 'ai'));
    expect(trigger).toMatchObject({ kind: 'triggered', trigger: 'At the beginning of your upkeep' });
    expect(solePoll(trigger).atom).toMatchObject({ voters: 'opponents', ask: 'word', options: ['money', 'friends', 'secrets'], outcome: 'branches' });
    expect(solePoll(trigger).atom.branches).toMatchObject([{ who: 'both', effects: [{ kind: 'token', subtype: 'Treasure' }] },
      { who: 'both', effects: [{ kind: 'token', subtype: 'Citizen', power: 1, toughness: 1, colors: ['W', 'G'] }] }, { who: 'both', effects: [{ kind: 'draw', amount: 1 }] }]);
  });

  it.each(ENGINE)('%s: a short hand chooses secrets, few lands money, else friends — and the controller gets each of them too', who => {
    const { s, a, b, c } = ceremony(who);
    const stacked = upkeep(s, who);
    expect(stacked.stack.map(i => [i.card.name, i.controller])).toEqual([['Master of Ceremonies Upkeep Trigger', who]]);
    const done = drain(stacked);
    expect(said(done, /\[Choice\]/)).toEqual([`[Choice] ${a.toUpperCase()} chooses secrets for "Master of Ceremonies".`, `[Choice] ${b.toUpperCase()} chooses money for "Master of Ceremonies".`,
      `[Choice] ${c.toUpperCase()} chooses friends for "Master of Ceremonies".`]);
    expect([nonland(done, who), nonland(done, a), nonland(done, b), nonland(done, c)]).toEqual([['Master of Ceremonies', 'Treasure Token', 'Citizen Token'], [], ['Treasure Token'], ['Citizen Token']]);
    expect([done[who + 'Hand'].length, done[a + 'Hand'].length, done[b + 'Hand'].length, done[c + 'Hand'].length, done.stack.length]).toEqual([1, 3, 4, 4, 0]);
    expect(done[c + 'Battlefield'].at(-1)).toMatchObject({ name: 'Citizen Token', power: 1, toughness: 1, colors: ['W', 'G'], typeLine: 'Token Creature — Citizen' });
    // Another player's upkeep is not its controller's.
    expect(upkeep(s, a).stack).toEqual([]);
  });

  it('a human opponent is asked for one of the three words; a seat that has left the game is not asked', () => {
    const { s } = ceremony('ai');
    const parked = drain(upkeep(human(eliminated(s, 'ai2'), 'ai3'), 'ai'));
    expect(asked(parked)).toMatchObject({ kind: 'options', labels: ['Money', 'Friends', 'Secrets'], who: 'ai3', controller: 'ai', resumeKey: 'poll' });
    expect([asked(parked).choiceNote, said(parked, /\[Choice\]/)]).toEqual(['"Master of Ceremonies": choose money, friends or secrets.', []]);
    const done = answer(parked, 1);
    expect(said(done, /\[Choice\]/).map(l => l.replace(/ for .*/, ''))).toEqual(['[Choice] AI3 chooses friends', '[Choice] PLAYER chooses friends']);
    expect([nonland(done, 'ai'), nonland(done, 'ai3'), nonland(done, 'player'), nonland(done, 'ai2'), done.stack.length]).toEqual([['Master of Ceremonies', 'Citizen Token', 'Citizen Token'], ['Citizen Token'], ['Citizen Token'], [], 0]);
  });
});

describe('Selective Obliteration (EDHREC cluster 539)', () => {
  const obliterate = (who, over = {}) => {
    const [a, b, c] = after(who);
    return { a, b, c, ...table(who, 'Selective Obliteration', { [who + 'Battlefield']: cards(['Ornithopter', 'Glorious Anthem'], who),
      [a + 'Battlefield']: cards(['Grizzly Bears', 'Black Knight', 'Llanowar Elves'], a), [b + 'Battlefield']: cards(['Watchwolf', 'Serra Angel', 'Sol Ring', 'Forest'], b),
      [c + 'Battlefield']: cards(['Wind Drake', 'Craw Wurm'], c), ...over }) };
  };

  it('reads each player\'s color and the exile of everything else that has one', () => {
    expect(solePoll(compiledSpellEffects(card('Selective Obliteration', 'ai'))[0])).toMatchObject({ exileSelf: false, atom: { kind: 'poll', voters: 'each', ask: 'color', outcome: 'exileOffColor' } });
  });

  it.each(ENGINE)('%s: each seat names the color that keeps the most of its own; colorless permanents and lands stay, two-colored ones never do', who => {
    const { s, spell, a, b, c } = obliterate(who);
    const done = drain(cast(s, who, spell));
    expect(said(done, /\[Choice\]/).map(l => l.replace(/ for .*/, ''))).toEqual([who, a, b, c].map((seat, i) => `[Choice] ${seat.toUpperCase()} chooses ${['white', 'green', 'white', 'green'][i]}`));
    expect([names(done[who + 'Battlefield']), names(done[a + 'Battlefield']), names(done[b + 'Battlefield']), names(done[c + 'Battlefield'])])
      .toEqual([['Ornithopter', 'Glorious Anthem'], ['Grizzly Bears', 'Llanowar Elves'], ['Serra Angel', 'Sol Ring', 'Forest'], ['Craw Wurm']]);
    expect([names(done[a + 'Exile']), names(done[b + 'Exile']), names(done[c + 'Exile']), names(done[who + 'Graveyard'])]).toEqual([['Black Knight'], ['Watchwolf'], ['Wind Drake'], ['Selective Obliteration']]);
  });

  it('the human names a color in turn; a color nobody else chose still saves only its chooser\'s permanents', () => {
    const { s, spell } = obliterate('ai3', { playerBattlefield: cards(['Grizzly Bears', 'Black Knight', 'Llanowar Elves'], 'player'), aiBattlefield: cards(['Black Knight'], 'ai') });
    const parked = drain(cast(human(s, 'player'), 'ai3', spell));
    expect(asked(parked)).toMatchObject({ kind: 'options', labels: ['White', 'Blue', 'Black', 'Red', 'Green'], who: 'player', controller: 'ai3', resumeKey: 'poll', choiceLabel: 'color' });
    expect(asked(parked).choiceNote).toBe('"Selective Obliteration": choose a color. Each permanent is exiled unless it\'s colorless or it\'s only the color its controller chose. So far: AI3 chooses white.');
    const done = answer(parked, 2);
    expect(said(done, /\[Choice\]/).map(l => l.replace(/ for .*/, ''))).toEqual(['[Choice] AI3 chooses white', '[Choice] PLAYER chooses black', '[Choice] AI chooses black', '[Choice] AI2 chooses green']);
    expect([names(done.playerBattlefield), names(done.playerExile), names(done.aiBattlefield), names(done.ai2Battlefield), asked(done) ?? null]).toEqual([['Black Knight'], ['Grizzly Bears', 'Llanowar Elves'], ['Black Knight'], ['Craw Wurm'], null]);
  });
});

describe("Council's Judgment (EDHREC cluster 539)", () => {
  const judge = (who, over = {}) => {
    const [a, b, c] = after(who);
    return { a, b, c, ...table(who, "Council's Judgment", { [who + 'Battlefield']: cards(['Serra Angel'], who), [a + 'Battlefield']: cards(['Craw Wurm', 'Forest'], a),
      [b + 'Battlefield']: cards(['Plated Slagwurm'], b), [c + 'Battlefield']: cards(['Grizzly Bears', 'Sol Ring'], c), ...over }) };
  };

  it('reads will of the council: a vote for a nonland permanent the caster does not control, and the exile of the most voted', () => {
    expect(solePoll(compiledSpellEffects(card("Council's Judgment", 'ai'))[0])).toMatchObject({ exileSelf: false,
      atom: { kind: 'poll', voters: 'each', startsWithYou: true, vote: true, ask: 'permanent', scope: 'nonlandNotYours', outcome: 'exileMostVotes' } });
  });

  it.each(ENGINE)('%s: votes for the most valuable opposing permanent — a vote does not target, so hexproof is no shield — and the others join a vote that is not on their own', who => {
    const { s, spell, a, b, c } = judge(who);
    const done = drain(cast(s, who, spell));
    expect(said(done, /\[Choice\]/).map(l => l.replace(/ for "Council.*/, ''))).toEqual([`[Choice] ${who.toUpperCase()} votes for "Plated Slagwurm"`, `[Choice] ${a.toUpperCase()} votes for "Plated Slagwurm"`,
      `[Choice] ${b.toUpperCase()} votes for "Craw Wurm"`, `[Choice] ${c.toUpperCase()} votes for "Plated Slagwurm"`]);
    expect([names(done[b + 'Battlefield']), names(done[b + 'Exile']), names(done[a + 'Battlefield']), names(done[c + 'Battlefield']), names(done[who + 'Battlefield']), names(done[who + 'Graveyard'])])
      .toEqual([[], ['Plated Slagwurm'], ['Craw Wurm', 'Forest'], ['Grizzly Bears', 'Sol Ring'], ['Serra Angel'], ["Council's Judgment"]]);
  });

  it('permanents tied for the most votes are all exiled; with nothing to vote for, nothing happens', () => {
    const { s, spell } = judge('ai', { ai2Battlefield: cards(['Craw Wurm', 'Sol Ring'], 'ai2') });
    // Two players: AI votes for the Wurm, and AI2 — every permanent in scope its own — for its least valuable, the Sol Ring.
    const tied = drain(cast(eliminated(eliminated(s, 'ai3'), 'player'), 'ai', spell));
    expect(said(tied, /\[Choice\]/).map(l => l.replace(/ for "Council.*/, ''))).toEqual(['[Choice] AI votes for "Craw Wurm"', '[Choice] AI2 votes for "Sol Ring"']);
    expect([names(tied.ai2Battlefield), names(tied.ai2Exile)]).toEqual([[], ['Craw Wurm', 'Sol Ring']]);
    const bare = judge('ai', { ai2Battlefield: cards(['Forest'], 'ai2'), ai3Battlefield: [], playerBattlefield: [] });
    const none = drain(cast(bare.s, 'ai', bare.spell));
    expect([said(none, /\[Choice\]/), said(none, /no vote was cast/).length, names(none.aiGraveyard), none.stack.length]).toEqual([[], 1, ["Council's Judgment"], 0]);
  });

  it('the human votes from every nonland permanent the caster does not control — their own included — and reads the earlier votes', () => {
    const { s, spell } = judge('ai');
    // AI casts; AI2 (Wurm), AI3 (Slagwurm), then PLAYER (Bears, Sol Ring) vote.
    const parked = drain(cast(human(s, 'player'), 'ai', spell));
    expect(asked(parked)).toMatchObject({ kind: 'cards', min: 1, max: 1, who: 'player', controller: 'ai', resumeKey: 'poll', choiceLabel: 'vote for a permanent' });
    expect(names(asked(parked).cards)).toEqual(['Grizzly Bears', 'Sol Ring', 'Craw Wurm', 'Plated Slagwurm']);
    expect(asked(parked).prompt).toBe('"Council\'s Judgment": vote for a nonland permanent AI doesn\'t control. Each permanent with the most votes or tied for most votes is exiled. ' +
      'So far: AI votes for "Plated Slagwurm"; AI2 votes for "Plated Slagwurm"; AI3 votes for "Craw Wurm".');
    // Two cards are not one vote.
    expect(answerResolutionChoice(parked, asked(parked).cards.slice(0, 2).map(c => c.instanceId), {})).toBe(parked);
    const done = answer(parked, 'Craw Wurm');
    expect([names(done.ai2Exile), names(done.ai3Exile), names(done.playerBattlefield), asked(done) ?? null]).toEqual([['Craw Wurm'], ['Plated Slagwurm'], ['Grizzly Bears', 'Sol Ring'], null]);
    // A human caster votes first, from the same permanents.
    const mine = judge('player');
    const first = drain(cast(human(mine.s, 'player'), 'player', mine.spell));
    expect([asked(first).prompt, names(asked(first).cards)]).toEqual(['"Council\'s Judgment": vote for a nonland permanent you don\'t control. Each permanent with the most votes or tied for most votes is exiled.',
      ['Craw Wurm', 'Plated Slagwurm', 'Grizzly Bears', 'Sol Ring']]);
    const sol = answer(first, 'Sol Ring');
    // AI and AI2 join the vote on the Sol Ring; AI3, whose Ring it is, votes for the Slagwurm.
    expect([names(sol.ai3Exile), names(sol.ai3Battlefield), names(sol.ai2Battlefield)]).toEqual([['Sol Ring'], ['Grizzly Bears'], ['Plated Slagwurm']]);
  });
});

describe("Prisoner's Dilemma (EDHREC cluster 539)", () => {
  const dilemma = (who, over = {}) => table(who, "Prisoner's Dilemma", over);

  it('reads the secret choice of two words and the three damages, beside its flashback', () => {
    const [spell, flashback] = compileAbilities(card("Prisoner's Dilemma", 'ai'));
    expect(solePoll(spell)).toMatchObject({ exileSelf: false, atom: { kind: 'poll', voters: 'opponents', secret: true, ask: 'word', options: ['silence', 'snitch'], outcome: 'dilemma',
      damage: { allFirst: 4, allSecond: 8, mixedFirst: 12 } } });
    expect(flashback).toMatchObject({ kind: 'activated', keyword: 'flashback', confidence: 'exact' });
    expect(compiledSpellEffects(card("Prisoner's Dilemma", 'ai'))).toHaveLength(1);
  });

  it.each(ENGINE)('%s: among several opponents each snitches — 8 damage to each of them, none to the caster; a lone opponent keeps silence and takes 4', who => {
    const { s, spell } = dilemma(who);
    const done = drain(cast(s, who, spell));
    expect(said(done, /revealed/).map(l => l.replace(/ for .*/, ''))).toEqual(after(who).map(seat => `[Choice] ${seat.toUpperCase()} chose snitch`));
    expect(SEATS.map(seat => done[seat + 'Life'])).toEqual(SEATS.map(seat => (seat === who ? 40 : 32)));
    expect([names(done[who + 'Graveyard']), done.stack.length]).toEqual([["Prisoner's Dilemma"], 0]);
    const [a, b, c] = after(who);
    const alone = drain(cast(eliminated(eliminated(s, b), c), who, spell));
    expect([said(alone, /revealed/).map(l => l.replace(/ for .*/, '')), alone[a + 'Life'], alone[who + 'Life']]).toEqual([[`[Choice] ${a.toUpperCase()} chose silence`], 36, 40]);
  });

  it('the human chooses before any engine seat has: silence among snitches takes 12 alone, and a flashback cast is exiled', () => {
    const { s, spell } = dilemma('ai2');
    const parked = drain(cast(human(s, 'player'), 'ai2', spell));
    expect(asked(parked)).toMatchObject({ kind: 'options', labels: ['Silence', 'Snitch'], who: 'player', controller: 'ai2', resumeKey: 'poll', choiceLabel: 'word' });
    expect([asked(parked).payload.votes, said(parked, /\[Choice\]/), lives(parked)]).toEqual([[], [], [40, 40, 40, 40]]);
    expect(asked(parked).choiceNote).toBe('"Prisoner\'s Dilemma": secretly choose silence or snitch. All silence: 4 damage to each opponent. All snitch: 8 to each. Otherwise 12 to each who chose silence. No choice is shown until all are made.');
    const silent = answer(parked, 0);
    expect(said(silent, /revealed/).map(l => l.replace(/ for .*/, ''))).toEqual(['[Choice] PLAYER chose silence', '[Choice] AI3 chose snitch', '[Choice] AI chose snitch']);
    expect([lives(silent), names(silent.ai2Graveyard)]).toEqual([[28, 40, 40, 40], ["Prisoner's Dilemma"]]);
    expect(lives(answer(parked, 1))).toEqual([32, 32, 40, 32]);
    const flashed = { ...parked, stack: parked.stack.map(i => ({ ...i, exileOnResolve: true })) };
    const again = answer(flashed, 1);
    expect([names(again.ai2Exile), names(again.ai2Graveyard), lives(again)]).toEqual([["Prisoner's Dilemma"], [], [32, 32, 40, 32]]);
  });
});

describe('Minds Aglow (EDHREC cluster 539)', () => {
  const mana = (s, seat) => Object.values(s[seat + 'ManaPool']).reduce((n, v) => n + v, 0) + s[seat + 'Battlefield'].filter(c => /\bLand\b/.test(c.typeLine) && !c.tapped).length;
  const aglow = (who, over = {}) => table(who, 'Minds Aglow', { ...Object.fromEntries(SEATS.map(seat => [seat + 'Library', cards(Array(6).fill('Forest'), seat)])),
    ...Object.fromEntries(after(who).map(seat => [seat + 'Battlefield', cards(['Forest', 'Island'], seat)])), [who + 'ManaPool']: pool({ U: 1, G: 3 }), [who + 'Battlefield']: cards(['Island', 'Island', 'Island'], who), ...over });

  it('reads join forces: an amount of mana from each player starting with the caster, and a draw of the total', () => {
    expect(solePoll(compiledSpellEffects(card('Minds Aglow', 'ai'))[0])).toMatchObject({ exileSelf: false, atom: { kind: 'poll', voters: 'each', startsWithYou: true, ask: 'mana', outcome: 'joinDraw' } });
    expect(solePoll(compiledSpellEffects(card('Minds Aglow', 'ai'))[0]).atom.vote).toBeUndefined();
  });

  it.each(ENGINE)('%s: the caster pays all it can while its library can give it the cards; the other seats pay nothing; every player draws the total', who => {
    const { s, spell } = aglow(who);
    const done = drain(cast(s, who, spell));
    // {U} for the spell leaves three floating and three Islands: six mana, and a library of six gives five.
    expect(said(done, /\[Choice\]|paid in total/).map(l => l.replace(/ for "Minds.*/, ''))).toEqual([`[Choice] ${who.toUpperCase()} pays {5}`, ...after(who).map(seat => `[Choice] ${seat.toUpperCase()} pays nothing`),
      '[Spell] "Minds Aglow": 5 mana paid in total.']);
    expect([hands(done), SEATS.map(seat => done[seat + 'Library'].length), mana(done, who), after(who).map(seat => mana(done, seat))]).toEqual([[5, 5, 5, 5], [1, 1, 1, 1], 1, [2, 2, 2]]);
    expect(names(done[who + 'Graveyard'])).toEqual(['Minds Aglow']);
    // A caster with no mana left pays nothing, and nobody draws.
    const broke = aglow(who, { [who + 'ManaPool']: pool({ U: 1 }), [who + 'Battlefield']: [] });
    const none = drain(cast(broke.s, who, broke.spell));
    expect([hands(none), said(none, /paid in total/)]).toEqual([[0, 0, 0, 0], ['[Spell] "Minds Aglow": 0 mana paid in total.']]);
  });

  it('the human is offered every amount their mana can pay, and what they pay is taken from their pool and lands', () => {
    const { s, spell } = aglow('ai', { playerManaPool: pool({ R: 1 }) });
    // AI casts and pays 5; AI2 and AI3 pay nothing; PLAYER (one floating, two lands) is asked last.
    const parked = drain(cast(human(s, 'player'), 'ai', spell));
    expect(asked(parked)).toMatchObject({ kind: 'options', labels: ['Pay nothing', 'Pay {1}', 'Pay {2}', 'Pay {3}'], who: 'player', controller: 'ai', resumeKey: 'poll', choiceLabel: 'payment' });
    expect(asked(parked).choiceNote).toBe('"Minds Aglow": you may pay any amount of mana. Each player draws a card for each mana paid in total. So far: AI pays {5}; AI2 pays nothing; AI3 pays nothing.');
    expect([mana(parked, 'player'), hands(parked)]).toEqual([3, [0, 0, 0, 0]]);
    expect(answerResolutionChoice(parked, 4, {})).toBe(parked);
    // A library of six gives six cards: the human's {1} makes the total six.
    const paid = answer(parked, 1);
    expect([mana(paid, 'player'), hands(paid), said(paid, /paid in total/), asked(paid) ?? null]).toEqual([2, [6, 6, 6, 6], ['[Spell] "Minds Aglow": 6 mana paid in total.'], null]);
    expect([mana(answer(parked, 0), 'player'), hands(answer(parked, 0))]).toEqual([3, [5, 5, 5, 5]]);
    // With no mana to pay with, the human is not asked.
    const dry = aglow('ai', { playerBattlefield: [] });
    const unasked = drain(cast(human(dry.s, 'player'), 'ai', dry.spell));
    expect([asked(unasked) ?? null, said(unasked, /PLAYER pays/).length, hands(unasked)]).toEqual([null, 1, [5, 5, 5, 5]]);
    // A human caster pays first.
    const mine = aglow('player');
    const first = drain(cast(human(mine.s, 'player'), 'player', mine.spell));
    expect([asked(first).who, asked(first).labels.length, asked(first).choiceNote]).toEqual(['player', 7, '"Minds Aglow": you may pay any amount of mana. Each player draws a card for each mana paid in total.']);
    const three = answer(first, 3);
    expect([mana(three, 'player'), hands(three), said(three, /\[Choice\]/).length]).toEqual([3, [3, 3, 3, 3], 4]);
  });
});

describe("Selvala's Stampede (EDHREC cluster 539)", () => {
  const LIBRARY = ['Forest', 'Grizzly Bears', 'Island', 'Hill Giant', 'Opt', 'Serra Angel', 'Mountain', 'Llanowar Elves'];
  const stampede = (who, inHand, over = {}) => {
    const t = table(who, "Selvala's Stampede", { [who + 'Library']: cards(LIBRARY, who), [who + 'ManaPool']: pool({ G: 6 }), ...over });
    return { ...t, s: { ...t.s, [who + 'Hand']: [t.spell, ...cards(inHand, who)] } };
  };

  it('reads council\'s dilemma with the reveal for one word and the hand put for the other', () => {
    const poll = solePoll(compiledSpellEffects(card("Selvala's Stampede", 'ai'))[0]);
    expect(poll).toMatchObject({ exileSelf: false, atom: { kind: 'poll', voters: 'each', startsWithYou: true, vote: true, ask: 'word', options: ['wild', 'free'], outcome: 'branches' } });
    expect(poll.atom.branches).toEqual([{ kind: 'revealCreatures' }, { kind: 'handPuts' }]);
  });

  it.each(ENGINE)('%s: holding a big permanent it votes free and the others wild — the first three creature cards revealed enter, the rest is shuffled back, and its dearest permanent card follows from hand', who => {
    const { s, spell } = stampede(who, ['Craw Wurm', 'Opt']);
    const done = drain(cast(s, who, spell));
    expect(said(done, /\[Choice\]/).map(l => l.replace(/ for "Selvala.*/, ''))).toEqual([`[Choice] ${who.toUpperCase()} votes free`, ...after(who).map(seat => `[Choice] ${seat.toUpperCase()} votes wild`)]);
    expect(said(done, /reveals/)).toEqual([`[Spell] "Selvala's Stampede": ${who.toUpperCase()} reveals "Forest", "Grizzly Bears", "Island", "Hill Giant", "Opt", "Serra Angel".`]);
    expect(names(done[who + 'Battlefield'])).toEqual(['Grizzly Bears', 'Hill Giant', 'Serra Angel', 'Craw Wurm']);
    expect([names(done[who + 'Library']).sort(), names(done[who + 'Hand']), names(done[who + 'Graveyard']), done.stack.length]).toEqual([['Forest', 'Island', 'Llanowar Elves', 'Mountain', 'Opt'], ['Opt'], ["Selvala's Stampede"], 0]);
    // With no big permanent in hand it votes wild; once it holds no card past the free votes, the others vote free.
    const empty = stampede(who, []);
    const wild = drain(cast(empty.s, who, empty.spell));
    expect(said(wild, /\[Choice\]/).map(l => l.replace(/ for "Selvala.*/, ''))).toEqual([`[Choice] ${who.toUpperCase()} votes wild`, ...after(who).map(seat => `[Choice] ${seat.toUpperCase()} votes free`)]);
    expect([names(wild[who + 'Battlefield']), wild[who + 'Library'].length]).toEqual([['Grizzly Bears'], 7]);
  });

  it('a library with fewer creature cards than wild votes is revealed whole; an opponent who is human votes in turn', () => {
    const { s, spell } = stampede('ai', ['Opt'], { aiLibrary: cards(['Forest', 'Grizzly Bears', 'Island'], 'ai') });
    const parked = drain(cast(human(s, 'ai3'), 'ai', spell));
    expect(asked(parked)).toMatchObject({ kind: 'options', labels: ['Wild', 'Free'], who: 'ai3', controller: 'ai', choiceLabel: 'vote' });
    expect(asked(parked).choiceNote).toBe('"Selvala\'s Stampede": vote for wild or free. So far: AI votes wild; AI2 votes wild.');
    const done = answer(parked, 0);
    expect(said(done, /reveals/)).toEqual(['[Spell] "Selvala\'s Stampede": AI reveals "Forest", "Grizzly Bears", "Island" — only 1 creature card in the whole library.']);
    expect([names(done.aiBattlefield), names(done.aiLibrary).sort(), names(done.aiHand)]).toEqual([['Grizzly Bears'], ['Forest', 'Island'], ['Opt']]);
  });

  it('a human caster votes, sees what was revealed, and is then asked which permanent cards to put from hand — up to one per free vote, or none', () => {
    const { s, spell } = stampede('player', ['Craw Wurm', 'Sol Ring', 'Opt']);
    const first = drain(cast(human(s, 'player'), 'player', spell));
    expect([asked(first).who, asked(first).labels, asked(first).resumeKey]).toEqual(['player', ['Wild', 'Free'], 'poll']);
    // The caster votes free; three cards in hand keep the engine seats on wild.
    const put = answer(first, 1);
    expect(said(put, /\[Choice\]/).map(l => l.replace(/ for "Selvala.*/, ''))).toEqual(['[Choice] PLAYER votes free', '[Choice] AI votes wild', '[Choice] AI2 votes wild', '[Choice] AI3 votes wild']);
    expect(names(put.playerBattlefield)).toEqual(['Grizzly Bears', 'Hill Giant', 'Serra Angel']);
    expect(asked(put)).toMatchObject({ kind: 'cards', min: 0, max: 1, who: 'player', resumeKey: 'modeStep', sourceCardName: "Selvala's Stampede" });
    expect([names(asked(put).cards), asked(put).prompt]).toEqual([['Craw Wurm', 'Sol Ring'], '"Selvala\'s Stampede": you may put up to 1 permanent card from your hand onto the battlefield.']);
    // The spell is still resolving behind the question.
    expect(names(put.playerGraveyard)).toEqual([]);
    const done = answer(put, 'Sol Ring');
    expect([names(done.playerBattlefield), names(done.playerHand), names(done.playerGraveyard), asked(done) ?? null, done.stack.length]).toEqual([['Grizzly Bears', 'Hill Giant', 'Serra Angel', 'Sol Ring'], ['Craw Wurm', 'Opt'], ["Selvala's Stampede"], null, 0]);
    const none = answerResolutionChoice(put, [], {});
    expect([names(none.playerBattlefield), names(none.playerHand), names(none.playerGraveyard)]).toEqual([['Grizzly Bears', 'Hill Giant', 'Serra Angel'], ['Craw Wurm', 'Sol Ring', 'Opt'], ["Selvala's Stampede"]]);
  });
});

describe('Consuming Tide (EDHREC cluster 539)', () => {
  // In turn order after the caster: a holds three nonland permanents, b one it does not own, c only a land.
  const tide = (who, over = {}) => {
    const [a, b, c] = after(who);
    return { a, b, c, ...table(who, 'Consuming Tide', { [who + 'Battlefield']: cards(['Sol Ring', 'Serra Angel', 'Island'], who), [who + 'Library']: cards(['Forest', 'Forest', 'Forest'], who),
      [a + 'Battlefield']: cards(['Grizzly Bears', 'Craw Wurm', 'Darksteel Ingot', 'Forest'], a), [b + 'Battlefield']: [card('Hill Giant', c)], [c + 'Battlefield']: cards(['Mountain'], c),
      [c + 'Hand']: cards(['Opt'], c), ...over }) };
  };

  it('reads each player\'s nonland permanent, the return of the rest, and the draw that follows', () => {
    expect(solePoll(compiledSpellEffects(card('Consuming Tide', 'ai'))[0])).toMatchObject({ exileSelf: false, atom: { kind: 'poll', voters: 'each', ask: 'permanent', scope: 'nonlandOwn', outcome: 'bounceUnchosen' } });
  });

  it.each(ENGINE)('%s: each seat keeps its most valuable nonland permanent; the rest return to their OWNERS\' hands, lands stay, and the caster draws for each opponent now holding more cards', who => {
    const { s, spell, a, b, c } = tide(who);
    const done = drain(cast(s, who, spell));
    expect(said(done, /\[Choice\]/).map(l => l.replace(/ for "Consuming.*/, ''))).toEqual([`[Choice] ${who.toUpperCase()} chooses "Serra Angel"`, `[Choice] ${a.toUpperCase()} chooses "Craw Wurm"`,
      `[Choice] ${b.toUpperCase()} chooses "Hill Giant"`]);
    expect([names(done[who + 'Battlefield']), names(done[a + 'Battlefield']), names(done[b + 'Battlefield']), names(done[c + 'Battlefield'])])
      .toEqual([['Serra Angel', 'Island'], ['Craw Wurm', 'Forest'], ['Hill Giant'], ['Mountain']]);
    // The caster holds its Sol Ring; a holds two cards and c one: one opponent has more than the caster's one, so it draws one.
    expect(said(done, /more cards in hand/)).toEqual([`[Spell] "Consuming Tide": 1 opponent has more cards in hand than ${who.toUpperCase()}.`]);
    expect([names(done[who + 'Hand']), names(done[a + 'Hand']), names(done[b + 'Hand']), names(done[c + 'Hand']), names(done[who + 'Graveyard'])])
      .toEqual([['Sol Ring', 'Forest'], ['Grizzly Bears', 'Darksteel Ingot'], [], ['Opt'], ['Consuming Tide']]);
  });

  it('the human chooses one of their own nonland permanents, reading the choices before theirs; a borrowed permanent goes home to its owner', () => {
    const { s, spell } = tide('ai3', { ai2Battlefield: [card('Wind Drake', 'player')] });
    // AI3 casts; then PLAYER (Bears, Wurm, Ingot), AI (the Giant it does not own) and AI2 (a Drake the PLAYER owns).
    const parked = drain(cast(human(s, 'player'), 'ai3', spell));
    expect(asked(parked)).toMatchObject({ kind: 'cards', min: 1, max: 1, who: 'player', controller: 'ai3', resumeKey: 'poll', choiceLabel: 'choose a permanent' });
    expect([names(asked(parked).cards), asked(parked).prompt]).toEqual([['Grizzly Bears', 'Craw Wurm', 'Darksteel Ingot'],
      '"Consuming Tide": choose a nonland permanent you control. Every nonland permanent not chosen returns to its owner\'s hand. So far: AI3 chooses "Serra Angel".']);
    const done = answer(parked, 'Darksteel Ingot');
    expect([names(done.playerBattlefield), names(done.playerHand), names(done.ai2Battlefield), names(done.aiBattlefield)]).toEqual([['Darksteel Ingot', 'Forest'], ['Grizzly Bears', 'Craw Wurm'], ['Wind Drake'], ['Hill Giant']]);
    // AI3 holds one card; only the PLAYER holds more.
    expect([names(done.ai3Hand), asked(done) ?? null]).toEqual([['Sol Ring', 'Forest'], null]);
    const taken = tide('ai3', { ai2Battlefield: [card('Wind Drake', 'player'), card('Craw Wurm', 'ai2')] });
    const home = answer(drain(cast(human(taken.s, 'player'), 'ai3', taken.spell)), 'Craw Wurm');
    expect([names(home.ai2Battlefield), names(home.ai2Hand), names(home.playerHand)]).toEqual([['Craw Wurm'], ['Opt'], ['Grizzly Bears', 'Darksteel Ingot', 'Wind Drake']]);
  });
});

describe('Tivit, Seller of Secrets (EDHREC cluster 539)', () => {
  const tivitTable = (who, over = {}) => {
    const tivit = card('Tivit, Seller of Secrets', who);
    return { tivit, s: { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [tivit], [who + 'Hand']: cards(['Opt', 'Opt', 'Opt'], who), ...over } };
  };
  const fire = (s, type, subject, who) => emitEvent(s, { type, controller: who, subject, payload: { damage: 6, defender: after(who)[0] } }, { forceStackTriggers: true }).state;
  const tokens = (s, seat) => names(s[seat + 'Battlefield']).filter(n => /Token$/.test(n));
  const votes = s => said(s, /\[Choice\]/).map(l => l.replace(/^\[Choice\] /, '').replace(/ for "[^"]+"\.$/, ''));

  it('reads the trigger on both of its events as a council\'s dilemma, and the additional vote as a static the vote reads', () => {
    const [keywords, trigger, extra] = compileAbilities(card('Tivit, Seller of Secrets', 'ai'));
    expect(keywords.raw).toBe('Flying, ward {3}');
    expect(trigger).toMatchObject({ kind: 'triggered', trigger: 'Whenever Tivit enters or deals combat damage to a player' });
    expect(triggerEventsOf(trigger.trigger)).toEqual(['etb', 'combatDamageToPlayer']);
    expect(solePoll(trigger).atom).toMatchObject({ voters: 'each', startsWithYou: true, vote: true, ask: 'word', options: ['evidence', 'bribery'],
      branches: [{ kind: 'effects', who: 'you', effects: [{ kind: 'token', subtype: 'Clue' }] }, { kind: 'effects', who: 'you', effects: [{ kind: 'token', subtype: 'Treasure' }] }] });
    expect(extra.raw).toBe('While voting, you may vote an additional time.');
    expect([ownsExtraVote(card('Tivit, Seller of Secrets', 'ai')), ownsExtraVote(card('Grizzly Bears', 'ai')), staticClauseServed(card('Tivit, Seller of Secrets', 'ai'), extra.raw)]).toEqual([true, false, true]);
  });

  it.each(ENGINE)('%s: entering or dealing combat damage, it votes twice for Treasures while the other seats vote for the Clue; nothing else entering or connecting triggers it', who => {
    const { s, tivit } = tivitTable(who);
    for (const type of ['etb', 'combatDamageToPlayer']) {
      const stacked = fire(s, type, tivit, who);
      expect(stacked.stack.map(i => [i.controller, solePoll(i.card.ability)?.atom.vote])).toEqual([[who, true]]);
      const done = drain(stacked);
      expect(votes(done)).toEqual([`${who.toUpperCase()} votes bribery`, `${who.toUpperCase()} votes bribery`, ...after(who).map(seat => `${seat.toUpperCase()} votes evidence`)]);
      expect([tokens(done, who).sort(), done.stack.length]).toEqual([['Clue Token', 'Clue Token', 'Clue Token', 'Treasure Token', 'Treasure Token'], 0]);
    }
    const bears = card('Grizzly Bears', who), withBears = { ...s, [who + 'Battlefield']: [tivit, bears] };
    expect([fire(withBears, 'etb', bears, who).stack, fire(withBears, 'combatDamageToPlayer', bears, who).stack]).toEqual([[], []]);
    // Holding two cards or fewer, its controller votes for the Clues.
    expect(votes(drain(fire({ ...s, [who + 'Hand']: [] }, 'etb', tivit, who))).slice(0, 2)).toEqual([`${who.toUpperCase()} votes evidence`, `${who.toUpperCase()} votes evidence`]);
  });

  it('a human controller casts their vote, then is offered the additional one and may cast none', () => {
    const { s, tivit } = tivitTable('player');
    const first = drain(fire(human(s, 'player'), 'etb', tivit, 'player'));
    expect(asked(first)).toMatchObject({ kind: 'options', labels: ['Evidence', 'Bribery'], who: 'player', resumeKey: 'poll', choiceLabel: 'vote' });
    expect(asked(first).choiceNote).toBe('"Tivit, Seller of Secrets": vote for evidence or bribery.');
    const second = answer(first, 0);
    expect([asked(second).labels, asked(second).choiceNote]).toEqual([['Evidence', 'Bribery', 'No additional vote'],
      '"Tivit, Seller of Secrets": vote for evidence or bribery. This is an additional vote — you may cast none. So far: PLAYER votes evidence.']);
    expect(asked(second).payload.index).not.toBe(asked(first).payload.index);
    const both = answer(second, 1);
    expect([votes(both), tokens(both, 'player').sort()]).toEqual([['PLAYER votes evidence', 'PLAYER votes bribery', 'AI votes evidence', 'AI2 votes evidence', 'AI3 votes evidence'],
      ['Clue Token', 'Clue Token', 'Clue Token', 'Clue Token', 'Treasure Token']]);
    const one = answer(second, 2);
    expect([votes(one), tokens(one, 'player')]).toEqual([['PLAYER votes evidence', 'PLAYER casts no additional vote', 'AI votes evidence', 'AI2 votes evidence', 'AI3 votes evidence'],
      ['Clue Token', 'Clue Token', 'Clue Token', 'Clue Token']]);
  });

  it('gives its controller a second vote in ANY vote — another player\'s Expropriate, a Council\'s Judgment — but not in a choice that is not a vote, and not once it has lost its abilities', () => {
    // AI2 casts Expropriate; AI, who controls Tivit, votes time twice (it owns a six-mana permanent).
    const expro = card('Expropriate', 'ai2'), tivit = card('Tivit, Seller of Secrets', 'ai');
    const base = { ...fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'main1' }), ai2Hand: [expro], ai2ManaPool: pool({ U: 5, C: 9 }), aiBattlefield: [tivit] };
    const done = drain(cast(base, 'ai2', expro));
    expect(votes(done)).toEqual(['AI2 votes time', 'AI3 votes money', 'PLAYER votes money', 'AI votes time', 'AI votes time']);
    expect((done.extraTurns || []).length).toBe(3);
    // Council's Judgment: the human with Tivit votes for a permanent, then may vote again — for the same one or another — or not at all.
    const judgment = card("Council's Judgment", 'player'), mine = card('Tivit, Seller of Secrets', 'player');
    const court = { ...human(fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1' }), 'player'), playerHand: [judgment], playerManaPool: pool({ W: 3 }),
      playerBattlefield: [mine], aiBattlefield: cards(['Craw Wurm'], 'ai'), ai2Battlefield: cards(['Plated Slagwurm'], 'ai2') };
    const firstVote = drain(cast(court, 'player', judgment));
    expect(asked(firstVote)).toMatchObject({ kind: 'cards', min: 1, max: 1 });
    const again = answer(firstVote, 'Craw Wurm');
    expect(asked(again)).toMatchObject({ kind: 'cards', min: 0, max: 1, declinable: true });
    expect(asked(again).prompt).toMatch(/This is an additional vote — you may cast none\. So far: PLAYER votes for "Craw Wurm"\.$/);
    // Two votes on the Wurm beat the one the engine seats pile onto the Slagwurm… AI joins no vote on its own Wurm.
    const twice = answer(again, 'Craw Wurm');
    expect([votes(twice), names(twice.aiExile), names(twice.ai2Exile)]).toEqual([['PLAYER votes for "Craw Wurm"', 'PLAYER votes for "Craw Wurm"', 'AI votes for "Plated Slagwurm"', 'AI2 votes for "Craw Wurm"', 'AI3 votes for "Craw Wurm"'],
      ['Craw Wurm'], []]);
    const once = answerResolutionChoice(again, [], {});
    expect(votes(once).slice(0, 2)).toEqual(['PLAYER votes for "Craw Wurm"', 'PLAYER casts no additional vote']);
    // Seize the Spotlight asks for a choice, not a vote: one answer each.
    const seize = card('Seize the Spotlight', 'ai2');
    const chosen = drain(cast({ ...base, ai2Hand: [seize], ai2ManaPool: pool({ R: 3 }) }, 'ai2', seize));
    expect(votes(chosen)).toEqual(['AI3 chooses fame', 'PLAYER chooses fame', 'AI chooses fortune']);
    // The Valeyard prints the same sentence: its controller votes twice as well — two Valeyards, three times.
    const valeyard = { ...base, aiBattlefield: [], ai3Battlefield: cards(['The Valeyard'], 'ai3') };
    expect([extraVotesFor(valeyard, 'ai3'), extraVotesFor(valeyard, 'ai'), staticClauseServed(card('The Valeyard', 'ai'), 'While voting, you may vote an additional time.')]).toEqual([1, 0, true]);
    expect(votes(drain(cast(valeyard, 'ai2', expro)))).toEqual(['AI2 votes time', 'AI3 votes time', 'AI3 votes time', 'PLAYER votes money', 'AI votes money']);
    expect(votes(drain(cast({ ...valeyard, ai3Battlefield: cards(['The Valeyard', 'The Valeyard'], 'ai3') }, 'ai2', expro))).filter(v => /^AI3 votes/.test(v))).toHaveLength(3);
    // Under Darksteel Mutation Tivit has lost its abilities, and its controller has one vote.
    const mutated = drain(cast({ ...base, playerBattlefield: [card('Darksteel Mutation', 'player', { attachedTo: tivit.instanceId })] }, 'ai2', expro));
    expect(votes(mutated).filter(v => /^AI votes/.test(v))).toHaveLength(1);
  });
});

describe('Collective Voyage (EDHREC cluster 539)', () => {
  // In turn order after the caster: a's library holds one basic land, b's none, c's four.
  const voyage = (who, over = {}) => {
    const [a, b, c] = after(who);
    return { a, b, c, ...table(who, 'Collective Voyage', { [who + 'ManaPool']: pool({ G: 1, C: 3 }), [who + 'Library']: cards(['Forest', 'Island', 'Opt', 'Mountain', 'Grizzly Bears', 'Command Tower'], who),
      [a + 'Library']: cards(['Forest', 'Opt'], a), [b + 'Library']: cards(['Opt', 'Command Tower'], b), [c + 'Library']: cards(['Plains', 'Swamp', 'Opt', 'Forest', 'Island'], c), ...over }) };
  };
  const lands = (s, seat) => s[seat + 'Battlefield'].map(c => [c.name, !!c.tapped]);

  it('reads join forces with the search for up to the total in basic lands', () => {
    expect(solePoll(compiledSpellEffects(card('Collective Voyage', 'ai'))[0])).toMatchObject({ exileSelf: false, atom: { kind: 'poll', voters: 'each', startsWithYou: true, ask: 'mana', outcome: 'joinSearch' } });
  });

  it.each(ENGINE)('%s: the caster pays for as many basic lands as its library holds, the others nothing; every player puts up to that many basic lands onto the battlefield tapped', who => {
    const { s, spell, a, b, c } = voyage(who);
    const done = drain(cast(s, who, spell));
    expect(said(done, /\[Choice\]|paid in total/).map(l => l.replace(/ for "Collective.*/, ''))).toEqual([`[Choice] ${who.toUpperCase()} pays {3}`, ...after(who).map(seat => `[Choice] ${seat.toUpperCase()} pays nothing`),
      '[Spell] "Collective Voyage": 3 mana paid in total.']);
    expect([lands(done, who), lands(done, a), lands(done, b), lands(done, c).length, lands(done, c).every(([, tapped]) => tapped)])
      .toEqual([[['Forest', true], ['Island', true], ['Mountain', true]], [['Forest', true]], [], 3, true]);
    expect([names(done[who + 'Library']).sort(), names(done[a + 'Library']), names(done[b + 'Library']).sort(), done[c + 'Library'].length, names(done[who + 'Graveyard'])])
      .toEqual([['Command Tower', 'Grizzly Bears', 'Opt'], ['Opt'], ['Command Tower', 'Opt'], 2, ['Collective Voyage']]);
    expect(Object.values(done[who + 'ManaPool']).reduce((n, v) => n + v, 0)).toBe(0);
  });

  it('the human pays an amount in turn and then searches their own library for up to the total, taking fewer if they like', () => {
    const { s, spell } = voyage('ai', { playerManaPool: pool({ R: 2 }) });
    // AI casts and pays 3; AI2 and AI3 pay nothing; PLAYER is asked last.
    const pay = drain(cast(human(s, 'player'), 'ai', spell));
    expect(asked(pay)).toMatchObject({ kind: 'options', labels: ['Pay nothing', 'Pay {1}', 'Pay {2}'], who: 'player', controller: 'ai', resumeKey: 'poll' });
    expect(asked(pay).choiceNote).toBe('"Collective Voyage": you may pay any amount of mana. Each player searches for up to that many basic land cards in total and puts them onto the battlefield tapped. ' +
      'So far: AI pays {3}; AI2 pays nothing; AI3 pays nothing.');
    const search = answer(pay, 2);
    expect(said(search, /paid in total/)).toEqual(['[Spell] "Collective Voyage": 5 mana paid in total.']);
    // The engine seats have searched; the human's search is asked, and the spell's filing waits behind it.
    expect(asked(search)).toMatchObject({ kind: 'cards', min: 0, max: 4, who: 'player', resumeKey: 'librarySearchChoice', sourceCardName: 'Collective Voyage' });
    expect([names(asked(search).cards), lands(search, 'ai').length, lands(search, 'ai2'), names(search.aiGraveyard)]).toEqual([['Plains', 'Swamp', 'Forest', 'Island'], 3, [['Forest', true]], []]);
    const done = answerResolutionChoice(search, asked(search).cards.filter(c => ['Swamp', 'Island'].includes(c.name)).map(c => c.instanceId), {});
    expect([lands(done, 'player'), names(done.playerLibrary).sort(), names(done.aiGraveyard), asked(done) ?? null, done.stack.length])
      .toEqual([[['Swamp', true], ['Island', true]], ['Forest', 'Opt', 'Plains'], ['Collective Voyage'], null, 0]);
    // Nothing paid: nobody searches, and the spell still resolves.
    const none = voyage('ai', { aiManaPool: pool({ G: 1 }) });
    const idle = drain(cast(none.s, 'ai', none.spell));
    expect([said(idle, /paid in total/), SEATS.map(seat => idle[seat + 'Battlefield'].length), names(idle.aiGraveyard)]).toEqual([['[Spell] "Collective Voyage": 0 mana paid in total.'], [0, 0, 0, 0], ['Collective Voyage']]);
  });
});

describe('the poll itself: order, parking, refusals (EDHREC cluster 539)', () => {
  const probe = (text, typeLine = 'Sorcery') => ({ ...card('Opt', 'ai'), name: 'Probe', typeLine, rulesText: text });

  it('"starting with you" walks turn order from the controller; without it the active player is first; "each opponent" leaves the controller out; a seat that left is skipped', () => {
    const s = fourSeatState({ activePlayer: 'ai2' });
    expect(pollVoters(s, 'ai3', { voters: 'each', startsWithYou: true })).toEqual(['ai3', 'player', 'ai', 'ai2']);
    expect(pollVoters(s, 'ai3', { voters: 'each' })).toEqual(['ai2', 'ai3', 'player', 'ai']);
    expect(pollVoters(s, 'ai3', { voters: 'opponents' })).toEqual(['ai2', 'player', 'ai']);
    expect(pollVoters(eliminated(s, 'player'), 'ai3', { voters: 'each', startsWithYou: true })).toEqual(['ai3', 'ai', 'ai2']);
  });

  it('a parked question is plain data — the same after a JSON round trip and a change of chair — and a human who leaves the game is passed over', () => {
    const judgment = card("Council's Judgment", 'ai');
    const s = { ...human(fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' }), 'ai2'), aiHand: [judgment], aiManaPool: pool({ W: 3 }),
      ai2Battlefield: cards(['Craw Wurm'], 'ai2'), ai3Battlefield: cards(['Plated Slagwurm'], 'ai3') };
    const parked = drain(cast(s, 'ai', judgment));
    expect(asked(parked)).toMatchObject({ who: 'ai2', audience: 'ai2', resumeKey: 'poll', payload: { stage: 'votes', index: 1, votes: [{ seat: 'ai' }] } });
    const saved = JSON.parse(JSON.stringify(parked));
    expect(saved).toEqual(parked);
    expect(fromView(viewFor(parked, 'ai2'), 'ai2')).toEqual(parked);
    expect(viewFor(parked, 'ai2').pendingResolutionChoice).toMatchObject({ who: 'ai', payload: { votes: [{ seat: 'ai2' }], queue: [{ seat: 'ai2' }, { seat: 'ai' }, { seat: 'ai3' }, { seat: 'player' }] } });
    const voted = answerResolutionChoice(saved, [saved.pendingResolutionChoice.cards[1].instanceId], {});
    expect([names(voted.ai3Exile), asked(voted) ?? null, voted.stack.length]).toEqual([['Plated Slagwurm'], null, 0]);
    // AI2 leaves with its question open: its permanents are gone with it, and the other seats' votes decide.
    const gone = dropRequestsFor({ ...eliminated(parked, 'ai2'), ai2Battlefield: [] }, 'ai2', {});
    expect([asked(gone) ?? null, gone.stack.length, names(gone.ai3Exile), said(gone, /\[Choice\]/).length]).toEqual([null, 0, ['Plated Slagwurm'], 3]);
  });

  it('the practice seat casts a poll spell like any other, and the validator takes the cast', () => {
    for (const name of ['Wheel of Misfortune', 'Expropriate', "Council's Judgment", 'Minds Aglow']) {
      const spell = card(name, 'ai');
      const s = { ...fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' }), aiHand: [spell], aiManaPool: pool({ W: 4, U: 4, R: 4, C: 9 }),
        aiLibrary: cards(['Forest', 'Forest'], 'ai'), ai2Battlefield: cards(['Craw Wurm'], 'ai2') };
      const action = (generateDummyActions(s).actions || []).find(a => a.type === 'CAST_SPELL');
      expect([name, action?.cardId, validateAiAction(s, action).ok]).toEqual([name, spell.instanceId, true]);
    }
  });

  it('a trigger\'s poll always uses the stack, and the generic emitters carry out no part of a poll', () => {
    const master = card('Master of Ceremonies', 'ai');
    const s = { ...fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'upkeep' }), aiBattlefield: [master] };
    const inline = emitEvent(s, { type: 'upkeep', controller: 'ai' }, {}).state;
    expect([inline.stack.map(i => i.card.ability?.effects?.[0]?.kind), said(inline, /\[Choice\]/)]).toEqual([['poll'], []]);
    const [trigger] = compileAbilities(master);
    expect([decisionServedTrigger(trigger), toMutations(trigger, { controller: 'ai', sourceCard: master, state: s })]).toEqual([true, []]);
  });

  it('refuses what it does not carry out: other per-vote effects, a vote decided by majority, a poll with more text after it, a poll on an activated ability', () => {
    const unread = text => compiledSpellEffects(probe(text));
    // Capital Punishment: the per-vote effects are edicts and discards, not a fixed draw, token or extra turn.
    expect(unread("Council's dilemma — Starting with you, each player votes for death or taxes. For each death vote, each opponent sacrifices a creature of their choice. For each taxes vote, each opponent discards a card.")).toEqual([]);
    // Coercive Portal's wording: one outcome by majority.
    expect(unread('Will of the council — Starting with you, each player votes for carnage or homage. If carnage gets more votes, destroy all nonland permanents. If homage gets more votes or the vote is tied, draw a card.')).toEqual([]);
    expect(unread("Each player chooses a color. Then exile each permanent unless it's colorless or it's only the color its controller chose. Draw a card.")).toEqual([]);
    expect(unread('Each opponent chooses fame or fortune. For each player who chose fame, you draw a card.')).toEqual([]);
    expect(unread('Join forces — Starting with you, each player may pay any amount of mana. Each player mills X cards, where X is the total amount of mana paid this way.')).toEqual([]);
    // The same words still read on a sorcery of another name, and the exile of a card by another name is not the spell's own.
    expect(solePoll(unread("Each player chooses a color. Then exile each permanent unless it's colorless or it's only the color its controller chose.")[0])).toMatchObject({ atom: { outcome: 'exileOffColor' } });
    expect(unread("Council's dilemma — Starting with you, each player votes for time or money. For each time vote, take an extra turn after this one. For each money vote, choose a permanent owned by the voter and gain control of it. Exile Expropriate.")).toEqual([]);
    const [activated] = compileAbilities(probe("{T}: Each player chooses a color. Then exile each permanent unless it's colorless or it's only the color its controller chose.", 'Artifact'));
    expect([activated.kind, activated.effects.map(e => e.kind), decisionServedActivated(activated), decisionServedTrigger(activated)]).toEqual(['activated', ['poll'], false, false]);
    expect(toMutations(activated, { controller: 'ai', sourceCard: probe('', 'Artifact'), state: fourSeatState() })).toEqual([]);
  });
});
