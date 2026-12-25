// The practice opponent uses these cards for what they are for: a blink saves
// its own creature or lets one enter again, a removal spell with X is cast for
// the X its target needs, a planeswalker's "any target" is named, a spell on
// the stack is copied or sent back, and an attack it cannot pay for stays home.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { generateDummyActions, generateDummyResponse } from '../dummyAi';
import { validateAiAction } from '../aiValidation';
import { refusedPlay } from '../playRefusal';
import { twoSeatState, card, island, swamp, serra } from './seats-prompts.fixture';

beforeEach(() => vi.stubGlobal('localStorage', { getItem: key => (key === 'ai_config' ? JSON.stringify({ provider: 'practice', apiKey: '' }) : null), setItem() {}, removeItem() {} }));
afterEach(() => vi.unstubAllGlobals());

const basic = (id, name, letter) => card(id, 'ai', name, `Basic Land — ${name}`, { rulesText: `{T}: Add {${letter}}.` });
const lands = () => [basic('l1', 'Mountain', 'R'), basic('l2', 'Mountain', 'R'), basic('l3', 'Mountain', 'R'), swamp('l4', 'ai'), swamp('l5', 'ai'), swamp('l6', 'ai'), basic('l7', 'Plains', 'W'), basic('l8', 'Plains', 'W'), island('l9', 'ai'), island('l10', 'ai')];
const table = (over = {}) => twoSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', turnNumber: 6, stack: [], hasPlayedLandThisTurn: true, landsPlayedThisTurn: 1,
  aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 }, aiHand: [], aiBattlefield: lands(), playerBattlefield: [], playerExile: [], aiExile: [], aiCommandZone: [], aiLibrary: ['x1', 'x2', 'x3', 'x4', 'x5'].map(id => island(id, 'ai')), ...over });
const theirs = over => table({ activePlayer: 'player', priorityPlayer: 'ai', ...over });
const spell = (id, name, typeLine, manaCost, cmc, rulesText, owner = 'ai') => card(id, owner, name, typeLine, { manaCost, cmc, rulesText });
const creature = (id, owner, name, manaCost, cmc, power, toughness, rulesText = '', more = {}) =>
  card(id, owner, name, 'Creature — Elemental', { manaCost, cmc, power: String(power), toughness: String(toughness), rulesText, summoningSickness: false, ...more });
const casts = plan => plan.actions.filter(a => a.type === 'CAST_SPELL');
const drifter = (more = {}) => creature('ai_drift', 'ai', 'Mulldrifter', '{4}{U}', 5, 2, 2, 'Flying\nWhen this creature enters, draw two cards.\nEvoke {2}{U} (You may cast this spell for its evoke cost. If you do, it\'s sacrificed when it enters.)', more);
const giant = (id = 'ai_giant', owner = 'ai', more = {}) => creature(id, owner, 'Hill Giant', '{3}{R}', 4, 3, 3, '', more);
const ephemerate = () => spell('ai_eph', 'Ephemerate', 'Instant', '{W}', 1, "Exile target creature you control, then return it to the battlefield under its owner's control.\nRebound (If you cast this spell from your hand, exile it as it resolves. At the beginning of your next upkeep, you may cast this card from exile without paying its mana cost.)");
const blur = () => spell('ai_blur', 'Blur', 'Instant', '{2}{U}', 3, "Exile target creature you control, then return that card to the battlefield under its owner's control.\nDraw a card.");
const aimed = (over, targetCardId) => ({ instanceId: 'stk', controller: 'player', targetCardId, ...over });
const murder = () => spell('p_murder', 'Murder', 'Instant', '{1}{B}{B}', 3, 'Destroy target creature.', 'player');

