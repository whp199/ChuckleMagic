# EDHREC cluster 501 — Seven Thrulls

Endrek Sahr, Master Breeder: "When you control seven or more Thrulls,
sacrifice Endrek Sahr."

**Reads.** A state trigger (CR 603.8, Darksteel Reactor's of cluster 445)
read off a count of its controller's permanents of a creature type: raised
with the state-based actions while its controller controls seven or more
Thrulls, a Changeling among them, and not raised again while it waits on
the stack. "Sacrifice Endrek Sahr" names the card itself. With its Thrulls
for each creature spell, every line of the card is served.

**Validation.** 9 focused tests at every seat:
- the state trigger and the sacrifice by name read;
- seven Thrulls, and Endrek Sahr is sacrificed; six, and it stays;
- a Changeling counts as a Thrull; another seat's Thrulls do not.

The browser drive `scripts/drive-keywords-499-508.mjs` (scenario
`keywords-499-508`) adds one flow: Craw Wurm and Grizzly Bears make eight
Thrulls, and Endrek Sahr is sacrificed.

The full suite passes 17,546 tests plus one expected failure across 1,058
files. A fresh four-seat Practice game finishes in 113 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 9,218 to 9,219
served rows; its 4,552 executable buckets are unchanged.

This is the third of ten clusters toward 0.91.0. Arbitrary valid Commander
deck support remains in progress.
