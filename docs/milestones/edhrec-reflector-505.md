# EDHREC cluster 505 — Not that name again

Reflector Mage: "When this creature enters, return target creature an
opponent controls to its owner's hand. That creature's owner can't cast
spells with the same name as that creature until your next turn."

**Reads.** The entry returns the creature, and its owner is locked out of
casting spells with its name (its front face's) until the Mage's
controller's next turn begins; the name and owner are read as the trigger
resolves, before the creature leaves. A token leaves no lock. The refusal
names the Mage and the card. Model seats may not name the lock themselves.

**Validation.** 5 focused tests at every seat:
- the bounce and the lock read;
- an opponent's Grizzly Bears goes home; its owner can't cast another
  Grizzly Bears, can cast Hill Giant, and the lock ends as the Mage's
  controller's next turn begins.

The browser drive `scripts/drive-keywords-499-508.mjs` (scenario
`keywords-499-508`) adds one flow: the human's Mage returns AI's Grizzly
Bears, and AI's attempt to cast it again is refused.

The full suite passes 17,565 tests plus one expected failure across 1,062
files. A fresh four-seat Practice game finishes in 178 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,555 to 4,556
executable buckets and from 9,222 to 9,223 served rows.

This is the seventh of ten clusters toward 0.91.0. Arbitrary valid Commander
deck support remains in progress.