describe('a spell that blinks the seat\'s own creature', () => {
  it('saves the creature an opponent is about to destroy', () => {
    for (const blink of [ephemerate(), blur()]) {
      const state = theirs({ aiHand: [blink], aiBattlefield: [...lands(), giant(), drifter()], playerBattlefield: [serra('p_serra', 'player')], stack: [aimed({ card: murder() }, 'ai_giant')] });
      const plan = generateDummyResponse(state);
      expect(casts(plan), blink.name).toMatchObject([{ cardId: blink.instanceId, targetCardId: 'ai_giant' }]);
      expect(validateAiAction(state, casts(plan)[0]).ok).toBe(true);
    }
  });
  it('lets a creature whose entering draws enter again once combat is over', () => {
    const state = table({ currentPhase: 'main2', aiHand: [ephemerate()], aiBattlefield: [...lands(), giant(), drifter()], playerBattlefield: [serra('p_serra', 'player')] });
    expect(casts(generateDummyActions(state))).toMatchObject([{ cardId: 'ai_eph', targetCardId: 'ai_drift' }]);
  });
  it('is kept while there is nothing to save and nothing to enter again', () => {
    const field = [...lands(), giant()], foe = [serra('p_serra', 'player')];
    expect(casts(generateDummyActions(table({ aiHand: [ephemerate()], aiBattlefield: field, playerBattlefield: foe })))).toEqual([]);
    expect(casts(generateDummyActions(table({ currentPhase: 'main2', aiHand: [ephemerate()], aiBattlefield: field, playerBattlefield: foe })))).toEqual([]);
    expect(casts(generateDummyResponse(theirs({ aiHand: [ephemerate()], aiBattlefield: field, playerBattlefield: foe })))).toEqual([]);
  });
  // CR 111.7 — a token that leaves the battlefield doesn't come back.
  it('is not spent on a token, nor on another player\'s creature', () => {
    const token = giant('ai_tok', 'ai', { isToken: true });
    expect(casts(generateDummyResponse(theirs({ aiHand: [ephemerate()], aiBattlefield: [...lands(), token], stack: [aimed({ card: murder() }, 'ai_tok')] })))).toEqual([]);
    expect(casts(generateDummyResponse(theirs({ aiHand: [ephemerate()], playerBattlefield: [giant('p_giant', 'player')], stack: [aimed({ card: murder() }, 'p_giant')] })))).toEqual([]);
  });
});

describe('a removal spell whose target is held to X', () => {
  const disembowel = () => spell('ai_dis', 'Disembowel', 'Instant', '{X}{B}', 1, 'Destroy target creature with mana value X.');
  const attack = (over = {}) => theirs({ currentPhase: 'declareBlockers', blocksDeclared: true, aiHand: [disembowel()], playerBattlefield: [giant('p_giant', 'player', { attacking: true, tapped: true })], ...over });
  // CR 601.2b, 601.2c — X is chosen before the target, which must fit it.
  it('is cast for the mana value of the attacker', () => {
    const state = attack(), plan = generateDummyResponse(state);
    expect(casts(plan)).toMatchObject([{ cardId: 'ai_dis', targetCardId: 'p_giant', xValue: 4 }]);
    expect(validateAiAction(state, casts(plan)[0]).ok).toBe(true);
  });
  it('and is kept when the seat cannot pay that much', () => {
    expect(casts(generateDummyResponse(attack({ aiBattlefield: [swamp('l4', 'ai'), swamp('l5', 'ai'), swamp('l6', 'ai')] })))).toEqual([]);
  });
});

describe('a planeswalker\'s ability with a target of any kind', () => {
  const walker = (id, name, loyalty, rulesText) => card(id, 'ai', name, `Legendary Planeswalker — ${name.split(/[ ,]/)[0]}`, { manaCost: '{3}{B}{B}{B}', cmc: 6, loyalty: String(loyalty), counters: { loyalty }, rulesText });
  const sorin = () => walker('ai_sorin', 'Sorin Markov', 4, "+2: Sorin Markov deals 2 damage to any target and you gain 2 life.\n−3: Target opponent's life total becomes 10.\n−7: You control target player during that player's next turn.");
  const chandra = () => walker('ai_chandra', 'Chandra, Dressed to Kill', 3, '+1: Add {R}. Chandra deals 1 damage to up to one target player or planeswalker.\n+1: Exile the top card of your library. If it\'s red, you may cast it this turn.\n−7: Exile the top five cards of your library. You may cast red spells from among them this turn. You get an emblem with "Whenever you cast a red spell, this emblem deals X damage to any target, where X is the amount of mana spent to cast that spell."');
  const used = plan => plan.actions.filter(a => a.type === 'ACTIVATE_ABILITY');
  // CR 602.2b — the target of an activated ability is chosen as it is activated.
  it('is activated, and every activation it plans passes the check', () => {
    for (const pw of [sorin(), chandra()]) {
      const state = table({ currentPhase: 'main2', aiBattlefield: [...lands(), pw], playerBattlefield: [serra('p_serra', 'player')] });
      const plan = generateDummyActions(state);
      expect(used(plan).map(a => a.cardId), pw.name).toEqual([pw.instanceId]);
      expect(refusedPlay(state, plan.actions)).toBeNull();
    }
  });
  it('names an opponent or what an opponent controls, never the seat\'s own', () => {
    const state = table({ currentPhase: 'main2', aiBattlefield: [...lands(), sorin(), giant()], playerBattlefield: [] });
    const [first] = used(generateDummyActions(state));
    expect(first.targetCardId ?? 'player').toBe('player');
  });
});

