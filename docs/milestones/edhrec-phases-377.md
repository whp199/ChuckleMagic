# EDHREC cluster 377 — Combat and end step triggers

Step triggers that did nothing:
- Jenova, Ancient Calamity: "At the beginning of combat on your turn, put a
  number of +1/+1 counters equal to Jenova's power on up to one other target
  creature. That creature becomes a Mutant in addition to its other types.";
- Maester Seymour: "At the beginning of combat on your turn, put a number of
  +1/+1 counters equal to Maester Seymour's power on another target creature
  you control.";
- Wall of Reverence: "At the beginning of your end step, you may gain life
  equal to the power of target creature you control.";
- Howlsquad Heavy: "At the beginning of combat on your turn, create a 1/1 red
  Goblin creature token. That token attacks this combat if able.";
- Odric, Lunarch Marshal: "At the beginning of each combat, creatures you
  control gain first strike until end of turn if a creature you control has
  first strike. The same is true for flying, deathtouch, double strike,
  haste, hexproof, indestructible, lifelink, menace, reach, skulk, trample,
  and vigilance.".

**Reads.** Counters "equal to <its> power" go on another target creature,
its controller's or anyone's, "up to one" included; "That creature becomes a
Mutant" types the target. Wall of Reverence gains the target's power as it
resolves. "That token attacks this combat if able" rides on the token before
it. Odric gives each of its controller's creatures every listed keyword that
one of them has as the trigger resolves.

**Validation.** 15 focused tests at three engine seats:
- Jenova with two +1/+1 counters putting three on a Grizzly Bears that
  becomes a Mutant;
- Maester Seymour with three counters putting four on a Hill Giant;
- Wall of Reverence gaining 6 off a Craw Wurm at the end step;
- Howlsquad Heavy's Goblin token that must attack;
- Odric sharing flying, vigilance, deathtouch and lifelink among a Serra
  Angel, a Vampire Nighthawk, a Grizzly Bears and itself, and no trample.

The browser drive `scripts/drive-keywords-369-378.mjs` adds two flows:
- the human's Grizzly Bears sharing Serra Angel's flying and vigilance
  through Odric at the beginning of combat;
- the human's Maester Seymour putting three counters on their Grizzly Bears.

The full suite passes 16,390 tests plus one expected failure across 934 files.
A fresh four-seat Practice game finishes in 90 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,807 to 2,808 executable
buckets and from 5,541 to 5,542 served rows (Odric, Lunarch Marshal); the
fixed top 1,000, the presets and the supplied corpus are unchanged. The top
5,000 goes from 4,395 to 4,398 executable buckets and from 8,884 to 8,890
served rows.

Not yet served: Rammas Echor's and Angelic Skirmisher's grants (exalted and
a chosen keyword until end of turn), Palani's Hatcher's Egg sacrifice,
Shadow of the Goblin's discard-then-draw, and Smile at Death's two returns.

This is the ninth of ten clusters toward 0.78.0. Arbitrary valid Commander
deck support remains in progress.
