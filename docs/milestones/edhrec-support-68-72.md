# EDHREC clusters 68–72 — copies, consultation, Oracle and improvise

This development checkpoint follows 0.20.0 and accompanies the
[local four-player game fixes](local-pod-0200-audit.md). It is not a new release.

| Cluster | Shared behavior | Verified cards |
|---|---|---|
| 68 — targeted stack copies | Activated/triggered ability and permanent-spell targets, ownership restrictions, paid activations, target identity, optional retargeting and saved choices | Strionic Resonator; Lithoform Engine |
| 69 — consultation | Naming before exile; exile-until-name; one-card-at-a-time optional taking; duplicate-name termination, split-card names and copied spells | Demonic Consultation; Tainted Pact |
| 70 — devotion-sized library selection | Look count from devotion at resolution, up to one on top, remaining cards randomly on the bottom, conditional win through win-prevention rules | Thassa's Oracle |
| 71 — improvise | Artifact taps pay generic costs without producing mana; explicit human selection, automatic solver, stale-choice checks, shared cost payment and one-shot/static grants | Kappa Cannoneer; Inspiring Statuary; Archway of Innovation; Metallic Rebuke; Reverse Engineer |
| 72 — entry-copy restrictions | Land copies and mana-spent-limited creature copies, actual payment accounting, Bird/flying riders, optional choices and save/restore | Vesuva; Mockingbird |

The copy layer preserves the original's chosen modes and X, gives a copied
permanent spell its token on resolution, and never emits a cast event for a
copy. Lost targets fizzle instead of acquiring new targets. Return the Favor
still needs its Spree and modal-cost framework.

Consultation chooses a legal card name before inspecting/exiling six cards;
Tainted Pact stops before offering the second card with a repeated name.
Putting a selected card into hand is not a draw, and exhausting the library
without drawing does not itself lose the game. Human decisions use the
existing name/card-choice controls and serializable continuations.

Improvise accepts summoning-sick artifacts, excludes tapped/phased objects,
reserves additional tap costs and does not reuse an artifact for mana and
improvise. It combines with convoke without reusing a creature. Colored,
colorless and hybrid requirements remain mana requirements. Archway's grant
is consumed by the next successful cast, including a free cast, and expires
at turn end. Statuary grants only the controller's nonartifact spells while
its ability is active. Kappa's own entry now also triggers its counter and
unblockability; the earlier classifier had credited that trigger incorrectly.

Mockingbird uses the mana actually paid after cost modifications. Source
activation costs, surplus mana, life payment, convoke and improvise do not
inflate that number. The payment survives its pending copy choice and is
cleared at entry; an uncast entry or copied spell has zero mana spent. Vesuva
copies lands from any live battlefield and enters tapped only when its
optional copy effect is accepted. The ordinary copy picker is now eligible
for capture/Resume after validating its shape and live candidate set.

## Coverage

The fixed top-1,000 set advances from 937 to 944 executable card buckets and
from 1,697/1,834 to 1,705/1,833 served ability/access rows. **100 cards still
have a gap**, down from 109. Kappa's newly recognized keyword merges a row,
so the denominator changes; the per-card comparison reports nine improved
rows and no regressions. These are classifier measures, not certification of
all interactions.

The supplied four-deck corpus advances from 286/310 to 287/310 executable
buckets and 513/586 to 516/586 served rows. Golbez's fix repairs behavior
that the old report already credited, so it creates no artificial coverage
gain. All five included precons retain zero classified gaps.

The current suite passes 10,953 tests plus one expected failure in 587 files.
The ten browser cases are in `scripts/drive-local-pod-support.mjs`; focused
engine tests use public Oracle fixtures and exercise all seats, human
continuations, payments, response windows and persistence. Lint/build pass
with the existing hook and bundle-size warnings. Scratch browser profiles
and temporary tests are excluded from the default lint/test roots.

A fresh four-seat Practice pod reached game over on turn 12 in 94 seconds,
with zero stalls and zero validator refusals. The browser run used the final
source for this checkpoint, without a hot reload during the match.
