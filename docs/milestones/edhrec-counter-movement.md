# EDHREC cluster 100 — counter movement

Nesting Grounds announces two distinct permanents, first one you control,
before paying one mana and tapping itself. Its controller chooses a counter
kind during resolution. Both targets must still be legal and retain their
announced object identity. The removal and placement form one mutation batch;
destination counter replacements affect the placement, never the removal.
Practice chooses useful transfers and holds when its policy sees no gain.

Human counter choices survive exact capture/restore with freshly validated
options. Ability copies retain distinct targets and update identity when
retargeted. Keyword counters now grant their keywords through the shared
keyword reader and ability layer. Same-kind placements refresh their timestamp;
removal does not. Zone changes clear that bookkeeping. Removing the last
loyalty counter preserves a known zero so the planeswalker dies to the normal
state-based action.

The timing and movement behavior follow the [Commander 2020 release notes](https://magic.wizards.com/en/news/feature/ikoria-lair-behemoths-and-commander-2020-edition-release-notes-2020-04-10).
Keyword-counter grants and timestamps follow rules 122.1b and 613.7c in the
[June 19, 2026 Comprehensive Rules](https://media.wizards.com/2026/downloads/MagicCompRules%2020260619.pdf).

Sixteen focused tests cover all four seats, legal targets and timing, payment,
source/target departure, blink, phasing, control changes, countering, destination
replacements, harmful counters, zero loyalty, copies, keyword layering and
blocking, Practice policy, and exact capture. Two browser scenarios verify
human announcement and choice restoration, plus a validated AI activation.

Full suite: 11,290 passing tests plus one expected failure across 614 files.
Fifty browser scenarios pass across this development session. Prompt snapshots
were refreshed only for the preceding removal of trailing whitespace in the
model prompt strings. Lint/build pass with standing warnings. Fixed audit:
957 executable buckets, 1,741/1,830 served rows, 68 gap cards; no measured
regressions. Supplied corpus remains 288/310 buckets and 518/586 rows; all
seven presets retain their coverage and the five precons have zero gaps.

A fresh four-seat Practice pod completes in 121 seconds with zero stalls and
zero validator refusals (`tmp/drives/2026-09-19T21-15-29Z/latest.json`).

Harnesses: `scripts/drive-counter-movement.mjs` and
`src/engine/__tests__/edhrec-counter-movement.test.js`.
