# EDHREC cluster 106 — the hand as the resource

**Last March of the Ents** (rank 972): "Draw cards equal to the greatest
toughness among creatures you control, then put any number of creature cards
from your hand onto the battlefield." One sentence, two atoms: the sized draw
(the toughness sibling of the greatest-power draw Rishkar's Expertise already
uses) and an any-number creature put. A new shape on the put rung applies the
draw first — it is what fills the hand — and then asks: a human picks any
number of creature cards, none included, through the hand pick, with the draw
riding the request as its pre-atoms so the pick opens over the drawn hand; a
seat the engine answers for puts every creature card it holds. With no
creature to size the draw, nothing is drawn and the hand's creatures still go
down. "This spell can't be countered" was already read.

**Lion's Eye Diamond** (rank 723): the costs (discard your hand, sacrifice it)
and the "three mana of any one color" production were already read; the card
was refused by "Activate only as an instant", the printed reminder that the
ability follows instant timing — every activated ability's default. It now
compiles as a timing line that restricts nothing, so the mana ability reaches
the colour picker with three of one colour.

Seven tests: both compiles whole, the shape's exact form, each engine seat
drawing eight off a 0/8 Wall and putting four bears, the human's pick over the
drawn hand with the draw as pre-atoms, the empty-board draw, and the
Diamond's costs, timing and five three-mana options.

The fixed audit after cluster 106: 962 executable buckets, 1,748/1,830
served rows, 62 gap cards (958 / 1,745 / 65 before clusters 105–106); the seven
presets and the supplied corpus are unchanged, with no regressions.

Harness: `src/engine/__tests__/edhrec-hand-and-diamond.test.js`.
