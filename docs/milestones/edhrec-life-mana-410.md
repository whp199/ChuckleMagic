# EDHREC cluster 410 — Life for mana

Paying life instead of coloured mana:
- K'rrik, Son of Yawgmoth: "For each {B} in a cost, you may pay 2 life
  rather than pay that mana.";
- the Defilers (Defiler of Vigor, Faith, Dreams, Flesh and Instinct): "As an
  additional cost to cast green permanent spells, you may pay 2 life. Those
  spells cost {G} less to cast if you paid life this way. This effect
  reduces only the amount of green mana you pay." (each its own colour);
- Arena of Glory's current wording: "{R}, {T}, Exert this land: Add {R}{R}.
  If any of that mana is spent on a creature spell, it gains haste until end
  of turn.".

**Reads.** A grant turns a coloured pip of a cost into a Phyrexian one: its
colour or 2 life. The mana solver, an engine seat's payment and the human's
payment chooser already pay those. K'rrik converts every {B} of every cost
its controller pays, spells and activated abilities alike. A Defiler
converts one pip of its colour on a permanent spell of that colour; each
Defiler is its own. Arena of Glory's haste rider reads "any of that mana" as
it read "that mana".

**Validation.** 13 focused tests at three engine seats:
- K'rrik making Vampire Nighthawk's {B}{B} and Frozen Shade's {B} payable
  with life, never an opponent's;
- an engine seat casting Vampire Nighthawk under K'rrik with one colourless
  mana and 4 life;
- Defiler of Vigor converting one {G} of Grizzly Bears and of Troll Ascetic,
  none of Giant Growth or Hill Giant; Defiler of Faith only white's;
- an engine seat casting Grizzly Bears under Defiler of Vigor with one
  colourless mana and 2 life;
- Arena of Glory's current wording granting haste.

The browser drive `scripts/drive-keywords-409-418.mjs` (scenario
`keywords-409-418`) adds two flows:
- the human casts Vampire Nighthawk under K'rrik with one colourless mana,
  choosing 2 life for each {B} in the payment chooser;
- the human casts Grizzly Bears under Defiler of Vigor with one colourless
  mana and 2 life; the Defiler's cast trigger resolves first and puts its
  counter on the Defiler.

The full suite passes 16,993 tests plus one expected failure across 967 files.
A fresh four-seat Practice game finishes in 87 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,576 to 5,578 served
rows (K'rrik, Son of Yawgmoth, Defiler of Vigor); the fixed top 1,000, the
presets and the supplied corpus are unchanged. The top 5,000 goes from 9,077
to 9,083 served rows; its 4,493 executable buckets are unchanged.

Not yet served: Demon of Fate's Design's enchantment cast for life, and
Nashi's and Gwenom's spells cast for life.

This is the second of ten clusters toward 0.82.0. Arbitrary valid Commander
deck support remains in progress.
