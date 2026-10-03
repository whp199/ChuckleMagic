# EDHREC cluster 311 — Counterspells

Counters were served with their printed filters, the exile and suspend
riders and the unless-pay tax on spells; these did nothing:
- Memory Lapse and Remand: the countered spell goes on top of its owner's
  library, or into its owner's hand (Remand then draws a card);
- Render Silent: "Its controller can't cast spells this turn.";
- Reject Imperfection: "If that spell's mana value was 3 or less,
  proliferate.";
- Dazzling Denial: "If you control a Bird, counter that spell unless its
  controller pays {4} instead.";
- Spell Stutter: "{2} plus an additional {1} for each Faerie you control";
- Spellstutter Sprite: "counter target spell with mana value X or less,
  where X is the number of Faeries you control";
- Malevolent Hermit, Vodalian Hexcatcher and Frontline Medic: activated
  counters that tax ("Counter target spell with {X} in its mana cost unless
  its controller pays {3}");
- Tale's End ("activated ability, triggered ability, or legendary spell")
  and Spider-Sense ("instant spell, sorcery spell, or triggered ability");
- Mana Sculpt: Mana Drain's delayed mana, only with a Wizard.

**Reads.** A counter's riders fold onto it: another destination for the
countered card (an exile the spell's own cast imposes still wins), a lock
on its controller's spells for the turn, a proliferate read off the
target's mana value, and a Bird's larger tax. A tax may grow by a count of
the counter's controller's creatures. Filters admit triggered abilities
only, legendary spells, spells with {X} in their cost, and mana values
bounded by the Faeries their caster controls. An activated tax resolves
through the spells' rung. Mana Sculpt's "amount of mana spent" is read as
the countered spell's mana value, as Mana Drain's is.

**Validation.** 20 focused tests, most at three engine seats:
- the reads and the new filters;
- Memory Lapse, Remand with its draw, and Render Silent's lock on the
  caster only; Reject Imperfection's proliferate for Divination and not for
  Shivan Dragon;
- Dazzling Denial paid at {2} and refused at {4} beside a Bird, and Spell
  Stutter's {3} with one Faerie; Spellstutter Sprite's entry countering
  Lightning Bolt;
- Malevolent Hermit's sacrifice countering Divination, and Mana Sculpt's
  delayed mana with a Wizard only.

The browser drive `scripts/drive-keywords-309-313.mjs` adds two flows:
- the human's Memory Lapse puts the AI's Divination on top of its library;
- with Birds of Paradise out, the human's Dazzling Denial asks {4}, and the
  AI's Divination is countered.

The full suite passes 15,046 tests plus one expected failure across 868 files.
A fresh four-seat Practice game finishes in 118 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,421 to 5,422 served
rows (Spider-Sense); the fixed top 1,000, the presets and the supplied corpus
are unchanged. The top 5,000 goes from 4,153 to 4,164 executable buckets and
from 8,404 to 8,417 served rows.

Not yet served: Kozilek, the Great Distortion's discard-sized counter,
Spider-Sense's web-slinging, Frontline Medic's battalion, and the modal
counters (Mystic Confluence, Decisive Denial, Quandrix Command).

This is the third cluster toward 0.66.0. Arbitrary valid Commander deck
support remains in progress.
