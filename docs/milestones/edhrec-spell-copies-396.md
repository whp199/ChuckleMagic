# EDHREC cluster 396 — Spell copies

Copies made red, made twice, made all turn, and counted:
- Fork: "Copy target instant or sorcery spell, except that the copy is red.
  You may choose new targets for the copy.";
- Increasing Vengeance: "Copy target instant or sorcery spell you control.
  If this spell was cast from a graveyard, copy that spell twice instead.
  You may choose new targets for the copies.";
- Bonus Round: "Until end of turn, whenever a player casts an instant or
  sorcery spell, that player copies it and may choose new targets for the
  copy.";
- Kalamax, the Stormsire: "Whenever you cast your first instant spell each
  turn, if Kalamax is tapped, copy that spell. You may choose new targets for
  the copy." and "Whenever you copy an instant spell, put a +1/+1 counter on
  Kalamax.".

**Reads.** A copy can be made in a colour of its own. A spell that copies
twice when it was cast from a graveyard makes both copies, each free to take
new targets. A rule for the rest of the turn has every player copy each
instant and sorcery they cast. "Whenever you copy an instant spell" fires on
the copies its controller makes.

**Validation.** 12 focused tests at three engine seats:
- Fork copying an opponent's Opt, the copy red and the original blue;
- Increasing Vengeance making one copy of its caster's Lightning Bolt from
  the hand and two by flashback;
- Bonus Round's Shock copied by its caster, 4 damage in all;
- a tapped Kalamax copying its controller's Shock, 4 damage, and getting a
  +1/+1 counter, and an untapped one copying nothing.

The browser drive `scripts/drive-keywords-389-398.mjs` adds two flows:
- the human's Shock at the AI copied under Bonus Round, 4 damage in all;
- the human's tapped Kalamax copying their Shock and growing.

The full suite passes 16,777 tests plus one expected failure across 953 files.
A fresh four-seat Practice game finishes in 107 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,461 to 4,462
executable buckets and from 9,018 to 9,020 served rows.

Not yet served: Wild Ricochet's change of targets before its copy, Mirrorwing
Dragon's and Zada's copy for each other creature, and Galvanoth's free cast
from the top of the library.

This is the eighth of ten clusters toward 0.80.0. Arbitrary valid Commander
deck support remains in progress.
