# EDHREC cluster 514 — Any graveyard, any player

Naya Charm: "Choose one — • Naya Charm deals 3 damage to target creature.
• Return target card from a graveyard to its owner's hand. • Tap all
creatures target player controls." And Thraben Charm's third mode: "Exile
any number of target players' graveyards."

**Reads.** Each mode's targets are announced with it as the spell is cast.
The return takes a card from any graveyard and puts it into its owner's
hand; a card that left that graveyard and came back is a new object, and
the mode loses its target. The tap names any player, its caster too, and
taps every creature that player controls as the spell resolves. Thraben
Charm's exile names any number of players, none included, and exiles each
chosen graveyard; the table asks for those players in the modal cast
session, and any other spell that says "any number of target" is still
refused at the table. An engine seat returns its own most expensive card,
never casts the tap, and aims Thraben Charm's exile at its opponents. A
lone "Tap all creatures target player controls." outside a modal still
refuses.

**Validation.** 22 focused tests at three engine seats and the human's:
- the modes and their targets read;
- Naya Charm's 3 damage kills Hill Giant; an opponent's Lightning Bolt goes
  to that opponent's hand; every creature an opponent controls is tapped,
  its land is not;
- Thraben Charm exiles two of three graveyards, and its damage is twice its
  caster's creatures;
- the human may tap their own creatures; a card that left its graveyard and
  came back is no longer the target.

The browser drive `scripts/drive-keywords-509-518.mjs` (scenario
`keywords-509-518`) adds three flows: the human is offered every
graveyard's cards and returns their own Craw Wurm; a second Naya Charm taps
every creature AI controls; Thraben Charm exiles the graveyards of AI and
AI2 only.

The full suite passes 17,661 tests plus one expected failure across 1,071
files. A fresh four-seat Practice game finishes in 115 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,562 to 4,564
executable buckets and from 9,233 to 9,235 served rows.

This is the sixth of ten clusters toward 0.92.0. Arbitrary valid Commander
deck support remains in progress.
