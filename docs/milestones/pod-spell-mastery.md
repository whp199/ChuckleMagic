# Practice follow-up — Nissa's Pilgrimage

A fresh Practice game exposed an unresolved-effect fallback on Nissa's
Pilgrimage in the shipped Elves deck. The shared split-search path now chooses
up to two basic Forest cards, or three when spell mastery applies. The player
chooses one to enter tapped and puts the rest into hand. Finding one puts it
onto the battlefield; finding none still finishes the search and shuffle.

Spell mastery counts instant and sorcery cards in the controller's graveyard
at resolution. The resolving spell does not count, and a card with both types
counts once. Both current and older Oracle shuffle wording are accepted.
These behaviors follow the [Magic Origins release notes](https://magic.wizards.com/en/news/feature/magic-origins-release-notes-2015-07-08).

The search uses the common library-entry transaction for reveals, tapped entry,
entry observers, and spell disposal, including copies and flashback. Human
search and destination choices are mandatory where appropriate and survive
captures and seat transposition. Nonbasic Forests are excluded.

Validation: 17 focused tests and three browser scenarios, including real mana
payment, both saved choices, and finding fewer cards. Full suite: 9,967 passing
tests plus one expected failure across 532 files; lint/build pass with standing
warnings. An old graveyard-return spy assertion now checks the actual zones,
avoiding sensitivity to module initialization order.

A new four-seat Practice game completed in 90 seconds with zero stalls or
validator refusals. Game/chat audits passed; its full 1,343-line log contains
no unresolved-effect fallbacks. That random game did not cast Pilgrimage;
the focused browser scenarios cover its actual resolution.

The fixed top-1000 audit is unchanged at 890 executable card buckets and
1,626/1,836 served ability/access rows, with 159 cards retaining listed gaps.
Pilgrimage is a shipped-deck follow-up outside that fixed corpus. Release
remains 0.14.0 while the remaining mechanisms are completed.

Harnesses: `src/engine/__tests__/pod-spell-mastery.test.js` and
`scripts/drive-spell-mastery.mjs`.
