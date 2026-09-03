// 0.7.12 Z5 — Davros, Dalek Creator asks the human, and only when he should.
//
// Reported live (debug-2026-08-30T14-41-50-897Z): "End step opponent created a
// Dalek token off Davros, but I did not face the villainous choice. ... On a
// later turn, the Davros end step villainous choice DID trigger but chose to
// force me to discard."
//
// CR 701.51: a villainous choice is made by the OPPONENT facing it. The
// controller never picks. The rung that asks already existed and worked — it
// asked the player for Dr. Eggman seventeen log lines earlier in that same game.
// Davros never reached it, because of a deferral that had gone stale:
//
//   0.6.0 E10a: "the lost-life qualifier (Davros) refuses until a
//                life-lost-this-turn tracker exists (declared)"
//
// The tracker shipped two milestones later, at 0.6.7 M3 —
// `state.lifeLostThisTurn`, maintained at the one applier every life change
// goes through, reset on every turn advance. Nobody came back for the refusal.
//
// So the whole trigger fell to the LLM enactor, which has no verb for handing a
// decision back (REQUEST_CHOICE is a card-PICK verb — its actions are all zone
// movements, and "you draw a card" is not one). Given an unanswerable clause it
// did what a model does: it varied. Three resolutions of the identical trigger
// in one game gave three different outcomes — a token with the choice silently
// skipped but narrated as having happened; a discard chosen FOR the player; and
// under The Valeyard, two.
//
// Both sentences had to become readable, and they are separate defects:
//   * the token sentence's condition is a TRAILING intervening-if, and
//     parseSentence read only a leading one;
//   * the choice sentence carried the qualifier the template refused on.

import { describe, it, expect } from 'vitest';
import { resolveScriptedItem } from '../resolution';
import { compileAbilities, evaluateCondition, toMutations } from '../abilities';

const DAVROS_TEXT = 'Menace\nAt the beginning of your end step, create a 3/3 black Dalek artifact creature token with menace if an opponent lost 3 or more life this turn. Then each opponent who lost 3 or more life this turn faces a villainous choice — You draw a card, or that player discards a card.';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `z5_${name.replace(/\W/g, '')}`, owner: over.owner || 'ai',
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
  instanceId: `z5_t_${controller}`,
  card: {
    name: `${original.name} endStep Trigger`, typeLine: 'Triggered Ability',
    rulesText: original.rulesText, instanceId: `z5_tc_${controller}`, isTrigger: true,
    originalCard: original
  },
  controller, targetCardId: null, countered: false, isTrigger: true,
  triggerContext: {
    eventType: 'endStep', subjectName: original.name, payload: null,
    subject: { name: original.name, typeLine: original.typeLine, power: 3, toughness: 4, rulesText: original.rulesText, manaCost: '', cmc: 4, color: '' }
  }
});

const davrosTrigger = () => compileAbilities(card('Davros, Dalek Creator',
  'Legendary Artifact Creature — Alien Scientist', DAVROS_TEXT))
  .find(a => a.kind === 'triggered');

// ------------------------------------------------ the trailing intervening-if

describe('Z5 — the token sentence reads its trailing condition', () => {
  const trig = davrosTrigger();

  it('compiles as conditional + villainousChoice, neither unparsed', () => {
    expect(trig.effects.map(e => e.kind)).toEqual(['conditional', 'villainousChoice']);
    // 3D — Davros's "if AN opponent lost 3 or more life this turn" is a set
    // condition over every live opponent: the additive `scope: 'each'`.
    expect(trig.effects[0].condition).toEqual({ kind: 'lifeLost', min: 3, who: 'opponent', scope: 'each' });
    expect(trig.effects[0].then.map(e => e.kind)).toEqual(['token']);
  });

  it('the condition reads the tracker, from the CONTROLLER\'s point of view', () => {
    const cond = trig.effects[0].condition;
    expect(evaluateCondition(baseState({ lifeLostThisTurn: { player: 3, ai: 0 } }), cond, 'ai')).toBe(true);
    expect(evaluateCondition(baseState({ lifeLostThisTurn: { player: 2, ai: 0 } }), cond, 'ai')).toBe(false);
    // The controller's OWN lost life is not the opponent's.
    expect(evaluateCondition(baseState({ lifeLostThisTurn: { player: 0, ai: 9 } }), cond, 'ai')).toBe(false);
  });

  it('emits no token when nobody has lost that much life', () => {
    const muts = toMutations({ effects: [trig.effects[0]] },
      { controller: 'ai', state: baseState({ lifeLostThisTurn: { player: 1, ai: 0 } }) });
    expect(muts.some(m => m.type === 'CREATE_TOKEN')).toBe(false);
  });

  it('emits the Dalek when the opponent has', () => {
    const muts = toMutations({ effects: [trig.effects[0]] },
      { controller: 'ai', state: baseState({ lifeLostThisTurn: { player: 3, ai: 0 } }) });
    expect(muts.some(m => m.type === 'CREATE_TOKEN')).toBe(true);
  });
});

// ------------------------------------------------------------- the choice

