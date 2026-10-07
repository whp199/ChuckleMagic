# EDHREC cluster 360 — Damage by toughness

Lines that change which number a creature deals in combat, and the defender
lines beside them, that did nothing:
- Assault Formation: "Each creature you control assigns combat damage equal
  to its toughness rather than its power." and "{G}: Target creature with
  defender can attack this turn as though it didn't have defender.";
- Bedrock Tortoise: "Each creature you control with toughness greater than
  its power assigns combat damage equal to its toughness rather than its
  power.";
- Felothar the Steadfast: the same line as Assault Formation, and "Creatures
  you control can attack as though they didn't have defender.";
- Baldin, Century Herdmaster: "During your turn, each creature assigns combat
  damage equal to its toughness rather than its power.";
- Walking Bulwark: "{2}: Until end of turn, target creature with defender
  gains haste, can attack as though it didn't have defender, and assigns
  combat damage equal to its toughness rather than its power.";
- Towering Titan: "This creature enters with X +1/+1 counters on it, where X
  is the total toughness of other creatures you control." and "Sacrifice a
  creature with defender: All creatures gain trample until end of turn.".

**Reads.** Combat damage now reads each creature's toughness where one of
these lines applies to it. Assault Formation and Felothar cover their
controller's creatures. Bedrock Tortoise covers only those whose toughness
is greater than their power. Baldin covers every creature, its controller's
opponents' included, but only during its controller's turn. An opponent's
blocking creature still deals its power. Felothar and Assault Formation's
activation let a creature with defender attack; Walking Bulwark grants that,
haste and damage by toughness until end of turn. Towering Titan enters with
the total toughness of its controller's other creatures as counters. A cost
that sacrifices "a creature with defender" now finds one; it found none
before. "All creatures gain …" reaches every player's creatures.

**Validation.** 13 focused tests, most at three engine seats:
- the reads of all six cards;
- a Wall of Omens dealing 4 under Assault Formation and Bedrock Tortoise, a
  Craw Wurm dealing 4 under Assault Formation but 6 under Bedrock Tortoise,
  and the Wall dealing 0 alone;
- Felothar's Wall attacking, and a blocking Hill Giant still dying to it
  while dealing its power;
- Baldin on its controller's turn and not on an opponent's;
- Walking Bulwark's summoning-sick Wall attacking with haste for 4;
- Towering Titan entering with six counters and giving every creature
  trample.

The browser drive `scripts/drive-keywords-359-363.mjs` adds two flows:
- under Felothar, the human's Wall of Omens attacks and deals the AI 4;
- Walking Bulwark gives the human's summoning-sick Wall of Omens haste, and
  it attacks for 4.

The full suite passes 16,053 tests plus one expected failure across 917 files.
A fresh four-seat Practice game finishes in 168 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,526 to 5,527 served
rows (Assault Formation); the fixed top 1,000, the presets and the supplied
corpus are unchanged. The top 5,000 goes from 4,340 to 4,342 executable
buckets and from 8,756 to 8,765 served rows.

Not yet served: Felothar's draw and discard by the sacrificed creature's
toughness and power, and Baldin's "up to one hundred target creatures".

This is the second cluster toward 0.76.0. Arbitrary valid Commander deck
support remains in progress.
