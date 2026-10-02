# EDHREC cluster 260 — More Than Meets the Eye, living metal and convert

Three rules words on the 13 Transformers cards of the Commander pool:
- "More Than Meets the Eye {2}{B} (You may cast this card converted for
  {2}{B}.)" on each front face;
- "Living metal (During your turn, this Vehicle is also a creature.)" on
  each back face;
- "convert it", which is transform (CR 701.28a), throughout.

Before this cluster, three of these cards counted as working.

**More Than Meets the Eye** (`engine/convert.js`) casts the back face from
the hand, the way disturb casts it from the graveyard. The spell is the
converted face, with the front's mana value. It resolves onto the
battlefield converted:
- the cast dialog offers "More Than Meets the Eye {2}{B}" beside the
  printed cost;
- a model seat names `castConverted`, and the validator allows it from the
  hand only;
- the practice AI adds the converted cast as a candidate, so it plays a
  Transformer converted when that is what it can pay for.

**Living metal** is a turn-scoped type: during its controller's turn the
Vehicle is also a creature (statics.js), and on any other turn it is not.

**Convert** compiles to the transform atom, including "convert it",
"convert Starscream", Flamewar's "Put a +1/+1 counter on Flamewar and
convert it", Jetfire's "Convert Jetfire, then adapt 3" and Optimus Prime's
"return it to the battlefield converted".

Megatron, Tyrant's "Your opponents can't cast spells during combat" is now a
cast lock on its controller's opponents in any combat step, beside Kutzil's
"during your turn".

The coverage report now counts a card with More Than Meets the Eye as
reaching its back face, as it already did for disturb, so the back faces'
rows are measured.

**Validation.** 7 focused tests:
- the reads;
- Starscream cast converted at three engine seats: its Vehicle face, a
  creature on its controller's turn only, refused without the mana;
- Flamewar's counter and convert, and Optimus Prime returning converted
  when it dies;
- Megatron's combat lock;
- the practice AI's converted Goldbug.

The browser drive casts Starscream converted from the cast dialog for
{2}{B}; it enters as Starscream, Seeker Leader.

The full suite passes 14,257 tests plus one expected failure across 817
files. A fresh four-seat Practice game finishes in 104 seconds with zero
stalls or validator refusals.

Coverage has no regressions, and the four comparison reports are unchanged.
Measured on their own, 5 of the 13 cards execute (3 before), with 42 of 63
rows served (10 of 89 before; the More Than Meets the Eye lines are now
ways to cast, not ability rows).

Not yet served: most of these cards' own triggers, among them Slicer's
control offer, Blitzwing's life-loss mirror and random keyword, Prowl's
exile, Jetfire's counter mana, Cyclonus's power check, Arcee's damage,
Ultra Magnus's attacking entry, Goldbug's Human protection, Megatron's
postcombat mana and Optimus Prime's trample rider.

This is the second cluster toward 0.56.0. Arbitrary valid Commander deck
support remains in progress.
