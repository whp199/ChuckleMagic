# EDHREC cluster 314 — Tutors

Searches were served with typed filters, mana value caps, splits between
the hand and the graveyard, and riders; these did nothing:
- Archdruid's Charm: "Search your library for a creature or land card and
  reveal it. Put it onto the battlefield tapped if it's a land card.
  Otherwise, put it into your hand. Then shuffle." (one of the two cards
  of the fixed top 1,000 with unserved rows);
- Flare of Cultivation, Claim Territory (Bloomvine Regent) and Navigation
  Orb: Cultivate's split, under other names and with "basic Forest cards"
  or "basic land cards and/or Gate cards";
- Demonic Counsel: "Delirium — If there are four or more card types among
  cards in your graveyard, instead search your library for any card";
- Beseech the Queen: "a card with mana value less than or equal to the
  number of lands you control", and Grim Servant's "… to your devotion to
  black";
- Shared Summons: "up to two creature cards with different names";
- From Beyond's "an Eldrazi card", Into the North's "a snow land card";
- Lagomos, Hand of Hatred: "Activate only if five or more creatures died
  this turn."

**Reads.** A land find may have a destination of its own: a human's pick
is moved there as the search completes, and an engine seat's goes there
with it. Cultivate's split serves the cards that print it under other
names; Cultivate and Kodama's Reach keep their registry entry. A search
printed as "instead" replaces the card's other search when its condition
holds as it resolves. A mana value cap may be counted off the board as the
search resolves. "With different names" is a rule across the finds. The
twobrid reminder ("{2/B} can be paid with any two mana or with {B}") is a
fact about paying the cost.

**Validation.** 21 focused tests, most at three engine seats:
- the reads;
- Flare of Cultivation and Navigation Orb putting one land onto the
  battlefield tapped and one of another name into the hand, and Cultivate
  still doing so;
- Demonic Counsel finding a Demon, and with delirium Shivan Dragon;
- Beseech the Queen capped by four lands, and Grim Servant by devotion to
  black 4, costing 3 life;
- Shared Summons' two different creatures, From Beyond's Eldrazi, Into the
  North's snow land entering tapped, and Archdruid's Charm's Forest
  entering tapped and its Hill Giant going to the hand;
- Lagomos refused at four deaths and allowed at five;
- a human's Archdruid's Charm request carrying the land's destination, and
  a human asked Flare of Cultivation's finds.

The browser drive `scripts/drive-keywords-314-318.mjs` (scenario
`keywords-314-318`) adds two flows:
- the human's Archdruid's Charm finds a Forest, which enters tapped;
- the human's Flare of Cultivation finds a Forest and a Plains, puts the
  Forest onto the battlefield tapped and the Plains into their hand.

The full suite passes 15,096 tests plus one expected failure across 871 files.
A fresh four-seat Practice game finishes in 181 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000 goes from 993 to 994
executable buckets and from 1,819 to 1,820 served rows; the top 3,000 goes
from 2,752 to 2,756 executable buckets and from 5,432 to 5,437 served rows;
the presets and the supplied corpus are unchanged. The top 5,000 goes from
4,169 to 4,177 executable buckets and from 8,430 to 8,442 served rows.

Not yet served: Formidable Speaker's and Sanctum of Ugin's searches behind
a payment, Scapeshift's lands for lands, Tooth and Nail's put from hand,
and the searches of another player's library (Bribery, Praetor's Grasp).

This is the first cluster toward 0.67.0. Arbitrary valid Commander deck
support remains in progress.
