# Precon target timing and scry

Unreleased implementation checkpoint, 2026-09-10, following the
[first-draw and Strive checkpoint](precon-draw-strive.md).

Alibou, Scrap Trawler and Sanctum Gargoyle now announce their targets before
priority. This replaces their older resolution-time choices for newly generated
triggers. Target identity, legality, copies and private choices survive the
verified capture and Resume paths.

- Alibou triggers for its own attack and once for a mixed declaration containing
  artifact creatures, including when the first attacker is not an artifact.
  It counts tapped artifacts at resolution using current characteristics.
  An illegal or replaced target prevents both damage and scry. Damage retains
  the source's last battlefield information when it leaves.
- Alibou's scry examines the complete group. The human chooses the bottom pile
  and orders both piles; the AI uses a deterministic keep/bottom policy.
  Priority stays paused through the private choices, and damage is not replayed
  when a saved choice resumes. This new ordered-scry path is currently used by
  Alibou; older generic scry effects still need the same review.
- Scrap Trawler selects a strictly lesser artifact card from its controller's
  graveyard. The limit uses the dying artifact's battlefield mana value, while
  the target uses its current graveyard characteristics. This permits a dying
  copy to target its cheaper restored card. A target that leaves and returns is
  a different graveyard object; neither the original trigger nor a copy repicks.
  The original death's mana value stays fixed if the artifact later returns and
  leaves again while that trigger is pending.
- Sanctum Gargoyle requires an artifact target even though returning it is
  optional. The return/decline choice occurs during resolution and moves the
  selected card to hand. A missing target removes the trigger at announcement.
- Mindcrank completes its recorded life-loss mill trigger as a deterministic
  no-op if the affected player has left the game. It no longer invokes the
  unavailable Practice enactor for that case.

The target and last-known-value behavior follows the official
[Commander 2021 release notes](https://magic.wizards.com/en/news/feature/strixhaven-school-mages-and-commander-2021-edition-release-notes-2021-04-16)
and [Aether Revolt release notes](https://magic.wizards.com/en/news/feature/aether-revolt-release-notes-2017-01-06).

## Validation

- **49 new behavioral tests** cover all seats, mixed attacks, announced targets,
  responses, source/target identity, graveyard copies, simultaneous deaths,
  optional returns, full scry ordering, malformed captures and replay prevention.
- Full suite: **8,533 passed plus one expected failure across 446 files**.
- `scripts/drive-precon-target-timing.mjs` verifies six human browser cases,
  including both Gargoyle answers, ordinary Resume during scry, exact captures
  at each ordering stage, Swords to Plowshares in response, and Hedron Archive's
  sacrifice/return/draw ordering. A lethal Bosh activation eliminates Mindcrank's
  affected opponent; the captured mill trigger then completes without dynamic
  fallback or milling a different seat. The full-group scry picker was visually checked.
- The four-player Practice pod in `scenarios/pods/lorehold.json` completes in
  **71 seconds with zero stalls and zero validator refusal lines**. All pod
  and chat-audit criteria pass; the chat audit covers ten turns and 139 lines.
  The pod uses Lorehold Legacies, Mind Flayarrrs, Planar Portal and Draconic Rage.
- `node scripts/precon-support.mjs --check` remains green: zero classified gaps
  across 353 unique included-precon cards.
- Seven presets remain **536/553 executable card buckets, 968/994 served rows**;
  the merged supplied corpus remains **276/310, 481/576**; the cached top 1,000
  remains **777/1000, 1376/1775**. Every per-card record is unchanged in all three
  comparisons. These are behavior corrections to already classified cards.
- Lint has no errors and two existing hook warnings. The production build
  passes with the existing bundle-size advisory.

Remaining Lorehold review: Laelia, Quicksmith Genius, Combustible Gearhulk,
Myr Battlesphere, Rout, Secret Rendezvous and Dispatch. Whole-precon acceptance
and the supplied-deck/EDHREC phases remain open in the
[Commander roadmap](../COMMANDER_SUPPORT_ROADMAP.md).
