// 0.4.2 Y1c — the mana abilities no rung was running.
//
// Two correct decisions produced one dead card class:
//
//   getManaProduction   skips any activation containing sacrifice/pay/discard/
//                       exile, so `solveManaPayment` can never sacrifice a
//                       creature to Ashnod's Altar on its own initiative just
//                       to pay for a spell. This exclusion MUST NOT be relaxed.
//   activatableAbilities excludes mana abilities, because `canRespond` reads
//                       that list and a mana ability uses no stack (CR 605.3),
//                       so it is not a response.
//
// Both are right. Between them, Lotus Petal and Ashnod's Altar were owned by
// nobody and did nothing at all. `orphanedManaAbilities` is the third rung,
// activated by hand and never by the solver.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { orphanedManaAbilities, manaAbilityProduction, activatableAbilities } from '../abilities';
import { getManaProduction } from '../../services/rules';

const card = (name, rulesText, typeLine = 'Artifact', manaCost = '{1}') =>
  ({ name, typeLine, manaCost, rulesText, instanceId: `t_${name}` });

const lotusPetal = card('Lotus Petal', '{T}, Sacrifice Lotus Petal: Add one mana of any color.', 'Artifact', '{0}');
const ashnods = card("Ashnod's Altar", 'Sacrifice a creature: Add {C}{C}.', 'Artifact', '{3}');
const phyrexianTower = card('Phyrexian Tower', '{T}: Add {C}.\n{T}, Sacrifice a creature: Add {B}{B}.', 'Land', '');
const solRing = card('Sol Ring', '{T}: Add {C}{C}.', 'Artifact', '{1}');
const forest = card('Forest', '({T}: Add {G}.)', 'Basic Land — Forest', '');
const llanowar = card('Llanowar Elves', '{T}: Add {G}.', 'Creature — Elf Druid', '{G}');

describe('Y1c — which abilities are orphans', () => {
  it('claims a sacrifice-for-mana ability', () => {
    expect(orphanedManaAbilities(lotusPetal)).toHaveLength(1);
    expect(orphanedManaAbilities(ashnods)).toHaveLength(1);
    expect(orphanedManaAbilities(phyrexianTower)).toHaveLength(1);
  });

  it('leaves the tap-flow sources alone — they already work', () => {
    [solRing, forest, llanowar].forEach(c => {
      expect(orphanedManaAbilities(c)).toHaveLength(0);
      expect(getManaProduction(c)).toBeTruthy();
    });
  });

  it('does NOT widen activatableAbilities — canRespond reads that list', () => {
    // A mana ability uses no stack (CR 605.3) and is never a response.
    [lotusPetal, ashnods, phyrexianTower].forEach(c => {
      expect(activatableAbilities(c)).toHaveLength(0);
    });
  });

  it('leaves getManaProduction refusing them, so the solver can never spend them', () => {
    // The load-bearing half: if this ever returns truthy, solveManaPayment
    // will sacrifice creatures on its own initiative to pay for spells.
    expect(getManaProduction(lotusPetal)).toBeNull();
    expect(getManaProduction(ashnods)).toBeNull();
  });

  it('still lets Phyrexian Tower keep its plain {T}: Add {C}', () => {
    expect(getManaProduction(phyrexianTower)).toBeTruthy();
  });
});

describe('Y1c — what the ability produces', () => {
  it('reads fixed symbols', () => {
    const [a] = orphanedManaAbilities(ashnods);
    expect(manaAbilityProduction(a)).toEqual({ mana: { C: 2 } });
  });

  it('reads a coloured pair', () => {
    const [a] = orphanedManaAbilities(phyrexianTower);
    expect(manaAbilityProduction(a)).toEqual({ mana: { B: 2 } });
  });

  it('reports "any color" rather than guessing one', () => {
    // Guessing the colour is the confident-wrong-answer failure this engine
    // exists to avoid; the caller must prompt.
    const [a] = orphanedManaAbilities(lotusPetal);
    expect(manaAbilityProduction(a)).toEqual({ anyColor: true });
  });

  it('refuses a variable amount rather than inventing a number', () => {
    const nykthos = card('Nykthos, Shrine to Nyx',
      '{2}, {T}: Choose a color. Add an amount of mana of that color equal to your devotion to that color.', 'Land', '');
    orphanedManaAbilities(nykthos).forEach(a => {
      const p = manaAbilityProduction(a);
      if (p) expect(p.mana).toBeUndefined();
    });
  });
});
