# EDHREC cluster 231 — exhaust

Thirty-six Commander-legal cards print exhaust abilities (Aetherdrift):
"Exhaust — {3}{G}: Put three +1/+1 counters on this creature. (Activate each
exhaust ability only once.)" The compiler dropped the "Exhaust —" word and
read the rest as an ordinary activated ability. The effect ran, but nothing
stopped it running again: every exhaust ability could be activated every
turn, by the human, the model seats and the Practice seat alike.

Each exhaust ability now carries the fact. Once it is activated, the
permanent is stamped, and that ability is refused from then on, on every
surface (the card menu, a model seat's action, the Practice seat's plan).
The stamp belongs to the object: a creature that leaves the battlefield and
comes back is a new object, and may exhaust again. The card menu labels the
item "Exhaust — {cost}" and disables it once spent.

Two statics read the new fact:
- Boom Scholar: "Exhaust abilities of other permanents you control cost {2}
  less to activate" (generic mana only, and not its own).
- Elvish Refueler: during its controller's turn, until they activate an
  exhaust ability that turn, a spent exhaust ability may be activated again.
  Each seat's last exhaust turn is recorded and carried through the seat
  mirror.

Loot, the Pathfinder's exhaust mana ability ("{G}, {T}: Add three mana of any
one color") is no longer offered to the mana solver, which cannot spend a
once-only ability. Its draw and damage exhausts are limited like the others.

**Validation.** 13 focused tests:
- the flag on every exhaust line, and only there;
- Greenbelt Guardian at each of the four seats (three counters once, and
  refused on a later turn);
- a bounced and recast Guardian exhausting again;
- Loot, the Pathfinder's mana and draw;
- Boom Scholar's discount;
- Elvish Refueler at each seat;
- the Practice seat leaving a spent ability alone.

The browser drive activates Greenbelt Guardian's exhaust from the card menu:
three +1/+1 counters land, and the reopened menu shows the item disabled
with its reason. The full suite passes 13,466 tests plus one expected failure
across 758 files. A fresh four-seat Practice game finishes in 133 seconds
with zero stalls or validator refusals.

Coverage has no regressions and does not move: the report already scored
the exhaust lines as served, and none of the cards ranks inside the audited
top 3,000. Measured on their own, 29 of the 36 execute (56 of 80 served
rows); Boom Scholar's discount and Elvish Refueler's permission now count.

Not yet served:
- exhaust effects the compiler does not read (Riverchurn Monument's mill,
  Mindspring Merfolk's draw and Merfolk counters, Sita Varma, Greasewrench
  Goblin, Boom Scholar's own trample grant, Invasion Submersible);
- Loot, the Pathfinder's exhaust mana ability, as above.

This is the third cluster toward 0.49.0. Arbitrary valid Commander deck
support remains in progress.
