# EDHREC magecraft and spell-copy events

Casting and copying an instant or sorcery now produce distinct events.
Veyran, Storm-Kiln Artist, and Archmage Emeritus listen to both; cast-only
abilities and the cast tally stay unchanged when a spell is copied. Veyran
adds one trigger for eligible permanents, including itself and prowess, but
does not double a spell's Storm trigger. Multiple doublers add independently.

All new copies remain below their resulting triggers. Storm's partial target
choices and the subsequent trigger-order choice survive capture/restore
without repeating events. Copied abilities and permanent spells do not cause
magecraft; casting a card copy from exile still counts as casting it.
Source removal, phasing, ability loss, token replacements, and all four seats
are covered. The behavior follows the [Strixhaven release notes](https://magic.wizards.com/en/news/feature/strixhaven-school-mages-and-commander-2021-edition-release-notes-2021-04-16).

Validation: 18 behavioral tests and three browser scenarios covering paid
casts, two actual Storm copies, saved choices, and Narset's Reversal copying
the fourth seat's spell. The full suite passes 9,680 tests plus one expected
failure across 516 files; lint and build pass with standing warnings. The
fixed audit has 883 executable card buckets, 1,552/1,764 served effect rows,
and 172 cards with gaps. Version remains 0.14.0.
