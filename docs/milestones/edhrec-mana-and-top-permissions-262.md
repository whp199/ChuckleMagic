# EDHREC cluster 262 — any-color mana and casting from the top

Four top-3,000 cards print a standing permission the engine did not read:
- Chromatic Orrery: "You may spend mana as though it were mana of any
  color.";
- Mycosynth Lattice: "Players may spend mana as though it were mana of any
  color.";
- Crystal Skull, Isu Spyglass: "You may play historic lands and cast
  historic spells from the top of your library.";
- Augur of Autumn: "Coven — As long as you control three or more creatures
  with different powers, you may cast creature spells from the top of your
  library."

**Any-color mana.** The mana solver now reads the standing permission
(`engine/manaSpendingPermission.js`). When the payer controls an Orrery,
or any board has a Lattice, every colored pip of the cost may be paid with
mana of any color, for spells and abilities alike. A {C} pip still needs
colorless mana. The human's solver is now handed every opponent's board, so
a Lattice in any seat counts.

**From the top of the library.**
- Crystal Skull's historic permission covers artifacts, legendaries and
  Sagas: their spells may be cast from the top, and its historic lands
  played from there on every land-play path.
- Augur of Autumn's creature permission holds while its controller has
  three or more creatures with different powers. Its "You may play lands
  from the top of your library" was already read.

**Validation.** 9 focused tests:
- the reads;
- Lightning Bolt paid with colorless mana under an Orrery at three engine
  seats, and refused without one;
- the solver with a Lattice on an opponent's board, an opponent's Orrery
  (no help) and the colorless pip;
- Crystal Skull's historic spells and lands;
- Augur of Autumn's coven at three engine seats.

The browser drive casts Lightning Bolt with only Chromatic Orrery's
colorless mana and kills a Grizzly Bears.

The full suite passes 14,273 tests plus one expected failure across 819
files. A fresh four-seat Practice game finishes in 192 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,272 to 5,276 served
rows: Augur of Autumn, Chromatic Orrery, Crystal Skull and Mycosynth
Lattice's mana line. Its executable buckets are unchanged at 2,681, since
these cards already counted through their other abilities.

Not yet served: Mycosynth Lattice's artifact and colorless lines, Agatha's
Soul Cauldron's and Drana and Linvala's activation-only permissions, Case
of the Locked Hothouse's "Solved" permission, and Gwenom's attack-turn
permission.

This is the fourth cluster toward 0.56.0. Arbitrary valid Commander deck
support remains in progress.
