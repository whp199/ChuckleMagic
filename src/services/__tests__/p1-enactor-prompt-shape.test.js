// 0.7.7 P1 — two defects in the enactor's action list, one of them mine.
//
// (1) W1 appended EXILE_ZONE and put the list's CLOSING note above it rather
//     than at the end. Four real actions — SHUFFLE_LIBRARY, TAP_UNTAP_CARD,
//     DESTROY_ALL, LOG_MESSAGE — then sat below a sentence that reads as
//     "that was the list". A model that stops there loses a board wipe and
//     the log verb every response is required to emit. Not present in the
//     v0.7.6 the user played; introduced and fixed inside 0.7.7.
//
// (2) ADD_COUNTER's schema printed "+1/+1|-1/-1|charge|time|fade" in the
//     counterType slot, which reads as a closed enum. The validator has never
//     restricted the name (aiValidation.js clamps only the amount), and real
//     cards print their own: Palantír of Orthanc's INFLUENCE counters — the
//     card the user reported as doing nothing — plus stun, lore, oil, and
//     every other named counter in the corpus.
//
// This file asserts the SHAPE of the prompt rather than its prose, so it
// survives rewording and fails on the two structural mistakes above.

import { describe, it, expect } from 'vitest';
import { compileEnactResolutionPrompt } from '../gemini';

const state = () => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], currentPhase: 'end', activePlayer: 'player'
});

const item = () => ({
  instanceId: 's1', controller: 'player',
  name: 'Palantír of Orthanc End Step Trigger',
  card: {
    instanceId: 'p_pal', owner: 'player', name: 'Palantír of Orthanc',
    typeLine: 'Legendary Artifact', isTrigger: true, counters: { influence: 2 },
    rulesText: 'At the beginning of your end step, put an influence counter on Palantír of Orthanc and scry 2.'
  }
});

const prompt = () => compileEnactResolutionPrompt(state(), item());

describe('P1 — the action list is not cut short by its own closing note', () => {
  it('puts every action ABOVE the "emit the part you CAN" note', () => {
    const p = prompt();
    const note = p.indexOf('emit the part you CAN');
    expect(note).toBeGreaterThan(-1);
    ['MOVE_CARD', 'CHANGE_LIFE', 'ADD_COUNTER', 'DRAW_CARDS', 'MILL',
      'EXILE_TOP', 'EXILE_ZONE', 'SHUFFLE_LIBRARY', 'TAP_UNTAP_CARD',
      'DESTROY_ALL', 'LOG_MESSAGE'].forEach(verb => {
      const at = p.indexOf(`- ${verb}:`);
      expect(at, `${verb} must be defined in the list`).toBeGreaterThan(-1);
      expect(at, `${verb} is defined BELOW the list's closing note`).toBeLessThan(note);
    });
  });
});

describe('P1 — counter names are open, because the validator never closed them', () => {
  it('does not print a pipe-separated enum in the counterType slot', () => {
    const p = prompt();
    expect(p).not.toContain('"counterType": "+1/+1|-1/-1|charge|time|fade"');
  });

  it('says plainly that any printed counter name is legal, and names one', () => {
    const p = prompt();
    expect(p).toMatch(/counterType.*is ANY counter name/i);
    expect(p).toContain('influence');
  });
});
