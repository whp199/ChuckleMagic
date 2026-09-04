// 0.6.5 K4 — Sagas (CR 714).
//
// Almost none of this is new machinery, which is the point: a Saga's chapter
// number is a typed COUNTER, the map that has existed since 0.2.2 Q1, so saves,
// the counter UI and the CR 614 replacement layer work on a Saga without being
// told one exists. What is genuinely new is only the timing.
//
//   CR 714.3a  a lore counter as it enters (an intrinsic replacement effect)
//   CR 714.3c  a lore counter as its controller's precombat main phase begins
//              — this engine runs the sweep as the DRAW step ends, one step
//              early; the deviation is named at the call site in Tabletop.jsx
//   CR 714.2b  the chapter whose number the counter reached triggers
//
// The first two numbers were wrong here (714.2 is the chapter SYMBOL keyword)
// until 0.9.2's third fix pass corrected them against the printed rules. Titles
// and comments only — no assertion in this file changed.
//   CR 714.4   sacrifice past the final chapter — but only once that chapter
//              has LEFT THE STACK
//
// The chapter that fires is not decided by the bus. Every chapter compiles with
// the same trigger text and carries its own `stage`; `abilityIsLive` compares
// that to the lore count, so exactly one is live when the event is emitted.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, abilityIsLive } from '../abilities';
import { matchTriggeredAbilities } from '../abilityTriggers';
import {
  isSaga, loreOf, finalChapter, withFirstLoreCounter, withNextLoreCounter,
  sagaIsFinished, sweepFinishedSagas
} from '../sagas';

const KIORA = '(As this Saga enters and after your draw step, add a lore counter. Sacrifice after III.)\nI — Create an 8/8 blue Kraken creature token with hexproof.\nII — Tap all nonland permanents target opponent controls. They don\'t untap during their controller\'s next untap step.\nIII — Gain control of target creature. Untap it. It gains hexproof.';

const saga = (lore) => ({
  instanceId: 'k4_saga', owner: 'player', name: 'Kiora Bests the Sea God',
  typeLine: 'Enchantment — Saga', rulesText: KIORA, manaCost: '{5}{U}{U}', cmc: 7,
  counters: lore ? { lore } : 0
});

const baseState = (bf, stack = []) => ({
  playerBattlefield: bf, aiBattlefield: [], playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [], playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40, stack, logHistory: []
});

const chapterFires = (card) => matchTriggeredAbilities(card, 'sagaChapter', {
  controller: 'player', subjectController: 'player', subject: card, state: baseState([card])
});

describe('K4 — the card is read', () => {
  it('recognises a Saga and its final chapter', () => {
    expect(isSaga(saga())).toBe(true);
    expect(finalChapter(saga())).toBe(3);
  });

  it('reads the final chapter from the CHAPTERS, not the reminder sentence', () => {
    // "Sacrifice after III" is one sentence a reprint can reword; the chapter
    // lines are what the rule is actually about.
    const noReminder = { ...saga(), rulesText: 'I — Do a thing.\nII — Do another.' };
    expect(finalChapter(noReminder)).toBe(2);
  });

  it('a card with no chapters has no final chapter, and is never sacrificed', () => {
    const notASaga = { ...saga(), typeLine: 'Enchantment', rulesText: 'Creatures you control get +1/+1.' };
    expect(finalChapter(notASaga)).toBe(0);
    expect(sagaIsFinished(notASaga, [])).toBe(false);
  });

  it('each chapter compiles as a triggered ability carrying its own stage', () => {
    const chapters = compileAbilities(saga()).filter(a => a.stage?.kind === 'chapter');
    expect(chapters.map(a => a.stage.n)).toEqual([1, 2, 3]);
    expect(chapters.every(a => a.kind === 'triggered')).toBe(true);
  });
});

describe('K4 — the counters', () => {
  it('CR 714.3a — enters with its first lore counter', () => {
    expect(loreOf(withFirstLoreCounter(saga()))).toBe(1);
  });

  it('and is idempotent, like a planeswalker\'s starting loyalty', () => {
    expect(loreOf(withFirstLoreCounter(saga(2)))).toBe(2);
  });

  it('CR 714.3c — advances by one', () => {
    expect(loreOf(withNextLoreCounter(saga(1)))).toBe(2);
  });
});

