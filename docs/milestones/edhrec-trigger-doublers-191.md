# EDHREC cluster 191 — scoped trigger doublers

Annie Joins Up now adds a trigger for legendary creatures its controller
controls. Echoes of Eternity adds one for colorless spells and other colorless
permanents. An equipped Cloud, Midgar Mercenary adds one for itself and attached
Equipment, including Equipment controlled by another player. Gandalf the White
adds one when a legendary permanent or artifact entering or leaving causes a
controlled permanent's ability to trigger.

Each additional instance has its own stack identity, choices and resolution.
Several doublers add instances rather than multiplying each other's effects.
Departures use the battlefield before the move. A "from anywhere" graveyard
trigger instead checks its listener and doubler after the move, while retaining
the departing object's characteristics. Batched arrivals can now report several
causes, including legendary lands and noncreature artifacts, without applying
one doubler twice to a single "one or more" trigger.

The official [Gandalf release notes](https://magic.wizards.com/en/news/feature/the-lord-of-the-rings-tales-of-middle-earth-release-notes)
explain the departure and simultaneous-move rules. The
[Final Fantasy release notes](https://media.wizards.com/2025/downloads/FIN_Release_Notes_3O87RLY5EO/EN_FIN_Release_Notes_2025_1_15.pdf)
confirm that Cloud creates additional trigger instances with separate choices.

**Validation.** 12,941 tests pass, plus one expected failure, across 718 files.
Focused coverage includes all seats, capture/resume, derived types and colors,
cast versus battlefield sources, foreign Equipment, multiple doublers, phasing,
ability loss, independent countering, simultaneous deaths, exile and graveyard
arrival batches. The browser drive resolves two optional Aesi draws, observes
Kozilek's doubled cast trigger, draws four from Skullclamp when Cloud dies, and
resolves two Soul Warden triggers for an artifact entering under Gandalf.
Lint has zero errors and two existing hook warnings; build and precon checks pass.

All four coverage comparisons have zero card or ability regressions. The fixed
audit remains 981/1,000 executable buckets and 1,793/1,823 served rows. The top
3,000 gains four rows and Gandalf's bucket, reaching 2,646/3,000 and 5,212/5,917.
The supplied corpus and seven presets are unchanged; the included precons retain
zero classified gaps across 353 unique cards.

A fresh four-seat Practice game reaches game over after 157 seconds with
zero stalls and zero validator refusals; its table-talk audit passes.

This is the third cluster toward 0.41.0. Arbitrary valid Commander deck support
remains in progress.
