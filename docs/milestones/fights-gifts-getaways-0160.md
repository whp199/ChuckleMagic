# 0.16.0 — Fights, Gifts, and Getaways

Five shared-mechanism clusters extend Commander gameplay after 0.15.1, and
the repository gains a four-deck showcase pod. Fight, imprint from hand, the
reanimation Auras, gift and dash now resolve through the shared engine. Human
and AI seats use the same rules, with paid actions and pending-state
capture/Resume checks.

## Card and gameplay changes

- **Fight and damage-received triggers:** Brash Taunter's announced fight and
  its "that much" damage trigger, the two-target fight spells (Bridgeworks
  Battle, Prey Upon) with an optional second target, and Chandra's Ignition's
  target-power sweep.
- **Imprint from hand:** Chrome Mox's imprinted-colour mana and Isochron
  Scepter's free copy, through one hand-exile choice a human answers and the
  practice seat answers by policy.
- **Reanimation Auras:** Animate Dead is cast at a creature card in any
  graveyard, returns it and attaches; the leave-sacrifice both it and
  Necromancy print now fires; Necromancy's self-flash records its cleanup
  sacrifice.
- **Gift:** Dawn's Truce and Into the Flood Maw ask the promise before
  targeting (the practice seat promises by policy), read the promise in
  their "If the gift was promised" text — the promised bounce aims at a
  nonland permanent — and deliver the gift before their other effects. A
  player's own hexproof until end of turn is new.
- **Dash:** Ragavan, Nimble Pilferer is cast for its dash cost from the
  prompt (or by the practice seat on its precombat main), attacks with haste
  and returns to hand at the end step. Its combat trigger mints the Treasure
  and exiles the damaged player's top card with a cast window.
- **Attachment triggers:** "Whenever enchanted creature deals damage to an
  opponent, you may draw a card" (Curiosity) resolves at the rung for every
  seat, and no longer fires on damage to a creature.
- **Showcase pod:** four 100-card Commander lists for a per-seat model
  showcase (Nekusar, Selvala, Adrix and Nev, Osgir) under `decks/showcase-lmg/`,
  with a static audit and the practice-pod history that shaped them.

## Validation and remaining work

10,625 tests pass plus one expected failure across 563 files. Every cluster includes engine, real browser, capture/Resume
and complete four-player Practice-game checks. The final pod passed in 120 seconds with zero stalls or validator refusals; the four unresolved-effect lines in its 1,825-line log are all Deathrite Shaman's graveyard activation, a listed gap. Lint and
production builds pass with standing warnings; included precons retain zero
classified gaps.

The fixed top-1,000 audit now reports 912 executable card buckets and 1,671/1,837 served ability/access rows, with 134 cards retaining gaps (from 909, 1,666/1,838 and 137 at 0.15.1's last checkpoint). Preset and supplied-corpus comparisons show no regressions.
**Full arbitrary Commander-deck support remains in progress.** Coverage credit
does not establish complete behavior for every interaction; gift on
permanents, Sneak Attack's hand-to-battlefield put and the other listed gaps
remain future work.

Linux AppImage, Debian, and Windows installers are included. Installer
integrity, update-manifest hashes/sizes, packaged-source privacy and desktop
smoke checks pass.

Cluster milestones: [fight](edhrec-fight.md), [imprint](edhrec-imprint.md),
[reanimation Auras](edhrec-reanimation-auras.md), [gift](edhrec-gift.md),
[dash](edhrec-dash.md). [Remaining EDHREC gaps](../EDHREC_GAPS.md).
