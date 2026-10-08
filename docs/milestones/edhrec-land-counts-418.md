# EDHREC cluster 418 — Lands that count lands

Two lands that read the lands around them:
- Valakut, the Molten Pinnacle: "Whenever a Mountain you control enters, if
  you control at least five other Mountains, you may have this land deal 3
  damage to any target.";
- Arid Archway: "When this land enters, return a land you control to its
  owner's hand. If another Desert was returned this way, surveil 1.".

**Reads.** "If you control at least five other Mountains" counts its
controller's permanents of that type, the Mountain that entered not
counted, as the trigger fires and as it resolves. Cluster 144 left Valakut
unread because a search's lands then entered one at a time; they enter as
one batch now, so each Mountain sees the others. The damage is the
human's choice of a target or none; an engine seat aims it at the
opposition. Arid Archway's return is the karoo return of cluster 375, and
the land returned, if it is a Desert other than the Archway, brings the
surveil. An engine seat returns such a Desert first.

**Validation.** 6 focused tests at three engine seats:
- Valakut dealing 3 damage when a Mountain enters beside five other
  Mountains, none beside four, and 6 when two Mountains enter together
  beside four (a search's lands enter as one batch, each seeing the other);
- Arid Archway returning an Ipnu Rivulet and surveilling 1, and returning
  an Island with no surveil.

The browser drive `scripts/drive-keywords-409-418.mjs` (scenario
`keywords-409-418`) adds two flows:
- the human plays a sixth Mountain, and Valakut deals 3 damage to AI;
- the human plays Arid Archway, returns their Ipnu Rivulet and surveils 1.

The full suite passes 17,068 tests plus one expected failure across 975 files.
A fresh four-seat Practice game finishes in 145 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,593 to 5,595 served
rows (Valakut, the Molten Pinnacle, Arid Archway); the fixed top 1,000, the
presets and the supplied corpus are unchanged. The top 5,000 goes from 9,103
to 9,105 served rows; its 4,505 executable buckets are unchanged.

Not yet served: Claim Jumper's and Scholar of New Horizons' searches while
an opponent controls more lands, and Claim Jumper's "repeat this process
once".

This is the last of ten clusters toward 0.82.0. Arbitrary valid Commander
deck support remains in progress.
