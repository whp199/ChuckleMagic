# 0.42.0 — Curses and Silence

Five Commander rules clusters cover multiplayer Curse rewards, ordered
draw-and-put effects, stun-counter untap replacement, trigger suppression,
and multiple spell targets for Mindbreak Trap.

- [Curse rewards (194)](edhrec-curses-194.md): the five Commander 2017
  Curses reward the correct attacking players, and Gold can pay without tapping.
- [Draw, put, then reward (195)](edhrec-draw-put-195.md): Spelunking,
  Anticausal Vestige and The Ur-Dragon finish draw replacement and entry
  choices before their remaining instructions.
- [Stun counters (196)](edhrec-stun-196.md): actual untap attempts consume
  stun counters; untap costs and triggers use the resulting action.
- [Trigger suppression (197)](edhrec-suppression-197.md): Torpor Orb,
  Hushbringer, Doorkeeper Thrull and Elesh Norn suppress the appropriate
  entry and death causes, including when trigger doublers are present.
- [Stack exile (198)](edhrec-stack-exile-198.md): Mindbreak Trap selects
  any number of spell objects across seats, supports copies and saved
  choices, and exiles spells that cannot be countered.

Explicitly stacked scenario entry triggers now execute their deferred
effects. Development tests default to four workers with bounded heaps;
verification jobs should run sequentially.

**Validation.** 13,075 passing tests plus one expected failure across 725
files. Each cluster has focused rules checks, browser verification and a
fresh four-seat Practice game. The final game finishes in 87 seconds with
zero stalls or validator refusals. Lint has no errors and two existing hook
warnings; build and included-precon checks pass.

All coverage comparisons have no regressions. The fixed audit reads
984/1,000 executable buckets and 1,796/1,823 served rows. The top 3,000 reads
2,650/3,000 and 5,218/5,917, up from 2,647/3,000 and 5,214/5,917 at 0.41.0.
The supplied corpus remains 298/310 and 545/584. All seven presets retain
their coverage, and the five included precons have zero classified gaps
across 353 unique cards.

Arbitrary valid Commander deck support remains in progress. Classifier
coverage measures which paths the engine claims, not complete printed
behavior for every card. Continue in batches of approximately five clusters.
