# EDHREC cluster 409 — Batches entering and leaving

One trigger however many permanents entered or left together:
- Ingenious Artillerist: "Whenever one or more artifacts you control enter,
  this creature deals that much damage to each opponent.";
- Celes, Rune Knight: "Whenever one or more other creatures you control
  enter, if one or more of them entered from a graveyard or was cast from a
  graveyard, put a +1/+1 counter on each creature you control.";
- Dour Port-Mage: "Whenever one or more other creatures you control leave
  the battlefield without dying, draw a card.";
- Aang, Airbending Master: "Whenever one or more creatures you control leave
  the battlefield without dying, you get an experience counter.".

**Reads.** Permanents that enter together — a single entry, a simultaneous
batch, a token creation — are one entry batch for each controller. A
trigger printed without "This ability triggers only once each turn" now hears
the batch once (with the rider it still hears each entry, as before).
Artillerist's "that much" is the number of artifacts in the batch, and
Celes's condition reads where each creature came from. A mutation batch
records each permanent that leaves the battlefield and whether it died. The
batch's controller hears one departure batch, so two creatures bounced
together draw Dour Port-Mage one card, and a death draws nothing.

**Validation.** 18 focused tests at three engine seats:
- Ingenious Artillerist: one trigger for three Treasures, 3 damage to each
  opponent; a Sol Ring entering with a creature deals 1; an opponent's
  artifacts deal none;
- Celes giving each creature a counter for Grizzly Bears returned from the
  graveyard, none for a Hill Giant from the hand;
- Dour Port-Mage: one card for two creatures returned together, none for a
  death or its own return;
- Aang: one experience counter for two creatures exiled together;
- Welcoming Vampire's once-each-turn entry draw, unchanged.

The browser drive `scripts/drive-keywords-409-418.mjs` (scenario
`keywords-409-418`) starts with two flows:
- the human's Sram's Expertise makes three Servos at once, and Ingenious
  Artillerist deals 3 damage to each opponent;
- the human returns their Grizzly Bears with Dour Port-Mage's ability and
  draws a card.

The full suite passes 16,980 tests plus one expected failure across 966 files.
A fresh four-seat Practice game finishes in 184 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,823 to 2,824 executable
buckets and from 5,574 to 5,576 served rows (Dour Port-Mage, Ingenious
Artillerist); the fixed top 1,000, the presets and the supplied corpus are
unchanged. The top 5,000 goes from 4,492 to 4,493 executable buckets and from
9,073 to 9,077 served rows.

Not yet served: Satoru, the Infiltrator's "if none of them were cast or no
mana was spent to cast them", and Twilight Diviner's copy of one of them.
A departure-batch listener that leaves in the same batch as the others does
not yet hear them.

This is the first of ten clusters toward 0.82.0. Arbitrary valid Commander
deck support remains in progress.
