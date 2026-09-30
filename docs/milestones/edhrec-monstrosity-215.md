# EDHREC cluster 215 — monstrosity

Monstrosity (about 37 Commander-legal cards) was an unread keyword action.
"{cost}: Monstrosity N" (and Monstrosity X, paid with the ability's X) now puts
N +1/+1 counters on the permanent and makes it monstrous — only the same
object, and only if it is not monstrous yet; a second activation does nothing.
The designation is the object's: a monstrous creature that leaves and returns
is not monstrous. Capture keeps it, and the named scenario format can state it.

"When this creature becomes monstrous" and "When this creature enters or
becomes monstrous" trigger through a new event whose payload carries the X,
so Hydra Broodmaster's "create X X/X green Hydra creature tokens" reads the
monstrosity X. "As long as this creature is monstrous, it has hexproof and
indestructible" (Fleecemane Lion) and the other "as long as … monstrous"
keyword statics read the designation; their "it" is this creature.

The table marks a monstrous creature, and model prompts say MONSTROUS.

Not served: payoffs whose own text is not read yet (Stormbreath Dragon's
per-opponent damage, Shipbreaker Kraken's tap lock, Polukranos's divided X
damage).

Rules: CR 701.37 (monstrosity).

**Validation.** 8 focused tests cover all four seats: Monstrosity 5 once only,
Alpha Deathclaw's trigger on becoming monstrous, Monstrosity X's Hydras,
Fleecemane Lion's static, capture and the blink reset. The browser drive
activates Alpha Deathclaw's monstrosity, aims its trigger, checks the badge
and restores a capture. The full suite passes 13,268 tests plus one expected
failure across 742 files. A fresh four-seat Practice game finishes in 131
seconds with zero stalls or validator refusals.

Coverage has no regressions. Giggling Skitterspike is fully served (top 3,000:
2,658/3,000 and 5,234/5,908) and a preset's Shipbreaker Kraken gains its
monstrosity row (presets 546/553 and 986/993).

This is the second cluster toward 0.46.0. Arbitrary valid Commander deck
support remains in progress.
