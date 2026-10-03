# EDHREC cluster 283 — a free cast once each turn, and convoke from exile

A free cast once each turn, and convoke for spells cast from exile, did
nothing:
- As Foretold: "Once each turn, you may pay {0} rather than pay the mana
  cost for a spell you cast with mana value X or less, where X is the number
  of time counters on this enchantment.";
- Darksteel Monolith: "Once each turn, you may pay {0} rather than pay the
  mana cost for a colorless spell you cast from your hand.";
- Charred Foyer // Warped Space: "Once each turn, you may pay {0} rather than
  pay the mana cost for a spell you cast from exile.";
- One with the Multiverse: "Once during each of your turns, you may cast a
  spell from your hand or the top of your library without paying its mana
  cost.";
- Hoarding Broodlord: "Spells you cast from exile have convoke.";
- Party Thrasher: "Noncreature spells you cast from exile have convoke."

**Once each turn** (`engine/onceFreeCast.js`). Each such permanent gives
its controller one free cast a turn, within its limits: the spell's mana
value against the time counters, a colorless spell, the zone it is cast
from, and the seat's own turn. A spell with {X} in its cost is never offered
one, as no free cast is. The use is spent when the spell goes on the stack
and comes back the next turn.
- The human is asked, because the free cast can be saved for a dearer spell:
  "Cast free" or "Pay its mana cost".
- An engine seat takes it whenever nothing else makes the cast free, and the
  practice seat plans such a spell as free.

**Convoke from exile.** A spell cast from exile has convoke under
Hoarding Broodlord, and a noncreature one under Party Thrasher. The cast's
zone now rides the mana solver's context for the human and for engine
seats.

**Validation.** 11 focused tests:
- the reads;
- at three engine seats: As Foretold's free Divination with three time
  counters, the Grizzly Bears paid after it, the use back the next turn, a
  Fireball never offered and two counters too few, and Darksteel Monolith's
  Wurmcoil Engine from the hand (not a Hill Giant);
- at three engine seats: Warped Space's Lightning Bolt from exile, and One
  with the Multiverse's Divination from the top of the library on the seat's
  own turn only;
- at three engine seats: Party Thrasher convokes a Lightning Bolt cast from
  exile but not one from the hand, and Hoarding Broodlord's grant;
- the practice seat casting a spell As Foretold makes free.

The browser drive `scripts/drive-keywords-279-283.mjs` adds one flow: the
human casts Divination under As Foretold, is asked, and casts it free; the
Grizzly Bears after it pay their mana unasked.

The full suite passes 14,593 tests plus one expected failure across 840
files. A fresh four-seat Practice game finishes in 125 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,726 to 2,727
executable buckets and from 5,369 to 5,375 served rows: the six cards above.
The fixed top 1,000, the presets and the supplied corpus are unchanged.

Not yet served: Hoarding Broodlord's search into exile ("For as long as that
card remains exiled, you may play it"), Party Thrasher's first-main-phase
impulse, and Lethal Scheme's "Each creature that convoked this spell
connives."

This is the fifth cluster toward 0.60.0. Arbitrary valid Commander deck
support remains in progress.
