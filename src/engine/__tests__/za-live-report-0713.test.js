// 0.7.13 — the four defects the first live game against v0.7.12 found.
//
// The release itself HELD: across 1260 debug entries and 8 turns the log shows
// zero unapplied clauses, zero enactor failures, zero illegal AI actions, and
// exact arithmetic on life, commander damage and card conservation on both
// sides. What it found instead was one thing that cost the player the game and
// three that were quietly wrong.

import { describe, it, expect } from 'vitest';
import { resolveScriptedItem } from '../resolution';
import { selfCostReductionFor, hasCostModifier } from '../statics';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `za_${name.replace(/\W/g, '')}`, owner: over.owner || 'ai',
  name, typeLine, rulesText, counters: 0, tapped: false, cmc: 4, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [],
  lifeLostThisTurn: { player: 0, ai: 0 },
  ...over
});

const endStepItem = (original, controller) => ({
  instanceId: `za_t_${controller}`,
  card: {
    name: `${original.name} endStep Trigger`, typeLine: 'Triggered Ability',
    rulesText: original.rulesText, instanceId: `za_tc_${controller}`, isTrigger: true,
    originalCard: original
  },
  controller, targetCardId: null, countered: false, isTrigger: true,
  triggerContext: {
    eventType: 'endStep', subjectName: original.name, payload: null,
    subject: { name: original.name, typeLine: original.typeLine, power: 3, toughness: 4, rulesText: original.rulesText, manaCost: '', cmc: 4, color: '' }
  }
});

// ------------------------------------------------ the one that cost the game

describe('0.7.13 — a villainous choice says WHOSE "you" it means', () => {
  // The player was shown, under the title "Dr. Eggman", two buttons reading
  // "That player discards a card" and "you may put a Construct, Robot, or
  // Vehicle card from your hand onto the battlefield". Nothing on screen said
  // the second "your hand" was the AI's. They took it twice, handing the AI a
  // free Demonic Junker and a free 10/10 Metalwork Colossus.
  //
  // ModalChoiceModal shows labels verbatim, which is right for a modal SPELL —
  // where "you" IS the reader — and exactly inverted for a villainous choice,
  // which is printed in the CONTROLLER's second person.

  const EGGMAN_TEXT = 'Flying\nAt the beginning of your end step, draw a card. Then each opponent faces a villainous choice — That player discards a card, or you may put a Construct, Robot, or Vehicle card from your hand onto the battlefield.';
  const DAVROS_TEXT = 'Menace\nAt the beginning of your end step, create a 3/3 black Dalek artifact creature token with menace if an opponent lost 3 or more life this turn. Then each opponent who lost 3 or more life this turn faces a villainous choice — You draw a card, or that player discards a card.';

  const labelsFor = (name, text, over = {}) => {
    const src = card(name, 'Legendary Creature', text, { owner: 'ai', ...over });
    const res = resolveScriptedItem(
      baseState({ aiBattlefield: [src], aiHand: [card('A Construct', 'Artifact', '', { instanceId: 'za_h' })], lifeLostThisTurn: { player: 5, ai: 0 } }),
      endStepItem(src, 'ai'), 'ai', {}
    );
    return res.requests?.[0]?.labels;
  };

  it('tags the option the PLAYER performs', () => {
    const labels = labelsFor('Dr. Eggman', EGGMAN_TEXT);
    expect(labels[0]).toBe('[YOU] That player discards a card');
  });

  it('tags the option the AI performs', () => {
    const labels = labelsFor('Dr. Eggman', EGGMAN_TEXT);
    expect(labels[1]).toMatch(/^\[THE AI\] you may put a Construct/);
  });

  it('reads the ATOMS, not the printed order — Davros prints them reversed', () => {
    // This is why a positional rule would not have worked: Davros puts the
    // AI's benefit first, which is exactly what the player clicked.
    expect(labelsFor('Davros, Dalek Creator', DAVROS_TEXT)).toEqual([
      '[THE AI] You draw a card',
      '[YOU] that player discards a card'
    ]);
  });

  it('still shows the printed sentence beside the tag', () => {
    // Arbitrary oracle text cannot be re-pronouned mechanically, so the raw
    // wording is preserved rather than rewritten.
    for (const label of labelsFor('Dr. Eggman', EGGMAN_TEXT)) {
      expect(label).toMatch(/^\[(YOU|THE AI)\] \S/);
    }
  });
});

