# Commander support priorities

Checkpoint: 2026-09-11, after [Archfiend of Despair and Piru, the Volatile](milestones/deck-d-ransom-drain.md),
following the [sacrifice-return checkpoint](milestones/sacrifice-return.md).
The target is full printed behavior in four-player Commander pods. An executable
card bucket or a served effect row is a triage signal, not acceptance evidence.

## Work order

1. Preserve the included-precon evidence in [NEXT_SESSION.md](NEXT_SESSION.md).
   All five precons have zero classified effect gaps and the named Lorehold
   behavior review is complete. Carry remaining shared replacements, phasing and
   observation gaps into the supplied-deck work rather than certifying every
   possible precon interaction from the classifier.
2. Complete supplied deck D, then C, then A, including each commander's full
   behavior and interactions. Keep the established A–D labels; deck B remains
   part of the regression corpus without taking priority over this work.
3. Address the remaining EDHREC most-played gaps in rank order, grouping cards
   when they share an engine mechanism. Refresh the cached ranking before that
   phase; this checkpoint is not a live September ranking.

For each claimed card, verify costs, optional choices, announced targets,
source/target identity, response windows, relevant replacements, all four seats,
human controls and persistence. Add behavioral tests and a real browser case
for new choice/payment paths. Retain full-suite and per-card/per-ability corpus
comparisons at each milestone.

## Supplied-deck baseline

The complete deduplicated regression corpus now has **280/310 executable card
buckets and 491/576 served effect rows**, following the
[Archfiend and Piru checkpoint](milestones/deck-d-ransom-drain.md).
The per-deck measurements below overlap; do not sum them into a corpus total.
Keep deck sources and raw reports outside tracked files.

| Deck | Executable card buckets | Served effect rows | Cards with one or more unserved rows |
|---|---:|---:|---:|
| D | 91/100 | 154/177 | 18 |
| C | 69/74 | 114/121 | 7 |
| A | 81/90 | 139/162 | 19 |
| B (regression coverage) | 81/88 | 138/170 | 22 |

The lists below contain classifier findings. Confirm the missing printed clause
before implementing: some reports undercount existing shared mechanisms, and
some apparently served legacy clauses still approximate the rules.

### Deck D

Ancient Brass Dragon; Animate Dead;
Brass's Tunnel-Grinder / Tecutlan, the Searing Rift; Breach the Multiverse;
Flayer of the Hatebound; Incarnation Technique;
Liliana, Death's Majesty; Necromancy; Out of the Tombs; Overlord of the Balemurk;
Overlord of the Mistmoors; Perpetual Timepiece; Phial of Galadriel;
Serra's Emissary; Terror of the Peaks;
Tomb Fortress; Urborg, Tomb of Yawgmoth;
Valgavoth, Terror Eater.

Printed Annihilator resolves its defending-player sacrifice choice and the
separate sacrificed-permanent return mechanic now tracks the first public
destination, including replacement exile and saved pre-entry decisions.
Guiltfeeder's extra declaration-time attack trigger has also been removed.
Archfiend of Despair's prohibition and end-step drain and Piru, the Volatile's
upkeep ransom and death sweep are printed behavior; the shared "can't gain
life" reader, the ransom rung and the mass-damage vocabulary are reusable for
the EDHREC phase. The latest full pod log's one
remaining fallback is Out of the Tombs' upkeep trigger; review it next.

The [reflexive graveyard checkpoint](milestones/reflexive-graveyard.md) corrects
the two-stage exile/return mechanic and its saved choices. Continue reviewing
graveyard targets, optional exile/sacrifice costs and reanimation identities.
The new actual-draw accounting is a
prerequisite for Phial's draw replacement, not implementation of that replacement.

### Deck C

Defense of the Heart; Ezuri's Predation; Gruff Triplets; Perplexing Test;
Risen Reef; Terastodon; Threefold Thunderhulk.

Review token creation and copying as a batch, including the first-token-event
limit, declined copy choices, simultaneous entries and resulting triggers.
Preserve the existing shared token-entry transaction and human entry choices.

### Deck A

Coalstoke Gearhulk; Cyberdrive Awakener; Cybermen Squadron;
Insurrection; Inventors' Fair; Kefka, Court Mage / Kefka, Ruler of Ruin;
Metalwork Colossus; Missy; Nautiloid Ship; One with the Machine;
Padeem, Consul of Innovation; Scavenged Brawler; Scrapyard Recombiner;
Strionic Resonator; Tezzeret, Master of the Bridge; The Indomitable;
The Valeyard; Waste Not; Weatherlight.

Cityscape Leveler now has no classified gaps after Unearth, but its cast/attack
trigger and Powerstone rider still need behavioral review.

Review artifact animation, granted abilities, copying and temporary control
with their timestamps and cleanup. The existing optional copy/retarget path
should be reused where the new card actually has the same rules shape.

## EDHREC baseline

The cached top 1,000 now has **778/1000 executable card buckets and 1378/1775
served effect rows**, with 329 cards having at least one unserved row. No card
or ability regressed at this checkpoint.

High-ranked findings include Urborg, Tomb of Yawgmoth; Deflecting Swat;
Boseiju, Who Endures; Chrome Mox; Rhythm of the Wild; Animate Dead;
Sensei's Divining Top; Mirkwood Bats; Grand Abolisher; Orcish Bowmasters;
Sylvan Library; and Academy Manufactor. Some reported failures,
such as Everflowing Chalice, need classifier reconciliation against existing
behavioral evidence before new implementation.

Reproduce the reports with:

```bash
node scripts/precon-support.mjs --check
node scripts/coverage-report.mjs --presets --json before-presets.json
node scripts/coverage-report.mjs deck-playtest.txt --merge --json before-corpus.json
node scripts/coverage-report.mjs --top 1000 --json before-top.json
node scripts/coverage-diff.mjs before-presets.json after-presets.json
```

Keep generated reports untracked and compare the same cached card records on
both sides of each implementation change.
