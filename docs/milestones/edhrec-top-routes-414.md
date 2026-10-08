# EDHREC cluster 414 — The top card, revealed and routed

What the top card of a library becomes once it is seen:
- Thrasios, Triton Hero: "{4}: Scry 1, then reveal the top card of your
  library. If it's a land card, put it onto the battlefield tapped.
  Otherwise, draw a card.";
- Nylea, Keen-Eyed: "{2}{G}: Reveal the top card of your library. If it's a
  creature card, put it into your hand. Otherwise, you may put it into your
  graveyard.";
- Fecund Greenshell: "Whenever this creature or another creature you control
  with toughness greater than its power enters, look at the top card of your
  library. If it's a land card, you may put it onto the battlefield tapped.
  Otherwise, put it into your hand.".

**Reads.** Coiling Oracle's reveal-and-route now takes a scry before it, a
land entering tapped, a creature card going to the hand, "Otherwise, draw a
card" (the revealed card drawn, a real draw), and "Otherwise, you may put it
into your graveyard". The human is asked that last question; an engine seat
puts the card into the graveyard, out of the way of the next reveal. Fecund
Greenshell's trigger reads "with toughness greater than its power" for the
other creature entering.

**Validation.** 9 focused tests at three engine seats:
- Thrasios putting a revealed Island onto the battlefield tapped, and drawing
  a revealed Grizzly Bears;
- Nylea putting a revealed Grizzly Bears into the hand, and an Island into
  the graveyard;
- Fecund Greenshell digging a Forest onto the battlefield for an Ornithopter
  entering, and nothing for a Grizzly Bears.

The browser drive `scripts/drive-keywords-409-418.mjs` (scenario
`keywords-409-418`) adds two flows:
- the human's Thrasios: a scry 1 kept on top, then a Forest onto the
  battlefield tapped;
- the human's Nylea: Grizzly Bears revealed and put into their hand.

The full suite passes 17,035 tests plus one expected failure across 971 files.
A fresh four-seat Practice game finishes in 188 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,828 to 2,829 executable
buckets and from 5,582 to 5,584 served rows (Thrasios, Triton Hero, Fecund
Greenshell); the fixed top 1,000, the presets and the supplied corpus are
unchanged. The top 5,000 goes from 4,499 to 4,500 executable buckets and from
9,090 to 9,093 served rows.

Not yet served: Sarinth Steelseeker's and Gathering Stone's "you may reveal
it and put it into your hand", and Descendants' Path's and Rashmi,
Eternities Crafter's free casts of the revealed card.

This is the sixth of ten clusters toward 0.82.0. Arbitrary valid Commander
deck support remains in progress.
