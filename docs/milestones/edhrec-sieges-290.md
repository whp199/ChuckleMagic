# EDHREC cluster 290 — Siege modes

A Siege chooses one of two modes as it enters ("As this enchantment enters,
choose Khans or Dragons."), and one mode of several was dead:
- Frostcliff Siege: "• Temur — Creatures you control get +1/+0 and have
  trample and haste.";
- Hollowmurk Siege: "• Sultai — Whenever a counter is put on a creature you
  control, draw a card. This ability triggers only once each turn.";
- Frontier Siege: "• Khans — At the beginning of each of your main phases,
  add {G}{G}.";
- Barrensteppe Siege: "• Mardu — At the beginning of your end step, if a
  creature died under your control this turn, each opponent sacrifices a
  creature of their choice.";
- Struggle for Project Purity: "• Brotherhood — At the beginning of your
  upkeep, each opponent draws a card. You draw a card for each card drawn
  this way.";
- Monastery Siege: "• Khans — At the beginning of your draw step, draw an
  additional card, then discard a card."

**The reads.**
- A static mode's line applies while it is the mode chosen, and no other
  bullet does: the statics rung reads "• Temur — …" for a Siege that chose
  Temur.
- "Whenever a counter is put on a creature you control" triggers on any
  kind of counter, put by anyone, once each turn when the card says so.
- The postcombat main phase begins with its own triggers, and "each of your
  main phases" triggers in both.
- Each creature's death is recorded under its controller for the turn, and
  "if a creature died under your control this turn" reads that record.
- "You draw a card for each card drawn this way" counts the opponents who
  drew; "draw an additional card, then discard a card" is a loot.

**Validation.** 10 focused tests:
- the reads of each Siege's modes;
- at three engine seats: Frostcliff Siege as Temur and as Jeskai; Hollowmurk
  Siege drawing for the first counter of the turn only;
- at three engine seats: Frontier Siege adding {G}{G} in both main phases,
  and nothing as Dragons; Barrensteppe Siege's edict only after its
  controller's creature died;
- at three engine seats: a death recorded under its controller; Struggle for
  Project Purity drawing three after each opponent drew one; Monastery Siege
  looting at the draw step.

The browser drive `scripts/drive-keywords-289-293.mjs` adds one flow: the
human casts Frontier Siege, chooses Khans in the mode question as it
enters, and has {G}{G} at the postcombat main phase.

Two pins gained the new facts: the phase-trigger events now include the
postcombat main phase, and a hand-built DESTROY_ALL state carries the
per-seat death record.

The full suite passes 14,698 tests plus one expected failure across
847 files. A fresh four-seat Practice game finishes in 98
seconds with zero stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,731 to 2,732
executable buckets and from 5,383 to 5,385 served rows (Frostcliff Siege,
Struggle for Project Purity); the supplied corpus from 550 to 551 served
rows (Hollowmurk Siege); the fixed top 1,000 and the presets are unchanged.
The top 5,000 goes from 4,079 to 4,080 executable buckets and from 8,242 to
8,248 served rows across the Sieges and Ninja Pizza, whose "At the
beginning of your second main phase" is the new phase's.

Not yet served: Mirrodin Besieged's "target opponent loses the game" inside
its condition, Struggle for Project Purity's rad counters, and Monastery
Siege's Dragons cost increase.

This is the second cluster toward 0.62.0. Arbitrary valid Commander deck
support remains in progress.
