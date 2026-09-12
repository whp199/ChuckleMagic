# EDHREC cluster 40 — paid and conditional mana

Castle Garenbrig now has a manual paid activation that spends {2}{G}{G}, taps
and immediately produces six green mana. Its mana is restricted to creature
spells and abilities of current creatures, and that restriction survives capture.
Paid Signets, Coffers, Nykthos and Three Tree City also have manual controls;
production uses the shared current-board reader and mana multipliers.

Fanatic of Rhonas checks ferocious on ordinary taps, automatic payments and
manual activations. Tainted and Verge lands likewise require their printed land
types, including either alternative and types granted by continuous effects.
Phased permanents do not satisfy these conditions. Unknown activation conditions
are refused. Springleaf Drum cannot auto-tap without paying its additional cost;
its manual activation taps both the Drum and the chosen creature.

Thirty-six focused regressions cover all four seats, current types and power,
actual payment, rejected payments, zero-yield activations, full mana bundles,
multipliers and captured restricted mana. Six browser cases verify Castle's paid
activation, capture and subsequent Ballista ability/creature spell, Fanatic's two
yields, manual Signet, Tainted Wood and Floodfarm Verge. Full suite: 10,170 passing
tests plus one expected failure across 541 files. Lint/build pass with standing
warnings; browser logs are clean.

The fixed audit records 897 executable card buckets and 1,631/1,836 served
ability/access rows; 155 cards retain listed gaps. The stricter check first exposed
thirteen Tainted/Verge false credits, now covered by actual conditions and tests.
Fanatic's eternalize remains a separate gap. Release stays 0.14.0 until the
remaining fixed corpus is complete.

Harnesses: `src/engine/__tests__/edhrec-paid-mana.test.js` and
`scripts/drive-paid-mana.mjs`. Audit: `tmp/edhrec-paid-mana.json` and `.md`.
