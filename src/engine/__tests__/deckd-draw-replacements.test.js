// Deck D — the draw replacements: Phial of Galadriel's "draw two instead" on
// an empty hand, Out of the Tombs' "return a creature card instead, or lose"
// on an empty library, and Laboratory Maniac's "win instead" with them. Read
// per draw event by the one draw loop; the empty-library shapes park a
// resolution choice that an AI seat answers at once and a human through the
// modal, then draw what the loop still owed.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { applyMutations } from '../mutations';
import { answerResolutionChoice } from '../resolutionChoices';
import { advancePhaseWithDraws } from '../drawResolution';
import { drawReplacementOf, drawReplacementsOf, hasDrawReplacement, activeDrawReplacements } from '../drawReplacements';
import { hasReplacementEffect } from '../replacements';
import { fourSeatState, twoSeatState, human, phial, labMan, outOfTheTombs, creatureCard, basic, handCard, perm, PHIAL_TEXT, OUT_OF_THE_TOMBS_TEXT, LAB_MAN_TEXT } from './deckd.fixture';

const draw = (state, seat, n) => applyMutations(state, [{ type: 'DRAW_CARDS', controller: seat, amount: n }], seat, {});
const names = (cards) => cards.map(c => c.name);
const lib = (owner, n) => Array.from({ length: n }, (_, i) => basic(owner, `lib${i}`, 'Swamp', 'B'));

describe('the readers', () => {
  it('read the three printed shapes and claim them for the coverage report', () => {
    expect(drawReplacementOf(PHIAL_TEXT.split('\n')[0])).toEqual({ kind: 'emptyHandDrawTwo' });
    expect(drawReplacementOf(OUT_OF_THE_TOMBS_TEXT.split('\n')[1])).toEqual({ kind: 'emptyLibraryReturn' });
    expect(drawReplacementOf(LAB_MAN_TEXT)).toEqual({ kind: 'emptyLibraryWin' });
    // EDHREC cluster 232 — the plain doubler is read now (Thought Reflection; Vnwxt at max speed).
    expect(drawReplacementOf('If you would draw a card, draw two cards instead.')).toEqual({ kind: 'drawTwo' });
    expect(drawReplacementsOf(phial('ai2')).map(r => r.kind)).toEqual(['emptyHandDrawTwo']);
    expect(hasDrawReplacement(outOfTheTombs('ai2'))).toBe(true);
    expect(hasReplacementEffect(labMan('ai2'))).toBe(true);
    expect(hasReplacementEffect({ rulesText: OUT_OF_THE_TOMBS_TEXT.split('\n')[1] })).toBe(true);
    expect(hasReplacementEffect({ rulesText: PHIAL_TEXT.split('\n')[0] })).toBe(true);
  });

  it('a phased-out source is not active', () => {
    const s = fourSeatState({ ai2Battlefield: [phial('ai2', { phasedOut: true }), labMan('ai2')] });
    expect(activeDrawReplacements(s, 'ai2').map(r => r.kind)).toEqual(['emptyLibraryWin']);
    expect(activeDrawReplacements(s, 'ai')).toEqual([]);
  });
});

describe('Phial of Galadriel: an empty hand draws two', () => {
  it('one draw with no cards in hand is two; with a card in hand it is one', () => {
    const empty = fourSeatState({ ai2Battlefield: [phial('ai2')], ai2Library: lib('ai2', 5) });
    const after = draw(empty, 'ai2', 1);
    expect(after.ai2Hand).toHaveLength(2);
    expect(after.ai2Library).toHaveLength(3);
    expect(after.logHistory.join('\n')).toMatch(/\[Replacement\] "Phial of Galadriel": AI2 has no cards in hand — draws two cards instead of one\./);
    const holding = fourSeatState({ ai2Battlefield: [phial('ai2')], ai2Hand: [handCard('ai2', 'h1')], ai2Library: lib('ai2', 5) });
    expect(draw(holding, 'ai2', 1).ai2Hand).toHaveLength(2);
  });

  it('"draw three cards" with an empty hand is four, the replacement applying once (CR 614.5)', () => {
    const s = fourSeatState({ ai2Battlefield: [phial('ai2')], ai2Library: lib('ai2', 6) });
    const after = draw(s, 'ai2', 3);
    expect(after.ai2Hand).toHaveLength(4);
    expect(after.ai2Library).toHaveLength(2);
    expect(after.logHistory.filter(l => /draws two cards instead/.test(l))).toHaveLength(1);
  });

  it("an opponent's Phial does nothing for this seat; without a Phial one is one", () => {
    const s = fourSeatState({ aiBattlefield: [phial('ai')], ai2Library: lib('ai2', 5) });
    expect(draw(s, 'ai2', 1).ai2Hand).toHaveLength(1);
  });
});

