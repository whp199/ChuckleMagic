# EDHREC cluster 510 — Lands for lands

Scapeshift: "Sacrifice any number of lands. Search your library for up to
that many land cards, put them onto the battlefield tapped, then
shuffle." Planar Engineering: "Sacrifice two lands. Search your library
for four basic land cards, put them onto the battlefield tapped, then
shuffle."

**Reads.** "Sacrifice any number of lands" is read as its caster's own
sacrifice, and a spell's own sacrifice of lands printed before its search
now rides the search rung (Planar Engineering parsed whole but was
refused: the rung took no sacrifice beside a search). The lands are
chosen as the spell resolves — the human picks them with the spell still
on the stack, an engine seat by policy — and sacrificed before the
library is searched. Scapeshift searches for up to as many land cards as
were actually sacrificed; none sacrificed finds none, and the library is
still shuffled. Planar Engineering searches for four basic land cards
whatever it gave up, and with two lands or fewer sacrifices them without
asking. An engine seat gives up its tapped lands first, basics before the
rest; for Scapeshift only its tapped lands, and no more of them than its
library holds land cards to replace them. Any other sacrifice beside a
search, and "any number of lands" anywhere else, still refuses.

**Validation.** 15 focused tests at three engine seats and the human:
- both sacrifices read before their searches;
- an engine seat's Scapeshift gives up its tapped Forest and Mountain
  (its library holds two lands), keeps its tapped Command Tower and its
  untapped Island, and finds Plains and Forest tapped;
- an engine seat's Planar Engineering gives up two tapped basics and
  finds four basics, tapped;
- with no tapped land, an engine seat's Scapeshift sacrifices none, finds
  none and shuffles;
- the human picks Island and Command Tower for Scapeshift and searches
  for two land cards; must pick exactly two for Planar Engineering (one
  is asked again); with one land, Planar Engineering sacrifices it
  unasked and still searches for four; sacrificing none opens no search;
- other sacrifices beside a search, and "any number of lands" alone,
  still refuse.

The browser drive `scripts/drive-keywords-509-518.mjs` (scenario
`keywords-509-518`) adds one flow: the human casts Scapeshift, sacrifices
Island and Command Tower, and puts Plains and Mountain onto the
battlefield tapped.

The full suite passes 17,612 tests plus one expected failure across 1,067
files. A fresh four-seat Practice game finishes in 235 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,854 to 2,855 executable
buckets and from 5,641 to 5,642 served rows (Scapeshift, Planar Engineering);
the fixed top 1,000, the presets and the supplied corpus are unchanged. The
top 5,000 goes from 4,559 to 4,561 executable buckets and from 9,228 to 9,230
served rows.

This is the second of ten clusters toward 0.92.0. Arbitrary valid Commander
deck support remains in progress.
