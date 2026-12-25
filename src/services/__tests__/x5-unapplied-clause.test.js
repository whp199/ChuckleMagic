// 0.7.9 X5 — the engine stops asserting effects it did not perform.
//
// The enactor prompt ends with a contract: "Never describe an effect as though
// it happened when you did not emit a mutation for it." Nothing checked it, and
// the failure it allows is the worst kind this project has — not silence, but a
// confident false claim the player reasonably believes.
//
// Reported live with Breach the Multiverse. The mills were REAL — verified
// against the debug log's state entries, −10 from each library, +11 to the
// player's graveyard — and the reanimation existed only in prose:
//
//   "…A creature or planeswalker from each graveyard is returned to the
//    battlefield under Player's control…"
//   Judge: "Breach the Multiverse tears open reality!…"
//
// Both battlefields were unchanged across the whole resolution. Legal choices
// were sitting right there: the player had milled Valgavoth, the AI had milled
// Steel Overseer, Roaming Throne, Simulacrum Synthesizer and Cityscape Leveler.
//
// The model could not have done better. Its prompt is a single PRE-resolution
// snapshot whose graveyard listing predates the mill, the opponent's library is
// not in it at all, and there is no verb for handing a choice back to the
// human. It obeyed "emit the part you CAN" and narrated the rest.
//
// This does not fix the card. It stops the lie, which is the reported harm.

import { describe, it, expect } from 'vitest';
import { unappliedClauseNotes } from '../aiValidation';
import { realCard } from '../../engine/__tests__/real-cards';

const asCard = (key) => realCard(key, { instanceId: 'x5' });

