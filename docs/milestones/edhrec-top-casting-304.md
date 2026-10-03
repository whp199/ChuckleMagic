# EDHREC cluster 304 — Casting from the top of the library

Casting from the top of the library was served for any spell, a creature
type with lands, historic cards, creature spells and coven (clusters 176,
219, 262); these were dead:
- Conspicuous Snoop, Korlessa, Scale Singer, Emperor Mihail II and Hakoda,
  Selfless Commander: "You may cast Goblin (Dragon, Merfolk, Ally) spells
  from the top of your library.";
- Sigarda, Font of Blessings: "… Angel spells and Human spells …";
- Mm'menon, the Right Hand: "… artifact spells …";
- Thundermane Dragon: "You may cast creature spells with power 4 or greater
  from the top of your library. If you cast a creature spell this way, it
  gains haste until end of turn.";
- Glarb, Calamity's Augur: "You may play lands and cast spells with mana
  value 4 or greater from the top of your library.";
- Assemble the Players: "Once each turn, you may cast a creature spell with
  power 2 or less from the top of your library.";
- Fortune Teller's Talent (level 2): "As long as you've cast a spell this
  turn, you may play cards from the top of your library.";
- The Reality Chip: "As long as The Reality Chip is attached to a creature,
  you may play lands and cast spells from the top of your library." The
  engine served it already; the coverage report did not claim it.

**Reads.** A permission names the spells it admits by creature type, card
type, power or mana value. A cast from the top records the permission it
used: Thundermane Dragon's gives the creature haste until end of turn, and
Assemble the Players' is spent for the turn when nothing else allowed the
cast. A Class's permission counts from its level. "Play cards" includes
lands, and "as long as you've cast a spell this turn" is asked of the
turn's casts.

**Validation.** 10 focused tests:
- the reads;
- at three engine seats: each typed permission admits its own spells only,
  and The Reality Chip only while attached;
- at three engine seats: Fortune Teller's Talent at level 2 after a cast,
  not before and not at level 1, for spells and lands;
- at three engine seats: Thundermane Dragon's hasty Shivan Dragon, and
  Assemble the Players' one creature a turn.

The browser drive `scripts/drive-keywords-304-308.mjs` (scenario
`keywords-304-308`) plays three flows:
- the human casts the Goblin Guide from the top with Conspicuous Snoop;
- the human casts the Shivan Dragon from the top with Thundermane Dragon,
  and it has haste;
- with Fortune Teller's Talent at level 2, the human casts Lightning Bolt,
  then plays the Forest from the top.

The full suite passes 14,929 tests plus one expected failure across 861 files.
A fresh four-seat Practice game finishes in 162 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,409 to 5,410 served
rows (The Reality Chip); the fixed top 1,000, the presets and the supplied
corpus are unchanged. The top 5,000 goes from 8,344 to 8,355 served rows;
its 4,134 executable buckets are unchanged.

Not yet served: Case of the Locked Hothouse's solved permission, Gwenom,
Remorseless's life-paid casts, and the exile-and-cast digs (Improvisation
Capstone, Jodah, the Unifier).

This is the first cluster toward 0.65.0. Arbitrary valid Commander deck
support remains in progress.
