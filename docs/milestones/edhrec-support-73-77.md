# EDHREC clusters 73–77 — continuous rules and library casting

This development checkpoint follows [clusters 68–72](edhrec-support-68-72.md)
and the [0.20.0 local-pod audit](local-pod-0200-audit.md). No release is made.

| Cluster | Shared mechanism | Verified examples |
|---|---|---|
| 73 | Devotion-gated creature types and keywords active during the controller's turn | Purphoros, Erebos, Xenagos, Razorkin Needlehead |
| 74 | Fixed dice rolls followed by tokens equal to the retained result | Ancient Copper Dragon; extra-die effects, Doubling Season and Vrondiss |
| 75 | Normal-cost spells from the top of the controller's library, with artifact/color/type filters; standalone top-card exile | Mystic Forge, Realmwalker, Elven Chorus, Garruk's Horde |
| 76 | Variable attack taxes with separate player and planeswalker scopes | Sphere of Safety, Propaganda, Ghostly Prison |
| 77 | Persistent creature anthem emblems | Elspeth, Sun's Champion; Sorin, Lord of Innistrad |

Devotion counts colored symbols on the live controlled battlefield, including
hybrid symbols once for a combined two-color devotion test. Below the printed
threshold the permanent loses the creature card type and its creature
subtypes. Enchantment/land subtypes remain. Entry watchers consult effective
entry characteristics, so a noncreature God does not trigger Soul Warden.
Conditional keyword text also gates Scryfall's keyword array; Needlehead does
not acquire unconditional first strike from metadata.

The dice rung rolls once, applies existing extra-die replacements, creates
tokens through token replacements and emits the dice event. A copied trigger
rolls independently, while a countered trigger never rolls. Standalone dice
consumers with no roll remain refused.

Library-top permissions reach the ghost hand, human cast/payment flow,
Practice planner, response detection, validator and executor. Costs, X,
additional costs and timing remain on the shared cast path. The grant and the
actual top card are checked when committing the cast. A phased or
ability-less source grants nothing. Realmwalker uses its chosen type and
recognizes changeling. Mystic Forge's activated exile pays life and taps as
costs, then exiles the current top card on resolution without inventing a
play permission. Linked exile effects retain their separate permission rules.
Life-for-mana casting from the library is outside this cluster.

Attack taxes count current effective enchantments, exclude phased sources,
and stop when the source loses its ability. Sphere protects its controller's
planeswalkers; Propaganda does not. Attack destinations, goad requirements,
validation, payment and the human destination modal use the same scope.

Emblems live independently of their planeswalker in the existing persisted
emblem collection. They stack, affect later creatures under their controller,
and preserve keyword timestamps against ability-removing effects. Power and
toughness bonuses remain when a creature loses abilities. The statics cache
tracks emblem changes. The scoreboard displays the emblem after resolution.

## Verification

- 11,011 tests pass, plus one expected failure, across 591 files.
- Twelve scenarios in `scripts/drive-local-pod-support.mjs` pass; the two new
  `scripts/drive-tax-emblem.mjs` scenarios verify actual loyalty payment,
  emblem display/capture, attack destination descriptions and attack taxes.
- Lint passes with the two existing Tabletop hook warnings. Production build
  passes with the existing large-chunk warning.
- All five included precons retain zero classified gaps. The seven-preset
  report has no card or ability regression.
- The merged supplied-deck corpus remains 287/310 executable buckets and
  516/586 served rows; the fixes to existing false credit remain behavioral
  tests, not invented coverage gains.

The fixed top-1,000 audit reaches **946 executable buckets and 1,713/1,833
served ability/access rows; 93 cards still have gaps**. Against 0.20.0 that
is nine improved card buckets and seventeen improved rows with no measured
regressions. Kappa's merged keyword row changes the denominator by one.
These measurements do not certify complete behavior for every interaction.
See [the remaining gap list](../EDHREC_GAPS.md) for unfinished work.

A fresh four-seat Practice pod on this checkpoint completed in 89 seconds,
with zero stalls and zero validator refusals.