describe('Out of the Tombs: an empty library returns a creature card instead', () => {
  const graveyard = (owner) => [creatureCard(owner, 'g1', 'Small Beast', 3), basic(owner, 'g2', 'Swamp', 'B'), creatureCard(owner, 'g3', 'Big Beast', 6)];

  it('an AI seat returns the highest-mana-value creature card; nothing is decked out', () => {
    const s = fourSeatState({ ai2Battlefield: [outOfTheTombs('ai2')], ai2Graveyard: graveyard('ai2'), ai2Library: [] });
    const after = draw(s, 'ai2', 1);
    expect(names(after.ai2Battlefield)).toEqual(['Out of the Tombs', 'Big Beast']);
    expect(names(after.ai2Graveyard)).toEqual(['Small Beast', 'Swamp']);
    expect(after.ai2DeckedOut).toBeFalsy();
    expect(after.pendingResolutionChoice).toBeFalsy();
    expect(after.seats.ai2.eliminated).toBeFalsy();
    expect(after.logHistory.join('\n')).toMatch(/\[Replacement\] "Out of the Tombs": AI2 returns "Big Beast" from their graveyard to the battlefield instead of drawing\./);
  });

  it('"draw two cards" with an empty library is two returns, best first', () => {
    const s = fourSeatState({ ai2Battlefield: [outOfTheTombs('ai2')], ai2Graveyard: graveyard('ai2'), ai2Library: [] });
    const after = draw(s, 'ai2', 2);
    expect(names(after.ai2Battlefield)).toEqual(['Out of the Tombs', 'Big Beast', 'Small Beast']);
    expect(names(after.ai2Graveyard)).toEqual(['Swamp']);
  });

  it('a library with one card left draws it, then replaces the second draw', () => {
    const s = fourSeatState({ ai2Battlefield: [outOfTheTombs('ai2')], ai2Graveyard: graveyard('ai2'), ai2Library: lib('ai2', 1) });
    const after = draw(s, 'ai2', 2);
    expect(after.ai2Hand).toHaveLength(1);
    expect(names(after.ai2Battlefield)).toEqual(['Out of the Tombs', 'Big Beast']);
  });

  it("with no creature card in the graveyard the seat loses the game (and at two seats the game ends)", () => {
    const s = fourSeatState({ ai2Battlefield: [outOfTheTombs('ai2')], ai2Graveyard: [basic('ai2', 'g2', 'Swamp', 'B')], ai2Library: [] });
    const after = draw(s, 'ai2', 1);
    expect(after.seats.ai2.eliminated).toBeTruthy();
    expect(after.gameOver).toBeFalsy();
    expect(after.logHistory.join('\n')).toMatch(/Out of the Tombs/);
    const two = twoSeatState({ aiBattlefield: [outOfTheTombs('ai')], aiLibrary: [] });
    expect(draw(two, 'ai', 1).gameOver).toBeTruthy();
  });

  it('a human seat is asked which creature card to return; the answer returns it and the rest of the draw continues', () => {
    const s = human(fourSeatState({ playerBattlefield: [outOfTheTombs('player')], playerGraveyard: graveyard('player'), playerLibrary: [] }), 'player');
    const parked = draw(s, 'player', 2);
    const req = parked.pendingResolutionChoice;
    expect(req).toMatchObject({ kind: 'cards', resumeKey: 'emptyLibraryDraw', controller: 'player', min: 1, max: 1 });
    expect(names(req.cards)).toEqual(['Small Beast', 'Big Beast']);
    expect(req.payload.remainingDraws).toBe(1);
    expect(parked.playerDeckedOut).toBeFalsy();
    const answered = answerResolutionChoice(parked, ['player_g1'], {});
    expect(names(answered.playerBattlefield)).toEqual(['Out of the Tombs', 'Small Beast']);
    // The second owed draw parks again, on the one creature card left.
    expect(answered.pendingResolutionChoice).toMatchObject({ kind: 'cards', resumeKey: 'emptyLibraryDraw' });
    expect(names(answered.pendingResolutionChoice.cards)).toEqual(['Big Beast']);
    const done = answerResolutionChoice(answered, ['player_g3'], {});
    expect(names(done.playerBattlefield)).toEqual(['Out of the Tombs', 'Small Beast', 'Big Beast']);
    expect(done.pendingResolutionChoice).toBeFalsy();
  });

  it('a human with no creature card gets the one-option prompt that names the loss', () => {
    const s = human(fourSeatState({ playerBattlefield: [outOfTheTombs('player')], playerLibrary: [] }), 'player');
    const parked = draw(s, 'player', 1);
    expect(parked.pendingResolutionChoice).toMatchObject({ kind: 'options', resumeKey: 'emptyLibraryDraw' });
    expect(parked.pendingResolutionChoice.labels[0]).toMatch(/No creature card to return/);
    const after = answerResolutionChoice(parked, 0, {});
    expect(after.seats.player.eliminated).toBeTruthy();
  });

  it("the turn's draw step: an AI seat's replacement is answered before anyone receives priority", () => {
    const s = fourSeatState({ ai2Battlefield: [outOfTheTombs('ai2')], ai2Graveyard: graveyard('ai2'), ai2Library: [], currentPhase: 'upkeep', activePlayer: 'ai2', priorityPlayer: 'ai2' });
    const after = advancePhaseWithDraws(s, {});
    expect(after.currentPhase).toBe('draw');
    expect(names(after.ai2Battlefield)).toEqual(['Out of the Tombs', 'Big Beast']);
    expect(after.pendingResolutionChoice).toBeFalsy();
  });
});

