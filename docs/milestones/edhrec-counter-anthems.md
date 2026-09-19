# EDHREC cluster 87 — entry counts and counter-scaled anthems

Banner of Kinship now chooses its creature type before counting matching
creatures for its entry counters. The previous generic entry seeder awarded
one fellowship counter regardless of the board. The count now includes
changelings, excludes phased-out and noncreature objects, and passes through
counter doubling before entry. Humans choose before the card enters;
Practice chooses a type before the same counting pass.

The anthem reader now scales by the named counter on its source, including
fellowship counters and Joraga Warcaller's +1/+1 counters. It uses the current
counter total, the source's chosen type, controller and live abilities.
Losing matching creatures does not erase fellowship counters already earned.

Ten focused cases cover every seat, zero counts, doubling, counter changes,
source control and ability loss, changeling, the existing Warcaller behavior,
Practice and exact pre-entry capture. The browser casts Banner, restores its
type choice before entry, chooses Elf and verifies two fellowship counters
from an Elf and a changeling, including a final reload.

The fixed audit has 950 executable buckets, 1,725/1,833 served rows and
84 gap cards. The full suite passes 11,118 tests plus one expected failure
across 601 files. Twenty-seven browser scenarios pass; lint/build pass with
existing warnings. No per-card regression is measured.

Harnesses: `scripts/drive-counter-anthems.mjs` and
`src/engine/__tests__/edhrec-counter-anthems.test.js`.
