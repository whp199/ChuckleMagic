# EDHREC cluster 198 — exile any number of target spells

Mindbreak Trap now announces zero or more distinct spell objects before
payment. Targets can belong to any seat. Abilities cannot be selected, a
spell cannot target itself, and a later object representing the same physical
card does not inherit a departed target's identity. Remaining legal targets
still resolve; a deliberately empty target list is valid.

Exile removes the spells without countering them. Counter shields and
permanent hexproof do not interfere, and counter observers such as Baral do
not trigger. Copies cease to exist; physical cards go to their owners' exile
zones. Adventure faces revert without gaining an Adventure cast permission,
and exiled commanders can take the normal command-zone return choice.
The alternative cost still requires three casts by one opponent.
These distinctions follow the
[Outlaws of Thunder Junction release notes](https://magic.wizards.com/en/news/feature/outlaws-of-thunder-junction-release-notes).

The human picker accepts clicks on the actual stack cards, allows early
completion, and labels its arrows “Exiles.” Practice holds the spell for a
response and chooses opposing spells. Copies retain their announced target
count and can target the original spell; retargeting the original cannot
make it target itself. Capture/restore preserves both announced targets and
partially completed copy choices. The enactor cannot forge the internal
stack-exile instruction.

Browser verification also exposed an explicitly stacked scenario entry
trigger that could skip its effect. Scenario triggers now carry the same
deferred-resolution marker as real triggers waiting on the stack.

**Validation.** The full suite passes 13,075 tests plus one expected failure
across 725 files, including 23 new cases. The browser drive uses real stack
clicks, refuses abilities and duplicates, captures/restores announced targets,
and casts with zero targets on both empty and occupied stacks. A fresh
four-seat Practice game finishes in 87 seconds with zero stalls or validator
refusals; its table-talk audit passes. Lint has zero errors and two existing
hook warnings. Build and included-precon checks pass.

All four coverage comparisons have no card or ability regressions. The
fixed audit rises to 984/1,000 executable buckets and 1,796/1,823 served rows.
The top 3,000 rises to 2,650/3,000 and 5,218/5,917. The supplied corpus remains
298/310 and 545/584, all seven presets are unchanged, and the five included
precons retain zero classified gaps across 353 unique cards.

This is the fifth cluster toward 0.42.0. Arbitrary valid Commander deck
support remains in progress.
