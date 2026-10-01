// 0.51.0 — `seatPlayAvailable` (engine/turnIdle.js): does an AI seat have
// anything to do in its own main phase or declare-attackers step? The table
// skips the seat's model call when the answer is null, so every play the
// seat could make must read as busy. The three holes a probe found in
// `turnActionAvailable` (engine/stops.js) are pinned here on real cards: a
// cycling-only hand, an evoke-only spell, and a cast from exile or the
// graveyard with a plain permission. Every oracle string is real Scryfall
// text (real-cards.js, seats-prompts.fixture.js).

import { describe, it, expect } from 'vitest';
import { seatPlayAvailable } from '../turnIdle';
import { turnActionAvailable } from '../stops';
import { viewFor } from '../mirror';
import { realCard } from './real-cards';
import { twoSeatState, fourSeatState, card, island, bears, emptyPool } from '../../services/__tests__/seats-prompts.fixture';
import { idleWindowSkip } from '../../services/aiTurnSkip';
import modalLands from './fixtures/edhrec-modal-lands.json';
import bounceLands from './fixtures/edhrec-bounce-lands.json';

const mountain = (id, owner, tapped = false) =>
  card(id, owner, 'Mountain', 'Basic Land — Mountain', { rulesText: '({T}: Add {R}.)', tapped });
const real = (key, id, owner = 'ai', over = {}) => ({ ...realCard(key, { instanceId: id, owner }), tapped: false, ...over });
const sevenDrop = (id, owner) => card(id, owner, 'Seven Drop', 'Creature — Giant', { manaCost: '{7}', cmc: 7, power: '7', toughness: '7' });

/** The AI's second main phase, land drop spent, an empty stack, nothing in any other zone. */
const base = (over = {}) => twoSeatState({
  currentPhase: 'main2', activePlayer: 'ai', priorityPlayer: 'ai', stack: [],
  aiHand: [], aiBattlefield: [], aiGraveyard: [], aiExile: [], playerExile: [],
  aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  hasPlayedLandThisTurn: true, landsPlayedThisTurn: 1, aiManaPool: emptyPool(),
  ...over
});

describe('seatPlayAvailable — the idle answer', () => {
  it('a tapped-out seat with a seven-drop in hand has nothing to do', () => {
    const s = base({ aiHand: [sevenDrop('ai_h1', 'ai')], aiBattlefield: [island('ai_l1', 'ai', true), island('ai_l2', 'ai', true)] });
    expect(seatPlayAvailable(s, 'ai')).toBeNull();
  });
  it('a land in hand with a drop left is a play', () => {
    const s = base({ aiHand: [island('ai_h1', 'ai')], hasPlayedLandThisTurn: false, landsPlayedThisTurn: 0 });
    expect(seatPlayAvailable(s, 'ai')).toBe('a land to play');
  });
  it('an affordable spell is a play', () => {
    const s = base({ aiHand: [bears('ai_h1', 'ai')], aiBattlefield: [card('ai_f1', 'ai', 'Forest', 'Basic Land — Forest', { rulesText: '({T}: Add {G}.)' }), island('ai_l2', 'ai')] });
    expect(seatPlayAvailable(s, 'ai')).toBe('a spell you can cast');
  });
});

