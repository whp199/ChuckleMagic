// 0.3.3 U4 — conditionals.
//
// Scoped from measurement across all four decks rather than from the plan's
// guess. Two shapes carry almost everything:
//
//   "you may <effect>"            54 unreadable clauses — by far the largest
//   "if you control <X>, <effect>" 21
//
// (A third bucket, "This land enters tapped unless you control a Swamp", was a
// false positive — landEntry.js has owned those since 0.3.1.)
//
// The two are different in kind and are treated differently:
//
//   - "you may" is a CHOICE. Auto-taking it is safe only for pure upside; a
//     "may" that costs its controller something is a real decision and stays
//     unparsed. This follows precedent — the reanimate and regrowth templates
//     have carried `(?:you may\s+)?` since 0.3.1.
//   - "if you control" is a BOARD PREDICATE, evaluated at resolution against
//     the live state. Without state it emits nothing, because guessing "true"
//     fires an effect that should not happen and leaves nothing in the log.

import { describe, it, expect } from 'vitest';
import {
  compileAbilities, compiledSpellEffects, toMutations, parseEffectAtoms, evaluateCondition,
  solePayGateShape
} from '../abilities';
import { interveningConditionHolds } from '../abilityTriggers';

const card = (name, rulesText, over = {}) => ({
  instanceId: 'player_c1', owner: 'player', name, typeLine: 'Creature — Elf',
  power: 2, toughness: 2, rulesText, ...over
});

const field = (n, typeLine, prefix = 'p') =>
  Array.from({ length: n }, (_, i) => ({
    instanceId: `${prefix}${i}`, owner: 'player', typeLine, counters: {}
  }));

const stateWith = (permanents) => ({
  playerBattlefield: permanents, aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerLife: 40, aiLife: 40,
  stack: [], logHistory: []
});

describe('optional effects — "you may <upside>"', () => {
  it('takes a may-token', () => {
    const atoms = parseEffectAtoms('you may create a 1/1 green Elf Warrior creature token');
    expect(atoms.map(a => a.kind)).toEqual(['token']);
    expect(atoms[0].optional).toBe(true);
  });

  it('takes a may-draw', () => {
    expect(parseEffectAtoms('you may draw a card').map(a => a.kind)).toEqual(['draw']);
  });

  it('takes a may-destroy (Reclamation Sage)', () => {
    const sage = card('Reclamation Sage',
      'When this creature enters, you may destroy target artifact or enchantment.');
    const trigger = compileAbilities(sage).find(a => a.kind === 'triggered');
    const muts = toMutations(trigger, { controller: 'player', sourceCard: sage, targetId: 'X' });
    expect(muts).toEqual([{ type: 'MOVE_CARD', cardId: 'X', to: 'graveyard', destroy: true }]);
  });

  it('a may that costs its controller cards is a PAY-GATE, never optional-upside', () => {
    // "You may discard two cards" is a real decision, not free value. Until
    // 0.6.0 E8 it refused whole; now it compiles as the payGate atom the pay
    // rung serves with a prompt — still never auto-taken.
    const atoms = parseEffectAtoms('you may discard two cards');
    expect(atoms.map(a => a.kind)).toEqual(['payGate']);
    expect(atoms[0].discard).toBe(2);
    expect(atoms[0].optional).toBeFalsy();   // not the auto-take flag
  });

  it('REFUSES a may that costs life', () => {
    expect(parseEffectAtoms('you may lose 3 life').map(a => a.kind)).toEqual(['unparsed']);
  });

  it('Thrilling Discovery is owned by the pay rung now (0.6.0 E8)', () => {
    // The deliberate refusal this test used to pin was "the machinery to ask
    // doesn't exist". It does now: the compiled shape is pre + payGate +
    // ifYouDo, and only the pay rung may resolve it.
    const td = card('Thrilling Discovery',
      'You gain 2 life. Then you may discard two cards. If you do, draw three cards.',
      { typeLine: 'Sorcery' });
    const spells = compiledSpellEffects(td);
    expect(spells).toHaveLength(1);
    const shape = solePayGateShape(spells[0]);
    expect(shape).toBeTruthy();
    expect(shape.pre.map(e => e.kind)).toEqual(['life']);
    expect(shape.gate.discard).toBe(2);
    expect(shape.then.map(e => e.kind)).toEqual(['draw']);
  });

  it('refuses a may whose effect it cannot read at all', () => {
    expect(parseEffectAtoms('you may untangle the metaphysical weave').map(a => a.kind))
      .toEqual(['unparsed']);
  });
});

