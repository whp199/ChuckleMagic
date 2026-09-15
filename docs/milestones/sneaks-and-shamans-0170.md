# 0.17.0 — Sneaks and Shamans

Two shared-mechanism clusters extend Commander gameplay after 0.16.0, and
three hardening passes make the model-played seats read the table better.
Hand-to-battlefield puts and the typed graveyard exile now resolve through
the shared engine; a model seat that attacks from its main phase is walked to
combat, is told what each step allows, and has its reasoning bounded by a
budget. Human and AI seats use the same rules, with paid actions and
pending-state capture/Resume checks.

## Card and gameplay changes

- **Hand-to-battlefield puts:** Sneak Attack's pick from hand enters with
  haste and is sacrificed at the beginning of the next end step (a record
  keyed to that object, so a creature that left and came back stays); Elvish
  Piper and Quicksilver Amulet put without riders; Through the Breach is the
  same put as a spell, its splice line read as a casting option (which also
  serves Desperate Ritual). The human picks from the hand; the practice seat
  takes the costliest creature, and only cheats Sneak Attack in its own first
  main phase for a hitter of four or more power.
- **The typed graveyard exile:** Deathrite Shaman's three abilities offer only
  land, instant-or-sorcery or creature cards from any graveyard, exile the
  announced card at resolution and settle the riders — the life drains, and
  "add one mana of any color" asked of the human after the exile (chosen by
  policy for the practice seat). Scavenging Ooze grows and gains life on a
  creature card and stays flat on anything else. The practice seat aims at
  an opponent's card first.
- **Model seats read the table (three faceoff passes):** an attack declared
  from a seat's own main phase is walked to the declare-attackers step one
  step at a time; the actor prompt says what the seat may do right now
  (main phase, attack step, or a response window) and marks summoning-sick
  creatures; mana taps that paid for nothing are dropped; every request has
  an output cap, a cut-off reply is asked again with a brevity nudge, a
  fragment is retried, single-faced lands ignore a stray face index, and
  replies from an abandoned match are discarded rather than counted as
  failures. OpenRouter requests bound reasoning with a token budget.

## Validation and remaining work

10,699 tests pass plus one expected failure across 568 files. Both clusters
include engine, real browser, capture/Resume and complete four-player
Practice-game checks. The final pod passed in 99 seconds with zero stalls or
validator refusals and a 1,541-line log with no unresolved-effect lines (the
previous release's four were all Deathrite Shaman's activation, now served).
Lint and production builds pass with standing warnings; included precons
retain zero classified gaps.

The fixed top-1,000 audit now reports 914 executable card buckets and
1,674/1,836 served ability/access rows, with 132 cards retaining gaps (from
912, 1,671/1,837 and 134 at 0.16.0). Preset and supplied-corpus comparisons
show no regressions. **Full arbitrary Commander-deck support remains in
progress.** Coverage credit does not establish complete behavior for every
interaction; Mox Diamond's entry replacement, Kodama of the East Tree's
conditional put and the other listed gaps remain future work. The model
seats' response windows still cost most of a four-model game's wall clock;
the "Response windows" table setting can hand them to the practice actor.

Linux AppImage, Debian, and Windows installers are included. Installer
integrity, update-manifest hashes/sizes, packaged-source privacy and desktop
smoke checks pass.

Cluster milestones: [hand-to-battlefield puts](edhrec-hand-puts.md),
[the typed graveyard exile](edhrec-graveyard-exile.md). [Remaining EDHREC
gaps](../EDHREC_GAPS.md).
