# EDHREC cluster 261 — graveyard cast permissions

Five top-3,000 cards print a permission to cast spells from their
controller's own graveyard:
- Muldrotha, the Gravetide: "During each of your turns, you may play a land
  and cast a permanent spell of each permanent type from your graveyard.";
- Lurrus of the Dream-Den: "Once during each of your turns, you may cast a
  permanent spell with mana value 2 or less from your graveyard.";
- Rivaz of the Claw: "… a Dragon creature spell …";
- Exploration Broodship: "… a permanent spell from your graveyard by
  sacrificing a land in addition to paying its other costs.";
- Chainer, Nightmare Adept: "Discard a card: You may cast a creature spell
  from your graveyard this turn. Activate only once each turn."

None of their permissions did anything before.

**The permissions** (`engine/graveyardPermissions.js`) are graveyard cast
options beside flashback, escape and the rest (abilities.js
graveyardCastOptions), for the card's own mana cost:
- each printed permission is counted per source and per turn, on its
  controller's turn only, and filtered as printed (a permanent spell, mana
  value 2 or less, a Dragon creature spell);
- Muldrotha's is counted per permanent type: a cast spends one type of the
  card, and an artifact creature spends whichever of its two types is
  still free;
- Exploration Broodship's adds the land sacrifice as an additional cost.
  The practice AI pays it only with five or more lands;
- Chainer's activation grants the turn's permission for one creature
  spell.

The option's id is its use key (the source's id, plus Muldrotha's type), so
it reads through a mirrored seat view as card ids do. The cast spends the
use as it goes on the stack (castPayment.js), so the permission comes back
on the next turn.

**Muldrotha's land** is one land a turn from the graveyard. The human's
land play, the engine seat's PLAY_LAND, the validator, the model's prompt and
the ghost hand all read it, and the play spends it. The land drop is still
spent as usual.

**Validation.** 7 focused tests:
- the reads;
- Lurrus at three engine seats: a 2-drop returns, a 3-drop does not, no
  permission on another seat's turn, and a second cast waits;
- Muldrotha casting a creature, an artifact and an enchantment, refusing a
  second creature, and playing one land;
- Rivaz's Dragon only;
- Exploration Broodship's land sacrifice;
- Chainer's one creature spell.

The browser drive returns Grizzly Bears from the graveyard through Lurrus;
the Llanowar Elves behind them wait for the next turn.

The full suite passes 14,264 tests plus one expected failure across 818
files. A fresh four-seat Practice game finishes in 129 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,678 to 2,681
executable buckets and from 5,267 to 5,272 served rows: Muldrotha,
Exploration Broodship, Chainer, Lurrus and Rivaz.

Not yet served:
- Yawgmoth's Will (it needs its graveyard-to-exile replacement for the
  turn), Wrenn and Realmbreaker's emblem, Zul Ashur's targeted permission
  and the Walk-In Closet's door;
- Rivaz's "it gains 'When this creature dies, exile it'" and Lurrus's
  companion line.

This is the third cluster toward 0.56.0. Arbitrary valid Commander deck
support remains in progress.
