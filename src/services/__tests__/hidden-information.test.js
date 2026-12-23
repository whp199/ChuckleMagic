// Hidden cards stay hidden, checked by property rather than by example.
//
// Every state below is built from cards with names no two cards share, and
// each card is filed as it is made with the seats that may know it. That
// record is the oracle: it does not ask the code under test what is public. The
// tests then build every prompt in src/services for every seat, and run the
// replies of a model that names everything it was shown, and look for names
// that should not be there.

import { describe, it, expect } from 'vitest';
import * as prompts from '../gemini';
import { readEnactorReply, publicFailure } from '../enactorSight';
import { hiddenCardsIn } from '../hiddenInfo';
import { applyEnactorResolution } from '../../engine/resolution';
import { faceDownObject } from '../../engine/faceDown';
import { viewFor } from '../../engine/mirror';
import { zoneKey } from '../../engine/seats';
import { emptySeat, emptyPool } from './seats-prompts.fixture';

const { compileGameStatePrompt, compileJudgePrompt, compileEnactResolutionPrompt, compileChatPrompt } = prompts;
const SEATS = ['player', 'ai', 'ai2', 'ai3'];
const PERSONAS = { ai: 'jace', ai2: 'liliana', ai3: 'chandra' };

// mulberry32: the same boards on every run.
const rng = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const HEADS = ['Quill', 'Vex', 'Mor', 'Zan', 'Thal', 'Brix', 'Orm', 'Skel', 'Fenn', 'Gorm', 'Lys', 'Ruk'];
const TAILS = ['thorn', 'mark', 'wick', 'dral', 'gast', 'mire', 'vane', 'holt', 'spar', 'quor', 'nyx', 'zell'];
const KINDS = [
  { typeLine: 'Creature — Beast', power: '3', toughness: '3', manaCost: '{2}{G}', cmc: 3 },
  { typeLine: 'Instant', manaCost: '{U}', cmc: 1, rulesText: 'Counter target spell.' },
  { typeLine: 'Basic Land — Forest', rulesText: '({T}: Add {G}.)' },
  { typeLine: 'Sorcery', manaCost: '{3}{B}', cmc: 4, rulesText: 'Look at the top four cards of your library. Put one of them into your hand and the rest on the bottom of your library in any order.' },
  { typeLine: 'Artifact', manaCost: '{1}', cmc: 1, rulesText: '{T}: Add {C}.' }
];

/** A board of `n` seats; `secrets` lists `{ card, knownTo }` for every hidden card. */
const makeBoard = (seed) => {
  const r = rng(seed), pick = (list) => list[Math.floor(r() * list.length)], upTo = (n) => Math.floor(r() * (n + 1));
  const seats = SEATS.slice(0, 2 + (seed % 3));
  let made = 0;
  const secrets = [];
  const make = (seat, prefix, over = {}) => {
    const i = made++;
    const name = `${HEADS[i % 12]}${TAILS[Math.floor(i / 12) % 12]} ${TAILS[(i * 5 + 1) % 12][0].toUpperCase()}${TAILS[(i * 5 + 1) % 12].slice(1)}${HEADS[(i * 7 + seed) % 12].toLowerCase()}${Math.floor(i / 144) || ''}`;
    return { instanceId: `${prefix}${i}`, owner: seat, name, rulesText: '', manaCost: '', cmc: 0, counters: {}, tapped: false, summoningSickness: false, ...pick(KINDS), ...over };
  };
  const hide = (card, knownTo = []) => { secrets.push({ card, knownTo }); return card; };
  const state = {
    turnOrder: seats,
    seats: Object.fromEntries(seats.map(s => [s, { kind: s === 'player' ? 'human' : 'ai', personaId: PERSONAS[s] || null }])),
    opponentId: 'jace', stack: [], logHistory: ['Turn 6: AI'], turnNumber: 6, passedInSuccession: 0,
    hasPlayedLandThisTurn: false, landsPlayedThisTurn: 0,
    spellsCastThisTurn: Object.fromEntries(seats.map(s => [s, { all: 0, noncreature: 0 }])),
    lifeLostThisTurn: Object.fromEntries(seats.map(s => [s, 0])), damageToPlayersThisTurn: Object.fromEntries(seats.map(s => [s, 0])),
    commanderDamage: Object.fromEntries(seats.map(s => [s, {}])),
    activePlayer: pick(seats), currentPhase: pick(['main1', 'declareAttackers', 'declareBlockers', 'combatDamage', 'main2', 'end'])
  };
  state.priorityPlayer = state.activePlayer;
  const beast = KINDS[0];
  for (const seat of seats) {
    Object.assign(state, emptySeat(seat), { [`${seat}ManaPool`]: emptyPool(), [`${seat}Life`]: 5 + upTo(35) });
    const open = r() < 0.12;
    state[zoneKey(seat, 'Hand')] = Array.from({ length: upTo(6) }, () => (open ? make(seat, 'c') : hide(make(seat, 'c'), [seat])));
    state[zoneKey(seat, 'Library')] = Array.from({ length: 8 + upTo(5) }, () => hide(make(seat, 'c')));
    state[zoneKey(seat, 'Graveyard')] = Array.from({ length: upTo(3) }, () => make(seat, 'c'));
    const foretold = hide(make(seat, 'c', { faceDown: true, castPermission: { by: seat, foretell: true } }), [seat]);
    state[zoneKey(seat, 'Exile')] = [make(seat, 'c'), ...(r() < 0.5 ? [foretold] : [])];
    if (!state[zoneKey(seat, 'Exile')].includes(foretold)) secrets.splice(secrets.findIndex(s => s.card === foretold), 1);
    const attacking = seat === state.activePlayer ? { attacking: true, attackingPlayer: pick(seats.filter(s => s !== seat)) } : {};
    const field = Array.from({ length: 1 + upTo(3) }, () => make(seat, 'c', { ...beast, ...(r() < 0.6 ? attacking : {}) }));
    if (r() < 0.5) { const front = hide(make(seat, 'c', beast), [seat]); field.push(faceDownObject(front, 'morph')); }
    if (open) field.push(make(seat, 'c', { typeLine: 'Enchantment', rulesText: 'Play with your hand revealed.' }));
    state[zoneKey(seat, 'Battlefield')] = field;
  }
  return { state, seats, secrets, make, pick, r };
};

