// The four-seat series, step 1C — target lists, pick zones, pick labels, hand
// visibility, the response walk and the mode veto read every seat of the
// table, and give the two-seat answer byte for byte at two seats.
//
// `legalTargets` takes `fields: { [seat]: card[] }`; the `playerField`/
// `aiField` form is an adapter that builds the same two piles, so every
// existing caller's answer is unchanged. `pickZonesFor(state)` is the N-seat
// `PICK_ZONES`; `zoneAllowsAction` accepts any seat's pile when given a state;
// `defaultPickLabel` names a third seat's pile by its label and keeps "the
// opponent's" at two seats. `isHandRevealed(state, viewer, owner)` is the
// N-seat form of the two visibility predicates. `canRespond` for a third seat
// reads that seat's zones and every seat's battlefield for its targets. The
// mode veto's "them" is every live opponent summed — the one opponent at N=2.

import { describe, it, expect } from 'vitest';
import { legalTargets } from '../targeting';
import { PICK_ZONES, pickZonesFor, zoneAllowsAction, defaultPickLabel } from '../cardPick';
import { isHandRevealed, isAiHandRevealed, isPlayerHandRevealed } from '../visibility';
import { canRespond, respondableOptions } from '../priority';
import { modeVeto } from '../../services/modeChoice';

const SEATS = ['player', 'ai', 'ai2', 'ai3'];
const pool = () => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 });

const perSeat = (seat, over = {}) => ({
  [`${seat}Hand`]: [], [`${seat}Battlefield`]: [], [`${seat}Graveyard`]: [], [`${seat}Exile`]: [],
  [`${seat}Library`]: [], [`${seat}Life`]: 40, [`${seat}ManaPool`]: pool(),
  [`${seat}CommandZone`]: { commander: null, taxCount: 0, inZone: false },
  ...over
});

const fourSeatState = (over = {}) => ({
  turnOrder: SEATS,
  seats: {
    player: { kind: 'human', personaId: null }, ai: { kind: 'ai', personaId: 'jace' },
    ai2: { kind: 'ai', personaId: 'liliana' }, ai3: { kind: 'ai', personaId: 'chandra' }
  },
  activePlayer: 'player', priorityPlayer: 'player', passedInSuccession: 0, turnNumber: 3,
  currentPhase: 'main1', stack: [], logHistory: [],
  ...perSeat('player'), ...perSeat('ai'), ...perSeat('ai2'), ...perSeat('ai3'),
  ...over
});

const twoSeatState = (over = {}) => ({
  activePlayer: 'player', priorityPlayer: 'player', passedInSuccession: 0, turnNumber: 3,
  currentPhase: 'main1', stack: [], logHistory: [],
  ...perSeat('player'), ...perSeat('ai'),
  ...over
});

const creature = (seat, id, over = {}) => ({
  instanceId: `${seat}_${id}`, owner: seat, name: `Bear ${id}`, typeLine: 'Creature — Bear',
  manaCost: '{1}{G}', cmc: 2, power: '2', toughness: '2', rulesText: '', tapped: false,
  counters: 0, summoningSickness: false, ...over
});
// Real Scryfall keywords: hexproof from the structured array, shroud from the text.
const bogle = (seat, id) => creature(seat, id, { name: 'Slippery Bogle', rulesText: 'Hexproof', keywords: ['Hexproof'] });
const shroudy = (seat, id) => creature(seat, id, { name: 'Blastoderm', rulesText: 'Shroud\nFading 3', power: '5', toughness: '5' });
const land = (seat, id, name = 'Plains') => ({
  instanceId: `${seat}_${id}`, owner: seat, name, typeLine: `Basic Land — ${name}`, rulesText: '', tapped: false
});
// Real Scryfall text.
const swords = (seat) => ({
  instanceId: `${seat}_swords`, owner: seat, name: 'Swords to Plowshares', typeLine: 'Instant', manaCost: '{W}', cmc: 1,
  rulesText: 'Exile target creature. Its controller gains life equal to its power.'
});
const creatureSpec = { legal: (c) => /creature/i.test(c?.typeLine || '') };

