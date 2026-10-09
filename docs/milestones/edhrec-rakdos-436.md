# EDHREC cluster 436 — A cast that waits for blood

Rakdos, Lord of Riots: "You can't cast Rakdos unless an opponent lost life
this turn.".

**Reads.** A cast restriction of the cast-timing family (Savage Beating,
Berserk): a printed property, asked at every cast site — the table's, the
validator's and the engine's own — against the turn's life-loss ledger.
Its controller's own life loss does not count. Its cost reduction for
creature spells was already served.

**Validation.** 3 focused tests at three engine seats: Rakdos refused by
the timing check and the validator while no opponent has lost life (nor
for its controller's own loss), and cast once an opponent has lost 2.

The browser drive `scripts/drive-keywords-429-438.mjs` (scenario
`keywords-429-438`) adds one flow: the human's Rakdos is refused; after
their Lightning Bolt hits AI, it is cast.

The full suite passes 17,176 tests plus one expected failure across 993 files.
A fresh four-seat Practice game finishes in 141 seconds with zero stalls or
validator refusals.

Coverage has no regressions. Rakdos's cast restriction is read as a casting
property now, so it leaves the counted rows instead of standing as a dead one:
the top 3,000 goes from 5,898 to 5,897 rows with 5,620 served, and the top
5,000 from 10,091 to 10,090 rows with 9,133 served. Executable buckets are
unchanged, as are the fixed top 1,000, the presets and the supplied corpus.

Not yet served: Ancient Cellarspawn's life loss equal to the mana a spell
was cast for below its mana value — the cast does not yet record how much
mana was spent.

This is the eighth of ten clusters toward 0.84.0. Arbitrary valid
Commander deck support remains in progress.
