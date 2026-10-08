# EDHREC cluster 416 — Abilities of exiled cards

The activated abilities of the creature cards a source exiled, linked to it:
- Agatha's Soul Cauldron: "You may spend mana as though it were mana of any
  color to activate abilities of creatures you control." / "Creatures you
  control with +1/+1 counters on them have all activated abilities of all
  creature cards exiled with Agatha's Soul Cauldron." / "{T}: Exile target
  card from a graveyard. When a creature card is exiled this way, put a +1/+1
  counter on target creature you control.";
- Hazel's Brewmaster: "Foods you control have all activated abilities of all
  creature cards exiled with this creature.".

**Reads.** A source whose text reads the cards "exiled with" it links its
graveyard exiles to itself (CR 607.2a), so the Cauldron and the Brewmaster
know which cards they exiled. Cluster 415's borrowing now gives those
creature cards' printed activated abilities to other hosts: the Cauldron's
controller's creatures with +1/+1 counters, the Brewmaster's controller's
Foods. "When a creature card is exiled this way, …" is a reflexive trigger
that goes on the stack after the exile, its target announced. Under the
Cauldron, the coloured pips of its controller's creatures' activation costs
take any mana.

**Validation.** 9 focused tests at three engine seats:
- the Cauldron exiling an opponent's Prodigal Sorcerer linked to it,
  countering its controller's Grizzly Bears, and the Bears pinging with the
  Sorcerer's ability; no ability without the counter;
- a Frozen Shade's {B} taking any mana under the Cauldron, and not without;
- the Brewmaster's entry exiling a Prodigal Sorcerer and its Food pinging.

The browser drive `scripts/drive-keywords-409-418.mjs` (scenario
`keywords-409-418`) adds two flows:
- the human's Cauldron exiles AI's Prodigal Sorcerer, counters their Grizzly
  Bears, and the Bears ping AI;
- the human's attacking Brewmaster exiles AI's Prodigal Sorcerer, and its
  Food pings AI.

The full suite passes 17,053 tests plus one expected failure across 973 files.
A fresh four-seat Practice game finishes in 101 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,830 to 2,831 executable
buckets and from 5,586 to 5,590 served rows (Agatha's Soul Cauldron, Hazel's
Brewmaster); the fixed top 1,000, the presets and the supplied corpus are
unchanged. The top 5,000 goes from 4,502 to 4,503 executable buckets and from
9,096 to 9,100 served rows.

Not yet served: Conspicuous Snoop's abilities of the top card of its
controller's library, and borrowed mana abilities.

This is the eighth of ten clusters toward 0.82.0. Arbitrary valid Commander
deck support remains in progress.
