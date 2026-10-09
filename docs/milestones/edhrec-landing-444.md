# EDHREC cluster 444 — Attacking with three

Legion's Landing: "When you attack with three or more creatures, transform
Legion's Landing.".

**Reads.** The counted attack declaration (cluster 166) was heard only
when printed "Whenever"; Legion's Landing prints "When", as a card that
transforms the first time does, and is heard the same way: once per
declaration, when its controller attacks with three or more creatures. It
transforms into Adanto, the First Fort, the land that makes Vampires.

**Validation.** 3 focused tests at three engine seats: three attackers
transform it, two do not.

The browser drive `scripts/drive-keywords-439-448.mjs` (scenario
`keywords-439-448`) adds one flow: the human attacks with Grizzly Bears,
Hill Giant and Llanowar Elves, and Legion's Landing becomes Adanto, the
First Fort.

The full suite passes 17,215 tests plus one expected failure across 1,001
files. A fresh four-seat Practice game finishes in 109 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 9,143 to 9,147
served rows; its 4,529 executable buckets are unchanged.

Not yet served: Neyith of the Dire Hunt's draw when creatures its
controller controls fight or become blocked.

This is the sixth of ten clusters toward 0.85.0. Arbitrary valid Commander
deck support remains in progress.