describe('1C — legalTargets over every seat', () => {
  const fields = () => ({
    player: [creature('player', 'b')],
    ai: [creature('ai', 'b')],
    ai2: [creature('ai2', 'b')],
    ai3: [creature('ai3', 'b'), bogle('ai3', 'h'), shroudy('ai3', 's')]
  });

  it('finds a creature on ai3 and honours ai3\'s hexproof against ai2 but not against ai3 itself', () => {
    const forAi2 = legalTargets({ spec: creatureSpec, source: swords('ai2'), sourceController: 'ai2', fields: fields() });
    expect([...forAi2.legalIds]).toEqual(['player_b', 'ai_b', 'ai2_b', 'ai3_b']);
    expect(forAi2.legalIds.has('ai3_h')).toBe(false);   // hexproof: an opponent's spell
    expect(forAi2.legalIds.has('ai3_s')).toBe(false);   // shroud: anyone's
    expect(forAi2.wardBy.get('ai3_b')).toBe(0);

    const forAi3 = legalTargets({ spec: creatureSpec, source: swords('ai3'), sourceController: 'ai3', fields: fields() });
    expect(forAi3.legalIds.has('ai3_h')).toBe(true);    // its own hexproof creature
    expect(forAi3.legalIds.has('ai3_s')).toBe(false);
  });

  it('a controller-only spec narrows to the source controller\'s seat, whichever seat that is', () => {
    const own = legalTargets({ spec: { ...creatureSpec, side: 'own' }, source: swords('ai3'), sourceController: 'ai3', fields: fields() });
    expect([...own.legalIds]).toEqual(['ai3_b', 'ai3_h']);
  });

  it('the playerField/aiField adapter returns the old answer, player first', () => {
    const playerField = [creature('player', 'b')];
    const aiField = [creature('ai', 'b'), bogle('ai', 'h')];
    const legacy = legalTargets({ spec: creatureSpec, source: swords('player'), sourceController: 'player', playerField, aiField });
    const seated = legalTargets({ spec: creatureSpec, source: swords('player'), sourceController: 'player', fields: { player: playerField, ai: aiField } });
    // The pre-step answer: both bears, never the opposing hexproof creature.
    expect([...legacy.legalIds]).toEqual(['player_b', 'ai_b']);
    expect([...legacy.wardBy]).toEqual([['player_b', 0], ['ai_b', 0]]);
    expect([...seated.legalIds]).toEqual([...legacy.legalIds]);
    expect([...seated.wardBy]).toEqual([...legacy.wardBy]);
    // An adapter call with one pile missing still works, as it always has.
    expect([...legalTargets({ spec: creatureSpec, source: null, sourceController: 'ai', aiField }).legalIds]).toEqual(['ai_b', 'ai_h']);
  });
});

