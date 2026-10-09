# EDHREC cluster 476 — There and back again

There and Back Again's two chapters not served before:
- "I — Up to one target creature can't block for as long as you control
  this Saga.";
- "III — Create Smaug, a legendary 6/6 red Dragon creature token with
  flying, haste, and "When Smaug dies, create fourteen Treasure tokens."".

**Reads.** Chapter I links the creature to the Saga: it can't block while
the Saga's controller controls the Saga, and the link ends when the
creature changes zones. Chapter III is a named token (cluster 179's Marit
Lage) whose quoted ability has a period of its own and calls the token by
its name. Names with a comma or "of" read too ("Ygra, Eater of All").

**Validation.** 6 focused tests at three engine seats:
- chapter I locking an opponent's Serra Angel out of blocking, the lock gone
  once the Saga leaves;
- chapter III making Smaug, a legendary 6/6 with flying and haste, whose
  death makes fourteen Treasures.

The browser drive `scripts/drive-keywords-469-478.mjs` (scenario
`keywords-469-478`) adds one flow: the human casts There and Back Again,
and chapter I keeps AI's Grizzly Bears from blocking.

The full suite passes 17,394 tests plus one expected failure across 1,033
files. A fresh four-seat Practice game finishes in 231 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,630 to 5,632 served
rows (There and Back Again); the fixed top 1,000, the presets and the supplied
corpus are unchanged. The top 5,000 goes from 9,185 to 9,187 served rows; its
4,540 executable buckets are unchanged.

This is the eighth of ten clusters toward 0.88.0. Arbitrary valid Commander
deck support remains in progress.
