# EDHREC cluster 522 — No more than your lands

Lavinia, Azorius Renegade: "Each opponent can't cast noncreature spells with
mana value greater than the number of lands that player controls."

**Reads.** A cast limit beside Void Winnower's: as each of Lavinia's
controller's opponents casts a noncreature spell, its mana value is held to
the lands that player controls at that moment, counted by their types,
tapped or not (Dryad Arbor is one). An X spell's mana value counts its X
(CR 202.3e): it is offered at X=0 and judged again with the X chosen;
Pest Infestation counts both of its Xs. An Adventure is judged as the face
cast, and a creature spell is never limited. The refusal names Lavinia, the
spell's mana value and the caster's lands. Engine seats never plan a
refused cast and step a too-great X down to the most their lands allow; the
validator refuses it from model seats, whose prompt lists the limit. A
Lavinia that has lost all abilities gives no limit. Its counter trigger was
already served, so every line of the card now is.

**Validation.** 15 focused tests at three engine seats and the human's:
- the limit read as a static, beside the counter trigger;
- with three lands Divination and Craw Wurm may be cast and Harmonize
  can't — never planned, refused by the validator, allowed with a fourth
  land;
- Pest Infestation planned at X=1; a declared Mind Spring X judged by the
  validator, and stepped down by the executor's clamp;
- the human's refusals, Mind Spring's X judged as chosen, and Counterspell
  offered on two lands, not on one;
- each opponent by their own lands, never Lavinia's controller; tapped
  lands and Dryad Arbor count, Sol Ring does not; Mishra's Bauble passes
  with none; Stomp limited, Bonecrusher Giant and Walking Ballista not;
  a Lavinia turned into a Frog limits nothing.

The browser drive `scripts/drive-keywords-519-528.mjs` (scenario
`keywords-519-528`) adds one flow: with three lands under AI's Lavinia, the
human's Harmonize is refused naming her and Craw Wurm is cast; Mind Spring
at X=2 is refused at payment and at X=1 draws a card.

The full suite passes 17,782 tests plus one expected failure across 1,079
files. A fresh four-seat Practice game finishes in 155 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 9,243 to 9,244
served rows; its 4,571 executable buckets are unchanged.

This is the fourth of ten clusters toward 0.93.0. Arbitrary valid Commander
deck support remains in progress.
