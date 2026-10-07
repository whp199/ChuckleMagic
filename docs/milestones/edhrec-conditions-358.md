# EDHREC cluster 358 — Conditions

Conditional statics whose condition nothing read:
- Voice of the Blessed: "As long as this creature has four or more +1/+1
  counters on it, it has flying and vigilance." and "… ten or more … it has
  indestructible.";
- Essence Channeler: "As long as you've lost life this turn, this creature
  has flying and vigilance.";
- Elenda, Saint of Dusk: "As long as your life total is greater than your
  starting life total, Elenda gets +1/+1 and has menace. Elenda gets an
  additional +5/+5 as long as your life total is at least 10 greater than
  your starting life total.";
- Angelic Field Marshal: "Lieutenant — As long as you control your commander,
  this creature gets +2/+2 and creatures you control have vigilance.";
- Dion, Bahamut's Dominant: "Dragonfire Dive — During your turn, Dion and
  other Knights you control have flying.";
- Yuna, Hope of Spira: "During your turn, Yuna and enchantment creatures you
  control have trample, lifelink, and ward {2}.";
- Toby, Beastie Befriender: "As long as you control four or more creature
  tokens, creature tokens you control have flying.";
- Ozai, the Phoenix King: "Ozai has flying and indestructible as long as you
  have six or more unspent mana."

**Reads.** The new conditions are counters on the creature itself, life
lost this turn, a life total above the starting life total (by more than 0,
or by at least N), creature tokens controlled, and unspent mana in the
pool. Each is asked every time the board is read. A line with two
conditioned sentences reads each one on its own, and "an additional +5/+5"
adds to the first. "X and other Ys you control have …" grants the card
itself and the others, and "this creature gets +2/+2 and creatures you
control have vigilance" does both. A ward cost in the list is the keyword's
parameter. On an opponent's turn, a keyword that Scryfall lists for the card
only because of "during your turn" (or a back face's) is not the card's.
"Creature tokens" names tokens.

**Validation.** 16 focused tests, most at three engine seats:
- the reads, and each line served;
- Voice of the Blessed at three, four and ten counters, and Essence
  Channeler before and after its controller loses life;
- Elenda at 40, 41 and 50 life (4/4, 5/5 with menace, 10/10);
- Angelic Field Marshal with and without its controller's commander;
- Dion's and a Knight's flying, Yuna's and Courser of Kruphix's trample,
  lifelink and ward {2}, on their controller's turn and not on an
  opponent's;
- Toby's tokens flying at four and not at three, and Ozai at six and five
  unspent mana.

The browser drive `scripts/drive-keywords-354-358.mjs` adds two flows:
- at 41 life the human's Elenda connects with the AI as a 5/5 with lifelink;
- on the human's turn their Courser of Kruphix has lifelink from Yuna and
  connects for 2.

The full suite passes 16,023 tests plus one expected failure across 915 files.
A fresh four-seat Practice game finishes in 159 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,336 to 4,339
executable buckets and from 8,745 to 8,754 served rows.

Not yet served: Kellan, the Fae-Blooded's +1/+0 for each Aura and Equipment
attached to it, Scion of Draco's keywords by colour, and Toby's token that
can't attack or block alone.

This is the fifth and last cluster toward 0.75.0. Arbitrary valid Commander
deck support remains in progress.
