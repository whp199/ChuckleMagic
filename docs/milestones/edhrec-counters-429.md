# EDHREC cluster 429 — Counters put, damage dealt

All Will Be One: "Whenever you put one or more counters on a permanent or
player, this enchantment deals that much damage to target opponent,
creature an opponent controls, or planeswalker an opponent controls.".

**Reads.** A counter batch on a permanent was already an event naming who
put the counters; counters put on a player are one now too
(playerCountersPlaced, from the player-counter mutation: poison, energy,
experience and the rest). The trigger hears both when its controller put
them, and "that much" is the counters in that batch. The damage goes
through the any-target rung of cluster 141, narrowed to the opposition: an
opponent, or a creature or planeswalker an opponent controls — never its
controller or their own permanents. A "put one or more counters on" trigger
without a counter type now counts as sized by its event.

**Validation.** 7 focused tests:
- two +1/+1 counters on its controller's own Grizzly Bears dealing 2
  damage to the opposition and none to itself (three engine seats);
- three energy counters dealing 3, and counters an opponent puts dealing
  nothing (three engine seats);
- the human offered only the opposition and dealing 1 to AI's Hill Giant.

The browser drive `scripts/drive-keywords-429-438.mjs` (scenario
`keywords-429-438`) starts with one flow: the human's Battlegrowth puts a
+1/+1 counter on their Grizzly Bears, and All Will Be One deals 1 damage to
AI's Hill Giant; their own creatures and face are not offered.

The full suite passes 17,147 tests plus one expected failure across 986 files.
A fresh four-seat Practice game finishes in 93 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,843 to 2,844 executable
buckets and from 5,611 to 5,612 served rows (All Will Be One); the fixed top
1,000, the presets and the supplied corpus are unchanged. The top 5,000 goes
from 4,517 to 4,518 executable buckets and from 9,124 to 9,125 served rows.

Not yet exact: poison counters dealt by toxic and infect in combat are
counted by the combat step, not put through the player-counter mutation,
so they do not yet wake All Will Be One.

This is the first of ten clusters toward 0.84.0. Arbitrary valid Commander
deck support remains in progress.
