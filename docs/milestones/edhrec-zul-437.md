# EDHREC cluster 437 — A graveyard window by type

Zul Ashur, Lich Lord: "{T}: You may cast target Zombie creature card from
your graveyard this turn.".

**Reads.** This is Emry, Lurker of the Loch's pick and cast window
(soleGraveyardCastWindow, cluster 109) narrowed to a creature type: the
human is offered only the Zombie creature cards in their graveyard, an
engine seat picks its best one, and the card is stamped castable from the
graveyard until the turn ends. With no Zombie creature card, nothing opens.

**Validation.** 4 focused tests:
- the window opening on Diregraf Ghoul and never on the Grizzly Bears, and
  nothing without a Zombie card (three engine seats);
- the human offered only the Zombie creature card.

The browser drive `scripts/drive-keywords-429-438.mjs` (scenario
`keywords-429-438`) adds one flow: the human taps Zul Ashur, picks Diregraf
Ghoul (the Grizzly Bears is not offered) and casts it from their graveyard.

The full suite passes 17,180 tests plus one expected failure across 994 files.
A fresh four-seat Practice game finishes in 140 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,848 to 2,849 executable
buckets and from 5,620 to 5,621 served rows (Zul Ashur, Lich Lord); the fixed
top 1,000, the presets and the supplied corpus are unchanged. The top 5,000
goes from 4,522 to 4,523 executable buckets and from 9,133 to 9,134 served
rows.

Not yet served: Tinybones, the Pickpocket's cast of a nonland permanent
card from the damaged player's graveyard.

This is the ninth of ten clusters toward 0.84.0. Arbitrary valid Commander
deck support remains in progress.
