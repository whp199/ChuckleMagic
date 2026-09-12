# Graveyard arrivals, life drain and upkeep sacrifice

The Gitrog Monster draws once when one or more lands enter its controller’s
graveyard in one event. Bloodchief Ascension observes each opposing card,
checks its quest counters both when triggering and resolving, and offers the
optional life drain. Mill, discard, destroyed permanents and resolved or
countered spells share the arrival history. Tokens and spell copies do not
count; a card leaving and returning gets a new arrival.

The event reads the battlefield after the arrival, and preserves the original
source’s last known counters if it leaves in response. Trigger doubling uses
the departed creature’s characteristics. Gitrog’s upkeep lets its controller
sacrifice a land or sacrifice Gitrog, and a cleanup draw opens another discard
before the next turn. Human choices survive capture and seat transposition.

These behaviors follow the [Commander Masters release notes](https://magic.wizards.com/en/news/feature/commander-masters-release-notes)
and [Innistrad Remastered release notes](https://media.wizards.com/2024/downloads/INR_Release_Notes_hzvmSd7KJG/EN_MTGINR_ReleaseNotes_20240903.pdf).

Validation: 34 behavioral tests cover every seat, actual spell disposal,
optional choices, life locks, source changes, simultaneous deaths, and the
Bloodchief–Mindcrank loop. Four browser scenarios exercise saved upkeep and
cleanup choices, paid Ascension and Lightning Bolt casts, and Mesmeric Orb
feeding the fourth seat’s graveyard into Bloodchief’s drain. The full suite
passes 9,773 tests plus one expected failure across 522 files. Lint and build
pass with standing warnings. The fixed top-1000 audit has 886 executable
buckets, 1,560/1,764 served effect rows, and 166 cards retaining gaps.
Version remains 0.14.0; corpus completion is still in progress.
