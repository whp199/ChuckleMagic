# EDHREC cluster 392 — Cascade, storm and Treasure mana

Cascade and storm granted by a permanent, and spells a Treasure's mana paid
for:
- Maelstrom Nexus: "The first spell you cast each turn has cascade.";
- Wildsear, Scouring Maw: "Enchantment spells you cast from your hand have
  cascade.";
- Rain of Riches: "The first spell you cast each turn that mana from a
  Treasure was spent to cast has cascade.";
- Prismari, the Inspiration: "Instant and sorcery spells you cast have
  storm.";
- Alchemist's Talent: "Whenever you cast a spell, if mana from a Treasure was
  spent to cast it, this Class deals damage equal to that spell's mana value
  to each opponent.".

**Reads.** A permanent can give cascade to its controller's first spell each
turn, to the spells of one card type they cast from their hand, or to the
first spell each turn that a Treasure's mana paid for. A permanent can give
instants and sorceries storm, one copy for each spell cast before it this
turn. A cast remembers whether its payment used a Treasure, for the engine
seats and the human alike, and a cast trigger can ask it. Reminder text never
reads as a cast trigger: Prismari's explanation of storm no longer stacks a
trigger above every spell its controller casts.

**Validation.** 15 focused tests at three engine seats:
- Maelstrom Nexus cascading a first Grizzly Bears but not a second spell,
  and nothing without it;
- Wildsear cascading a Rancor cast from the hand but not a Grizzly Bears;
- Rain of Riches cascading a Lightning Bolt paid with a Treasure, even after
  an ordinary spell, but not one paid from the pool or a second
  Treasure-paid one;
- Prismari giving a Shock cast after two other spells one storm trigger of
  two copies, and the three dealing 6 damage in all, but no storm to a
  creature spell;
- Alchemist's Talent at level 3 dealing 1 damage to each opponent for a
  Treasure-paid Lightning Bolt, and none for a Bolt paid from the pool.

The browser drive `scripts/drive-keywords-389-398.mjs` adds two flows:
- the human's Grizzly Bears, their first spell, cascading through Maelstrom
  Nexus into Llanowar Elves;
- the human's Pacifism cascading through Wildsear into Llanowar Elves.

The full suite passes 16,714 tests plus one expected failure across 949 files.
A fresh four-seat Practice game finishes in 175 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,554 to 5,555 served
rows (Alchemist's Talent); the fixed top 1,000, the presets and the supplied
corpus are unchanged. The top 5,000 goes from 4,452 to 4,454 executable
buckets and from 9,006 to 9,007 served rows.

Not yet served: mana floated from a Treasure before a cast, which the cast
does not remember as a Treasure's.

This is the fourth of ten clusters toward 0.80.0. Arbitrary valid Commander
deck support remains in progress.
