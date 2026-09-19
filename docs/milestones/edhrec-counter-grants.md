# EDHREC cluster 88 — counter and keyword grants

Felidar Retreat now chooses its mode when the landfall trigger is announced,
before priority. The token mode and the counter/vigilance mode use the same
announcement machinery as targeted modes, including legal modes that need
no target. A copied trigger retains its announced mode.

The second mode places counters on each creature controlled at resolution,
then gives that same group vigilance until end of turn. It reads effective
types, excludes phased-out permanents and other players' creatures, respects
counter doubling, and leaves the counters after vigilance expires. Creatures
arriving later do not inherit the grant. An empty board is a legal no-op.

Eight focused cases cover all seats, both modes, changing boards, doubling,
cleanup, source departure, countered and copied triggers, and exact saves on
both sides of the announcement. The browser plays a real land, restores the
mode picker, chooses the counter mode through its visible control, restores
the announced stack item and verifies resolution without another choice.

The full suite passes 11,126 tests plus one expected failure in 602 files.
Twenty-eight browser scenarios pass. Lint/build pass with existing warnings.
The fixed audit is 951 executable buckets, 1,726/1,833 served rows and 83 gap
cards, with no measured per-card or per-ability regressions.

Harnesses: `scripts/drive-counter-grants.mjs` and
`src/engine/__tests__/edhrec-counter-grants.test.js`.
