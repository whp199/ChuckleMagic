# EDHREC cluster 255 — converge and ingest

Two mechanics:
- converge, on 28 Commander-legal cards, counts the colors of mana spent to
  cast the spell: "Converge — You draw X cards and lose X life, where X is
  the number of colors of mana spent to cast this spell.";
- ingest, on nine cards: "Ingest (Whenever this creature deals combat
  damage to a player, that player exiles the top card of their library.)".

Before this cluster, four converge cards and four ingest cards counted as
working.

**Converge.** The cast paths already counted the colors a payment spent,
for sunburst. That count is now an X for converge's instructions:
- draws and life (Painful Truths, Together as One, Brilliant Spectrum,
  Radiant Epicure);
- a targeted discard (Arcane Omens);
- tokens per color (Unified Front, Sweep the Skies);
- damage (Radiant Flames, Kaleidoscorch, Archaic's Agony);
- counters on a target (Infuse with the Elements).

A permanent keeps the count from its cast for its entry triggers: Radiant
Epicure drains each opponent by it as it enters. "This creature enters
with a +1/+1 counter on it for each color of mana spent to cast it" now
reads as the entry seed it already was (sunburst's), on eight creatures and
Prism Array. Glinting Creeper's "two +1/+1 counters … for each color" had
been read as a flat two; it now gets two per color.

The "Converge —" ability word is now dropped before a spell's instruction
is read. While it stayed in, Together as One lost its draw without a word.

Three cards bound a target by the count: Prismatic Ending, Exert Influence
and Sundering Archaic. No target rule reads that bound, so these
sentences are now refused instead of aimed at any target. Sundering
Archaic's entry exile had been reaching every nonland permanent of an
opponent.

**Ingest** compiles to its combat-damage trigger; the damaged player exiles
the top card of their library.

**Validation.** 10 focused tests:
- the reads, with the refused bound;
- Painful Truths at three engine seats, with three colors and with one;
- Tajuru Stalwart, Unified Front and Arcane Omens;
- Radiant Epicure's entry drain;
- Glinting Creeper's two counters per color;
- ingest at three engine seats.

The browser drive casts Painful Truths with white, blue and black mana: it
draws three cards and loses 3 life.

The full suite passes 14,207 tests plus one expected failure across 812
files. A fresh four-seat Practice game finishes in 111 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The coverage comparison now counts unserved
rows, so a line moved out of the ability rows (Crystalline Crawler's
converge seed) is not taken for a lost row. The top 3,000 goes from 2,677
to 2,678 executable buckets (Painful Truths), with 5,269 of 5,909 served
rows. Measured on their own:
- 17 of the 28 converge cards execute (4 before), with 24 of 36 rows
  served (the entry seeds are no longer ability rows);
- all 9 ingest cards execute (4 before), with 26 of 28 rows served (17
  before).

Not yet served:
- the colors-bounded targets (Prismatic Ending, Exert Influence, Sundering
  Archaic);
- Bring to Light's search by the count, Uncle's Musings' "up to X" return
  and Transcendent Archaic's loot;
- Snarl Song's counters on the tokens it made, Roilmage's Trick's -X/-0,
  Wildgrowth Archaic's and Magmablood Archaic's spell triggers, and
  Archaic's Agony's excess-damage exile;
- the Eldrazi processors' other text.

This is the second cluster toward 0.55.0. Arbitrary valid Commander deck
support remains in progress.
