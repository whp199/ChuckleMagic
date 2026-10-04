// 0.4.3 Z5 — a TRIGGERED ability that asks a question.
//
// Tireless Provisioner (#180): "Landfall — Whenever a land you control enters,
// you may create a Treasure token or a Food token."
//
// This is the one rung that had no way to ask anybody anything. Compiled
// triggers resolve INLINE in events.js, applying mutations directly — there is
// no request channel there at all. So an ability carrying a choice emits
// nothing, which sends the whole trigger to the STACK, where the channel
// already works. CR 603.3 says a triggered ability uses the stack anyway, so
// that is the rules-correct path rather than a workaround.
//
// The failure this guards is the familiar one: emitting the REST of the
// ability and skipping only the decision would report success while quietly
// choosing for the player.

import { describe, it, expect } from 'vitest';
import { compileAbilities, soleChoiceAtom, choiceOptionMutations, toMutations } from '../abilities';
import { compiledTriggerMutations, triggerEventOf } from '../abilityTriggers';
import { resolveScriptedItem } from '../resolution';

// REAL Scryfall text, checked against the card the app actually loads. The
// first draft of this file paraphrased it as "you MAY create", which the card
// does not say — Tireless Provisioner is mandatory. §6's standing warning,
// walked straight into: build fixtures from real oracle text, never memory.
const PROVISIONER = 'Landfall — Whenever a land you control enters, create a Food token or a Treasure token.';
// A genuinely optional variant, for the `optional` path that other cards use.
const OPTIONAL_VARIANT = 'Whenever a land you control enters, you may create a Food token or a Treasure token.';

const provisioner = (owner = 'player') => ({
  instanceId: `${owner}_c1`, owner, name: 'Tireless Provisioner',
  typeLine: 'Creature — Elf Scout', manaCost: '{2}{G}', rulesText: PROVISIONER, counters: {}
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [],
  playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40,
  stack: [], logHistory: [],
  ...over
});

// The stack item events.js builds when a compiled trigger emits nothing.
const triggerItem = (source, controller) => ({
  instanceId: 'trigger_1',
  controller,
  isTrigger: true,
  card: {
    name: `${source.name} Landfall Trigger`, typeLine: 'Triggered Ability',
    rulesText: source.rulesText, isTrigger: true, originalCard: source
  },
  triggerContext: { eventType: 'landfall', subjectName: 'Forest', payload: null }
});

describe('the atom', () => {
  it('compiles both halves, and refuses if either is unreadable', () => {
    const ability = compileAbilities(provisioner())[0];
    expect(ability.kind).toBe('triggered');
    const choice = soleChoiceAtom(ability);
    expect(choice).toBeTruthy();
    expect(choice.labels).toEqual(['Create a Food token', 'Create a Treasure token']);
    expect(choice.options).toHaveLength(2);
    // The printed card is MANDATORY — one of the two must be created.
    expect(choice.optional).toBeFalsy();

    // A half-readable pair is unreadable, not half-offered: a picker showing
    // one option when the card offers two is a confident wrong answer.
    const bogus = { ...provisioner(), rulesText: 'Whenever a land you control enters, create a Food token or a Zzyzx token.' };
    expect(soleChoiceAtom(compileAbilities(bogus)[0])).toBeNull();
  });

  it('emits NO mutations, so nothing resolves it without asking', () => {
    const ability = compileAbilities(provisioner())[0];
    expect(toMutations(ability, { controller: 'player', state: baseState() })).toEqual([]);
  });

  it('each option produces the token it names', () => {
    const choice = soleChoiceAtom(compileAbilities(provisioner())[0]);
    const ctx = { controller: 'player', sourceCard: provisioner(), state: baseState() };
    expect(choiceOptionMutations(choice, 0, ctx)[0]).toMatchObject({ type: 'CREATE_TOKEN', name: 'Food Token' });
    expect(choiceOptionMutations(choice, 1, ctx)[0]).toMatchObject({ type: 'CREATE_TOKEN', name: 'Treasure Token' });
  });
});

describe('the inline trigger rung declines it, sending it to the stack', () => {
  it('compiledTriggerMutations returns nothing for an ability with a choice', () => {
    // Non-empty would mean events.js resolved it inline, where nobody can be
    // asked — and it would have skipped only the decision.
    expect(compiledTriggerMutations(provisioner(), 'landfall', {
      controller: 'player', state: baseState()
    })).toEqual([]);
  });
});

