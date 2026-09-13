# EDHREC cluster 48 — infect and wither damage

Infect damage now gives players poison instead of life loss. Damage to creatures
from infect or wither places persistent -1/-1 counters instead of marking damage.
Both combat and noncombat paths preserve the actual damage for lifelink, damage
triggers, damage tracking and commander damage. Planeswalkers lose loyalty.
Prevention and damage replacements apply before those results.

Combat assigns simultaneous damage before the counters change power and
toughness. First-strike counters affect surviving creatures in the normal damage
step. Trample assigns lethal damage before excess becomes poison. Zero toughness
kills indestructible creatures and cannot be regenerated; deathtouch remains
lethal even when the hit marked no damage. Death-trigger snapshots preserve
infect and wither granted before the source left. The statics layer now supplies
both keywords from grants such as Grafted Exoskeleton and respects ability loss.

Doubling Season distinguishes bare combat from counters caused by a resolving
spell or ability, including combat modified by a damage replacement. Player
counter multipliers and global “as though its source had” effects remain outside
this cluster.

Twenty-two focused tests cover all seats, mixed ordinary/infect damage, trample,
first strike, double strike, lifelink, deathtouch, indestructible, regeneration,
prevention, ability grants/loss, last known information, counter replacements,
planeswalkers, capture and seat views. Three browser cases cover a paid Giant
Growth followed by actual poison damage, a surviving blocker’s persistent
counters through capture and ordinary Resume, and paid Flensermite casting into
Warstorm Surge for noncombat infect and lifelink.

The full suite passes 10,411 tests plus one expected failure across 552 files.
Lint/build pass with standing warnings; all five precons retain zero classified
gaps across 353 unique cards. The top-1,000, preset and merged supplied-deck audits
are unchanged, with no card or ability regressions. This closes false behavioral
credit: the keyword rows were already counted. The fixed top-1,000 audit remains
902 executable card buckets, 1,650/1,836 served rows and 148 cards with gaps.

A fresh four-seat Practice pod finishes in 114 seconds with zero stalls or
validator refusals. All game/chat criteria pass; its full 1,758-line log has
no unresolved-effect fallbacks.

The browser investigation also exposed a separate gap in Viridian Longbow’s
quoted activated-ability grant. That shared mechanism is next.

Rules reference: [Comprehensive Rules](https://magic.wizards.com/en/rules),
120.3–120.4, 614.16, 702.80 and 702.90.
Harnesses: `src/engine/__tests__/edhrec-infect.test.js` and `scripts/drive-infect.mjs`.
