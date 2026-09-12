# Inkshield and competing prevention effects

Inkshield prevents combat damage to its controller for the turn and creates
that many flying white and black 2/1 Inkling tokens. Damage to creatures and
planeswalkers remains unaffected. Countering the spell creates no shield;
unpreventable damage and ordinary life loss produce no tokens.

The affected human chooses the order of competing prevention and damage
replacement effects before damage is committed. Fog first can leave Inkshield
nothing to prevent; applying Gisela first can increase its payoff. The ordering
follows the [Commander 2021 release notes](https://magic.wizards.com/en/news/feature/strixhaven-school-mages-and-commander-2021-edition-release-notes-2021-04-16).
AI seats maximize the full shield payoff. The choice survives exact captures
and seat mirroring. Multiple shields do not prevent the same damage twice.

Payoff tokens use the ordinary token replacement and entry pipeline. Token-entry
choices complete before lethal-damage state actions, so entering an anthem can
save a marked creature. Damage observers run before those new tokens enter.
The related player-protection scope now protects the player alone.

Validation: 15 behavioral tests and five browser scenarios cover actual casts,
token doubling, saved overlapping-shield choices, and damage multiplication.
The full suite passes 9,603 tests plus one expected failure across 511 files;
lint and build pass with standing warnings. The fixed corpus has 878 executable
card buckets and 1,544/1,764 served effect rows; 178 cards still have gaps.
Version remains 0.14.0. No release has been cut.
