# EDHREC cluster 274 — mana that remembers how it was spent

Mana abilities whose production carries a rider for the spell it pays for.
Most of these cards counted as served, but only their mana worked:
- Pyromancer's Goggles and Primal Wellspring: "When that mana is spent to
  cast a (red) instant or sorcery spell, copy that spell and you may choose
  new targets for the copy.";
- Path of Ancestry: "When that mana is spent to cast a creature spell that
  shares a creature type with your commander, scry 1.";
- Cavern of Souls and Delighted Halfling: "Spend this mana only to cast …,
  and that spell can't be countered.";
- Carnelian Orb of Dragonkind: "If that mana is spent on a Dragon creature
  spell, it gains haste until end of turn.";
- Biophagus: "If this mana is spent to cast a creature spell, that creature
  enters with an additional +1/+1 counter on it.";
- Hall of the Bandit Lord ("it gains haste", without "until end of turn")
  and Boseiju, Who Shelters All ("that spell can't be countered"), whose
  rows did not parse at all.

**The rider rides the mana** (`engine/spentMana.js`). A floating lot keeps
it, and so does a source the payment solver taps: the solver tracks such a
source like a floating lot. It records the rider only when its mana reaches
the spell, not an activation cost, and tries a rider-bearing option first.
It checks a restricted rider lot against its own source, so Cavern of
Souls' chosen type still applies.

**The cast carries it out** (`engine/castRiders.js`). The cast narrows the
riders to those its spell meets: colour, creature type, or a type shared
with the caster's commander. As the spell goes on the stack:
- haste is the cast-haste stamp its entry reads;
- "can't be countered" is the stack item's stamp;
- the copy is a copy trigger above the spell (the replicate shape);
- the scry is a trigger above it that scries for the caster;
- the counter is the extra +1/+1 the creature enters with.

Engine cards made from Scryfall data now carry their colour identity, as an
imported card does, so a commander's identity reads in tests and drives.

**Validation.** 13 focused tests:
- the reads: each rider, on the mana atom and on the solver's options;
- Pyromancer's Goggles at three engine seats: a Lightning Bolt it pays for
  is copied, a Divination is not;
- Path of Ancestry, Carnelian Orb and Biophagus at three engine seats: the
  scry for an Elf under an Elf commander and none for the Bears; haste for
  Shivan Dragon and none for the Hill Giant; the Bears' extra counter;
- Boseiju and Hall of the Bandit Lord floated by hand at three engine seats:
  Divination can't be countered, and the Bears have haste;
- Cavern of Souls named Elf and Delighted Halfling at three engine seats:
  the Visionary and a legendary creature can't be countered, and the
  Halfling's mana can't pay for the Bears.

The browser drive `scripts/drive-keywords-274-278.mjs` (scenario
`keywords-274-278`) has three flows:
- Pyromancer's Goggles pays for Lightning Bolt, and the human aims the copy
  at the Llanowar Elves;
- Cavern of Souls named Elf makes the Elvish Visionary uncounterable;
- Path of Ancestry under an Elf commander: the human scries 1.

The full suite passes 14,451 tests plus one expected failure across 831
files. A fresh four-seat Practice game finishes in 156 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,326 to 5,328 served
rows (Boseiju and Hall of the Bandit Lord); the other cards here were
already counted, and now do what they were counted for. The fixed top
1,000, the presets and the supplied corpus are unchanged.

Not yet served: Primal Amulet's transformation ("you may remove those
counters and transform it"), so Primal Wellspring cannot yet be reached in
play.

This is the first cluster toward 0.59.0. Arbitrary valid Commander deck
support remains in progress.