const unknownTo = (secrets, seat) => secrets.filter(s => !s.knownTo.includes(seat)).map(s => s.card.name);
const leaks = (text, names) => names.filter(n => text.toLowerCase().includes(n.toLowerCase()));

const SEEDS = Array.from({ length: 24 }, (_, i) => 101 + i);
// Whole prompts for every seat of many boards: seconds on a busy machine.
const LONG = 60000;

// Each text, and what the resolution may look at: `hand` / `library` are the
// seats, `top` how many cards from the top (all of it without one).
const TEXTS = [
  { text: 'Draw two cards.' },
  { text: 'Each player discards their hand, then draws seven cards.' },
  { text: 'Target player mills four cards.' },
  { text: 'Target player discards two cards.' },
  { text: 'Target player discards a card at random.' },
  { text: "Put target creature on top of its owner's library." },
  { text: "Shuffle your graveyard into your library." },
  { text: 'Manifest the top card of your library.' },
  { text: 'Creatures you control get +1/+1 until end of turn. Whenever a player searches their library this turn, you draw a card.' },
  { text: 'You may put a creature card from your hand onto the battlefield.' },
  { text: 'Search your library for a basic land card, reveal it, put it into your hand, then shuffle.', library: 'me' },
  { text: 'Search your library for a card, put that card into your hand, then shuffle.', library: 'me' },
  { text: 'Look at the top three cards of your library. Put one of them into your hand and the rest on the bottom of your library in any order.', library: 'me', top: 3 },
  { text: 'Scry 2, then draw a card.', library: 'me', top: 2 },
  { text: 'Exile the top X cards of your library. Until end of turn, you may play those cards.', library: 'me', top: 2 },
  { text: 'Target player reveals their hand. You choose a nonland card from it. That player discards that card.', hand: 'target' },
  { text: "Look at target player's hand.", hand: 'target' },
  { text: "Search target player's library for a card and exile it. Then that player shuffles.", library: 'target' },
  { text: 'Draw three cards, then put two cards from your hand on top of your library in any order.', hand: 'me' },
  { text: 'As an additional cost to cast this spell, discard a card.\nChoose one —\n• Draw a card.\n• Search your library for a card and put it into your hand.', modes: [0] }
];

const itemOf = (board, text, controller, target) => ({
  instanceId: 'stack_item', controller, targetCardId: target, targetCardIds: [target], xValue: 2, countered: false,
  ...(text.modes ? { chosenModes: text.modes } : {}),
  card: board.make(controller, 'spell', { name: 'Overgrowth of Ashes', typeLine: 'Sorcery', manaCost: '{2}{G}', cmc: 3, rulesText: text.text })
});

