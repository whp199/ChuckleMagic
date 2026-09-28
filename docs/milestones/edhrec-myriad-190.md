# EDHREC cluster 190 — myriad and its grants

Printed myriad and myriad granted by Blade of Selves, Legion Loyalty and
Cybermen Squadron now create separate, counterable attack triggers. Each
instance offers a copy for each opponent other than the defending player.
The human chooses which opponents receive copies, then chooses that player
or one of their planeswalkers for each token. Doubled tokens choose their
defenders independently and enter together.

Copies use the source's copiable values on resolution, or its last known
values after departure. Auton Soldier's copy exception carries myriad into
its copiable values. Every instance creates one end-of-combat exile trigger
for its group, including doubled tokens. Changing a token's controller does
not save it; a phased token or a later incarnation is excluded. Countering
either the attack trigger or its delayed exile works normally.

The [official Commander mechanics explanation](https://magic.wizards.com/en/news/feature/commander-2015-mechanics-2015-11-02)
describes the other-opponent copies and end-of-combat exile. The tokens enter
attacking; they are not declared as attackers and do not trigger myriad again.

**Validation.** The full suite passes 12,920 tests plus one expected failure
across 717 files. Focused tests cover all seats, optional opponents, multiple
instances, grant timestamps, ability loss, phasing, copies, source departure,
token doubling, entry observers, countered triggers, controller changes and
capture/resume. The browser drive exercises both saved choices, doubled tokens
attacking a player and planeswalker, and the single delayed exile.
Lint has zero errors and two existing hook warnings; the build passes.

Coverage has zero card or ability regressions in all four comparisons. The
fixed top 1,000 reads 981/1,000 executable buckets and 1,793/1,823 served rows.
The top 3,000 reads 2,645/3,000 and 5,208/5,917. Splitting Battle Angels of
Tyr's keyword line adds one measured row; its combat-damage payoff remains
unserved. The supplied corpus gains Cybermen Squadron, reaching 298/310 and
545/584. Seven presets are unchanged, and the included-precon audit retains
zero classified gaps across 353 unique cards.

A fresh four-seat Practice game reaches game over after 132 seconds with
zero stalls and zero validator refusals; its table-talk audit passes.

The same checkpoint includes the [Bane defender regression](bane-defender-routing.md).
This is the second cluster toward 0.41.0; arbitrary valid Commander deck
support remains in progress.
