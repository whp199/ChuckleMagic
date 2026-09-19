# EDHREC cluster 98 — targeted land animation

Destiny Spinner now pays {3}{G}, announces an own-land target and resolves on
the stack. The effect reads the current enchantment count, then fixes that
power and toughness until cleanup. It adds Creature and Elemental, grants
trample and haste, and preserves the land’s other types and abilities. An
already stacked ability survives loss of its source; a zero count produces
a 0/0 creature and the normal state-based death.

The shared temporary-characteristic record now carries specific creature
subtypes. Continuous creature-type grants depend on the animation that makes
an original noncreature eligible. Lignify preserves noncreature subtypes such
as Forest. State-based deaths accept a derived toughness even when the card
has no printed toughness. Actor, judge and enactor prompts show effective
creature types and stats, compressing every-type lists into a readable phrase.
The preview also shows stats for an animated land.

Fifteen focused tests exercise all seats, payment, instant-speed activation,
count timing, countering, target identity/qualities, ability loss, type/base
ordering, counters, Nexus, tribal bonuses, copies, control, cleanup, exact
capture and model prompts. Practice chooses fresh untapped land targets.
Two browser scenarios verify human target refusal and payment, stacked and
resolved capture/restore, a hasty land’s actual combat damage and cleanup,
plus an activation through the validated AI action queue.

Full suite: 11,258 passing tests plus one expected failure across 612 files.
Forty-six browser scenarios pass across this development session. Lint/build
pass with standing warnings. Fixed audit: 956 executable buckets,
1,739/1,830 served rows, 70 gap cards; no measured regressions. The latest
broader corpora and fresh Practice pod are the passing cluster-97 checks.

Harnesses: `scripts/drive-land-animation.mjs` and
`src/engine/__tests__/edhrec-land-animation.test.js`.