describe('1C — pick zones and labels per seat', () => {
  it('PICK_ZONES is the two-seat constant; pickZonesFor(state) enumerates every seat', () => {
    expect(PICK_ZONES).toEqual([
      'playerBattlefield', 'playerGraveyard', 'playerHand', 'playerExile',
      'aiBattlefield', 'aiGraveyard', 'aiHand', 'aiExile'
    ]);
    expect(pickZonesFor(twoSeatState())).toEqual(PICK_ZONES);
    expect(pickZonesFor({})).toEqual(PICK_ZONES);
    const four = pickZonesFor(fourSeatState());
    expect(four).toHaveLength(16);
    expect(four).toContain('ai3Battlefield');
    expect(four).toContain('ai2Exile');
    expect(four.slice(0, 8)).toEqual(PICK_ZONES);
  });

  it('zoneAllowsAction keeps its legacy answers and accepts any seated pile when given a state', () => {
    // The y4 pins, unchanged.
    expect(zoneAllowsAction('playerBattlefield', 'destroy')).toBe(true);
    expect(zoneAllowsAction('playerGraveyard', 'destroy')).toBe(false);
    expect(zoneAllowsAction('aiGraveyard', 'returnToBattlefield')).toBe(true);
    expect(zoneAllowsAction('playerLibrary', 'toHand')).toBe(false);
    // A third seat's pile: refused without a state, accepted with one.
    expect(zoneAllowsAction('ai3Graveyard', 'returnToBattlefield')).toBe(false);
    expect(zoneAllowsAction('ai3Graveyard', 'returnToBattlefield', fourSeatState())).toBe(true);
    expect(zoneAllowsAction('ai3Graveyard', 'destroy', fourSeatState())).toBe(false);
    expect(zoneAllowsAction('ai3Library', 'toHand', fourSeatState())).toBe(false);
    expect(zoneAllowsAction('ai4Graveyard', 'exileCards', fourSeatState())).toBe(false);
    expect(zoneAllowsAction('ai2Graveyard', 'exileCards', twoSeatState())).toBe(false);
    expect(zoneAllowsAction('aiGraveyard', 'exileCards', fourSeatState())).toBe(true);
  });

  it('defaultPickLabel says "your" for the viewer\'s pile, "the opponent\'s" at two seats, and the seat label in a pod', () => {
    // Pinned: the two-seat wording, with and without a state.
    expect(defaultPickLabel('aiGraveyard', 'exileCards', 1)).toBe("choose 1 card in the opponent's graveyard to be exiled");
    expect(defaultPickLabel('playerHand', 'toHand', 2)).toBe('choose 2 cards in your hand to be returned to hand');
    expect(defaultPickLabel('aiGraveyard', 'reanimate', 1)).toBe("choose 1 card in the opponent's graveyard to be chosen");
    expect(defaultPickLabel('aiGraveyard', 'exileCards', 1, { state: twoSeatState(), viewer: 'player' }))
      .toBe("choose 1 card in the opponent's graveyard to be exiled");
    expect(defaultPickLabel('playerGraveyard', 'exileCards', 1, { state: twoSeatState(), viewer: 'ai' }))
      .toBe("choose 1 card in the opponent's graveyard to be exiled");
    // A pod names the pile by its seat's log label.
    const state = fourSeatState();
    expect(defaultPickLabel('ai2Graveyard', 'exileCards', 1, { state, viewer: 'player' }))
      .toBe("choose 1 card in AI2's graveyard to be exiled");
    expect(defaultPickLabel('ai3Battlefield', 'destroy', 2, { state, viewer: 'player' }))
      .toBe("choose 2 cards in AI3's battlefield to be destroyed");
    expect(defaultPickLabel('playerGraveyard', 'exileCards', 1, { state, viewer: 'player' }))
      .toBe('choose 1 card in your graveyard to be exiled');
    expect(defaultPickLabel('ai2Graveyard', 'exileCards', 1, { state, viewer: 'ai2' }))
      .toBe('choose 1 card in your graveyard to be exiled');
    expect(defaultPickLabel('playerHand', 'exileCards', 1, { state, viewer: 'ai2' }))
      .toBe("choose 1 card in PLAYER's hand to be exiled");
  });
});

