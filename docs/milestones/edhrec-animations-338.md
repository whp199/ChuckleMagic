# EDHREC cluster 338 — Animations until your next turn

Animations until their controller's next turn that did nothing:
- Wrenn and Realmbreaker: "+1: Up to one target land you control becomes a
  3/3 Elemental creature with vigilance, hexproof, and haste until your next
  turn. It's still a land.";
- Nissa, Vital Force: "+1: Untap target land you control. Until your next
  turn, it becomes a 5/5 Elemental creature with haste. It's still a
  land.";
- Karn, the Great Creator: "+1: Until your next turn, up to one target
  noncreature artifact becomes an artifact creature with power and toughness
  each equal to its mana value."

**Reads.** An animation may last until its controller's next turn: its
characteristics carry that turn as their end, the end-of-turn sweep keeps
them, and they end as that turn begins, its keywords with them; a zone
change still ends them at once. A land's animation may aim at up to one
target, and Nissa's untaps its land first. Karn's creature has power and
toughness equal to the artifact's mana value as the ability resolves.

**Validation.** 11 focused tests, most at three engine seats:
- the reads;
- Wrenn's Forest as a 3/3 with vigilance, hexproof and haste, still a
  creature on the next player's turn and a land again as its controller's
  next turn begins;
- Nissa's tapped Forest untapped and made a 5/5 with haste;
- Karn's Mind Stone as a 2/2 artifact creature, and a creature refused as
  its target;
- a human offered Wrenn's +1 with up to one target.

The browser drive `scripts/drive-keywords-334-338.mjs` adds two flows:
- the human's Wrenn and Realmbreaker makes their Forest a 3/3 Elemental
  until their next turn;
- the human's Karn, the Great Creator makes their Mind Stone a 2/2 artifact
  creature until their next turn.

The full suite passes 15,639 tests plus one expected failure across 895 files.
A fresh four-seat Practice game finishes in 192 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,489 to 5,491 served
rows (Karn, the Great Creator and Wrenn and Realmbreaker); the fixed top
1,000, the presets and the supplied corpus are unchanged. The top 5,000 goes
from 8,613 to 8,616 served rows; its 4,267 executable buckets are unchanged.

Not yet served: Karn's −2 (a card from outside the game), Wrenn's −7
graveyard emblem, and Song of Freyalise's mana until its controller's next
turn.

This is the fifth cluster toward 0.71.0. Arbitrary valid Commander deck
support remains in progress.
