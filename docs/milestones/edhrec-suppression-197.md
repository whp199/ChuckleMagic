# EDHREC cluster 197 — entry and death trigger suppression

Torpor Orb, Hushwing Gryff, Tocatli Honor Guard, Hushbringer, Doorkeeper
Thrull and Elesh Norn, Mother of Machines now suppress the appropriate
triggering causes across all four seats. Creature-only effects allow
noncreature artifact entries; Thrull covers both classes. Norn checks the
controller of the listening permanent, while preserving its controller's
trigger doubling. Suppression wins over applicable doublers.

Both registry and compiled trigger paths use the same decision. Derived
entering types, landfall, simultaneous entries, Hushbringer's simultaneous
death, undying, and leaves-by-dying triggers obey it. Entry replacements,
as-enters choices, existing stack items, sacrifice triggers and non-death
zone moves retain their own rules. A mixed graveyard-arrival batch can still
trigger from an unsuppressed cause. Phasing and ability loss deactivate a
suppressor; capture/restore preserves the active board.

The [Phyrexia: All Will Be One release notes](https://magic.wizards.com/en/news/feature/phyrexia-all-will-be-one-release-notes)
explain Norn's listener scope, simultaneous entries and unaffected entry
replacements.

**Validation.** 82 focused tests pass, including 22 new cases. The full
suite passes 13,051 tests plus one expected failure across 724 files. Its
initial failure was an older test expecting the pre-196 untap summary text;
the expectation now matches the clarified log. Browser checks cast through
Torpor Orb, remove it with Naturalize, verify entry triggers resume, check
Norn's opposing-listener suppression and own doubling, and destroy Young
Wolf under Hushbringer without Blood Artist or undying triggers. A fresh
four-seat Practice game finishes after 70 seconds with zero stalls or
validator refusals; its table-talk audit passes. Lint has zero errors and
two existing hook warnings; build and precon checks pass.

All four coverage comparisons have no card or ability regressions. The fixed
audit remains 983/1,000 and 1,795/1,823. The top 3,000 remains 2,649/3,000,
with served rows increasing to 5,217/5,917. The corpus remains 298/310 and
545/584, with all seven presets unchanged and zero classified precon gaps
across 353 unique cards. The classifier totals are not proof of full rules
coverage.

This is the fourth cluster toward 0.42.0. Arbitrary valid Commander deck
support remains in progress.
