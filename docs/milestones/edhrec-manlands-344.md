# EDHREC cluster 344 — Manlands and base sizes

Animations and base sizes that did nothing:
- Raging Ravine: "{2}{R}{G}: Until end of turn, this land becomes a 3/3 red
  and green Elemental creature with "Whenever this creature attacks, put a
  +1/+1 counter on it." It's still a land.";
- Den of the Bugbear: "{3}{R}: Until end of turn, this land becomes a 3/2
  red Goblin creature with "Whenever this creature attacks, create a 1/1 red
  Goblin creature token that's tapped and attacking." It's still a land.";
- Lair of the Hydra: "{X}{G}: Until end of turn, this land becomes an X/X
  green Hydra creature. It's still a land. X can't be 0.";
- Cactus Preserve: "{3}: Until end of turn, this land becomes an X/X green
  Plant creature with reach, where X is the greatest mana value among your
  commanders. It's still a land.";
- Llanowar Loamspeaker: "{T}: Target land you control becomes a 3/3
  Elemental creature with haste until end of turn. It's still a land.
  Activate only as a sorcery.";
- Allosaurus Shepherd: "{4}{G}{G}: Until end of turn, each Elf creature you
  control has base power and toughness 5/5 and becomes a Dinosaur in
  addition to its other creature types.";
- Jolrael, Mwonvuli Recluse: "{4}{G}{G}: Until end of turn, creatures you
  control have base power and toughness X/X, where X is the number of cards
  in your hand.";
- Biomass Mutation: "Creatures you control have base power and toughness
  X/X until end of turn.";
- Katara, Water Tribe's Hope: "Waterbend {X}: Creatures you control have
  base power and toughness X/X until end of turn. X can't be 0."

**Reads.** A manland may become an X/X, its X the activation's or "where X
is …", and X can't be 0. While it is a creature it has its quoted attack
trigger until end of turn: a +1/+1 counter on itself, or a tapped and
attacking token. A whole effect reads past a trailing "Activate only …" or
"X can't be 0." Base sizes until end of turn may cover one creature type,
which also becomes another, and may take X from a count or the cost. The
coverage probe now seats a commander in the command zone, as every
Commander game has, so "the greatest mana value among your commanders" can
size something.

**Validation.** 17 focused tests, most at three engine seats:
- the reads;
- Raging Ravine's counter as it attacks, and Den of the Bugbear's Goblin;
- Lair of the Hydra at X = 3, and Cactus Preserve as big as a commander of
  mana value 6;
- Llanowar Loamspeaker's Forest as a 3/3 Elemental with haste;
- Allosaurus Shepherd's Elves as 5/5 Dinosaurs with a Bear unchanged, and
  Jolrael's X/X from its controller's three cards;
- Biomass Mutation at X = 4 for its caster's creatures only;
- a human's Lair of the Hydra at X = 4, and nothing at X = 0.

The browser drive `scripts/drive-keywords-344-348.mjs` (scenario
`keywords-344-348`) plays two flows:
- the human's Raging Ravine animated and attacking gets a +1/+1 counter;
- the human's Allosaurus Shepherd makes their Llanowar Elves a 5/5
  Dinosaur.

The full suite passes 15,739 tests plus one expected failure across 901 files.
A fresh four-seat Practice game finishes in 116 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,785 to 2,786 executable
buckets and from 5,500 to 5,504 served rows (Allosaurus Shepherd, Lair of the
Hydra, Raging Ravine and Jolrael, Mwonvuli Recluse); the fixed top 1,000, the
presets and the supplied corpus are unchanged. The top 5,000 goes from 4,284
to 4,286 executable buckets and from 8,643 to 8,652 served rows.

Not yet served: Restless Spire's quoted first strike during its controller's
turn, Nissa, Who Shakes the World's lasting animation, and the copies that
become another creature (Silent Hallcreeper, Likeness Looter, Saheeli,
Sublime Artificer).

This is the first cluster toward 0.73.0. Arbitrary valid Commander deck
support remains in progress.
