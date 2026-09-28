// 0.6.2 — a sentence that joins two effects must refuse WHOLE.
//
// A template's capture group takes the rest of the sentence, so a sentence
// joining two effects lands entirely inside one atom's field. The atom then
// executes its first half and the rest is gone — silently, and reported as a
// working card:
//
//   Alibou     damage.target    = "any target and you scry X, where X is …"
//   Karazikar  tapTarget.target = "creature that player controls and goad it"
//   Palantír   counter.target   = "Palantír of Orthanc and scry 2"
//
// This is 0.6.0 E1's lesson one level down: a claim that drops a sibling is
// not coverage. It was found by sweeping every captured string field across
// the seven preset decks AND the playtest decks for a conjunction — nine hits,
// five of them swallowed clauses and four of them legitimate lists, which is
// what makes this a discriminator rather than a ban.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { parseEffectAtoms, swallowedClause, compileAbilities } from '../abilities';

const kinds = (text) => parseEffectAtoms(text).map(e => e.kind);

describe('sentences that swallowed a second clause', () => {
  // Every one of these compiled to a single working atom before, with the rest
  // of the sentence sitting unread inside its target string.
  const SWALLOWED = [
    // 0.7.19 — Alibou moved OUT of this table: its sentence now compiles to
    // the sole damageScryX atom (rung-only), read whole. See the pin below.
    ['Y\'shtola Rhul', 'Exile target creature you control, then return it to the battlefield under its owner\'s control']
  ];

  SWALLOWED.forEach(([name, text]) => {
    it(`refuses ${name} rather than running half of it`, () => {
      expect(kinds(text)).toEqual(['unparsed']);
    });
  });
});

// 0.7.15 ZJ — REFUSING WHOLE IS THE FALLBACK, NOT THE GOAL.
//
// Palantír of Orthanc has moved OUT of the table above, and this is the record
// of why. G8's rule is "do not run half of it"; it is satisfied better by
// READING the other half than by dropping both. The counter template's capture
// now stops at the same boundary `swallowedClause` detects, so the suffix walk
// gets "scry 2" and parses it as its own atom.
//
// The guard is what makes this safe rather than a widening: when the remainder
// does NOT parse, the sentence still refuses whole. Out of the Tombs sat in
// the table above for exactly that reason until deck D taught the engine
// "mill cards equal to the number of eon counters on it" (a count read by the
// applier, live); it is pinned below as served, both halves. That is the
// discriminator: served when the second half is readable, refused when it is not.
//
// The other three templates in the sweep (damage, tapTarget, exileTarget) still
// reach the guard and still refuse. This narrowing is one template wide.
describe('a swallowed clause that CAN be read is served, not refused', () => {
  it('Out of the Tombs reads the counter and the counters-sized mill together (deck D)', () => {
    expect(kinds('Put an eon counter on this enchantment, then mill cards equal to the number of eon counters on it')).toEqual(['counter', 'mill']);
  });
  it('Karazikar reads tapping and goading together', () => {
    expect(parseEffectAtoms('tap target creature that player controls and goad it')[0])
      .toMatchObject({ kind: 'tapTarget', goad: true, target: 'creature' });
  });
  it('Palantír of Orthanc reads both halves', () => {
    expect(kinds('Put an influence counter on Palantír of Orthanc and scry 2'))
      .toEqual(['counter', 'scry']);
  });

  // 0.7.19 — Alibou, formerly in the SWALLOWED table: the whole sentence is
  // now ONE rung-only atom (both halves share one X, so they cannot come
  // apart), served by the damage-and-scry resolution rung. The refusal rule
  // is satisfied better by reading the sentence whole than by dropping it.
  it('Alibou reads as the sole damageScryX atom, not a half', () => {
    expect(kinds('Alibou deals X damage to any target and you scry X, where X is the number of tapped artifacts you control'))
      .toEqual(['damageScryX']);
  });

  // …and the same wording with a definition OUTSIDE the closed count
  // vocabulary still refuses whole.
  it('a damage-and-scry whose X nothing can count still refuses', () => {
    expect(kinds('Alibou deals X damage to any target and you scry X, where X is the number of cards in your hand'))
      .toEqual(['unparsed']);
  });

  it('the counter atom keeps the card, not the swallowed clause, as its target', () => {
    const [counter] = parseEffectAtoms('Put an influence counter on Palantír of Orthanc and scry 2');
    expect(counter).toMatchObject({ kind: 'counter', counterType: 'influence', amount: 1 });
    expect(counter.target).toBe('Palantír of Orthanc');
  });

  it('…and the same shape with a different second verb', () => {
    expect(kinds('Put three charge counters on this artifact, then draw a card'))
      .toEqual(['counter', 'draw']);
  });

  it('an ordinary counter clause is untouched', () => {
    expect(kinds('Put a +1/+1 counter on target creature')).toEqual(['counter']);
    expect(kinds('Put two +1/+1 counters on each creature you control')).toEqual(['counter']);
  });

  it('a genuine LIST after the counter is still one target, not a clause', () => {
    // "a loyalty counter" opens with no clause verb, so the boundary does not
    // fire and the capture stays greedy — the pre-0.7.15 behaviour, unchanged.
    expect(kinds('Put a +1/+1 counter on target creature and a loyalty counter on target planeswalker'))
      .toEqual(['counter']);
  });
});

