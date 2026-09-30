# EDHREC cluster 226 — level up

Level up (about 25 Commander-legal levelers) was unread. "Level up {cost}"
is "{cost}: Put a level counter on this. Level up only as a sorcery" (CR 711).
The card then prints bands, "LEVEL 1-4" and "LEVEL 5+", each a power/toughness
line and the abilities the creature has while its level counters are in that
range. The level up ability now compiles, and the bands are read by the same
machinery as station bands:
- the live text (a band not reached prints nothing) is what the statics scan,
  mana reading and evasion read;
- a keyword in a band applies only in range, so Student of Warfare trades
  first strike for double strike at level 7;
- the reached band's power/toughness is the creature's base P/T, with
  counters and pumps on top;
- each ability in a band exists only in range.

The band headers and P/T lines are the card's frame, not abilities.
Self-evasion ("This creature can't be blocked") is now read from the live
text, so a level-0 Hada Spy Patrol can be blocked.

The practice AI levels its levelers up when it has spare mana. The card menu
offers level up like any activated ability.

**Validation.** 7 focused tests cover all four seats:
- the compiled ability, the frame rows and the band stages;
- Student of Warfare at levels 0, 2 and 7 — base P/T and banded keywords;
- Joraga Treespeaker's banded mana ability, live only in its band;
- Hada Spy Patrol unblockable only once levelled;
- the practice AI's level up.

The browser drive levels Student of Warfare twice from the card menu. The
full suite passes 13,381 tests plus one expected failure across 753 files. A
fresh four-seat Practice game finishes in 142 seconds with zero stalls or
validator refusals.

Coverage has no regressions and no counted change: the levelers rank below
the audited top 3,000.

This is the third cluster toward 0.48.0. Arbitrary valid Commander deck
support remains in progress.
