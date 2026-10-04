# EDHREC cluster 327 — Mill, then return

A mill and the pick after it that did nothing:
- Blossoming Tortoise: "mill three cards, then return a land card from
  your graveyard to the battlefield tapped" as it enters or attacks;
- Teval, the Balanced Scale: the same as it attacks, a "may";
- Tyvar, Jubilant Brawler's −2: "Mill three cards, then you may return a
  creature card with mana value 2 or less from your graveyard to the
  battlefield.";
- Zoological Study (Monster Manual's adventure): "return a creature card
  milled this way to your hand";
- Fetch Quest (Bramble Familiar's adventure): "put a creature, enchantment,
  or land card from among the milled cards onto the battlefield."

**Reads.** The pick after a mill may name a land, a mana value cap, a list
of types, or only the cards the mill itself put there, and a land it
returns "tapped" enters tapped. A loyalty or activated ability's "you may"
pick is now asked like a spell's. The human's graveyard picker offers
exactly the cards the instruction allows at either destination, and says so
when there are none.

**Validation.** 21 focused tests, most at three engine seats:
- the reads and the pool;
- Blossoming Tortoise's milled Forest returned tapped, and only the mill
  and a line when no land is milled;
- Teval's Swamp returned tapped (and its Zombie Druid for the card that
  left the graveyard);
- Tyvar's Grizzly Bears returned and its Hill Giant left behind;
- Zoological Study's milled Grizzly Bears, not the Hill Giant already in
  the graveyard;
- Fetch Quest's milled Phyrexian Arena;
- a human asked for Blossoming Tortoise's land and Tyvar's "may".

The browser drive `scripts/drive-keywords-324-328.mjs` adds two flows:
- the human's Blossoming Tortoise mills three, and the picker offers only
  the milled Forest, which enters tapped;
- the human's Zoological Study mills five, and the picker offers the two
  creature cards milled this way, not the Hill Giant already there.

The full suite passes 15,401 tests plus one expected failure across 884 files.
A fresh four-seat Practice game finishes in 116 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,465 to 5,468 served
rows (Zoological Study, Tyvar, Jubilant Brawler and Teval, the Balanced
Scale); the fixed top 1,000, the presets and the supplied corpus are
unchanged. The top 5,000 goes from 8,532 to 8,537 served rows; its 4,235
executable buckets are unchanged.

Not yet served: Lost Monarch of Ifnir's Zombie-damage condition,
Barrowgoyf's "if you do" pick, Gyruda's pick across every milled
graveyard, and The Grand Evolution's two creature cards.

This is the fourth cluster toward 0.69.0. Arbitrary valid Commander deck
support remains in progress.