describe('1C — hand visibility per seat', () => {
  const telepathy = (seat) => ({ instanceId: `${seat}_tel`, owner: seat, name: 'Telepathy', typeLine: 'Enchantment', rulesText: 'Opponents play with their hands revealed.' });
  const selfReveal = (seat) => ({ instanceId: `${seat}_sr`, owner: seat, name: 'Perm', typeLine: 'Enchantment', rulesText: 'You play with your hand revealed.' });
  const card = (seat, id, over = {}) => ({ instanceId: `${seat}_${id}`, owner: seat, name: 'Card', ...over });

  it('Telepathy on ai3 reveals every OTHER hand to everyone, never ai3\'s own', () => {
    const state = fourSeatState({
      ai3Battlefield: [telepathy('ai3')],
      playerHand: [card('player', 'h')], aiHand: [card('ai', 'h')], ai2Hand: [card('ai2', 'h')], ai3Hand: [card('ai3', 'h')]
    });
    expect(isHandRevealed(state, 'ai', 'player')).toBe(true);
    expect(isHandRevealed(state, 'player', 'ai2')).toBe(true);
    expect(isHandRevealed(state, 'ai3', 'ai2')).toBe(true);
    expect(isHandRevealed(state, 'player', 'ai3')).toBe(false);
    expect(isHandRevealed(state, 'ai', 'ai3')).toBe(false);
    expect(isHandRevealed(state, 'ai3', 'ai3')).toBe(true);   // your own hand, always
  });

  it('a revealed card in ai2\'s hand, or ai2\'s own self-reveal, reveals ai2\'s hand only', () => {
    const flagged = fourSeatState({ ai2Hand: [card('ai2', 'h', { revealed: true })], aiHand: [card('ai', 'h')] });
    expect(isHandRevealed(flagged, 'player', 'ai2')).toBe(true);
    expect(isHandRevealed(flagged, 'player', 'ai')).toBe(false);
    const own = fourSeatState({ ai2Battlefield: [selfReveal('ai2')], ai2Hand: [card('ai2', 'h')], aiHand: [card('ai', 'h')] });
    expect(isHandRevealed(own, 'ai', 'ai2')).toBe(true);
    expect(isHandRevealed(own, 'ai2', 'ai')).toBe(false);
    expect(isHandRevealed(fourSeatState(), 'player', 'ai3')).toBe(false);
    expect(isHandRevealed(null, 'player', 'ai')).toBe(false);
  });

  it('the two-seat predicates keep their signatures and answers', () => {
    const tel = telepathy('player');
    expect(isAiHandRevealed({ playerBattlefield: [tel], aiHand: [card('ai', 'h')] })).toBe(true);
    expect(isAiHandRevealed({ playerBattlefield: [], aiHand: [card('ai', 'h')] })).toBe(false);
    expect(isPlayerHandRevealed({ aiBattlefield: [telepathy('ai')] })).toBe(true);
    expect(isPlayerHandRevealed({ playerBattlefield: [selfReveal('player')] })).toBe(true);
    expect(isPlayerHandRevealed({ playerBattlefield: [], aiBattlefield: [] })).toBe(false);
    // …and the N-seat form agrees on the two-seat board — except for one
    // legacy quirk it does not copy: HAND_REVEAL_SELF also matches Telepathy's
    // text, so `isPlayerHandRevealed` reads the player's OWN Telepathy as
    // revealing the player's hand. The card reveals opponents' hands only;
    // the N-seat form reads it that way, the two-seat predicate keeps its
    // answer for its callers.
    const state = twoSeatState({ playerBattlefield: [tel], aiHand: [card('ai', 'h')] });
    expect(isHandRevealed(state, 'player', 'ai')).toBe(isAiHandRevealed(state));
    expect(isHandRevealed(state, 'player', 'ai')).toBe(true);
    expect(isPlayerHandRevealed(state)).toBe(true);
    expect(isHandRevealed(state, 'ai', 'player')).toBe(false);
    const aiTel = twoSeatState({ aiBattlefield: [telepathy('ai')], playerHand: [card('player', 'h')] });
    expect(isHandRevealed(aiTel, 'ai', 'player')).toBe(isPlayerHandRevealed(aiTel));
    expect(isHandRevealed(aiTel, 'ai', 'player')).toBe(true);
  });
});