describe('K4 — exactly one chapter is live at a time', () => {
  it('chapter I at one lore counter, and only chapter I', () => {
    const fired = chapterFires(saga(1));
    expect(fired.map(a => a.stage.n)).toEqual([1]);
  });

  it('chapter III at three, and only chapter III', () => {
    expect(chapterFires(saga(3)).map(a => a.stage.n)).toEqual([3]);
  });

  it('nothing at all before the first counter is on', () => {
    expect(chapterFires(saga())).toEqual([]);
  });

  it('abilityIsLive is the answer the bus is using', () => {
    const ch2 = compileAbilities(saga()).find(a => a.stage?.n === 2);
    expect(abilityIsLive(saga(1), ch2)).toBe(false);
    expect(abilityIsLive(saga(2), ch2)).toBe(true);
    expect(abilityIsLive(saga(3), ch2)).toBe(false);
  });
});

describe('K4 — CR 714.4, and the half of it that is easy to miss', () => {
  it('is not finished before the final chapter', () => {
    expect(sagaIsFinished(saga(2), [])).toBe(false);
  });

  it('is finished at the final chapter with an empty stack', () => {
    expect(sagaIsFinished(saga(3), [])).toBe(true);
  });

  it('is NOT finished while its own chapter is still on the stack', () => {
    // Sacrificing here is how a Saga's last chapter silently does nothing.
    const stack = [{ card: { name: 'Kiora Chapter', originalCard: saga(3) } }];
    expect(sagaIsFinished(saga(3), stack)).toBe(false);
  });

  it('the sweep moves a finished Saga to its OWNER\'s graveyard', () => {
    const { state, changed } = sweepFinishedSagas(baseState([saga(3)]));
    expect(changed).toBe(true);
    expect(state.playerBattlefield).toEqual([]);
    expect(state.playerGraveyard.map(c => c.name)).toEqual(['Kiora Bests the Sea God']);
    expect(state.logHistory.join('\n')).toMatch(/finished its final chapter and is sacrificed/);
  });

  // 0.6.5 K4 — the SBA gap the natural-path drive found.
  //
  // This engine runs state-based actions at the end of `applyMutations` and
  // nowhere else, which is not CR 704.3 (SBAs are checked whenever a player
  // would receive priority). For every SBA before this one the difference never
  // showed, because whatever makes a creature die is itself a mutation. A Saga
  // is the first whose CONDITION arrives without one: its final chapter
  // resolves, the stack empties, and nothing else happens. Measured in a driven
  // game — a finished Saga sat on the battlefield through a full turn cycle
  // including the opponent's combat.
  //
  // The sweep is therefore also run from the step funnel. This pins the piece
  // that makes that safe: it removes ONLY a finished Saga and touches nothing
  // else, so running it more often cannot disturb the creature or planeswalker
  // sweeps.
  it('the sweep touches nothing but a finished Saga', () => {
    const bystander = {
      instanceId: 'k4_bear', owner: 'player', name: 'Grizzly Bears',
      typeLine: 'Creature — Bear', rulesText: '', power: 2, toughness: 2, counters: 0
    };
    const walker = {
      instanceId: 'k4_pw', owner: 'player', name: 'Daretti, Scrap Savant',
      typeLine: 'Legendary Planeswalker — Daretti', rulesText: '', counters: { loyalty: 0 }
    };
    const { state } = sweepFinishedSagas(baseState([saga(3), bystander, walker]));
    expect(state.playerBattlefield.map(c => c.name)).toEqual(['Grizzly Bears', 'Daretti, Scrap Savant']);
    expect(state.playerGraveyard.map(c => c.name)).toEqual(['Kiora Bests the Sea God']);
  });

  it('the sweep leaves an unfinished Saga alone', () => {
    const { state, changed } = sweepFinishedSagas(baseState([saga(2)]));
    expect(changed).toBe(false);
    expect(state.playerBattlefield).toHaveLength(1);
  });
});
