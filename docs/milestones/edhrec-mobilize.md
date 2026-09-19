# EDHREC cluster 78 — mobilize

Mobilize N is an attack trigger that creates N tapped, attacking 1/1 red
Warrior tokens through the shared token-entry flow. The human chooses each
token's defender; the existing Practice policy chooses a legal defender.
Putting a token into combat does not declare another attacker or pay an
attack tax. The trigger still resolves after its source leaves.

All tokens from one mobilize resolution belong to **one delayed sacrifice
trigger** at the next end step. Token doubling enlarges that group. Countering
the delayed trigger leaves the entire group in play; copying the original
attack trigger creates another independent group. The stored object identities
exclude tokens that have left and returned. Tokens no longer controlled by
the ability's controller, or currently phased out, cannot be sacrificed by it.

The grouped token-departure record is shared infrastructure, with ordinary
single-object records preserved. It is saved with pending token-entry choices
and exact snapshots, and its nested controller/card identifiers round-trip
through every seat view. Myriad still needs optional per-opponent copying and
end-of-combat departures; it is not claimed by this cluster.

Voice of Victory is now fully classified as served. The fixed top-1,000 set
has **947 executable buckets, 1,714/1,833 served rows and 92 cards with gaps**.
Relative to 0.20.0, the per-card comparison finds ten improved buckets,
eighteen improved rows and no measured regressions. Kappa's keyword merge
accounts for the changed denominator.

Validation: 11,021 passing tests plus one expected failure in 592 files;
ten focused mobilize cases including all four seats, copies, countered
triggers, token doubling, changed control and human capture/restore. The
real browser scenario in `scripts/drive-mobilize.mjs` passes through attack,
first and second defender choices, capture/reload and the single delayed
sacrifice. Lint and production build pass with existing warnings.

A fresh four-seat Practice pod passes in 175 seconds with zero stalls and
zero validator refusals. This validates the updated engine locally; it is
not a replay through the user's LMStudio model.
