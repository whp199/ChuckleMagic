# EDHREC cluster 406 — Types

What a permanent's types become:
- Planar Nexus: "This land is every nonbasic land type.";
- Mycosynth Lattice: "All permanents are artifacts in addition to their
  other types.";
- Eluge, the Shoreless Sea: "Whenever Eluge enters or attacks, put a flood
  counter on target land. It's an Island in addition to its other types for
  as long as it has a flood counter on it.";
- Ultima, Origin of Oblivion: "Whenever Ultima attacks, put a blight counter
  on target land. For as long as that land has a blight counter on it, it
  loses all land types and abilities and has "{T}: Add {C}."".

**Reads.** The statics scan adds every nonbasic land type (Cave, Cloud,
Desert, Gate, Lair, Locus, Mine, Power-Plant, Sphere, Tower, Town and
Urza's) to a land that is all of them, and Artifact to every permanent on
every battlefield under Mycosynth Lattice. A land can keep a type grant for
as long as a counter is on it: an Island while it has a flood counter, or no
land types or abilities and a {C} mana ability while it has a blight
counter. The grant is that object's, gone when it changes zones. An engine
seat floods its own lands. Cluster 405's "return the exiled card to its
owner's hand" is read only on a card that imprints: Champions of the
Perfect's leave trigger, whose card is beheld rather than imprinted, is
unread again.

**Validation.** 13 focused tests at three engine seats:
- Planar Nexus carrying every nonbasic land type and no basic one;
- Mycosynth Lattice making Grizzly Bears and a Forest artifacts on either
  side, and nothing without it;
- Eluge flooding its controller's Forest into an Island, and the Island
  going with the counter;
- Ultima's attack leaving an opponent's Mountain without its type, tapping
  for {C} where it tapped for {R};
- Champions of the Perfect's leave return unread, Ugin's Labyrinth's read.

The browser drive `scripts/drive-keywords-399-408.mjs` (scenario
`keywords-399-408`) adds two flows:
- the human's attacking Ultima puts a blight counter on AI's Mountain;
- the human casts Eluge and floods their Forest, an Island while the
  counter stays.

The full suite passes 16,943 tests plus one expected failure across 963 files.
A fresh four-seat Practice game finishes in 133 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,822 to 2,823 executable
buckets and from 5,572 to 5,574 served rows (Mycosynth Lattice and Planar
Nexus); the fixed top 1,000, the presets and the supplied corpus are
unchanged. The top 5,000 goes from 4,487 to 4,488 executable buckets and from
9,065 to 9,068 served rows.

Not yet served: Mycosynth Lattice's colorless cards, Encroaching Mycosynth's
and Biotransference's spells and cards outside the battlefield, Multiversal
Passage's chosen basic land type, and Eluge's discount for flooded lands.

This is the eighth of ten clusters toward 0.81.0. Arbitrary valid Commander
deck support remains in progress.
