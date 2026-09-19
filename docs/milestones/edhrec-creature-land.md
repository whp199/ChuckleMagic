# EDHREC cluster 81 — creature lands

Dryad Arbor's explanatory reminder text was being compiled as an unresolved
spell ability. The compiler now recognizes that precise reminder form while
retaining parenthesized activated abilities. The coverage report measures
the Forest subtype's existing mana ability instead of a phantom effect.

Behavioral verification also found a real bug: the AI accepted lands through
`CAST_SPELL`. The shared spell-casting gate now rejects a land, including
a creature land. Human casting, AI validation and the executor all use that
gate; land play continues through its own timing and land-drop checks.

Seven focused tests verify all four seats, spell rejection without moving
the card, land-drop accounting, green color, sickness, granted haste, the
next untap, mana payment and both creature-entry and landfall triggers.
The browser scenario verifies the human cast refusal, actual land play,
second-land refusal, no mana while sick, and green mana on the next turn.
Manual tapping remains a board gesture; it produces no mana while sick.

The fixed set has **947 executable buckets, 1,718/1,833 served rows and 89
cards with gaps**. The full suite passes 11,057 tests plus one expected
failure in 595 files. This work now has twenty passing browser scenarios.
Lint and production build pass with existing warnings.

Harnesses: `scripts/drive-creature-land.mjs` and
`src/engine/__tests__/edhrec-creature-land.test.js`.