describe('1C — canRespond for a third seat', () => {
  it('reads ai2\'s own hand and mana, and every seat\'s battlefield for its targets', () => {
    const base = { ai2Hand: [swords('ai2')], ai2Battlefield: [land('ai2', 'l1')] };
    // A creature only on ai3's field is a legal target for ai2's Swords.
    expect(canRespond(fourSeatState({ ...base, ai3Battlefield: [creature('ai3', 'b')] }), 'ai2')).toBe(true);
    expect(respondableOptions(fourSeatState({ ...base, ai3Battlefield: [creature('ai3', 'b')] }), 'ai2').spells.map(s => s.card.name))
      .toEqual(['Swords to Plowshares']);
    // ai3's only creature has hexproof: nothing for ai2 to exile.
    expect(canRespond(fourSeatState({ ...base, ai3Battlefield: [bogle('ai3', 'h')] }), 'ai2')).toBe(false);
    // No creature anywhere: no response. And the Swords is ai2's, not ai3's.
    expect(canRespond(fourSeatState(base), 'ai2')).toBe(false);
    expect(canRespond(fourSeatState({ ...base, playerBattlefield: [creature('player', 'b')] }), 'ai3')).toBe(false);
    // Without the land ai2 cannot pay.
    expect(canRespond(fourSeatState({ ai2Hand: [swords('ai2')], ai3Battlefield: [creature('ai3', 'b')] }), 'ai2')).toBe(false);
  });

  it('two-seat regression: the AI\'s response walk answers as before', () => {
    const withTarget = twoSeatState({ aiHand: [swords('ai')], aiBattlefield: [land('ai', 'l1')], playerBattlefield: [creature('player', 'b')] });
    expect(canRespond(withTarget, 'ai')).toBe(true);
    expect(respondableOptions(withTarget, 'ai')).toEqual({ spells: [{ card: swords('ai'), free: false }], abilities: [] });
    const noTarget = twoSeatState({ aiHand: [swords('ai')], aiBattlefield: [land('ai', 'l1')] });
    expect(canRespond(noTarget, 'ai')).toBe(false);
    expect(canRespond(withTarget, 'player')).toBe(false);
  });
});

describe('1C — the mode veto counts every live opponent', () => {
  // A symmetric wipe over the two default boards (the shape today's DESTROY_ALL
  // applies): player holds a 2/2, ai a 4/4.
  const wipe = [{ type: 'DESTROY_ALL', filter: { types: ['creature'], side: 'both' } }];
  const boards = { playerBattlefield: [creature('player', 'b')], aiBattlefield: [creature('ai', 'big', { power: '4', toughness: '4' })] };

  it('at four seats "them" is every live opponent summed; the caster\'s own board is "me"', () => {
    // ai2 loses nothing and the table loses 3 + 5: not self-harm.
    expect(modeVeto(fourSeatState(boards), wipe, 'ai2')).toEqual({ blank: false, selfHarm: false, reason: null });
    // ai loses 5 against the table's 3 (player) + 0 + 0: refused, as at two seats.
    expect(modeVeto(fourSeatState(boards), wipe, 'ai')).toEqual({ blank: false, selfHarm: true, reason: 'costs me 5 against their 3' });
    // A wipe of empty boards is a blank whoever casts it.
    expect(modeVeto(fourSeatState(), wipe, 'ai3').blank).toBe(true);
  });

  it('two-seat regression: the 0.7.14 answers', () => {
    expect(modeVeto(twoSeatState(boards), wipe, 'ai')).toEqual({ blank: false, selfHarm: true, reason: 'costs me 5 against their 3' });
    expect(modeVeto(twoSeatState(boards), wipe, 'player')).toEqual({ blank: false, selfHarm: false, reason: null });
    expect(modeVeto(twoSeatState(), wipe, 'ai')).toEqual({ blank: true, selfHarm: false, reason: 'changes nothing on this board' });
    expect(modeVeto(twoSeatState(boards), [], 'ai')).toEqual({ blank: true, selfHarm: false, reason: 'emits nothing' });
  });
});
