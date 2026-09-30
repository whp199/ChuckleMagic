# EDHREC cluster 214 — buyback

Buyback (about 40 Commander-legal cards) was an unread keyword. Its mana cost
is now an optional additional cost, added like kicker (engine/buyback.js). A
spell whose buyback was paid carries `castBuyback`; as it resolves it is put
into its owner's hand instead of the graveyard. A countered or fizzled spell,
a copy, and a spell exiled by flashback are not returned; the stamp is
cleared whenever the card leaves the stack. Every resolution filing honours
it: the applier's disposal, the hand-filed paths (library searches,
Brainstorm-style choices) and the resolution fallback.

**Every seat.** The human is asked "Pay buyback?" when the spell and the
buyback can be paid together, and the cast log marks a bought-back cast. A
model seat adds `"buyback": true` to CAST_SPELL (the prompt lists each buyback
card and its cost); the validator refuses it on a card without buyback. The
practice AI pays buyback whenever it can afford the spell with it.

Not served: non-mana buyback costs (Constant Mists' land sacrifice, Forbid's
discard).

Rules: CR 702.27 (buyback).

**Validation.** 8 focused tests cover all four seats: the return to hand, the
plain cast, a countered spell, the mana check, Capsize's bounce and the
validator and practice planner. The browser drive
`scripts/drive-keywords-214-218.mjs` (scenario `keywords-214-218`) casts
Whispers of the Muse, pays buyback in the prompt and finds it back in hand,
restores a capture and casts it again without buyback when the mana is short.
The full suite passes 13,260 tests plus one expected failure across 741 files.
A fresh four-seat Practice game finishes in 81 seconds with zero stalls or
validator refusals.

Coverage has no regressions; Reiterate's bucket is now executable and the
top 3,000 reads 2,658/3,000 and 5,233/5,908 (buyback lines are casting
properties).

This is the first cluster toward 0.46.0. Arbitrary valid Commander deck
support remains in progress.