describe('Laboratory Maniac: an empty library wins instead', () => {
  it('an AI seat wins the game for the table', () => {
    const s = fourSeatState({ ai2Battlefield: [labMan('ai2')], ai2Library: [] });
    const after = draw(s, 'ai2', 1);
    expect(after.gameOver).toBeTruthy();
    expect(after.ai2DeckedOut).toBeFalsy();
    expect(after.logHistory.join('\n')).toMatch(/Laboratory Maniac/);
  });

  it('a human is offered the win and takes it', () => {
    const s = human(fourSeatState({ playerBattlefield: [labMan('player')], playerLibrary: [] }), 'player');
    const parked = draw(s, 'player', 1);
    expect(parked.pendingResolutionChoice).toMatchObject({ kind: 'options', resumeKey: 'emptyLibraryDraw' });
    expect(parked.pendingResolutionChoice.labels).toEqual(['Win the game with Laboratory Maniac']);
    expect(answerResolutionChoice(parked, 0, {}).gameOver).toBeTruthy();
  });

  it('with both Laboratory Maniac and Out of the Tombs, the win is taken', () => {
    const s = fourSeatState({ ai2Battlefield: [labMan('ai2'), outOfTheTombs('ai2')], ai2Graveyard: [creatureCard('ai2', 'g1', 'Beast', 3)], ai2Library: [] });
    expect(draw(s, 'ai2', 1).gameOver).toBeTruthy();
  });

  it('a library with cards in it is drawn as ever', () => {
    const s = fourSeatState({ ai2Battlefield: [labMan('ai2')], ai2Library: lib('ai2', 2) });
    const after = draw(s, 'ai2', 1);
    expect(after.gameOver).toBeFalsy();
    expect(after.ai2Hand).toHaveLength(1);
    expect(perm).toBeTypeOf('function');
  });
});

describe("Alhammarret's Archive: every draw but the draw step's first is two", () => {
  const ARCHIVE_TEXT = "If you would draw a card except the first one you draw in each of your draw steps, draw two cards instead.\nIf you would gain life, you gain twice that much life instead.";
  const archive = (owner) => perm(owner, 'archive', "Alhammarret's Archive", 'Legendary Artifact', { rulesText: ARCHIVE_TEXT, manaCost: '{5}', cmc: 5 });

  it('"draw two cards" in a main phase is four, each original doubled once and the added cards never', () => {
    const s = fourSeatState({ ai2Battlefield: [archive('ai2')], ai2Hand: [handCard('ai2', 'h1')], ai2Library: lib('ai2', 8) });
    const after = draw(s, 'ai2', 2);
    expect(after.ai2Hand).toHaveLength(5);
    expect(after.logHistory.filter(l => /draws two cards instead of one/.test(l))).toHaveLength(2);
  });

  it("the draw step's first draw is not doubled; the second is", () => {
    const s = fourSeatState({ ai2Battlefield: [archive('ai2')], ai2Hand: [handCard('ai2', 'h1')], ai2Library: lib('ai2', 8), currentPhase: 'draw', activePlayer: 'ai2', drawsThisTurn: { ai2: 0 } });
    expect(draw(s, 'ai2', 1).ai2Hand).toHaveLength(2);
    expect(draw(s, 'ai2', 2).ai2Hand).toHaveLength(4);
  });

  it('the reader claims the line', () => {
    expect(drawReplacementOf(ARCHIVE_TEXT.split('\n')[0])).toEqual({ kind: 'exceptFirstDrawTwo' });
    expect(hasReplacementEffect({ rulesText: ARCHIVE_TEXT.split('\n')[0] })).toBe(true);
  });
});
