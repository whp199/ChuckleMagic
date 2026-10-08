# EDHREC cluster 397 — One-line effects

Single lines one step from what the engine already read:
- Welding Jar: "Sacrifice this artifact: Regenerate target artifact.";
- Ioreth of the Healing House: "{T}: Untap two other target legendary
  creatures.";
- Overmaster: "The next instant or sorcery spell you cast this turn can't be
  countered.";
- Ajani, Strength of the Pride: "+1: You gain life equal to the number of
  creatures you control plus the number of planeswalkers you control." and
  "0: If you have at least 15 life more than your starting life total, exile
  Ajani and each artifact and creature your opponents control.";
- Wakening Sun's Avatar: "When this creature enters, if you cast it from your
  hand, destroy all non-Dinosaur creatures.";
- The Endstone: "At the beginning of your end step, your life total becomes
  half your starting life total, rounded up.";
- Stinkweed Imp: "Whenever this creature deals combat damage to a creature,
  destroy that creature.".

**Reads.** A regeneration shield can go on any artifact. An untap can take a
number of other legendary creatures. The next-spell shield can wait for an
instant or sorcery, past the creature spells cast before it. An amount can be
the sum of two counts. A loyalty ability can do nothing unless its controller
is far enough over their starting life. "If you cast it from your hand" on an
entering creature reads its cast. A life total can be set from its starting
total. The coverage measure now hands a damage trigger the creature it
damaged, as the game does.

**Validation.** 21 focused tests at three engine seats:
- Welding Jar's shield keeping an Ornithopter on the battlefield, tapped,
  through a destroy;
- Ioreth untapping Isamaru and Gaddock Teeg but not a Grizzly Bears;
- Overmaster's shield passing over a Grizzly Bears and landing on a Lightning
  Bolt;
- Ajani gaining 3 life for two creatures and itself, and exiling itself and
  an opponent's Grizzly Bears and Ornithopter at 55 life, but not at 50;
- Wakening Sun's Avatar destroying Grizzly Bears and Hill Giant but not
  Ripjaw Raptor when cast, and nothing when put onto the battlefield;
- The Endstone setting its controller to 20 life from 33 and from 12;
- Stinkweed Imp destroying the Hill Giant it blocked.

The browser drive `scripts/drive-keywords-389-398.mjs` adds two flows:
- the human's Welding Jar shielding their Ornithopter;
- the human's Ajani +1 gaining 3 life.

The full suite passes 16,798 tests plus one expected failure across 954 files.
A fresh four-seat Practice game finishes in 134 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,557 to 5,558 served
rows (Ioreth of the Healing House); the fixed top 1,000, the presets and the
supplied corpus are unchanged. The top 5,000 goes from 4,462 to 4,466
executable buckets and from 9,020 to 9,028 served rows.

Not yet served: Cornered by Black Mages' token after its edict, Soul's Fire's
damage to any target, and Tinder Wall's "target creature it's blocking".

This is the ninth of ten clusters toward 0.80.0. Arbitrary valid Commander
deck support remains in progress.
