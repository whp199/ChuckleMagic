# EDHREC cluster 195 — draw, put, then reward

Spelunking now draws, offers a land from the resulting hand, and gains four
life only if that put actually places a Cave onto the battlefield. Vesuva's
copy choice finishes before the subtype check. Declining or putting a
non-Cave grants no life; an existing Cave does not qualify.

The shared one-card draw-and-put path also serves Anticausal Vestige and
The Ur-Dragon. Draw replacements finish before the hand is offered, and
entry choices finish before the ability ends. Pending choices retain their
stack item through capture/restore and all four seat views. Land-entry
triggers wait for the whole ability. Ordinary draw, entry and life changes
still use their replacement and trigger paths. Conditional suffixes must
match completely before the compiler claims them.

The [Lost Caverns of Ixalan release notes](https://magic.wizards.com/en/news/feature/the-lost-caverns-of-ixalan-release-notes)
describe Spelunking's land-entry interaction.

**Validation.** 62 focused tests pass, including 15 new cases. The full suite
passes 13,013 tests plus one expected failure across 722 files. Browser
checks cast Spelunking, save and restore the drawn-land choice, save and
restore Vesuva's copy choice, and decline the put. The Cave enters untapped
and life reaches 44 only after entry completes. Lint has zero errors and
two existing hook warnings; build and precon checks pass. A fresh four-seat
Practice game finishes after 92 seconds with zero stalls or validator
refusals, and its table-talk audit passes.

All four coverage comparisons have no card or ability regressions. The fixed
audit is 983/1,000 executable buckets and 1,795/1,823 served rows. The top
3,000 is 2,649/3,000 and 5,216/5,917. The supplied corpus remains 298/310
and 545/584; all seven presets are unchanged. Included precons retain zero
classified gaps across 353 unique cards.

This is the second cluster toward 0.42.0. Arbitrary valid Commander deck
support remains in progress.
