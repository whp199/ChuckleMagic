# EDHREC cluster 421 — Upkeep payoffs

Two upkeep triggers behind a condition:
- Twilight Prophet: "At the beginning of your upkeep, if you have the
  city's blessing, reveal the top card of your library and put it into your
  hand. Each opponent loses X life and you gain X life, where X is that
  card's mana value.";
- Defense of the Heart: "At the beginning of your upkeep, if an opponent
  controls three or more creatures, sacrifice this enchantment, search your
  library for up to two creature cards, put those cards onto the
  battlefield, then shuffle.".

**Reads.** "If you have the city's blessing" is an intervening if, checked
as the upkeep begins and again as the trigger resolves; ten permanents
beside an Ascend permanent give the blessing then (engine/ascend.js). The
reveal is Dark Confidant's of cluster 158: the card goes to the hand, each
opponent loses its mana value, and its controller gains that much once.
Defense of the Heart's sacrifice is a rider of the search rung, applied
before the search; the search still happens if the enchantment is already
gone. A human picks the two creatures; an engine seat takes its best two.

**Validation.** 6 focused tests at three engine seats:
- Twilight Prophet revealing Hill Giant with the blessing (each opponent
  loses 4, its controller gains 4), nothing without it, and the blessing
  from ten permanents;
- Defense of the Heart sacrificed for Serra Angel and Hill Giant when an
  opponent controls three creatures, and nothing when they control two.

The browser drive `scripts/drive-keywords-419-428.mjs` (scenario
`keywords-419-428`) adds two flows:
- with ten permanents, the human's upkeep Twilight Prophet reveals Hill
  Giant: each opponent loses 4, the human gains 4;
- AI controls three creatures; the human's Defense of the Heart is
  sacrificed and they put Serra Angel and Hill Giant onto the battlefield.

The full suite passes 17,091 tests plus one expected failure across 978 files.
A fresh four-seat Practice game finishes in 134 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,836 to 2,838 executable
buckets and from 5,599 to 5,601 served rows; the supplied corpus goes from 303
to 304 executable buckets and from 558 to 559 served rows; the fixed top 1,000
and the presets are unchanged. The top 5,000 goes from 4,508 to 4,510
executable buckets and from 9,110 to 9,112 served rows.

Not yet served: Vona's Hunger's city's-blessing sacrifice of half the
creatures each opponent controls.

This is the third of ten clusters toward 0.83.0. Arbitrary valid Commander
deck support remains in progress.