describe('Z5 — the human is ASKED, not told', () => {
  const davros = card('Davros, Dalek Creator', 'Legendary Artifact Creature — Alien Scientist',
    DAVROS_TEXT, { owner: 'ai' });

  it('the AI\'s Davros puts a chooseOne in front of the PLAYER', () => {
    const res = resolveScriptedItem(
      baseState({ aiBattlefield: [davros], lifeLostThisTurn: { player: 3, ai: 0 } }),
      endStepItem(davros, 'ai'), 'ai', {}
    );
    expect(res.handled).toBe(true);
    const req = res.requests[0];
    expect(req.type).toBe('chooseOne');
    expect(req.who).toBe('player');
    // 0.7.13 — each option says WHOSE "you" it means. Davros is the card that
    // proves why: it prints the AI's benefit FIRST, so a player reading the raw
    // sentences sees "You draw a card" and reasonably takes it. In a live game
    // they did exactly that, twice, and it cost them the game.
    expect(req.labels).toEqual([
      '[THE AI] You draw a card',
      '[YOU] that player discards a card'
    ]);
    expect(req.min).toBe(1);
    expect(req.max).toBe(1);
  });

  it('each option carries the Dalek, so the token happens either way', () => {
    const res = resolveScriptedItem(
      baseState({ aiBattlefield: [davros], lifeLostThisTurn: { player: 3, ai: 0 } }),
      endStepItem(davros, 'ai'), 'ai', {}
    );
    for (const option of res.requests[0].optionMutations) {
      expect(option.some(m => m.type === 'CREATE_TOKEN')).toBe(true);
    }
  });

  it('option A draws for DAVROS\'S controller; option B discards from the PLAYER', () => {
    const res = resolveScriptedItem(
      baseState({ aiBattlefield: [davros], lifeLostThisTurn: { player: 3, ai: 0 } }),
      endStepItem(davros, 'ai'), 'ai', {}
    );
    const [a, b] = res.requests[0].optionMutations;
    expect(a.find(m => m.type === 'DRAW_CARDS')).toMatchObject({ controller: 'ai', amount: 1 });
    expect(b.find(m => m.type === 'DISCARD')).toMatchObject({ controller: 'player', amount: 1 });
  });
});

// ------------------------------------------------------------- the gate

describe('Z5 — and NOT asked when the condition does not hold', () => {
  const davros = card('Davros, Dalek Creator', 'Legendary Artifact Creature — Alien Scientist',
    DAVROS_TEXT, { owner: 'ai' });

  it('nobody is asked when the player has lost less than 3 life', () => {
    const res = resolveScriptedItem(
      baseState({ aiBattlefield: [davros], lifeLostThisTurn: { player: 2, ai: 0 } }),
      endStepItem(davros, 'ai'), 'ai', {}
    );
    expect(res.handled).toBeFalsy();
  });

  it('the CONTROLLER losing life is not the opponent losing it', () => {
    const res = resolveScriptedItem(
      baseState({ aiBattlefield: [davros], lifeLostThisTurn: { player: 0, ai: 12 } }),
      endStepItem(davros, 'ai'), 'ai', {}
    );
    expect(res.handled).toBeFalsy();
  });
});

// ------------------------------------------------- the OTHER side of the table

describe('Z5 — when YOU control it, the AI faces the choice', () => {
  // Reported as a follow-up question: "if I have a villainous choice it should
  // ask the AI too right?" It always did — the rung has an AI-facing branch —
  // but it "chose" by taking whichever option was printed FIRST. That was tuned
  // on Dr. Eggman, where A is the facing player's discard. Davros prints them
  // the other way round, so the AI kept picking "You draw a card" and handing
  // its opponent free cards. It now scores what each option actually does.
  const myDavros = card('Davros, Dalek Creator', 'Legendary Artifact Creature — Alien Scientist',
    DAVROS_TEXT, { owner: 'player', instanceId: 'z5_mine' });

  const resolveWith = (aiHand) => resolveScriptedItem(
    baseState({
      playerBattlefield: [myDavros],
      aiHand,
      playerLibrary: [card('Top', 'Instant', '', { instanceId: 'z5_lib' })],
      lifeLostThisTurn: { player: 0, ai: 5 }
    }),
    endStepItem(myDavros, 'player'), 'player', {}
  );

  it('resolves without asking the human, and creates the Dalek', () => {
    const res = resolveWith([card('A card', 'Instant', '', { instanceId: 'z5_h1' })]);
    expect(res.handled).toBe(true);
    expect(res.requests).toBeUndefined();
    expect(res.state.playerBattlefield.filter(c => c.isToken)).toHaveLength(1);
  });

  it('discards from its own hand rather than letting you draw', () => {
    const res = resolveWith([card('A card', 'Instant', '', { instanceId: 'z5_h1' })]);
    expect(res.state.logHistory.join('\n')).toMatch(/takes "that player discards a card"/);
    expect(res.state.aiHand).toHaveLength(0);
    expect(res.state.aiGraveyard.map(c => c.name)).toContain('A card');
    // and the villain got nothing
    expect(res.state.playerHand).toHaveLength(0);
  });

  it('an EMPTY hand makes the discard free, so it still takes it', () => {
    const res = resolveWith([]);
    expect(res.state.logHistory.join('\n')).toMatch(/takes "that player discards a card"/);
    expect(res.state.playerHand).toHaveLength(0);
  });

  it('the gate applies on this side too — no choice if the AI has not lost the life', () => {
    const res = resolveScriptedItem(
      baseState({ playerBattlefield: [myDavros], lifeLostThisTurn: { player: 9, ai: 1 } }),
      endStepItem(myDavros, 'player'), 'player', {}
    );
    expect(res.handled).toBeFalsy();
  });
});
