# EDHREC cluster 516 — One creature, or all of a player's

Galadriel's Dismissal: "Kicker {2}{W} … Target creature phases out. If this
spell was kicked, each creature target player controls phases out instead."

**Reads.** Unkicked, the spell targets one creature and it phases out.
Kicked, it targets a player and no creature (the targets follow the text
the kick selects, CR 601.2c), and as it resolves every creature that player
controls then phases out, a land creature included, with what is attached
to them (CR 702.26g); they phase in as that player's next untap step
begins. A target player who has gained hexproof or left the game makes it
fizzle. The human answers the kicker question, then picks a player from the
player picker. An engine seat kicks whenever it can pay the extra {2}{W}
(buyback's posture), aimed at the opponent who controls the most creatures;
unkicked, or with no such opponent to aim at, it aims at the opposing
creature with the greatest power, and with no opposing creature it holds
the card. It casts in its own main phase, so what phases out can't block
that turn. A seat's cast may now carry `kicked` for any card that prints a
Kicker cost (validated, the cost charged); the engine seat kicks only this
card.

**Validation.** 16 focused tests at three engine seats:
- the phase-out read, aimed at a creature unkicked and at a player kicked;
- with {2}{W} more an engine seat kicks at the opponent with the most
  creatures: its Grizzly Bears (with Rancor), Craw Wurm and Dryad Arbor
  phase out, its Sol Ring and another opponent's Hill Giant stay;
- with {W} alone it phases out the opposing Craw Wurm; with no opposing
  creature it holds the card;
- the human, kicked, is offered every player but a hexproof one, and the
  creatures come back, Rancor still on the Bears, as that player's turn
  begins; unkicked it takes one creature, kicked at themselves their own;
- a target player who gains hexproof first: it fizzles;
- the validator holds a kicked cast to a player and a printed one to a
  creature, and refuses a kick on a card with no kicker.

The browser drive `scripts/drive-keywords-509-518.mjs` (scenario
`keywords-509-518`) adds one flow: the human pays the kicker and picks AI
from the player picker; AI's Grizzly Bears, with its Rancor, and Craw Wurm
phase out, and its Sol Ring stays.

The full suite passes 17,687 tests plus one expected failure across 1,073
files. A fresh four-seat Practice game finishes in 139 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,856 to 2,857 executable
buckets and from 5,645 to 5,646 served rows (Galadriel's Dismissal); the fixed
top 1,000, the presets and the supplied corpus are unchanged. The top 5,000
goes from 4,565 to 4,566 executable buckets and from 9,236 to 9,237 served
rows.

This is the eighth of ten clusters toward 0.92.0. Arbitrary valid Commander
deck support remains in progress.