describe('board conditionals — "if you control <X>"', () => {
  const elite = card("Dwynen's Elite",
    'When this creature enters, if you control another Elf, create a 1/1 green Elf Warrior creature token.');
  const trigger = (c) => compileAbilities(c).find(a => a.kind === 'triggered');
  // CR 603.4 — said right after the event, the "if" decides whether the ability
  // triggers at all, and is asked again as it resolves.
  const triggers = state => interveningConditionHolds(trigger(elite), { state, controller: 'player', card: elite, sourceCard: elite, subject: elite });
  // Said anywhere else it belongs to the instruction, and is asked only then.
  const instruction = { effects: parseEffectAtoms('if you control another Elf, create a 1/1 green Elf Warrior creature token.') };

  it('compiles to an intervening if beside its consequence', () => {
    expect(trigger(elite).interveningIf).toMatchObject({ condition: { filter: 'elf', min: 1, another: true } });
    expect(trigger(elite).effects.map(a => a.kind)).toEqual(['token']);
  });

  it('compiles to a conditional atom carrying its consequence as an instruction', () => {
    const atoms = instruction.effects;
    expect(atoms.map(a => a.kind)).toEqual(['conditional']);
    expect(atoms[0].condition).toEqual({ filter: 'elf', min: 1, another: true });
    expect(atoms[0].then.map(a => a.kind)).toEqual(['token']);
  });

  it('fires when the condition holds', () => {
    const state = stateWith(field(2, 'Creature — Elf'));
    const muts = toMutations(trigger(elite), { controller: 'player', sourceCard: elite, state });
    expect(muts.map(m => m.type)).toEqual(['CREATE_TOKEN']);
    expect(triggers(state)).toBe(true);
    expect(toMutations(instruction, { controller: 'player', sourceCard: elite, state }).map(m => m.type)).toEqual(['CREATE_TOKEN']);
  });

  it('does NOT fire when it does not', () => {
    const state = stateWith(field(2, 'Creature — Goblin'));
    expect(triggers(state)).toBe(false);
    const muts = toMutations(instruction, { controller: 'player', sourceCard: elite, state });
    expect(muts.some(m => m.type === 'CREATE_TOKEN')).toBe(false);
  });

  it('a KNOWN-FALSE condition says so, instead of looking unreadable', () => {
    // Emitting nothing would leave the ability with zero mutations, which every
    // rung reads as "fall through to the enactor" — and the enactor, not
    // knowing the condition failed, would create the token anyway.
    const state = stateWith(field(2, 'Creature — Goblin'));
    const muts = toMutations(instruction, { controller: 'player', sourceCard: elite, state });
    expect(muts).toHaveLength(1);
    expect(muts[0].type).toBe('LOG_MESSAGE');
    expect(muts[0].message).toMatch(/condition not met/i);
  });

  it('"another" excludes the source itself', () => {
    // Dwynen's Elite is itself an Elf; alone on the board the condition fails.
    const self = { instanceId: 'player_c1', owner: 'player', typeLine: 'Creature — Elf', counters: {} };
    const state = stateWith([self]);
    expect(triggers(state)).toBe(false);
    const muts = toMutations(instruction, { controller: 'player', sourceCard: elite, state });
    expect(muts.some(m => m.type === 'CREATE_TOKEN')).toBe(false);
  });

  it('emits NOTHING without state rather than guessing true', () => {
    expect(toMutations(instruction, { controller: 'player', sourceCard: elite })).toEqual([]);
  });

  it('reads a threshold count', () => {
    const network = card('Thopter Spy Network',
      'At the beginning of your upkeep, if you control an artifact, create a 1/1 colorless Thopter artifact creature token with flying.',
      { typeLine: 'Enchantment' });
    expect(trigger(network).interveningIf.condition).toEqual({ filter: 'artifact', min: 1, another: false });
  });
});

