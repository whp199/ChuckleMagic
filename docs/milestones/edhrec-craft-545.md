# EDHREC cluster 545 — Craft, and what it was crafted with

Craft, measured over every Commander-legal card: the 24 double-faced cards
that print it, whose back faces the engine could not reach. One keyword turns
all of them over.

"Craft with artifact {cost}" — 10 cards (Unstable Glyphbridge // Sandswirl
Wanderglyph, Braided Net // Braided Quipu, Clay-Fired Bricks // Cosmium Kiln,
Master's Guide-Mural // Master's Manufactory, Dire Flail // Dire Blunderbuss,
Inverted Iceberg // Iceberg Titan).

**Reads.** Craft is one activated ability (CR 702.167a): its mana, "Exile
this permanent" and "Exile [materials] from among permanents you control
and/or cards in your graveyard" are its cost, and it returns the card to the
battlefield transformed under its owner's control, only as a sorcery. The
materials come from both zones in one picker, each shown under where it is;
"artifact" is one other artifact — the permanent crafting is exiled as its
own cost and is never its own material — and a phased-out permanent or an
opponent's is none. The costs are paid as the ability is activated; the
return finds the card in exile, so a token that crafted, a commander moved to
the command zone or a card something took out of exile in response does not
come back, and a copy with no other face stays exiled. The card that returns
is a new object with its back face up, and each back-face line is judged as
any other line is. An engine seat pays with what it misses least — a card in
its graveyard, then a token, then its cheapest permanent, a land or its
commander last — and a model seat's own picks are taken when they pay. A
Treasure sacrificed for the craft's mana is no material: the human's picker
does not offer it, and an engine seat left with nothing to exile takes the
activation back whole. The practice seat crafts in its own main phase when
the engine plays the whole back face and nothing it gives up from the
battlefield cost as much mana as the craft does; never a land, never its
commander.

"Craft with one or more / two / N <kind> {cost}" — 9 cards (The Enigma Jewel
// Locus of Enlightenment, Altar of the Wretched // Wretched Bonemass, Eye of
Ojer Taq // Apex Observatory, Sunbird Standard // Sunbird Effigy, Ore-Rich
Stalactite // Cosmium Catalyst, Saheeli's Lattice // Mastercraft Raptor).

**Reads.** A number is exactly that many ("two creatures", "six
artifacts"); "one or more" and "four or more" are sized by the picks, never
fewer than the number, and an engine seat takes every card in its graveyard
that qualifies; "two that share a card type" is checked as a pair. The kinds
read are a card type, a creature type (a changeling is every one, a card in
the graveyard too), a colour with its types ("red instant and/or sorcery
cards"), any object at all ("one or more"), and "nonlands with activated
abilities" — a cost and a colon outside quotation marks and reminder text,
or one of the keywords that stand for an activated ability.

"Craft with <a named or typed permanent or card> {cost}" — 5 cards (Tithing
Blade // Consuming Sepulcher, Throne of the Grim Captain // The Grim Captain,
Waterlogged Hulk // Watertight Gondola, Jade Seedstones // Jadeheart
Attendant, Kaslem's Stonetree // Kaslem's Strider).

**Reads.** "creature" is one creature or creature card; "Island" and "Cave"
are lands of that type, on the battlefield or in the graveyard; and "a
Dinosaur, a Merfolk, a Pirate, and a Vampire" is four different objects, one
for each — a changeling stands in for one of them, never for two, and the
picker cannot be confirmed until the four it holds fill the four.

"The exiled cards used to craft it" — 4 back faces (Wretched Bonemass,
Sunbird Effigy, Mastercraft Raptor, Jadeheart Attendant).

**Reads.** The materials are exiled under the craft's key and the card that
returns carries the key, so the cards used to craft it are the ones still in
exile under it (CR 702.167c): one that leaves exile is no longer among them,
a token material never was, and a permanent that leaves the battlefield
remembers nothing (CR 400.7). Wretched Bonemass's power and toughness and
Mastercraft Raptor's power are the total power of those cards, Sunbird
Effigy's are the number of colours among them, and Jadeheart Attendant's
entry gains life equal to their mana value. A scenario names the permanent
each material crafted, and a saved table loads with the link whole.

**Validation.** 37 focused tests at the three engine seats and the human's:
- the line as one activated ability; every printed materials phrase, and a
  phrase the reader does not know left unparsed;
- an engine seat crafts Unstable Glyphbridge with the Ornithopter in its
  graveyard and keeps its Sol Ring; with an empty graveyard it gives up its
  Memnite for Cosmium Kiln, whose Gnomes get its +1/+1; only as a sorcery,
  and only with another artifact;
- the practice seat keeps a land, its commander and a costly artifact, and a
  craft whose back face is not read whole; a model seat's named material is
  taken, a wrong one is replaced;
- the human is shown both zones in one picker and exiles the one they pick;
  none, two or a wrong card do not pay;
- a card gone from exile does not return, a token copy is gone, a card with
  no other face stays exiled; a Treasure spent on the mana is no material;
- Altar of the Wretched with two creature cards is a 10/10; a material that
  leaves exile shrinks it, and with none left it dies and is the Altar again;
  the human sizes "one or more" by their picks, and a second craft counts
  only its own materials;
- Eye of Ojer Taq's pair must share a card type; Sunbird Effigy is as large
  as the colours exiled; Mastercraft Raptor has the Dinosaurs' power, a
  changeling on the battlefield among them; four red instants and sorceries,
  six artifacts, and four nonlands with activated abilities are counted;
- Tithing Blade becomes Consuming Sepulcher, which drains each opponent at
  its controller's upkeep; Jadeheart Attendant gains the Craw Wurm's 6;
  Throne of the Grim Captain takes one object for each type; Waterlogged
  Hulk and Kaslem's Stonetree take the land from either zone;
- the key reads the same from every chair, a stolen material is exiled to
  its owner's exile and still counts, and a capture reloads the link.

On the family list (24 cards): 18 → 24 executable, 0 → 6 with every row
served, and 24 → 97 of 124 rows served.

Not served: the back-face lines that need more than a count of the
materials. Locus of Enlightenment (it has the exiled cards' activated
abilities and copies abilities), Apex Observatory (a card type chosen among
the materials, then a free spell of that type), Dinosaur Headdress (a copy
of an exiled creature card), Cosmium Catalyst (a random exiled card cast
free) and The Grim Captain's attack trigger (an exiled creature card put
onto the battlefield attacking) each need a subsystem of their own; Wretched
Bonemass's keyword line stays unread because its "protection" would have to
carry every protection of the exiled cards; Sunbird Effigy's mana ability
would need the exile zones in the mana solver. The other unread back-face
lines (Sandswirl Wanderglyph's two restrictions, Braided Quipu's draw and
tuck, Master's Manufactory's entry condition, Dire Blunderbuss's quoted
trigger, Bladewheel Chariot's animation, Oteclan Levitator's and The
Golden-Gear Colossus's triggers, Watertight Gondola's descend line) and
eight front-face lines, six of them entry triggers, are not craft's and keep
refusing.

The coverage report reaches a back face through a served craft line, and no
longer credits a line that reads "the exiled cards used to craft it" to the
enters-tapped rung (Apex Observatory's as-enters choice is not asked). The
table's `payCost` drive verb picks two objects when a name is given twice.

The browser drive `scripts/drive-keywords-539-548.mjs` (scenario
`keywords-539-548`) adds three flows: the human crafts Tithing Blade, is
offered the Craw Wurm on the battlefield and the Grizzly Bears card in the
graveyard in one picker, exiles the Bears, and Consuming Sepulcher returns;
they craft Altar of the Wretched with the Bears from the battlefield and the
Serra Angel card from the graveyard, Wretched Bonemass is 6/6, and the table
saved as a scenario and loaded again keeps it crafted with both; and Throne
of the Grim Captain cannot be confirmed with three picks, takes the
changeling for its Vampire, and The Grim Captain returns.

The full suite passes 19,217 tests plus one expected failure across 1,107
files. A fresh four-seat Practice game finishes in 138 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 9,400 to 9,403
served rows; its 4,637 executable buckets are unchanged.

This is the seventh of ten clusters toward 0.95.0. Arbitrary valid Commander
deck support remains in progress.