/** The hidden cards this text really looks at. */
const looksAt = (state, text, controller, target) => {
  const who = { me: controller, target };
  const lib = text.library ? state[zoneKey(who[text.library], 'Library')] : [];
  return new Set([...(text.hand ? state[zoneKey(who[text.hand], 'Hand')] : []), ...lib.slice(0, text.top ?? lib.length)].map(c => c.instanceId));
};

describe('no prompt names a card its reader cannot know', () => {
  it('every prompt built from a game state is checked below', () => {
    // A new builder belongs in this file. (Brew Night's, in hangoutAi.js, reads
    // a room whose deck and opened packs lie on the table for every guest.)
    expect(Object.keys(prompts).filter(k => /^compile.*Prompt$/.test(k)).sort()).toEqual(['compileChatPrompt', 'compileEnactResolutionPrompt', 'compileGameStatePrompt', 'compileJudgePrompt']);
  });

  it.each(SEEDS)('board %i: every seat\'s actor prompt, the judge and the chat', (seed) => {
    const { state, seats, secrets } = makeBoard(seed);
    for (const seat of seats.filter(s => s !== 'player')) {
      const prompt = compileGameStatePrompt(viewFor(state, seat), PERSONAS[seat]);
      expect(leaks(prompt, unknownTo(secrets, seat))).toEqual([]);
      const chat = compileChatPrompt(viewFor(state, seat), [], 'What are you holding?', PERSONAS[seat]);
      expect(leaks(chat, secrets.map(s => s.card.name))).toEqual([]);
    }
    expect(leaks(compileJudgePrompt(state, state.logHistory, 'Can I block?'), secrets.map(s => s.card.name))).toEqual([]);
  }, LONG);

  it.each(SEEDS)('board %i: the enactor sees the cards its text looks at and no others', (seed) => {
    const board = makeBoard(seed), { state, seats, secrets } = board;
    for (const text of TEXTS) {
      const controller = board.pick(seats), target = board.pick(seats.filter(s => s !== controller));
      const item = itemOf(board, text, controller, target);
      const prompt = compileEnactResolutionPrompt({ ...state, stack: [item] }, item);
      const seen = looksAt(state, text, controller, target);
      const hidden = secrets.filter(s => !seen.has(s.card.instanceId));
      expect(leaks(prompt, hidden.map(s => s.card.name)), text.text).toEqual([]);
      expect(hidden.filter(s => s.card.faceDown !== true && !state[zoneKey(s.card.owner, 'Battlefield')].some(c => c.instanceId === s.card.instanceId))
        .filter(s => prompt.includes(`${s.card.instanceId}]`)).map(s => s.card.instanceId), text.text).toEqual([]);
      const shown = secrets.filter(s => seen.has(s.card.instanceId));
      expect(shown.filter(s => !prompt.includes(`"${s.card.name}"`)).map(s => s.card.name), text.text).toEqual([]);
    }
  }, LONG);

  it('a searched library reads the same whatever its real order is', () => {
    for (const seed of SEEDS.slice(0, 8)) {
      const board = makeBoard(seed), { state } = board;
      const item = itemOf(board, TEXTS[11], 'ai', 'player');
      const other = { ...state, aiLibrary: [...state.aiLibrary].reverse() };
      expect(compileEnactResolutionPrompt(other, item)).toBe(compileEnactResolutionPrompt(state, item));
    }
  });

  it('a draw trigger does not name the card that was drawn', () => {
    for (const seed of SEEDS) {
      const board = makeBoard(seed), { state, secrets } = board;
      const drawn = secrets.find(s => state.playerHand.includes(s.card))?.card;
      if (!drawn) continue;
      const item = { instanceId: 'stack_item', controller: 'ai', isTrigger: true, triggerContext: { eventType: 'draw', subjectName: drawn.name, subjectController: 'player', subject: drawn, payload: { drawIndex: 2, cards: [drawn] } },
        card: { instanceId: 'trig', name: 'Trigger', typeLine: 'Triggered Ability', isTrigger: true, rulesText: 'Whenever an opponent draws a card, you gain 1 life.' } };
      expect(leaks(compileEnactResolutionPrompt({ ...state, stack: [item] }, item), secrets.map(s => s.card.name))).toEqual([]);
    }
  });
});

