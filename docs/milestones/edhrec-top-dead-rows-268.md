# EDHREC cluster 268 — Time Wipe, Traverse the Outlands, Grapple with the Past and Liliana's −3

Four top-3,000 cards whose line did nothing:
- Time Wipe: "Return a creature you control to its owner's hand, then
  destroy all creatures.";
- Traverse the Outlands: "Search your library for up to X basic land
  cards, where X is the greatest power among creatures you control. Put
  those cards onto the battlefield tapped, then shuffle.";
- Grapple with the Past: "Mill three cards, then you may return a creature
  or land card from your graveyard to your hand.";
- Liliana of the Dark Realms: "−3: Target creature gets +X/+X or -X/-X
  until end of turn, where X is the number of Swamps you control."

**Time Wipe** (`engine/timeWipe.js`). The creature is chosen, not
targeted, with the spell still on the stack. The human picks it; an engine
seat keeps its most valuable creature, one with an entry ability first.
The creature goes to its owner's hand, then every creature is destroyed.
With no creature to return, the wipe happens alone.

**Traverse the Outlands** reads its X as it resolves, from the greatest
power among its caster's creatures, and the search takes up to that many
basic lands onto the battlefield tapped. With no creature, nothing is
found.

**Grapple with the Past** is the mill-then-pick spell rung with its pick
optional: the human is asked whether to return a card, and an engine seat
returns the best creature or land.

**Liliana of the Dark Realms**' −3 asks the human for the sign as it
resolves. An engine seat grows its own creature and shrinks anyone else's.

**Validation.** 16 focused tests:
- Time Wipe at three engine seats, a human's choice, and with no creature
  to return;
- Traverse the Outlands at three engine seats, and with no creature;
- Grapple with the Past at three engine seats, and a human's question;
- Liliana's −3 at three engine seats (shrinking an opponent's Grizzly Bears,
  growing its own Hill Giant), and a human's sign.

The browser drive adds two flows:
- Time Wipe keeps the chosen Mulldrifter and destroys every creature;
- Liliana's −3 with -2/-2 kills the opponent's Grizzly Bears.

Two older tests changed with the cluster. One pinned Liliana's −3 as
unread; it now pins the choice of sign. The other scans resolution.js for
every `chooseOne` and requires a wrapper guard; it now names the loyalty
wrapper's guard beside Lunar Avenger's.

The full suite passes 14,367 tests plus one expected failure across 825
files. A fresh four-seat Practice game finishes in 124 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,693 to 2,696
executable buckets and from 5,296 to 5,300 served rows: Time Wipe,
Traverse the Outlands, Liliana of the Dark Realms and Grapple with the
Past.

Not yet served: Grasp of Fate's "for each opponent" exiles, Archdruid's
Charm, Springheart Nantuko, Opposition Agent, The Soul Stone, Shark
Typhoon's cycling, Thirst for Knowledge and Unnatural Restoration.

This is the fifth cluster toward 0.57.0. Arbitrary valid Commander deck
support remains in progress.