describe('a spell aimed at a spell', () => {
  const reverberate = () => spell('ai_rev', 'Reverberate', 'Instant', '{R}{R}', 2, 'Copy target instant or sorcery spell. You may choose new targets for the copy.');
  const reprieve = () => spell('ai_rep', 'Reprieve', 'Instant', '{1}{W}', 2, "Return target spell to its owner's hand.\nDraw a card.");
  const big = () => ({ instanceId: 'stk', controller: 'player', card: creature('p_big', 'player', 'Shivan Dragon', '{4}{R}{R}', 6, 5, 5), targetCardId: null });
  const draws = controller => ({ instanceId: 'stk', controller, card: spell('s_div', 'Divination', 'Sorcery', '{2}{U}', 3, 'Draw two cards.', controller), targetCardId: null });
  it('copies one that does something for whoever casts it', () => {
    for (const who of ['player', 'ai'])
      expect(casts(generateDummyResponse(theirs({ aiHand: [reverberate()], stack: [draws(who)] })))).toMatchObject([{ cardId: 'ai_rev', targetCardId: 'stk' }]);
  });
  it('and not one that sweeps the board, or a creature spell', () => {
    const wrath = { instanceId: 'stk', controller: 'player', card: spell('p_w', 'Wrath of God', 'Sorcery', '{2}{W}{W}', 4, "Destroy all creatures. They can't be regenerated.", 'player'), targetCardId: null };
    for (const item of [wrath, big()]) expect(casts(generateDummyResponse(theirs({ aiHand: [reverberate()], stack: [item] })))).toEqual([]);
  });
  it('sends an opponent\'s large spell back to its owner\'s hand, and not a small one or its own', () => {
    expect(casts(generateDummyResponse(theirs({ aiHand: [reprieve()], stack: [big()] })))).toMatchObject([{ cardId: 'ai_rep', targetCardId: 'stk' }]);
    const elf = { ...big(), card: creature('p_elf', 'player', 'Llanowar Elves', '{G}', 1, 1, 1) };
    for (const item of [elf, { ...big(), controller: 'ai' }]) expect(casts(generateDummyResponse(theirs({ aiHand: [reprieve()], stack: [item] })))).toEqual([]);
  });
});

describe('an attack tax', () => {
  const propaganda = () => card('p_prop', 'player', 'Propaganda', 'Enchantment', { manaCost: '{2}{U}', cmc: 3, rulesText: "Creatures can't attack you unless their controller pays {2} for each creature they control that's attacking you." });
  const attacks = (over) => generateDummyActions(table({ currentPhase: 'declareAttackers', aiBattlefield: [giant('g1'), giant('g2'), giant('g3'), ...over], playerBattlefield: [propaganda()] })).actions.filter(a => a.type === 'DECLARE_ATTACK').length;
  // CR 508.1h, 508.1j — the cost is paid as attackers are declared.
  it('sends as many attackers as the seat can pay for', () => {
    expect(attacks([])).toBe(0);
    expect(attacks([swamp('l4', 'ai')])).toBe(0);
    expect(attacks([swamp('l4', 'ai'), swamp('l5', 'ai'), swamp('l6', 'ai')])).toBe(1);
    expect(attacks(lands())).toBe(3);
  });
});

describe('a spell that exiles a card from a graveyard', () => {
  const shadowfeed = () => spell('ai_sha', 'Shadowfeed', 'Instant', '{B}', 1, 'Exile target card from a graveyard. You gain 3 life.');
  it('takes an opponent\'s dearest card in the seat\'s own turn', () => {
    const state = table({ aiHand: [shadowfeed()], playerGraveyard: [giant('q1', 'player'), creature('q2', 'player', 'Shivan Dragon', '{4}{R}{R}', 6, 5, 5)], aiGraveyard: [serra('q3', 'ai')] });
    expect(casts(generateDummyActions(state))).toMatchObject([{ cardId: 'ai_sha', targetCardId: 'q2' }]);
  });
  it('and is kept with only its own graveyard to take from, and never aimed at an attacker', () => {
    expect(casts(generateDummyActions(table({ aiHand: [shadowfeed()], playerGraveyard: [], aiGraveyard: [serra('q3', 'ai')] })))).toEqual([]);
    expect(casts(generateDummyResponse(theirs({ currentPhase: 'declareBlockers', blocksDeclared: true, aiHand: [shadowfeed()], playerGraveyard: [], aiGraveyard: [], playerBattlefield: [giant('p_giant', 'player', { attacking: true, tapped: true })] })))).toEqual([]);
  });
});