describe('X5 — a described half that never happened is called out', () => {
  it('catches the reported Breach the Multiverse resolution exactly', () => {
    const breach = asCard('breach the multiverse');
    // The four mutations the model actually emitted, from the saved log.
    const accepted = [
      { type: 'MILL', controller: 'player', amount: 10 },
      { type: 'MILL', controller: 'ai', amount: 10 },
      { type: 'LOG_MESSAGE', message: 'Each player mills 10 cards. A creature or planeswalker from each graveyard is returned to the battlefield under your control.' },
      { type: 'MOVE_CARD', cardId: 'x5', to: 'graveyard', controller: 'player' }
    ];
    const notes = unappliedClauseNotes(breach, accepted);
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatch(/Breach the Multiverse/);
    expect(notes[0]).toMatch(/no card was put onto the battlefield/);
    // The mill half DID happen and must not be flagged.
    expect(notes.join('\n')).not.toMatch(/nothing was milled/);
  });

  it('says nothing when the enactor actually did put a body down', () => {
    const breach = asCard('breach the multiverse');
    const accepted = [
      { type: 'MILL', controller: 'player', amount: 10 },
      { type: 'MILL', controller: 'ai', amount: 10 },
      { type: 'MOVE_CARD', cardId: 'someone', to: 'battlefield', controller: 'player' }
    ];
    expect(unappliedClauseNotes(breach, accepted)).toEqual([]);
  });

  it('catches a narrated mill — the 0.7.7 W0 shape, now guarded', () => {
    // W0 gave the enactor a MILL verb after five narrated mills moved nothing.
    // This is the check that would have caught that class without a log audit.
    const overlord = asCard('overlord of the balemurk');
    const notes = unappliedClauseNotes(overlord, [
      { type: 'LOG_MESSAGE', message: 'Player mills 4 cards.' }
    ]);
    expect(notes.join('\n')).toMatch(/nothing was milled/);
  });

  it('is quiet for a card whose clauses it cannot check', () => {
    // Deliberately narrow: only unambiguous clause shapes are paired with a
    // required mutation. A false "not applied" line is the same class of lie
    // in the other direction, so anything uncertain must produce nothing.
    const bolt = { instanceId: 'b', name: 'Lightning Bolt', typeLine: 'Instant',
      rulesText: 'Lightning Bolt deals 3 damage to any target.' };
    expect(unappliedClauseNotes(bolt, [{ type: 'CHANGE_LIFE', target: 'ai', amount: -3 }])).toEqual([]);
  });

  it('is quiet for a token maker that made its token', () => {
    const notes = unappliedClauseNotes(
      { name: 'Maker', rulesText: 'Create a 1/1 white Soldier creature token.' },
      [{ type: 'CREATE_TOKEN', controller: 'player', name: 'Soldier', amount: 1 }]);
    expect(notes).toEqual([]);
  });

  it('and flags one that did not', () => {
    const notes = unappliedClauseNotes(
      { name: 'Maker', rulesText: 'Create a 1/1 white Soldier creature token.' },
      [{ type: 'LOG_MESSAGE', message: 'A soldier marches forth.' }]);
    expect(notes.join('\n')).toMatch(/no token was created/);
  });

  // 0.7.15 ZM — THIS TEST ASSERTED THE OPPOSITE, on a wrapper shape the app
  // does not build.
  //
  // It read "handles a trigger wrapper by reading the ORIGINAL card" and passed
  // a wrapper whose `rulesText` was the placeholder 'trigger of Breach'. A real
  // one is never that. `buildStackItem` (engine/events.js) sets a trigger
  // wrapper's `rulesText` to the STAMPED ability's own clause, or — when no
  // single ability matched — to a fallback string that already embeds the whole
  // card text. Either way the wrapper's own text IS what the enactor was
  // handed, which is the same premise the ACTIVATED-ability half of this guard
  // was fixed on in 0.7.12 Z8. `isAbility` alone did not know this kind of
  // wrapper existed.
  //
  // Measured in a real game (debug-2026-08-31T03-05-02, log entries 1054, 1306,
  // 1563): Out of the Tombs' upkeep trigger was handed exactly its own clause
  // (entry 1045's prompt reads "Rules: At the beginning of your upkeep, put two
  // eon counters on this enchantment, then mill cards equal to the number of
  // eon counters on it"), resolved it PERFECTLY, and was accused THREE TIMES of
  // failing to put a card onto the battlefield — a clause from the card's OTHER
  // sentence, a static replacement no trigger resolution could ever perform.
  // That is the false-positive class this file calls "the more damaging half".
  describe('a TRIGGER wrapper is graded on the clause it was handed', () => {
    const TOMBS_UPKEEP = 'At the beginning of your upkeep, put two eon counters on this enchantment, then mill cards equal to the number of eon counters on it.';
    const TOMBS_FULL = `${TOMBS_UPKEEP}\nIf you would draw a card while your library has no cards in it, instead return a creature card from your graveyard to the battlefield. If you can't, you lose the game.`;
    const tombs = { instanceId: 'x5_t', name: 'Out of the Tombs', typeLine: 'Enchantment', rulesText: TOMBS_FULL };
    // What engine/events.js builds when exactly one ability matched.
    const stamped = {
      name: 'Out of the Tombs Upkeep Trigger', typeLine: 'Triggered Ability',
      rulesText: TOMBS_UPKEEP, isTrigger: true, originalCard: tombs
    };
    const resolved = [
      { type: 'ADD_COUNTER', cardId: 'x5_t', counterType: 'eon', amount: 2 },
      { type: 'MILL', controller: 'ai', amount: 2 }
    ];

    it('does NOT accuse over a clause from the card\'s other sentence', () => {
      expect(unappliedClauseNotes(stamped, resolved)).toEqual([]);
    });

    it('…and still catches the clause it WAS handed', () => {
      // A different card, so the positive and the negative are not the same
      // string with the assertion flipped. Koma's upkeep trigger makes a
      // Serpent; his other lines are an uncounterable static and a modal
      // activated ability, neither of which a trigger resolution performs.
      const KOMA_FULL = "This spell can't be countered.\nAt the beginning of each upkeep, create a 3/3 blue Serpent creature token named Koma's Coil.\nSacrifice another Serpent: Choose one —\n• Tap target permanent. Its activated abilities can't be activated this turn.\n• Koma gains indestructible until end of turn.";
      const koma = { instanceId: 'x5_k', name: 'Koma, Cosmos Serpent', typeLine: 'Legendary Creature — Serpent', rulesText: KOMA_FULL };
      const wrapper = {
        name: 'Koma, Cosmos Serpent Upkeep Trigger', typeLine: 'Triggered Ability',
        rulesText: KOMA_FULL.split('\n')[1], isTrigger: true, originalCard: koma
      };
      expect(unappliedClauseNotes(wrapper, [{ type: 'LOG_MESSAGE', message: 'A coil uncurls.' }]).join('\n'))
        .toMatch(/no token was created/);
      expect(unappliedClauseNotes(wrapper, [
        { type: 'CREATE_TOKEN', controller: 'ai', name: "Koma's Coil", amount: 1 }
      ])).toEqual([]);
    });

    it('an UNSTAMPED wrapper carries the whole card text and is graded on it', () => {
      // The other shape `buildStackItem` produces: no single ability matched,
      // so `fallbackRules` hands the enactor the whole card — and the guard
      // must read the same string the model did, which is the whole point.
      const fallback = {
        name: 'Out of the Tombs Upkeep Trigger', typeLine: 'Triggered Ability',
        rulesText: `"Out of the Tombs" upkeep. Triggered ability of Out of the Tombs: ${TOMBS_FULL}`,
        isTrigger: true, originalCard: tombs
      };
      expect(unappliedClauseNotes(fallback, resolved).join('\n')).toMatch(/onto the battlefield/);
    });

    it('a wrapper with no text of its own still falls back to the card', () => {
      const bare = { name: 'Bare Trigger', isTrigger: true, originalCard: asCard('breach the multiverse') };
      expect(unappliedClauseNotes(bare, []).join('\n')).toMatch(/onto the battlefield/);
    });
    it('a judge that says an unread trigger did not trigger has left nothing undone', () => {
      const search = 'At the beginning of your end step, if you sacrificed a Food this turn, search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.';
      const item = { name: 'End Step Trigger', isTrigger: true, rulesText: search, ability: { unreadTrigger: 'if you sacrificed a Food this turn' } };
      expect(unappliedClauseNotes(item, [{ type: 'LOG_MESSAGE', message: 'It does not trigger.' }])).toEqual([]);
      expect(unappliedClauseNotes({ ...item, ability: {} }, [{ type: 'LOG_MESSAGE', message: 'It does not trigger.' }]).join('\n')).toMatch(/onto the battlefield/);
      expect(unappliedClauseNotes(item, [{ type: 'DRAW_CARDS', amount: 1 }]).join('\n')).toMatch(/onto the battlefield/);
    });
  });
});
