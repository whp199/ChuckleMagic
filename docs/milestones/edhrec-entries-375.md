# EDHREC cluster 375 — Enter and leave triggers

Creature triggers that did nothing:
- Whitemane Lion and Shrieking Drake: "When this creature enters, return a
  creature you control to its owner's hand.";
- Kor Skyfisher: "When this creature enters, return a permanent you control to
  its owner's hand.";
- Ethereal Investigator: "When this creature enters, investigate X times,
  where X is the number of opponents you have.";
- Fanatic of Mogis: "When this creature enters, it deals damage to each
  opponent equal to your devotion to red.";
- Hare Apparent: "When this creature enters, create a number of 1/1 white
  Rabbit creature tokens equal to the number of other creatures you control
  named Hare Apparent.";
- Rapacious Guest: "When this creature leaves the battlefield, target opponent
  loses life equal to its power.";
- Omnath, Locus of the Roil: "When Omnath enters, it deals damage to any
  target equal to the number of Elementals you control.".

**Reads.** The karoo lands' "return a land you control" choice now takes a
creature or any permanent too: the human picks from their own permanents,
the entering card among them, and the practice AI returns anything but the
source itself, a tapped land first, then the cheapest to cast again.
"Investigate X times" is that many Clues. "Deals damage to … equal to <a
count>" reads as the "deals X damage …, where X is …" form, and a count of
"other creatures you control named …" leaves the counting card out. A card's
own "When this creature leaves the battlefield" trigger now fires whenever
its effects read whole — before, only a short list of shapes did — and "its
power" there is the power it left with.

**Validation.** 25 focused tests at three engine seats:
- Whitemane Lion returning a Grizzly Bears, and itself when alone;
- Shrieking Drake returning itself and never a tapped Forest;
- Kor Skyfisher returning a tapped Forest over a Sol Ring;
- Ethereal Investigator's three Clues;
- Fanatic of Mogis dealing each opponent 2 beside a Hill Giant;
- Hare Apparent's two Rabbits for two other Hare Apparents;
- Rapacious Guest with a +1/+1 counter draining one opponent by 3 as it
  leaves;
- Omnath dealing 3 for itself and two other Elementals;
- the human's Kor Skyfisher asking which permanent, the question surviving a
  capture, and the Sol Ring they pick returning.

The browser drive `scripts/drive-keywords-369-378.mjs` adds two flows:
- the human's Kor Skyfisher returning the Sol Ring they pick;
- the human's Fanatic of Mogis dealing each opponent 2 beside their Hill
  Giant.

The full suite passes 16,357 tests plus one expected failure across 932 files.
A fresh four-seat Practice game finishes in 113 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,387 to 4,391
executable buckets and from 8,871 to 8,878 served rows.

Not yet served: Reveillark's two creature cards with power 2 or less from the
graveyard, Sandstone Oracle's hand comparison, Reflector Mage's cast lock,
and the initiative (White Plume Adventurer, Seasoned Dungeoneer).

This is the seventh of ten clusters toward 0.78.0. Arbitrary valid Commander
deck support remains in progress.
