# EDHREC cluster 280 — abilities granted until end of turn

A quoted ability granted for the turn did nothing:
- Herd Heirloom: "{T}: Until end of turn, target creature you control with
  power 4 or greater gains trample and "Whenever this creature deals combat
  damage to a player, draw a card."";
- Vorpal Sword: "{5}{B}{B}{B}: Until end of turn, this Equipment gains
  "Whenever equipped creature deals combat damage to a player, that player
  loses the game."";
- Hunter's Insight: "Choose target creature you control. Whenever that
  creature deals combat damage to a player or planeswalker this turn, draw
  that many cards.";
- Not Dead After All: "Until end of turn, target creature you control gains
  "When this creature dies, return it to the battlefield tapped under its
  owner's control, then create a Wicked Role token attached to it.""

**The grant.** A quoted ability (and any keywords beside it) is appended to
the permanent's text until end of turn, under the stamp the cleanup step
restores, as backup's abilities are. The permanent then has the ability:
every event that reads printed text reads it. The quote must read whole,
or the grant is not served. Hunter's Insight's "that creature … this turn"
is the same grant on its target, "Whenever this creature deals combat
damage to a player or planeswalker, draw that many cards."

**Not Dead After All** is the death-return grant family's (Undying Malice,
Feign Death) with a Role: the Wicked Role is created attached to the
creature once it is back on the battlefield.

**Validation.** 10 focused tests:
- the reads;
- Herd Heirloom at three engine seats: a 2-power creature refused, the
  4-power Serra Angel's trample and draw on combat damage, and the text gone
  at cleanup;
- Vorpal Sword (combat damage makes the defender lose the game) and
  Hunter's Insight (six drawn for the Craw Wurm's 6) at three engine seats;
- Not Dead After All at three engine seats: the Grizzly Bears return tapped
  with the Role attached.

The browser drive `scripts/drive-keywords-279-283.mjs` adds one flow: the
human's Hunter's Insight on a Craw Wurm, which attacks AI2 for 6 and draws
six.

The full suite passes 14,551 tests plus one expected failure across 837
files. A fresh four-seat Practice game finishes in 123 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,718 to 2,720
executable buckets and from 5,347 to 5,351 served rows: Herd Heirloom,
Vorpal Sword, Hunter's Insight and Not Dead After All. The fixed top 1,000,
the presets and the supplied corpus are unchanged.

Not yet served: Legolas's Quick Reflexes ("Whenever this creature becomes
tapped, it deals damage equal to its power to up to one target creature")
and Massacre Girl's "Whenever a creature dies this turn" — a trigger for
the turn that belongs to no permanent.

This is the second cluster toward 0.60.0. Arbitrary valid Commander deck
support remains in progress.