describe('seatPlayAvailable — the three holes in turnActionAvailable', () => {
  it('(ii) a cycling-only hand: Forgotten Cave with a Mountain up', () => {
    const s = base({ aiHand: [real('forgotten cave', 'ai_cave')], aiBattlefield: [mountain('ai_m1', 'ai')] });
    expect(turnActionAvailable(s, 'ai')).toBeNull();   // the hole the probe found
    expect(seatPlayAvailable(s, 'ai')).toBe('a card you can cycle or channel');
  });
  it('(ii) …and not with the Mountain tapped', () => {
    const s = base({ aiHand: [real('forgotten cave', 'ai_cave')], aiBattlefield: [mountain('ai_m1', 'ai', true)] });
    expect(seatPlayAvailable(s, 'ai')).toBeNull();
  });
  it('(iii) a spell affordable only for its evoke cost: Mulldrifter with three Islands', () => {
    const s = base({ aiHand: [real('mulldrifter', 'ai_md')], aiBattlefield: [island('ai_l1', 'ai'), island('ai_l2', 'ai'), island('ai_l3', 'ai')] });
    expect(turnActionAvailable(s, 'ai')).toBeNull();
    expect(seatPlayAvailable(s, 'ai')).toBe('a spell you can cast for an alternative cost');
  });
  it('(iii) …and not with two Islands', () => {
    const s = base({ aiHand: [real('mulldrifter', 'ai_md')], aiBattlefield: [island('ai_l1', 'ai'), island('ai_l2', 'ai')] });
    expect(seatPlayAvailable(s, 'ai')).toBeNull();
  });
  it('(i) flashback from the graveyard: Faithless Looting with three Mountains', () => {
    const s = base({ aiGraveyard: [real('faithless looting', 'ai_fl')], aiBattlefield: [mountain('ai_m1', 'ai'), mountain('ai_m2', 'ai'), mountain('ai_m3', 'ai')] });
    expect(turnActionAvailable(s, 'ai')).toBeNull();
    expect(seatPlayAvailable(s, 'ai')).toBe('a card you can cast from your graveyard');
  });
  it('(i) …priced at the flashback cost, not the printed {R}', () => {
    const s = base({ aiGraveyard: [real('faithless looting', 'ai_fl')], aiBattlefield: [mountain('ai_m1', 'ai'), mountain('ai_m2', 'ai')] });
    expect(seatPlayAvailable(s, 'ai')).toBeNull();
  });
  it('(i) a card in another seat\'s exile the seat may cast for free', () => {
    const s = base({ playerExile: [bears('player_x1', 'player', { castPermission: { by: 'ai', free: true } })] });
    expect(turnActionAvailable(s, 'ai')).toBeNull();
    expect(seatPlayAvailable(s, 'ai')).toBe('a card you can cast from exile');
  });
  it('(i) …but not one whose permission is another seat\'s', () => {
    const s = base({ playerExile: [bears('player_x1', 'player', { castPermission: { by: 'player', free: true } })] });
    expect(seatPlayAvailable(s, 'ai')).toBeNull();
  });
  it('the holes are filled only in the seat\'s own main phase with an empty stack', () => {
    const cycler = { aiHand: [real('forgotten cave', 'ai_cave')], aiBattlefield: [mountain('ai_m1', 'ai')] };
    expect(seatPlayAvailable(base({ ...cycler, activePlayer: 'player' }), 'ai')).toBeNull();
    expect(seatPlayAvailable(base({ ...cycler, currentPhase: 'end' }), 'ai')).toBeNull();
    expect(seatPlayAvailable(base({ ...cycler, stack: [{ instanceId: 's1', controller: 'player', card: bears('player_s1', 'player') }] }), 'ai')).toBeNull();
  });
});

describe('seatPlayAvailable — declare attackers', () => {
  const step = (aiBattlefield) => base({ currentPhase: 'declareAttackers', aiBattlefield, attackersDeclared: false });
  it('only summoning-sick creatures: nothing can attack', () => {
    expect(seatPlayAvailable(step([bears('ai_b1', 'ai', { summoningSickness: true })]), 'ai')).toBeNull();
  });
  it('an untapped creature that is not sick can', () => {
    expect(seatPlayAvailable(step([bears('ai_b1', 'ai')]), 'ai')).toBe('creatures that can attack');
  });
  it('a tapped one cannot', () => {
    expect(seatPlayAvailable(step([bears('ai_b1', 'ai', { tapped: true })]), 'ai')).toBeNull();
  });
});

