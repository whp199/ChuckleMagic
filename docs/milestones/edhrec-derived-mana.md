# EDHREC cluster 39 — mana from current battlefield characteristics

Bloom Tender, Faeburrow Elder, Cabal Coffers, Gaea's Cradle, Priest of Titania,
Nykthos and Three Tree City now count current battlefield characteristics.
Creature and land types use continuous effects; tribal counts include changeling
and never infer a type from a card's name. Color changes affect color counting,
while devotion still counts printed mana symbols. Phased permanents contribute
neither to the counts nor to mana multipliers and echoes. Faeburrow Elder's
power uses the same current colors as its mana ability. Self-power mana also
reads current bonuses and counters, including Marwyn's older name wording.

AI taps now float the entire selected mana bundle. An unpaid activation cannot
produce a fallback mana pip. The human tap control and AI validator now include
all opponents' battlefields when checking Priest of Titania. Coffers' activation
cost remains paid by the shared mana solver.

Eighteen focused regressions cover every seat, transformed types/colors, opposing
Elves, changeling, phased permanents, paid Coffers use, current power, multipliers
and captured mana bundles. Four browser cases verify Bloom Tender's full bundle,
Priest after a paid transformation Aura, Coffers funding a nine-mana Decree, and
Cradle's ordinary tap. Full suite: 10,134 passing tests plus one expected failure
across 540 files. Lint/build pass with standing warnings; browser logs are clean.

Coverage probes now supply a battlefield and actual counter/type choices for
conditional mana sources instead of always testing them at zero. The fixed
audit records 897 executable card buckets and 1,630/1,836 served ability/access
rows; 156 cards retain listed gaps. The bucket increase corrects earlier
under-counting and does not claim those cards had no other behavioral bugs.
Release remains 0.14.0 pending remaining corpus completion.

Harnesses: `src/engine/__tests__/edhrec-derived-mana.test.js` and
`scripts/drive-derived-mana.mjs`. Audit: `tmp/edhrec-derived-mana.json` and `.md`.

A fresh four-seat Practice game subsequently completed in 122 seconds with zero
stalls or validator refusals. Game/chat audits passed, and the complete 1,944-line
log contains no unresolved-effect fallbacks.
