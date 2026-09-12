# EDHREC resolution-time power effects

Unnatural Growth doubles current creature stats during every player’s combat,
including negative power, multiple copies, and cleanup. The cross-seat combat
scan now excludes sources that are phased out or have lost their abilities.
Tribute to the World Tree chooses between drawing and counters at resolution.
Krenko adds his counter through replacements before measuring token quantity.
Departed and phased-out creatures supply last-known power without allowing
counters to affect a later battlefield visit. Defile counts effective Swamps,
including Urborg’s type changes, and rechecks its announced target.

Validation: 19 behavioral tests and five browser scenarios cover all four seats,
response-time changes, replacements, phasing, blink identity, capture/restore,
real spell payments, targeting and attacker declarations. Full suite: 9,528
passing tests plus one expected failure; lint/build pass with standing warnings.
Fixed top-1000 report: 872 executable card buckets, 1,535/1,764 served effect rows,
with 186 cards retaining gaps. Version remains 0.14.0 pending completion.

The doubling behavior follows the [official Wilds of Eldraine notes](https://media.wizards.com/2023/downloads/WOE_Release_Notes_9S5bvPQTjRwh/EN_MTGWOE_ReleaseNotes_20230518.pdf).
Krenko’s departure and nonattacking tokens follow the [War of the Spark notes](https://magic.wizards.com/en/news/feature/war-spark-release-notes-2019-04-19).
