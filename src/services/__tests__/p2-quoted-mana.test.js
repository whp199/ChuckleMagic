// 0.7.0 P2(b) — a QUOTED ability belongs to something else, and does not make
// the card printing it a mana source.
//
// Imprisoned in the Moon is an Aura reading:
//
//   Enchanted permanent is a colorless land with "{T}: Add {C}" and loses all
//   other card types and creature types.
//
// `getManaProduction` splits a line on the colon. That handed it an activation
// half ending `... a colorless land with "{T}` and an effect half beginning
// `Add {C}"`, both of which passed every test it makes — so the AURA tapped for
// a free {C}, and `solveManaPayment` put it in the tap plan. The mana was real
// and spendable, on a permanent that produces none.
//
// Measured across all 709 cards in the corpus cache, this guard changes exactly
// one of them. Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { getManaProduction } from '../rules';

const card = (name, typeLine, rulesText) => ({
  instanceId: `p2b_${name.replace(/\W/g, '')}`, name, typeLine, rulesText
});

const colors = (card) => {
  const m = getManaProduction(card);
  if (!m) return null;
  return m.options.map(o => Object.entries(o.bundle).filter(([, v]) => v > 0)
    .map(([k, v]) => `${k}${v}`).join('')).join('|');
};

describe('P2(b) — an Aura granting a mana ability does not gain one', () => {
  it('Imprisoned in the Moon produces nothing', () => {
    expect(getManaProduction(card('Imprisoned in the Moon', 'Enchantment — Aura',
      'Enchant permanent\nEnchanted permanent is a colorless land with "{T}: Add {C}" and loses all other card types and creature types.'
    ))).toBeNull();
  });

  it('the same refusal holds for any quoted grant, whoever prints it', () => {
    // The narrowing direction, deliberately. Turning the enchanted permanent
    // INTO a mana land needs CR 613 layers and is honestly out of reach; what
    // must not happen is the Aura paying for spells in the meantime.
    expect(getManaProduction(card('Probe Aura', 'Enchantment — Aura',
      'Enchanted creature has "{T}: Add {G}{G}".'))).toBeNull();
  });
});

describe('P2(b) — every real mana source is untouched', () => {
  it('artifacts, lands and creatures still produce what they print', () => {
    expect(colors(card('Sol Ring', 'Artifact', '{T}: Add {C}{C}.'))).toBe('C2');
    expect(colors(card('Arcane Signet', 'Artifact',
      '{T}: Add one mana of any color in your commander\'s color identity.')))
      .toBe('W1|U1|B1|R1|G1');
    expect(colors(card('Command Tower', 'Land',
      '{T}: Add one mana of any color in your commander\'s color identity.')))
      .toBe('W1|U1|B1|R1|G1');
    expect(colors(card('Llanowar Elves', 'Creature — Elf Druid', '{T}: Add {G}.'))).toBe('G1');
  });

  it('a basic land, whose mana comes from its type line, is unaffected', () => {
    expect(colors(card('Forest', 'Basic Land — Forest', '({T}: Add {G}.)'))).toBe('G1');
  });

  it('a Treasure-token reminder was already refused, by the sacrifice filter', () => {
    // These four carry a quoted "{T}, Sacrifice this artifact: Add one mana of
    // any color." in reminder text. They were never mana sources — the
    // activation-cost filter caught them — so this guard is not what stops them
    // and the test says so, rather than crediting the wrong line.
    expect(getManaProduction(card('Big Score', 'Instant',
      'Discard a card, then draw two cards. Create two Treasure tokens. (They\'re artifacts with "{T}, Sacrifice this artifact: Add one mana of any color.")'
    ))).toBeNull();
  });
});
