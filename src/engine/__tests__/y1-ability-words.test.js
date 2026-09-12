// 0.4.2 Y1a — an ability word is italic flavor, not rules text (CR 207.2c).
//
// The trigger regexes anchor on when/whenever/at, so a leading "Landfall — "
// made the compiler misfile a triggered ability as an unparsed SPELL. The card
// then went silent: Tireless Provisioner and Storm-Kiln Artist both did
// nothing at all, despite their trigger text parsing perfectly the moment the
// prefix is removed.
//
// Two things have to stay true at once, and they pull in opposite directions:
//   - the prefix must be stripped, or every ability-word card is silent
//   - "Choose one —" must NOT be stripped, because that em-dash is a real
//     rules structure owned by the modal rung (0.3.4 V4)
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, soleModalClause, toMutations } from '../abilities';

const card = (name, rulesText, typeLine = 'Creature — Test', manaCost = '{1}{G}') =>
  ({ name, typeLine, manaCost, rulesText, instanceId: `t_${name}` });

const kinds = (c) => compileAbilities(c).map(a => a.kind);
const effectKinds = (c) => compileAbilities(c)
  .filter(a => a.kind === 'triggered')
  .flatMap(a => (a.effects || []).map(e => e.kind));

describe('Y1a — ability-word prefixes are stripped', () => {
  it('reads a Landfall trigger as a trigger', () => {
    const c = card('Lotus Cobra', 'Landfall — Whenever a land you control enters, create a Treasure token.');
    expect(kinds(c)).toContain('triggered');
    expect(effectKinds(c)).toContain('token');
  });

  it('reads a Magecraft trigger as a trigger', () => {
    const c = card('Storm-Kiln Artist',
      'Magecraft — Whenever you cast or copy an instant or sorcery spell, create a Treasure token.');
    expect(kinds(c)).toContain('triggered');
    expect(effectKinds(c)).toContain('token');
  });

  it('reads a Constellation trigger as a trigger', () => {
    const c = card('Doomwake Giant', 'Constellation — Whenever an enchantment you control enters, draw a card.');
    expect(effectKinds(c)).toContain('draw');
  });

  it('compiles the prefixed and unprefixed forms identically', () => {
    const withWord = card('X', 'Landfall — Whenever a land you control enters, draw a card.');
    const without = card('X', 'Whenever a land you control enters, draw a card.');
    expect(effectKinds(withWord)).toEqual(effectKinds(without));
  });

  it('keeps the printed text in raw, so logs and the enactor see the real card', () => {
    const c = card('Storm-Kiln Artist',
      'Magecraft — Whenever you cast or copy an instant or sorcery spell, create a Treasure token.');
    const trig = compileAbilities(c).find(a => a.kind === 'triggered');
    expect(trig.raw).toMatch(/^Magecraft —/);
  });
});

describe('Y1a — what the stripper must NOT eat', () => {
  it('leaves modal "Choose one —" alone', () => {
    const c = card('Abrade',
      'Choose one —\n• Abrade deals 3 damage to target creature.\n• Destroy target artifact.',
      'Instant', '{1}{R}');
    expect(soleModalClause(c)).toBeTruthy();
    expect(kinds(c)).toContain('modal');
    expect(kinds(c)).not.toContain('triggered');
  });

  it('leaves "Choose one or more —" alone', () => {
    const c = card('Farewell',
      'Choose one or more —\n• Exile all graveyards.\n• Exile all artifacts.',
      'Sorcery', '{4}{W}{W}');
    expect(soleModalClause(c)).toBeTruthy();
  });

  it('does not strip an em-dash that is not followed by a trigger keyword', () => {
    const c = card('Whatever', 'Kicker — {2}{R}');
    expect(kinds(c)).not.toContain('triggered');
  });
});

describe('Y1a — a replacement effect still refuses the whole ability', () => {
  // The regression this fix nearly introduced, and the reason the guard
  // exists: unblocking the trigger ALSO unblocked cards whose remaining text
  // carries a CR 614 "instead" that rewrites a sibling sentence. Emitting the
  // sibling alone is precisely the confident-wrong-answer failure the ladder's
  // governing principle exists to prevent.
  it('refuses an unsupported rider on a conditional token replacement', () => {
    const swarm = card('Scute Swarm',
      "Landfall — Whenever a land you control enters, create a 1/1 green Insect creature token. If you control six or more lands, create a token that's a copy of this creature instead with three time counters.");
    const muts = compileAbilities(swarm)
      .filter(a => a.kind === 'triggered')
      .flatMap(a => toMutations(a, { controller: 'player', sourceCard: swarm }));
    expect(muts).toEqual([]);
  });

  it('marks the refusal unparsed so the enactor rung gets it', () => {
    const swarm = card('Scute Swarm',
      "Landfall — Whenever a land you control enters, create a 1/1 green Insect creature token. If you control six or more lands, create a token that's a copy of this creature instead with three time counters.");
    const trig = compileAbilities(swarm).find(a => a.kind === 'triggered');
    expect(trig.confidence).toBe('unparsed');
  });
});
