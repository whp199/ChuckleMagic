# EDHREC cluster 258 — awaken

One mechanic, on 15 Commander-legal instants and sorceries: "Awaken 4—{5}{U}
(If you cast this spell for {5}{U}, also put four +1/+1 counters on target
land you control and it becomes a 0/0 Elemental creature with haste. It's
still a land.)" Before this cluster no awaken card worked: the awaken line
made the compiler refuse the whole spell.

**The cost.** Awaken is an alternative cost (`engine/awaken.js`), offered
while the caster controls a land the spell could target:
- A human sees "Awaken N" in the cast dialog, beside the printed cost.
  Choosing it opens a picker for the land, so the land is chosen as the
  spell is cast, after its other targets and before the payment.
- An engine seat names `awakened` and, if it likes, `awakenTargetId`; the
  executor checks the land. The practice seat awakens whenever it can pay
  the awaken cost, and its land is an untapped basic when it has one.
- A model seat is told the awaken cost and the lands it may name.

The automatic payment spares the awakened land when the other mana can pay,
so the new creature can attack with its haste.

**The awakening.** The spell's own instructions resolve first. Then the
land gets its counters and becomes a 0/0 Elemental creature with haste that
is still a land. This uses earthbend's lasting stamp without earthbend's
return, so an awakened land that dies stays in the graveyard. Its card shows
"Awakened". Counters go through the replacement layer (Doubling Season
doubles them). Rising Miasma's -2/-2 has already been applied when its land
becomes a creature, so the land is a 3/3.

The land counts as one of the spell's targets (CR 608.2b):
- if the spell's own target is gone, the spell still resolves and awakens
  the land;
- if the land is gone too, or was the spell's only target, the spell is
  countered.

**Encircling Fissure**'s "Prevent all combat damage that would be dealt
this turn by creatures target opponent controls" is now read, aimed at the
opponent.

Ondu Rising's "Whenever a creature attacks this turn, it gains lifelink
until end of turn" is a trigger the spell creates for the turn. The coverage
report had counted that sentence as a trigger printed on the card. An
instant's or sorcery's "Whenever … this turn" sentence is now refused as
the spell text it is.

**Validation.** 10 focused tests:
- the reads;
- Coastal Discovery awakened at three engine seats, and refused without
  the awaken mana;
- an engine seat's own pick of the land, and the validator refusing a land
  it does not control;
- the CR 608.2b cases;
- an awakened land that dies, and Doubling Season;
- Encircling Fissure's prevention in combat;
- the payment sparing the land;
- the practice seat awakening when it can pay, and casting plainly when it
  cannot.

The browser drive casts Coastal Discovery for its awaken cost from the cast
dialog and picks the Forest. Six Islands pay; the spell draws two cards,
and the untapped Forest becomes a 4/4 Elemental.

The full suite passes 14,237 tests plus one expected failure across 815
files. A fresh four-seat Practice game finishes in 101 seconds with zero
stalls or validator refusals.

Coverage has no regressions, and the four comparison reports are unchanged
(no awaken card is in them). Measured on their own, 14 of the 15 awaken
cards execute (none before).

Not yet served:
- Ondu Rising's trigger for the turn;
- a copy of an awakened spell does not awaken a land.

This is the fifth cluster toward 0.55.0. Arbitrary valid Commander deck
support remains in progress.
