# EDHREC cluster 482 — A transform at four charge counters

Primal Amulet: "Whenever you cast an instant or sorcery spell, put a charge
counter on Primal Amulet. Then if there are four or more charge counters on
it, you may remove those counters and transform it."

**Reads.** The counter tally (cluster 361) reads a payoff its controller may
decline. The may is asked only when it is due: with fewer than four charge
counters, the counter goes on and nothing is asked. At four, the human is
asked; an engine seat takes the transform. With it, every line of Primal
Amulet is served.

**Validation.** 7 focused tests at three engine seats:
- the fourth charge counter transforms Primal Amulet into Primal
  Wellspring, its counters removed;
- below four, a counter and nothing else;
- the human asked only once the fourth counter is on it.

The browser drive `scripts/drive-keywords-479-488.mjs` (scenario
`keywords-479-488`) adds one flow: Lightning Bolt puts the fourth charge
counter on Primal Amulet, and the human transforms it into Primal
Wellspring.

The full suite passes 17,425 tests plus one expected failure across 1,039
files. A fresh four-seat Practice game finishes in 127 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,633 to 5,636 served
rows (Primal Amulet); the fixed top 1,000, the presets and the supplied corpus
are unchanged. The top 5,000 goes from 9,191 to 9,194 served rows; its 4,542
executable buckets are unchanged.

This is the fourth of ten clusters toward 0.89.0. Arbitrary valid Commander
deck support remains in progress.
