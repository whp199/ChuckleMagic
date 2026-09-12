# Command Beacon and commander casting history

Command Beacon’s nonmana ability pays its tap and sacrifice cost, then uses the
stack to put one commander from its controller’s command zone into hand. The
commander is chosen when the ability resolves. A human with two available
commanders receives a saved choice; the AI selects one, preferring the greater
existing tax. An empty command zone resolves without moving a card elsewhere.

Casting from hand pays the printed cost and preserves previous command-zone
casting counts. Returning the commander to the command zone still requires that
existing tax on the next cast. Countering the ability does not refund Beacon.

Validation: 11 engine tests cover all four seats, paid hand casts and later
command-zone recasts, countering, an empty zone, changed availability and saved
Background choices. Three browser scenarios pass through the real activation,
capture, choice and casting controls. The full suite passes 9,837 tests plus
one expected failure across 527 files; lint/build pass with standing warnings.
The fixed top-1000 report is 888 executable card buckets and 1,565/1,764 served
ability rows, with 161 cards retaining reported gaps. Release remains 0.14.0.

These behaviors match the official [Final Fantasy release notes](https://media.wizards.com/2025/downloads/FIN_Release_Notes_3O87RLY5EO/EN_FIN_Release_Notes_2025_1_15.pdf)
and [Commander 2016 mechanics](https://magic.wizards.com/en/news/feature/commander-2016-mechanics-2016-10-24).
