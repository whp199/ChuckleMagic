# EDHREC cluster 432 — Different names

Eerie Ultimatum: "Return any number of permanent cards with different names
from your graveyard to the battlefield.".

**Reads.** As it resolves (engine/distinctReturn.js), a human picks any
number of the permanent cards in their graveyard; a pick that repeats a
name is refused and asked again. An engine seat returns one card of each
name. They return together, and the spell is filed.

**Validation.** 4 focused tests:
- an engine seat returning one Grizzly Bears, Sol Ring and Forest, and
  leaving the second Bears and Lightning Bolt (three engine seats);
- the human offered only the permanent cards, a repeated name refused and
  asked again, then one Bears and Hill Giant returned.

The browser drive `scripts/drive-keywords-429-438.mjs` (scenario
`keywords-429-438`) adds one flow: the human returns one Grizzly Bears and
Hill Giant; Lightning Bolt is not offered.

The full suite passes 17,158 tests plus one expected failure across 989 files.
A fresh four-seat Practice game finishes in 280 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,846 to 2,847 executable
buckets and from 5,614 to 5,615 served rows (Eerie Ultimatum); the fixed top
1,000, the presets and the supplied corpus are unchanged. The top 5,000 goes
from 4,520 to 4,521 executable buckets and from 9,127 to 9,128 served rows.

Not yet served: Mantle of the Ancients' return of any number of Aura and
Equipment cards attached to the enchanted creature.

This is the fourth of ten clusters toward 0.84.0. Arbitrary valid Commander
deck support remains in progress.
