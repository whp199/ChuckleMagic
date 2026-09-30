# EDHREC cluster 210 — manifest, manifest dread, cloak and face-down payoffs

Manifest, manifest dread and cloak (about 95 Commander-legal cards) now put
cards onto the battlefield face down, sharing cluster 209's face-down object.
"Manifest the top card (two cards) of your library" and "cloak the top card
of your library" are read on spells, triggers and activated abilities;
"Its controller manifests the top card of their library" (Reality Shift)
manifests for the controller of the exiled creature, from that player's
library. A `MOVE_CARD` with `manifest: 'manifest' | 'cloak'` turns the moving
card into its face-down object before it enters, from a library, hand,
graveyard or exile. A cloaked permanent has ward {2}.

A manifested or cloaked creature card can be turned face up for its mana
cost, or for its morph cost if it has one; a manifested noncreature card
cannot be turned face up and is its printed card again when it leaves.

Manifest dread (engine/manifest.js) looks at the top two cards of its
controller's library, manifests one and puts the other into the graveyard.
A human chooses in the card-choice panel, which only its controller sees and
which survives capture; an engine seat manifests the creature card with the
greatest mana value, else the larger card. "Manifest dread twice" asks twice.

Face-down payoffs: "Whenever a face-down creature (permanent) you control
enters" (Kadena, Trail of Mystery, They Came from the Pipes, Threats Around
Every Corner) fires only for face-down entries. "The first face-down
creature spell you cast each turn costs {3} less" (Kadena) reads a new
face-down count in the turn's cast tally. "Face-down creature spells you cast
cost {1} less" (Dream Chisel, Obscuring Aether) used to discount every
creature spell; it now discounts only face-down spells. "Whenever one or
more face-down creatures you control deal combat damage to a player" (Yarus)
reads the attackers that connected, which the combat-damage batch now
carries; the same reading applies subtype and token qualifiers on that
trigger, which previously fired for any connection.

Two entry-trigger readings were narrowed to the trigger's head: a land word
or type word in the effect ("…, search your library for a basic land card")
no longer made the observer treat the trigger as a land trigger.

Not served: Cryptic Coat's and Dissection Tools' cloak/manifest-then-attach,
Yarus' face-down death return, Hauntwoods Shrieker's reveal, Kozilek's manifest
from hand, turning a permanent face down (Ixidron, Obscuring Aether) and
"Whenever you manifest dread" (Paranormal Analyst).

Rules: CR 701.40 (manifest), 701.58 (cloak), 701.62 (manifest dread), 708.

**Validation.** 19 focused tests cover all four seats: Soul Summons'
manifest, a manifested noncreature, turning a manifested creature up,
Reality Shift, cloak's ward, manifest dread for engine seats and for a human
(through capture), dread twice and an empty library, Kadena's draw and
discounts, Dream Chisel, Threats Around Every Corner and Yarus. The browser
drive `scripts/drive-face-down-209-213.mjs` adds Reality Shift on another
seat's creature (the manifested card stays hidden), Unsettling Twins'
manifest dread chosen by clicking in the panel after a mid-choice capture,
and Kadena's draw. The full suite passes 13,221 tests plus one expected
failure across 737 files. A fresh four-seat Practice game finishes in
90 seconds with zero stalls or validator refusals.

Coverage has no regressions. Reality Shift is served: the fixed top 1,000
moves to 988/1,000 and 1,808/1,823; the top 3,000 to 2,654/3,000 and
5,230/5,916. The corpus and presets are unchanged.

This is the second cluster toward 0.45.0. Arbitrary valid Commander deck
support remains in progress.
