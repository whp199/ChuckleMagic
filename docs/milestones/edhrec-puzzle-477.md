# EDHREC cluster 477 — A new hand every draw step

Teferi's Puzzle Box: "At the beginning of each player's draw step, that
player puts the cards in their hand on the bottom of their library in any
order, then draws that many cards."

**Reads.** The step's player (Howling Mine's "that player"), after the
turn's own draw: their hand goes to the bottom of their library, never
named in the log, and they draw as many cards.

**Validation.** 6 focused tests at three engine seats:
- on an opponent's draw step, their hand of three at the bottom of their
  library and three new cards drawn, no card named;
- on its controller's own draw step with an empty hand, nothing drawn.

The browser drive `scripts/drive-keywords-469-478.mjs` (scenario
`keywords-469-478`) adds one flow: on the human's draw step their hand goes
to the bottom and they draw as many.

The full suite passes 17,400 tests plus one expected failure across 1,034
files. A fresh four-seat Practice game finishes in 116 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,852 to 2,853 executable
buckets and from 5,632 to 5,633 served rows (Teferi's Puzzle Box); the fixed
top 1,000, the presets and the supplied corpus are unchanged. The top 5,000
goes from 4,540 to 4,541 executable buckets and from 9,187 to 9,188 served
rows.

Not yet exact: the cards go to the bottom in the order they are held; the
printed "in any order" is the player's choice, which the table does not ask
yet.

This is the ninth of ten clusters toward 0.88.0. Arbitrary valid Commander
deck support remains in progress.
