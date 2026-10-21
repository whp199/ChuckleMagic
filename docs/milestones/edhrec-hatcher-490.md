# EDHREC cluster 490 — An Egg for a Dinosaur

Palani's Hatcher: "At the beginning of combat on your turn, if you control
one or more Eggs, sacrifice an Egg, then create a 3/3 green Dinosaur
creature token."

**Reads.** Its controller's own sacrifice (the walk Thalia and The Gitrog
Monster's attack uses, cluster 475), of one of the named type, then a plain
token: made whether or not anything was sacrificed. The intervening "if you
control one or more Eggs" is checked as it triggers and as it resolves. The
human picks the Egg; an engine seat gives up the one it values least. The
table's two-seat completion accepts one plain creature token for one seat
after the sacrifice, and still refuses anything else. With its haste for
other Dinosaurs and its two Eggs, every line of the card is served.

**Validation.** 8 focused tests at three engine seats:
- the sacrifice of an Egg read, then the token;
- with two Eggs, one sacrificed and a 3/3 Dinosaur made; with none,
  nothing; with the Egg gone before it resolves, nothing;
- the table's completion of the human's pick makes the Dinosaur, and a
  token with a changed power is refused.

The browser drive `scripts/drive-keywords-489-498.mjs` (scenario
`keywords-489-498`) adds one flow: the human casts Palani's Hatcher, and at
the beginning of combat sacrifices an Egg for a 3/3 Dinosaur.

The full suite passes 17,478 tests plus one expected failure across 1,047
files. A fresh four-seat Practice game finishes in 148 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 9,205 to 9,206
served rows; its 4,545 executable buckets are unchanged.

This is the second of ten clusters toward 0.90.0. Arbitrary valid Commander
deck support remains in progress.
