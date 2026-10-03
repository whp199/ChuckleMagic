# EDHREC cluster 306 — Upkeep payoffs

Beginning-of-upkeep triggers fire for every seat; these payoffs did
nothing:
- Akroan Horse: "each opponent creates a 1/1 white Soldier creature token";
- Midnight Banshee: "put a -1/-1 counter on each nonblack creature";
- Aang, Airbending Master: "create a 1/1 white Ally creature token for each
  experience counter you have";
- Phyrexian Swarmlord: "create a 1/1 green Phyrexian Insect creature token
  with infect for each poison counter your opponents have";
- Wojek Investigator: "investigate once for each opponent who has more cards
  in hand than you";
- Undergrowth Recon: "return target land card from your graveyard to the
  battlefield tapped";
- Canopy Gargantuan: "put a number of +1/+1 counters on each other creature
  you control equal to that creature's toughness";
- Chitterspitter: "you may sacrifice a token. If you do, put an acorn counter
  on this artifact."

**Reads.** A token each opponent creates is that opponent's. A count may be
the player's own counters, the opponents' counters summed, or the opponents
with more cards in hand. A sweep of counters may exclude a colour. "A token"
is any token, the copied type line notwithstanding.

**Validation.** 9 focused tests at three engine seats:
- Akroan Horse's Soldiers, one for each opponent and none for its
  controller; Midnight Banshee's counter on every nonblack creature;
- Aang's three Allies for three experience counters, Phyrexian Swarmlord's
  three Insects for the opponents' three poison counters, Wojek
  Investigator's two Clues;
- Undergrowth Recon's tapped Forest, Canopy Gargantuan's counters on the
  others only, and Chitterspitter's acorn counter for a token.

The browser drive `scripts/drive-keywords-304-308.mjs` adds two flows:
- at the human's upkeep, Akroan Horse gives each opponent a 1/1 Soldier;
- at the human's upkeep, the human sacrifices a token to Chitterspitter for
  an acorn counter.

The full suite passes 14,947 tests plus one expected failure across 863 files.
A fresh four-seat Practice game finishes in 108 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,134 to 4,139
executable buckets and from 8,365 to 8,373 served rows.

Not yet served: Ingenious Prodigy's counter-for-a-card, Solitary
Confinement's discard, Smile at Death's two creatures, Tempting Contract's
offer, and the upkeep reveals (Descendants' Path, Keen Duelist).

This is the third cluster toward 0.65.0. Arbitrary valid Commander deck
support remains in progress.