describe('evaluateCondition', () => {
  it('counts by type line, so card types and subtypes both work', () => {
    const state = stateWith([...field(3, 'Artifact'), ...field(2, 'Creature — Elf', 'e')]);
    expect(evaluateCondition(state, { filter: 'artifact', min: 3 }, 'player')).toBe(true);
    expect(evaluateCondition(state, { filter: 'artifact', min: 4 }, 'player')).toBe(false);
    expect(evaluateCondition(state, { filter: 'elf', min: 2 }, 'player')).toBe(true);
  });

  it('counts the CONTROLLER\'s board, not both', () => {
    const state = { ...stateWith([]), aiBattlefield: field(5, 'Artifact', 'a') };
    expect(evaluateCondition(state, { filter: 'artifact', min: 1 }, 'player')).toBe(false);
    expect(evaluateCondition(state, { filter: 'artifact', min: 5 }, 'ai')).toBe(true);
  });

  it('is false for a missing condition', () => {
    expect(evaluateCondition(stateWith([]), null, 'player')).toBe(false);
  });
});

describe('Dispatch — the U3 leftover', () => {
  const dispatch = card('Dispatch',
    'Tap target creature.\nMetalcraft — If you control three or more artifacts, exile that creature.',
    { typeLine: 'Instant' });

  const run = (artifacts) => compiledSpellEffects(dispatch).flatMap(a =>
    toMutations(a, {
      controller: 'player', sourceCard: dispatch, targetId: 'TARGET',
      state: stateWith(field(artifacts, 'Artifact'))
    }));

  it('the ability-word prefix is flavour, not an effect', () => {
    const clauses = compileAbilities(dispatch);
    expect(clauses.some(c => (c.effects || []).some(e => e.kind === 'conditional'))).toBe(true);
  });

  it('taps only, without metalcraft', () => {
    const muts = run(1);
    expect(muts.some(m => m.type === 'MOVE_CARD')).toBe(false);
    expect(muts[0].type).toBe('TAP_UNTAP_CARD');
  });

  it('taps AND exiles with metalcraft', () => {
    const muts = run(3);
    expect(muts.map(m => m.type)).toEqual(['TAP_UNTAP_CARD', 'MOVE_CARD']);
    expect(muts[1]).toMatchObject({ cardId: 'TARGET', to: 'exile' });
  });

  it('"exile that creature" reuses the target the tap already chose', () => {
    expect(run(3)[1].cardId).toBe('TARGET');
  });
});

describe('what conditionals still refuse', () => {
  const refuses = (text) =>
    expect(parseEffectAtoms(text).some(a => a.kind === 'unparsed')).toBe(true);

  it('refuses a compound condition', () => {
    refuses('if you control a Swamp or a Forest, draw a card');
  });

  it('refuses a condition that is not about controlling permanents', () => {
    refuses('if you have 5 or less life, draw a card');
    refuses('if an opponent lost life this turn, draw a card');
  });

  it('refuses when the consequence is unreadable', () => {
    refuses('if you control three or more artifacts, untangle the metaphysical weave');
  });

  it('refuses an unsupported conditional copy rider', () => {
    const swarm = card('Scute Swarm',
      'Landfall — Whenever a land you control enters, create a 1/1 green Insect creature token. If you control six or more lands, create a token that\'s a copy of this creature instead with three time counters.');
    const muts = compileAbilities(swarm)
      .filter(a => a.kind === 'triggered')
      .flatMap(a => toMutations(a, {
        controller: 'player', sourceCard: swarm, state: stateWith(field(6, 'Land'))
      }));
    expect(muts).toEqual([]);
  });
});
