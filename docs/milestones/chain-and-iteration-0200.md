# 0.20.0 — Chain and Iteration

Two shared-mechanism clusters extend Commander gameplay after 0.19.0, and
the tracker's first two bug reports are fixed. The card-selection spells and
the self-copy riders now resolve through the shared engine. Human and AI
seats use the same rules, with paid actions and pending-state capture/Resume
checks.

## Card and gameplay changes

- **The card-selection spells (cluster 66):** "Look at target player's
  hand" is a player-target spell whose cast names the seat — a human caster
  sees the chosen hand in the card picker with nothing to pick and confirms
  into the draw, a practice seat looks by policy, and the log records the
  look by count alone so an opposing hand is never spelled out; "put one of
  them into your hand, put one on the bottom, and exile one … you may play
  the exiled card this turn" is the library-selection rung's third form,
  the hand pick then the exile pick then the last card under, the exiled
  card playable (lands included) until the turn ends; "put any number of
  cards from your hand on the bottom … then draw that many plus one" is the
  controller's count, any subset for a human (none is the printed minimum)
  and a board-sized policy for a practice seat; "draw cards equal to the
  number of cards in your hand plus one" is sized at resolution, and "you
  have no maximum hand size for the rest of the game" is a seat flag the
  cleanup discard honours for the rest of the game. Gitaxian Probe,
  Expressive Iteration, Valakut Awakening, Sea Gate Restoration.
- **The self-copy riders (cluster 67):** "If this spell was cast from a
  graveyard, you may copy this spell and may choose a new target for the
  copy" rides Sevinne's Reclamation's return — the other legal cards in the
  caster's graveyard are the copy's targets, a human chooses one or none, a
  practice seat copies at the most expensive, the copy resolves above the
  return and the original is exiled by its flashback; Chain of Vapor's
  bounced permanent's controller may sacrifice a land (a human answers a
  land picker, then the copy's target; a practice seat pays from four lands
  at an opposing nonland permanent worth three) and the copy runs the same
  chain when it resolves; Mizzix's Mastery exiles and copies the target
  from the caster's own graveyard for a free cast, exiles itself, and
  overloaded takes every instant and sorcery card there into one cast
  window. Sevinne's Reclamation, Chain of Vapor, Mizzix's Mastery.
- **The tracker's first two reports:** the hovered-card zoom is drawn above
  the mulligan panel (and every other overlay a card can be hovered inside)
  instead of frosted behind it; on a display shorter than the window's old
  800-pixel minimum — a 1366×768 laptop panel, or 1080p at 150% scaling —
  the window and its minimum now fit the display's work area, and the
  minimum is lifted while the window is fullscreen, so the hand no longer
  sits under the Windows taskbar.

## Validation and remaining work

10,861 tests pass plus one expected failure across 579 files. Every cluster
includes engine, capture/Resume and complete four-player Practice-game
checks. The final pod passed in 132 seconds on turn 13 with zero stalls or
validator refusals and a 126-line log with no unresolved-effect lines. Lint
and production builds pass with standing warnings; included precons retain
zero classified gaps across 353 unique cards.

The fixed top-1,000 audit now reports 937 executable card buckets and
1,697/1,834 served ability/access rows, with 109 cards retaining gaps (from
930, 1,690/1,834 and 115 at 0.19.0). Preset and supplied-corpus comparisons
show no regressions. **Full arbitrary Commander-deck support remains in
progress.** Coverage credit does not establish complete behavior for every
interaction; the consultation tutors (Tainted Pact, Demonic Consultation),
the copy-an-ability family (Strionic Resonator, Return the Favor), Mox
Diamond's entry replacement and the other listed gaps remain future work. A
thinking model's retry can take up to three minutes; the "Response windows"
table setting can hand a slow seat's response windows to the practice actor.

Linux AppImage, Debian, and Windows installers are included. Installer
integrity, update-manifest hashes/sizes, packaged-source privacy and desktop
smoke checks pass.