describe('resolution', () => {
  it('asks the PLAYER, carrying the mutations for each option', () => {
    const source = provisioner('player');
    const item = triggerItem(source, 'player');
    const res = resolveScriptedItem(baseState({ playerBattlefield: [source], stack: [item] }), item, {});

    expect(res.handled).toBe(true);
    const req = res.requests[0];
    expect(req.type).toBe('chooseOne');
    expect(req.labels).toEqual(['Create a Food token', 'Create a Treasure token']);
    // Mandatory: one of the two MUST be chosen.
    expect(req.min).toBe(1);
    expect(req.max).toBe(1);
    expect(req.optionMutations[0][0]).toMatchObject({ type: 'CREATE_TOKEN', name: 'Food Token' });
    expect(req.optionMutations[1][0]).toMatchObject({ type: 'CREATE_TOKEN', name: 'Treasure Token' });
  });

  it('a "you may" variant carries min 0, so declining is a legal answer', () => {
    const source = { ...provisioner('player'), rulesText: OPTIONAL_VARIANT };
    const item = triggerItem(source, 'player');
    const res = resolveScriptedItem(baseState({ playerBattlefield: [source], stack: [item] }), item, {});
    expect(res.requests[0].min).toBe(0);
  });

  it('the AI answers deterministically and says which it took', () => {
    const source = provisioner('ai');
    const item = triggerItem(source, 'ai');
    const res = resolveScriptedItem(baseState({ aiBattlefield: [source], stack: [item] }), item, {});

    expect(res.handled).toBe(true);
    expect(res.requests).toBeUndefined();
    expect(res.state.aiBattlefield.some(c => /Food/.test(c.name))).toBe(true);
    expect(res.state.logHistory.join(' ')).toMatch(/AI chooses/);
    expect(res.state.stack).toHaveLength(0);
  });
});

// Found while building Z5, and the more consequential half of it: a SHIPPED
// bug, live since 0.4.2 Y1a.
//
// Y1a strips the italic ability word before classification, which removed the
// literal "Landfall" that EVENT_PATTERNS was matching on. What remains is
// "Whenever a land you control enters" — and the fallback alternative
// (`whenever a land enters`) could not match it because of the words in
// between. So EVERY real landfall card fell through to the generic `enters`
// rule and classified as **etb**: the compiled rung never fired on a land
// drop, and the ability was instead consulted when the permanent itself
// entered. Only "whenever a land enters", which no printed card says, worked.
describe('landfall classification (regression, shipped in 0.4.2)', () => {
  const trigOf = (rulesText) => compileAbilities({
    name: 'X', typeLine: 'Creature', instanceId: 'x', owner: 'player', rulesText
  })[0];

  it('reads the wording every real landfall card actually uses', () => {
    // Lotus Cobra, Scute Swarm, Tireless Provisioner — all say "you control".
    const ability = trigOf('Landfall — Whenever a land you control enters, create a Treasure token.');
    expect(triggerEventOf(ability.trigger)).toBe('landfall');
  });

  // EDHREC cluster 322 — the bare wording is every player's land (Zo-Zu the
  // Punisher, Ankh of Mishra): an entry the etb observer reads, not landfall.
  it('reads the bare wording as any land entering', () => {
    expect(triggerEventOf(trigOf('Whenever a land enters, draw a card.').trigger)).toBe('etb');
  });

  it('does NOT swallow ordinary enters-the-battlefield triggers', () => {
    expect(triggerEventOf(trigOf('Whenever a creature you control enters, draw a card.').trigger)).toBe('etb');
    expect(triggerEventOf(trigOf('When this creature enters, draw a card.').trigger)).toBe('etb');
  });

  it('matches for a landfall EVENT, which is what makes the rung reachable', () => {
    const card = {
      name: 'Lotus Cobra', typeLine: 'Creature — Snake', instanceId: 'p1', owner: 'player',
      rulesText: 'Landfall — Whenever a land you control enters, create a Treasure token.'
    };
    expect(compiledTriggerMutations(card, 'landfall', {
      controller: 'player', state: baseState()
    }).length).toBeGreaterThan(0);
    // and NOT for an etb event, which is where it was wrongly firing
    expect(compiledTriggerMutations(card, 'etb', {
      controller: 'player', state: baseState()
    })).toEqual([]);
  });
});