describe('sentences that merely list things', () => {
  // The reason this is a discriminator and not a ban on "and": a target LIST
  // reads exactly the same way, and all three of these WORK today.
  const LISTS = [
    ['Plague Spitter', 'Plague Spitter deals 1 damage to each creature and each player', 'damage'],
    ['Magmaquake', 'Magmaquake deals 3 damage to each creature without flying and each planeswalker', 'massDamage'],
    ['Hornet Queen', 'Create four 1/1 green Insect creature tokens with flying and deathtouch', 'token']
  ];

  LISTS.forEach(([name, text, kind]) => {
    it(`keeps ${name} working`, () => {
      expect(kinds(text)).toEqual([kind]);
    });
  });

  it('leaves an ordinary sentence alone', () => {
    expect(kinds('Destroy target creature')).toEqual(['destroy']);
    expect(kinds('Draw two cards')).toEqual(['draw']);
  });
});

describe('the discriminator itself', () => {
  it('sees a new clause after the conjunction', () => {
    expect(swallowedClause('any target and you scry 2')).toBe(true);
    expect(swallowedClause('creature that player controls and goad it')).toBe(true);
    expect(swallowedClause('this enchantment, then mill three cards')).toBe(true);
    expect(swallowedClause('a creature, then return it to the battlefield')).toBe(true);
  });

  it('does not see one in a continued list', () => {
    expect(swallowedClause('each creature and each player')).toBe(false);
    expect(swallowedClause('flying and deathtouch')).toBe(false);
    expect(swallowedClause('each creature without flying and each planeswalker')).toBe(false);
    expect(swallowedClause('target artifact or enchantment')).toBe(false);
  });
});

describe('the guard sits in ONE place', () => {
  // Applied at the atom-build site rather than inside each template, so a
  // template added later inherits it instead of having to remember it. These
  // four are different templates reaching the same guard.
  it('catches it across unrelated atom kinds', () => {
    // (EDHREC cluster 161 — "… and you scry 1" now reads as the controller's
    // scry, the cluster-158 split; a second clause no template reads still
    // refuses the damage.)
    expect(kinds('deal 3 damage to any target and you draw cards equal to the number of Wizards in exile')).toEqual(['unparsed']); // damage
    expect(kinds('tap target creature and goad it')).toEqual(['unparsed']);                  // tapTarget
    expect(kinds('Exile target creature, then return it to the battlefield')).toEqual(['unparsed']); // exileTarget
    // The COUNTER template no longer reaches the guard: 0.7.15 ZJ narrowed its
    // capture to stop at this very boundary, so both halves are read. See the
    // describe below.
    expect(kinds('Put a lore counter on this artifact and scry 2')).toEqual(['counter', 'scry']);
  });

  // A named registry entry is an exact override and outranks the compiler, so
  // refusing the text costs nothing where one exists — Y'shtola Rhul is the
  // case in the corpus.
  it('does not take a card away from the registry', () => {
    const yshtola = {
      instanceId: 'g8_y', owner: 'player', name: "Y'shtola Rhul",
      typeLine: 'Legendary Creature — Cat Druid', counters: 0, tapped: false,
      rulesText: "At the beginning of your end step, exile target creature you control, then return it to the battlefield under its owner's control."
    };
    // The compiler refuses it; that is this guard working. The registry is what
    // keeps the card playable, and it is consulted before the compiler.
    expect(compileAbilities(yshtola).some(a =>
      (a.effects || []).every(e => e.kind === 'unparsed'))).toBe(true);
  });
});
