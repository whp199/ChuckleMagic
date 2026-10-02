# EDHREC cluster 254 — afterlife, surge and spectacle

Three keywords, eleven Commander-legal cards each:
- afterlife: "Afterlife 2 (When this creature dies, create two 1/1 white
  and black Spirit creature tokens with flying.)";
- surge: "Surge {1}{R} (You may cast this spell for its surge cost if you
  or a teammate has cast another spell this turn.)";
- spectacle: "Spectacle {R} (You may cast this spell for its spectacle cost
  rather than its mana cost if an opponent lost life this turn.)".

Before this cluster, three afterlife cards, two surge cards and six
spectacle cards counted as working. Spectacle was read but never offered:
its cards were always cast for their mana cost.

**Afterlife** compiles to the death trigger its reminder states. The
Spirits are 1/1 white and black fliers.

**Surge and spectacle** are alternative costs with a condition, the shape
prowl and freerunning have:
- surge needs another spell its caster cast this turn (Commander has no
  teammates);
- spectacle needs an opponent to have lost life this turn; the caster's own
  life loss doesn't count.

Each is offered only while its condition holds:
- the cast dialog shows "Surge {1}{R}" or "Spectacle {R}" beside the
  printed cost;
- model seats name `surged` or `spectacled` on the cast, and the validator
  checks the condition;
- the practice AI adds the cheaper cast as a candidate.

A spell cast that way carries the mark, and so does the permanent it
becomes. That serves the "cost was paid" riders:
- Crush of Tentacles' 8/8 Octopus;
- Reckless Bushwhacker's pump of the other creatures with haste;
- Rafter Demon's discard for each opponent.

"Other creatures you control get …" as a mass pump now leaves out the
source. It had read "other" as a type word and matched nothing.

**Validation.** 12 focused tests:
- afterlife at three engine seats;
- the surge and spectacle reads and riders;
- surge at three engine seats, refused before another spell and taken
  after Opt;
- Crush of Tentacles surged;
- spectacle at three engine seats, against the seat's own life loss too;
- Rafter Demon's discard and the practice AI's choice of a surge cast.

One existing test expected spectacle as a read-only line. It now expects
the way to cast.

The browser drive casts Opt and then Reckless Bushwhacker from the cast
dialog's "Surge" button. It pays {1}{R}, and the Grizzly Bears beside it
get +1/+0.

The full suite passes 14,197 tests plus one expected failure across 811
files. A fresh four-seat Practice game finishes in 109 seconds with zero
stalls or validator refusals.

Coverage has no regressions, and none of these cards is in the top 3,000
or the supplied corpus. Measured on their own:
- all 11 afterlife cards execute (3 before), with 19 of 22 rows served (8
  before);
- 10 of the 11 surge cards execute (2 before), with 14 of 15 rows served.
  The keyword lines now count as ways to cast, not ability rows;
- 7 of the 11 spectacle cards execute (6 before), with 7 of 12 rows served.

Not yet served:
- Fall of the Titans' X damage to each of up to two targets;
- Indebted Spirit's granted afterlife;
- the spectacle cards' other text: Body Count's count of deaths, Drill
  Bit's look at a hand, Rix Maadi Reveler's "instead", and Spawn of
  Mayhem's life check.

This is the first cluster toward 0.55.0. Arbitrary valid Commander deck
support remains in progress.