describe('seatPlayAvailable — the same answers on a pod seat\'s view', () => {
  /** ai3's own main phase in a four-seat pod, seen from ai3's chair (in which it is `ai`). */
  const pod = (over) => viewFor(fourSeatState({
    activePlayer: 'ai3', priorityPlayer: 'ai3', currentPhase: 'main2', stack: [],
    hasPlayedLandThisTurn: true, landsPlayedThisTurn: 1, ...over
  }), 'ai3');
  it('idle', () => {
    expect(seatPlayAvailable(pod({ ai3Hand: [sevenDrop('ai3_h1', 'ai3')] }), 'ai')).toBeNull();
  });
  it('a cycling-only hand', () => {
    expect(seatPlayAvailable(pod({ ai3Hand: [real('forgotten cave', 'ai3_cave', 'ai3')], ai3Battlefield: [mountain('ai3_m1', 'ai3')] }), 'ai')).toBe('a card you can cycle or channel');
  });
  it('flashback from its graveyard', () => {
    expect(seatPlayAvailable(pod({ ai3Graveyard: [real('faithless looting', 'ai3_fl', 'ai3')], ai3Battlefield: [mountain('ai3_m1', 'ai3'), mountain('ai3_m2', 'ai3'), mountain('ai3_m3', 'ai3')] }), 'ai'))
      .toBe('a card you can cast from your graveyard');
  });
  it('a free cast from another seat\'s exile', () => {
    expect(seatPlayAvailable(pod({ ai2Exile: [bears('ai2_x1', 'ai2', { castPermission: { by: 'ai3', free: true } })] }), 'ai')).toBe('a card you can cast from exile');
  });
  it('the real ai seat is not asked about ai3\'s turn', () => {
    const real4 = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3', currentPhase: 'main2', stack: [], aiHand: [real('forgotten cave', 'ai_cave')], aiBattlefield: [mountain('ai_m1', 'ai')] });
    expect(seatPlayAvailable(real4, 'ai')).toBeNull();
  });
});

// 0.51.0 fix pass — the land back of a spell//land modal double-faced card.
// Its `typeLine` is the FRONT only ('Creature — Elf Druid'), and the land
// test read the type line: on an extra land drop the AI's idle skip answered
// a window with a land to play as idle (the practice shadow plays only a
// first land), and the same test fed the human's stops. Real Scryfall cards
// (edhrec-modal-lands, edhrec-bounce-lands fixtures).
describe('turnActionAvailable / seatPlayAvailable — a modal double-faced card\'s land face', () => {
  const fixtureCard = (cards, name, id, over = {}) => ({ ...JSON.parse(JSON.stringify(cards.find(c => c.name === name))), instanceId: id, owner: 'ai', tapped: false, counters: {}, ...over });
  const disciple = (id) => fixtureCard(modalLands.cards, 'Disciple of Freyalise // Garden of Freyalise', id);
  const forest = (id, tapped = false) => card(id, 'ai', 'Forest', 'Basic Land — Forest', { rulesText: '({T}: Add {G}.)', tapped });
  const extraDrop = (over = {}) => base({ currentPhase: 'main1', aiHand: [disciple('ai_h1')], aiBattlefield: [forest('ai_l1', true), forest('ai_l2')], extraLandDrops: { ai: 1 }, ...over });
  it('an extra land drop with only an MDFC land back in hand is a land to play, in both main phases', () => {
    for (const currentPhase of ['main1', 'main2']) {
      const s = extraDrop({ currentPhase });
      expect(turnActionAvailable(s, 'ai')).toBe('a land to play');
      expect(seatPlayAvailable(s, 'ai')).toBe('a land to play');
      expect(idleWindowSkip(s)).toBeNull();   // the skip used to answer {kind:'idle'} here
    }
  });
  it('…and not once the extra drop is spent too', () => {
    expect(turnActionAvailable(extraDrop({ landsPlayedThisTurn: 2 }), 'ai')).toBeNull();
  });
  it('an MDFC land back in the graveyard under Crucible of Worlds', () => {
    const s = base({ currentPhase: 'main1', hasPlayedLandThisTurn: false, landsPlayedThisTurn: 0,
      aiGraveyard: [fixtureCard(modalLands.cards, "Agadeem's Awakening // Agadeem, the Undercrypt", 'ai_g1')],
      aiBattlefield: [fixtureCard(bounceLands.cards, 'Crucible of Worlds', 'ai_cr')] });
    expect(turnActionAvailable(s, 'ai')).toBe('a land to play');
  });
  it('a plain spell front with no land back is still not a land', () => {
    const s = base({ currentPhase: 'main1', hasPlayedLandThisTurn: false, landsPlayedThisTurn: 0, aiHand: [sevenDrop('ai_h1', 'ai')] });
    expect(turnActionAvailable(s, 'ai')).toBeNull();
  });
});
