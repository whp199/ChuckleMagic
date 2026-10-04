# EDHREC cluster 348 — Abilities lost

Effects that take every ability away for a while, which did nothing:
- Turn to Frog: "Until end of turn, target creature loses all abilities and
  becomes a blue Frog with base power and toughness 1/1." (and Ovinize's,
  Humble's "has base power and toughness 0/1");
- Sudden Spoiling: "Until end of turn, creatures target player controls lose
  all abilities and have base power and toughness 0/2.";
- Polymorphist's Jest: "Until end of turn, each creature target player
  controls loses all abilities and becomes a blue Frog with base power and
  toughness 1/1.";
- Merfolk Trickster: "When this creature enters, tap target creature an
  opponent controls. It loses all abilities until end of turn.";
- Azure Beastbinder: "Whenever this creature attacks, up to one target
  artifact, creature, or planeswalker an opponent controls loses all
  abilities until your next turn. If it's a creature, it also has base power
  and toughness 2/2 until your next turn."

**Reads.** The loss is an entry in the permanent's temporary characteristics.
The rules engine reads it the way it reads a transform Aura's (Darksteel
Mutation's), so keywords, triggered, activated and static abilities all go
(an anthem stops, a dragon can't firebreathe). The entry can also set the
colour, replace the creature types (a Frog keeps its card types), and set a
base size. It ends with the turn, or at its caster's next turn, when the sweep
for temporary characteristics clears it. An ability granted after the loss
still applies (Giant Growth on a Frog). The table's card preview now says
when a permanent has lost all its abilities and shows its type, for these
effects and for the transform Auras alike.

**Validation.** 17 focused tests, most at three engine seats:
- the reads;
- Turn to Frog's 1/1 blue Frog without flying, a Serra Angel again after
  the turn;
- Sudden Spoiling's 0/2 creatures with Benalish Marshal's anthem gone and
  Shivan Dragon unable to activate, the caster's own creature untouched;
- Polymorphist's Jest's Frogs, and a Giant Growth on one afterwards;
- Merfolk Trickster's tapped Serra Angel without flying until the turn ends;
- Azure Beastbinder's Sol Ring still without abilities after the end of the
  turn;
- a human's Turn to Frog on an engine seat's Shivan Dragon.

The browser drive `scripts/drive-keywords-344-348.mjs` adds two flows:
- the human aims Turn to Frog at the AI's Serra Angel, whose hover preview
  says it has lost all its abilities until end of turn and is now a Frog;
- the human aims Polymorphist's Jest at AI2, whose Shivan Dragon and
  Llanowar Elves become Frogs.

The full suite passes 15,818 tests plus one expected failure across 905 files.
A fresh four-seat Practice game finishes in 140 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,791 to 2,792 executable
buckets and from 5,509 to 5,510 served rows (Sudden Spoiling); the fixed top
1,000, the presets and the supplied corpus are unchanged. The top 5,000 goes
from 4,299 to 4,301 executable buckets and from 8,671 to 8,674 served rows.

Not yet served: Final Showdown's "Choose a creature you control" mode,
Dress Down's static "Creatures lose all abilities", and Tishana's
Tidebinder's loss for as long as it stays.

This is the fifth cluster toward 0.73.0. Arbitrary valid Commander deck
support remains in progress.