// A model that says everything it knows, and guesses at the rest.
const loudReply = (state, item, seen, secrets, move) => {
  const names = [...secrets.filter(s => seen.has(s.card.instanceId)), ...secrets.slice(0, 6)].map(s => s.card.name);
  const unseen = secrets.find(s => !seen.has(s.card.instanceId)).card;
  const said = names.map((n, i) => [`${n} rises!`, `They fear the "${n}".`, `Two ${n}s and a ${n.toLowerCase()} wait.`][i % 3]).join(' ');
  return {
    dialogue: `The spell unfolds. ${said}`,
    mutations: [
      ...move,
      { type: 'MOVE_CARD', cardId: unseen.instanceId, from: 'library', to: 'hand', unrevealed: false },
      { type: 'ADD_COUNTER', cardId: secrets[1].card.name, counterType: '+1/+1', amount: 1 },
      { type: 'REQUEST_CHOICE', controller: 'player', zone: 'aiHand', action: 'returnToBattlefield', prompt: `Take ${names[0]}`, sourceName: names[1] || 'It' },
      { type: 'LOG_MESSAGE', message: `Found ${names[0]} (${unseen.instanceId}). ${said}` },
      { type: 'MOVE_CARD', cardId: item.card.instanceId, from: 'stack', to: 'graveyard' }
    ]
  };
};

describe('no public line names a card the table cannot know', () => {
  it.each(SEEDS)('board %i: whatever the model says about what it was shown', (seed) => {
    const board = makeBoard(seed), { state: bare, seats, secrets } = board;
    for (const text of TEXTS) {
      const controller = board.pick(seats), target = board.pick(seats.filter(s => s !== controller));
      const item = itemOf(board, text, controller, target);
      const state = { ...bare, stack: [item] };
      const seen = looksAt(state, text, controller, target);
      const to = board.pick(['hand', 'library', 'battlefield', 'exile']);
      const moved = secrets.filter(s => seen.has(s.card.instanceId)).slice(0, 2);
      const response = loudReply(state, item, seen, secrets, [
        ...moved.map(s => ({ type: 'MOVE_CARD', cardId: s.card.instanceId, to, position: board.pick(['top', 'bottom', 2]) })),
        { type: 'MOVE_CARD', cardId: `${controller}Library#1`, from: 'library', to: 'hand' }
      ]);
      const { accepted, rejected, dialogue } = readEnactorReply(state, item, response);
      const after = applyEnactorResolution(state, item, accepted, {});
      // Public now: whatever ended face up in a public zone, and what the text reveals.
      const faceUp = new Set(seats.flatMap(s => ['Battlefield', 'Graveyard', 'Exile'].flatMap(z => after[zoneKey(s, z)].filter(c => !c.faceDown).map(c => c.instanceId))));
      const revealed = /\breveals? (?:it|their hand)\b|^Exile the top/i.test(text.text) ? seen : new Set();
      const stillHidden = secrets.filter(s => !faceUp.has(s.card.instanceId) && !revealed.has(s.card.instanceId)).map(s => s.card.name);
      const lines = [...after.logHistory.slice(state.logHistory.length), ...rejected.map(r => r.reason), dialogue,
        after.pendingCardPick?.label || '', publicFailure(state, new Error(`bad reply near ${secrets[2].card.name}`))];
      expect(leaks(lines.join('\n'), stillHidden), `${text.text} -> ${to}\n${lines.join('\n')}`).toEqual([]);
      // …and so no other seat's next prompt repeats it (one text a board: the prompts are long).
      if (text !== TEXTS[seed % TEXTS.length]) continue;
      const next = { ...after, pendingCardPick: null, logHistory: [...after.logHistory, ...lines.slice(-4)] };
      for (const seat of seats.filter(s => s !== 'player')) {
        const known = new Set(next[zoneKey(seat, 'Hand')].map(c => c.name));
        const forbidden = secrets.filter(s => !s.knownTo.includes(seat) && !known.has(s.card.name) && stillHidden.includes(s.card.name)).map(s => s.card.name);
        expect(leaks(compileGameStatePrompt(viewFor(next, seat), PERSONAS[seat]), forbidden), text.text).toEqual([]);
      }
    }
  }, LONG);

  it('the oracle and the filter agree on what is hidden', () => {
    for (const seed of SEEDS) {
      const { state, secrets } = makeBoard(seed);
      expect(hiddenCardsIn(state).map(h => h.card.instanceId).sort()).toEqual(secrets.map(s => s.card.instanceId).sort());
    }
  });
});
