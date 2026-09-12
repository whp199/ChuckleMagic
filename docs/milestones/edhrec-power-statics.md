# EDHREC power restrictions and trigger doubling

Champion of Lambholt restricts blockers using its current power, whether or not
Champion attacks. Delney checks both creatures’ current power during block
declaration. Both effects follow control changes and disappear when their
source leaves, phases out, or loses its abilities. Beastmaster Ascension’s
counter anthem becomes active immediately at seven quest counters and turns off
below seven. Its optional attack counters use a saved accept-or-decline choice.

Delney’s additional triggers use actual power and creature types at the trigger
event, with the battlefield before departure supplying simultaneous-death
information. Extra instances are additive with other doublers, keep independent
choices, and stay on the stack even if the creature’s power later increases.
The shared trigger path supplies response windows while this effect is active.
Optional self-counter additions and removals share a persisted choice, preserving
old Arixmethes captures and legacy unstamped counter triggers.

Validation: 19 new behavioral tests and four browser scenarios cover fourth-seat
blocking, real casts, optional quest counters, capture/restore and two separate
Delney draw triggers. Arixmethes’s three browser scenarios pass again. Full suite:
9,547 passing tests and one expected failure; lint/build pass with standing
warnings. Fixed top-1000 report: 873 executable card buckets, 1,539/1,764 served
effect rows and 183 cards retaining gaps. Version remains 0.14.0 pending completion.

Delney’s power timing, additive triggers and separate choices follow the
[official Karlov Manor notes](https://magic.wizards.com/en/news/feature/murders-at-karlov-manor-release-notes).
