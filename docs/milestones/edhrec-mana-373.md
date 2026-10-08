# EDHREC cluster 373 — Mana grants and echoes

Mana lines that did nothing:
- Tyvar Kell: "Elves you control have "{T}: Add {B}."";
- Joraga Treespeaker at level 5: "Elves you control have "{T}: Add {G}{G}."";
- Brightcap Badger: "Each Fungus and Saproling you control has "{T}: Add
  {G}."";
- Path of Annihilation: "Eldrazi you control have "{T}: Add one mana of any
  color."";
- Ultima, Origin of Oblivion: "Whenever you tap a land for {C}, add an
  additional {C}.";
- Roxanne, Starfall Savant: "Whenever you tap an artifact token for mana, add
  one mana of any type that artifact token produced.";
- Zhur-Taa Druid: "Whenever you tap this creature for mana, it deals 1 damage
  to each opponent.".

**Reads.** A quoted mana ability granted to a creature type its controller
controls is read in the bare plural ("Elves", "Eldrazi") and for two types
("each Fungus and Saproling"), each word checked against the creature types
(a changeling has every one); the granted line is one more tap option of
each such creature, for every surface that pays mana. Ultima's extra {C}
rides only on its controller's lands tapped for {C}; Roxanne's echo only on
its controller's artifact tokens. Zhur-Taa Druid's damage is a trigger of
the tap itself, recorded as the Druid taps for mana and put on the stack
after.

**Validation.** 21 focused tests at three engine seats:
- Tyvar Kell's {B} on its controller's Llanowar Elves, none on a Grizzly
  Bears or an opponent's Elves;
- Joraga Treespeaker's {G}{G} for Elves at level 5, not at level 1;
- Brightcap Badger's {G} on a Thallid and a Saproling token, none on a
  Grizzly Bears;
- Path of Annihilation's any colour on an Eldrazi Spawn token;
- Ultima's {C}{C} from a Wastes, with a Forest's {G} and a Sol Ring's {C}{C}
  unchanged;
- Roxanne's doubled colour from an artifact token, with a Sol Ring's {C}{C}
  unchanged;
- Zhur-Taa Druid floating {G} and dealing 1 to each opponent.

The browser drive `scripts/drive-keywords-369-378.mjs` adds two flows:
- the human's Llanowar Elves paying {B} for Dark Ritual under Tyvar Kell;
- the human tapping Zhur-Taa Druid for mana and each opponent taking 1.

The full suite passes 16,311 tests plus one expected failure across 930 files.
A fresh four-seat Practice game finishes in 150 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,380 to 4,381
executable buckets and from 8,857 to 8,864 served rows.

Not yet served: Song of Freyalise's and Rain of Filth's mana grants until a
later turn, Squirrel Nest's granted token ability, Mm'menon's restricted {U},
Vorinclex, Voice of Hunger's frozen land, and Roxanne's Meteorite tokens.

This is the fifth of ten clusters toward 0.78.0. Arbitrary valid Commander
deck support remains in progress.
