# EDHREC cluster 196 — stun-counter untap replacement

A tapped permanent with a stun counter now removes one counter instead of
untapping. Untap steps, other-player untaps, spells and abilities, additional
combat untaps, control-change riders and untap-symbol costs share this rule.
Multiple counters prevent successive untaps. Already untapped or phased-out
permanents keep their counters; a rule that prevents an untap attempt does
not consume one. Losing abilities does not disable stun.

An untap-symbol cost still pays when stun replaces the untap. Mesmeric Orb
observes only actual untaps, including untap costs and additional combats.
Cost triggers appear above the activated ability; untap-step triggers wait
until upkeep. Unstoppable Slasher's two return counters now have their rules
consequence. The shared tap-and-stun sentence also serves Impede Momentum.
Logs distinguish replaced untaps from successful ones.

The [Dominaria United release notes](https://magic.wizards.com/en/news/feature/dominaria-united-release-notes-2022-08-26)
document stun's replacement and cost rules.

**Validation.** 115 focused tests pass, including 14 new cases; the full
suite passes 13,028 tests plus one expected failure across 723 files. A
follow-up focused check covers the clarified untap log. The browser drive
casts three successive Dramatic Reversals, saves/restores the remaining
counter, checks Orb's actual mills, and activates Silkbind Faerie through
its replaced untap cost. A fresh four-seat Practice game finishes after
70 seconds with zero stalls or validator refusals; its table-talk audit
passes. Lint has zero errors and two existing hook warnings; build and
precon checks pass.

All four coverage comparisons have no card or ability regressions. The fixed
audit remains 983/1,000 and 1,795/1,823; the top 3,000 remains 2,649/3,000
and 5,216/5,917. The corpus remains 298/310 and 545/584, with all seven
presets unchanged and zero classified precon gaps across 353 unique cards.
This cluster corrects behavior beneath existing coverage classifications.

This is the third cluster toward 0.42.0. Arbitrary valid Commander deck
support remains in progress.
