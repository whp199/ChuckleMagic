# EDHREC cluster 521 — Second from the top, spell or permanent

Commit // Memory's Commit: "Put target spell or nonland permanent into its
owner's library second from the top."

**Reads.** One target, chosen as Commit is cast: a spell on the stack
(never an ability) or a nonland permanent. A spell so put leaves the stack
without being countered — a spell that can't be countered goes too, and
nothing that watches counters triggers — for the spot under the top card
of its owner's library (the only card of an empty one); a copy ceases to
exist and a flashback spell is exiled instead. A token reaches the library
and ceases to exist. A commander goes to the command zone instead (CR
903.9b, Chaos Warp's declared policy), as it now does for every
fixed-target tuck. A target that has left, or left and returned, fizzles
Commit. The human picks from one list of the stack's spells and the
board's permanents; an engine seat answers the topmost opposing spell as a
counter would, or removes the biggest creature attacking it, and otherwise
holds Commit. A copy of Commit may take a new target in either zone.
Memory, the aftermath half, already worked.

**Validation.** 18 focused tests, three of the cases at each engine seat:
- the one spell-or-permanent target read;
- an engine seat answers an opponent's Craw Wurm spell, which goes second
  from the top of its owner's library, not countered (its Baral loots
  nothing); it puts the biggest creature attacking it there too, and holds
  Commit in its own main phase;
- the human is offered the spells and the nonland permanents, never a land,
  an ability or a hexproof permanent; Carnage Tyrant the spell goes, the
  permanent can't be targeted; an empty library, a borrowed spell, a token,
  a copy, a flashback spell, a commander, and the fizzles.

The browser drive `scripts/drive-keywords-519-528.mjs` (scenario
`keywords-519-528`) adds one flow: with AI's Craw Wurm on the stack, the
human casts Commit, picks the Wurm over AI's Hill Giant from the picker,
and the Wurm goes second from the top of AI's library, not countered.

The full suite passes 17,767 tests plus one expected failure across 1,078
files. A fresh four-seat Practice game finishes in 151 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,570 to 4,571
executable buckets and from 9,242 to 9,243 served rows.

This is the third of ten clusters toward 0.93.0. Arbitrary valid Commander
deck support remains in progress.
