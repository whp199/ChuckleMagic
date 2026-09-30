# EDHREC cluster 222 — disturb

Disturb (about 25 Commander-legal cards) was unread. "You may cast this card
transformed from your graveyard for its disturb cost" (CR 702.146). A
transforming card with disturb in its owner's graveyard now has a graveyard
cast option for the disturb cost. Cast that way, the spell is the back face,
with the front face's mana value. A creature back face (Luminous Phantom)
resolves onto the battlefield transformed. An Aura back face (Lanterns'
Lift) is cast at a creature like any Aura and attaches to it. The keyword
line itself is a casting property of the front face, not an ability.

The back faces print "If this would be put into a graveyard from anywhere,
exile it instead". That is now a self-replacement on the object as it was, so
a destroyed Phantom, a countered disturbed spell and an Aura whose host died
are exiled instead of going to the graveyard. The same card cast normally
from the hand shows its front face and goes to the graveyard as usual.

The hand fan shows a graveyard card's way and cost on its ghost ("Graveyard
· Disturb {1}{W}"; flashback and escape read the same way). Model seats cast
it with CAST_SPELL from the graveyard, and the practice AI casts it when it
can pay.

Not served: disturb Auras that enchant a player (Sinner's Judgment), and
Mirrorhall Mimic's copy face.

**Validation.** 7 focused tests cover all four seats: the option and the
property, Luminous Phantom entering transformed with the front's mana value
and exiled when destroyed, a countered disturbed spell exiled, Lanterns' Lift
cast at a creature and exiled with its host's death, the front face from hand
going to the graveyard, a refused short payment, and the practice AI's cast.
The browser drive shows the ghost with its disturb cost, casts it from the
fan, and Murders the Phantom into exile. The full suite passes 13,351 tests
plus one expected failure across 749 files. A fresh four-seat Practice game
finishes in 94 seconds with zero stalls or validator refusals.

Coverage has no regressions and no counted change: no disturb card is in the
audited top 3,000.

This is the fourth cluster toward 0.47.0. Arbitrary valid Commander deck
support remains in progress.