// ------------------------------------------------------ the cost-scope bug

describe('0.7.13 — "for each creature on the battlefield" counts BOTH fields', () => {
  const BLASPHEMOUS = card('Blasphemous Act', 'Sorcery',
    'This spell costs {1} less to cast for each creature on the battlefield.\nBlasphemous Act deals 13 damage to each creature.',
    { owner: 'player', manaCost: '{8}{R}', cmc: 9 });

  const board = (mine, theirs) => baseState({
    playerBattlefield: Array.from({ length: mine }, (_, i) => card(`Mine${i}`, 'Creature — Bear', '', { instanceId: `za_p${i}`, owner: 'player' })),
    aiBattlefield: Array.from({ length: theirs }, (_, i) => card(`Theirs${i}`, 'Creature — Bear', '', { instanceId: `za_a${i}`, owner: 'ai' }))
  });

  it('counts the opponent\'s creatures too', () => {
    // The reported board: AI 6 creatures, player 0. It charged full price.
    expect(selfCostReductionFor(BLASPHEMOUS, board(0, 6), 'player')).toBe(-6);
  });

  it('gives both players the same discount off the same board', () => {
    const state = board(2, 6);
    expect(selfCostReductionFor(BLASPHEMOUS, state, 'player')).toBe(-8);
    expect(selfCostReductionFor(BLASPHEMOUS, state, 'ai')).toBe(-8);
  });

  it('leaves "you control" counting ONE field', () => {
    // Over-discounting lets a spell be cast that cannot legally be paid for —
    // the direction the closed affinity list exists to guard.
    const emry = card('Emry, Lurker of the Loch', 'Legendary Creature — Merfolk Wizard',
      'This spell costs {1} less to cast for each artifact you control.',
      { owner: 'player', manaCost: '{2}{U}' });
    const state = baseState({
      playerBattlefield: [card('A', 'Artifact', '', { instanceId: 'za_ar1', owner: 'player' })],
      aiBattlefield: [card('B', 'Artifact', '', { instanceId: 'za_ar2', owner: 'ai' }),
                      card('C', 'Artifact', '', { instanceId: 'za_ar3', owner: 'ai' })]
    });
    expect(selfCostReductionFor(emry, state, 'player')).toBe(-1);
    expect(selfCostReductionFor(emry, state, 'ai')).toBe(-2);
  });

  it('keeps affinity hard-wired to your own field', () => {
    const affinity = card('Thought Monitor', 'Artifact Creature — Thopter',
      'Affinity for artifacts\nFlying\nWhen this creature enters, draw two cards.',
      { owner: 'player', manaCost: '{6}{U}' });
    const state = baseState({
      playerBattlefield: [card('A', 'Artifact', '', { instanceId: 'za_af1', owner: 'player' })],
      aiBattlefield: [card('B', 'Artifact', '', { instanceId: 'za_af2', owner: 'ai' })]
    });
    expect(selfCostReductionFor(affinity, state, 'player')).toBe(-1);
  });

  it('still counts NOTHING for a noun the closed list does not know', () => {
    const curtains = card("Curtains' Call", 'Instant',
      'This spell costs {2} less to cast for each opponent.\nDestroy target creature.',
      { owner: 'player', manaCost: '{5}{B}{B}' });
    expect(selfCostReductionFor(curtains, board(3, 3), 'player')).toBe(0);
  });

  it('does not change which cards report a cost modifier at all', () => {
    // hasCostModifier SHARES this regex, which is what made the change need a
    // corpus routing sweep. The sweep moved exactly one card, and not this.
    expect(hasCostModifier(BLASPHEMOUS)).toBe(true);
    expect(hasCostModifier(card('Plain', 'Sorcery', 'Draw a card.'))).toBeFalsy();
  });
});
