# EDHREC cluster 323 — Impulse draws

Cards that exile or mill a card to be played parsed but did nothing:
- Chandra, Torch of Defiance's +1: "Exile the top card of your library. You
  may cast that card. If you don't, Chandra deals 2 damage to each
  opponent.";
- Blazing Crescendo: a pump, then the top card until the end of its
  controller's next turn;
- Glimpse the Impossible: the top three this turn, and at the next end step
  the cards still exiled into the graveyard for a 0/1 Eldrazi Spawn each;
- Bonehoard Dracosaur: the top two each upkeep, with a 3/1 Dinosaur for a
  land among them and a Treasure for a nonland card;
- Stolen Strategy: each opponent's top card, cast this turn with mana of
  any color;
- Fallen Shinobi: the damaged player's top two, played free this turn;
- Tablet of Discovery: the card it mills, played this turn;
- Savvy Trader: a permanent card exiled from its controller's graveyard,
  played while it stays exiled.

**Reads.** Chandra's +1 opens the resolution's cast window at the card's
own cost — the human is offered "Cast Lightning Bolt for {R}" or the
decline with its damage, the practice opponent casts what it can pay for —
and a card not cast (a land never is) stays exiled while Chandra deals the
damage. A spell's pump paragraph before its impulse is the impulse's lead.
Glimpse the Impossible links what it exiled to an end-step record. An
impulse's tokens are read off the kinds of card it exiles. Another
player's top cards may be exiled for the controller to play or cast. A
milled card's window and a graveyard exile's window are permissions on
that card; a "permanent card" graveyard target is any permanent type (no
card matched it before). The trigger-target hint now leaves with the
targeting rather than lingering.

**Validation.** 29 focused tests, most at three engine seats:
- the reads;
- Blazing Crescendo's +3/+1 and its window to the next turn;
- Tablet of Discovery's milled Forest, playable from the graveyard;
- Savvy Trader's Mind Stone, exiled with no clock;
- Bonehoard Dracosaur's two cards and its Dinosaur and Treasure, and the
  Dinosaur alone for two lands;
- Fallen Shinobi's free cards and Stolen Strategy's any-color cards;
- Chandra's 2 to each opponent for a land or an unaffordable Shivan Dragon,
  and its Lightning Bolt cast and paid for with a Mountain;
- Glimpse the Impossible's three cards swept into three Eldrazi Spawn;
- a human declining Chandra's card.

The browser drive `scripts/drive-keywords-319-323.mjs` adds two flows:
- the human's Chandra, Torch of Defiance: the window offers the exiled
  Lightning Bolt for {R}, which they cast at the AI, and Chandra deals no
  damage;
- the human's Savvy Trader exiles their Mind Stone from the graveyard, and
  they cast it from exile.

The full suite passes 15,291 tests plus one expected failure across 880 files.
A fresh four-seat Practice game finishes in 103 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,770 to 2,772 executable
buckets and from 5,456 to 5,460 served rows (Chandra, Torch of Defiance,
Bonehoard Dracosaur, Fallen Shinobi, Glimpse the Impossible); the fixed top
1,000, the presets and the supplied corpus are unchanged. The top 5,000 goes
from 4,220 to 4,224 executable buckets and from 8,496 to 8,504 served rows.

Not yet served: most of the other impulse draws of the top 5,000 (Court of
Locthwain, Cunning Rhetoric, Dragonhawk, Fate's Tempest, Breeches,
Brazen Plunderer, Mind's Desire), each with a rider of its own.

This is the fifth cluster toward 0.68.0. Arbitrary valid Commander deck
support remains in progress.
