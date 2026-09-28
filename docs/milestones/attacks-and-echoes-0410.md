# 0.41.0 — Attacks and Echoes

Five more Commander rules clusters add instant-speed equip permissions,
Myriad, scoped trigger doublers, numeric annihilator grants and comparative
combat rewards. Arbitrary valid Commander deck support remains in progress.

- **Equip timing ([189](edhrec-equip-timing-189.md)).** Leonin Shikari permits
  equip at instant speed; Forge Anew permits it during its controller's turn.
  Timing permissions preserve normal payment and Forge Anew's first free equip.
- **Myriad ([190](edhrec-myriad-190.md)).** Printed and granted instances create
  optional token copies for the other opponents, with separate player or
  planeswalker choices. Token doubling, copy values and end-of-combat exile
  use the shared entry and delayed-trigger paths.
- **Additional triggers ([191](edhrec-trigger-doublers-191.md)).** Annie Joins
  Up, Echoes of Eternity, Cloud, Midgar Mercenary and Gandalf the White add
  independent instances within their printed source and event scopes.
- **Annihilator grants ([192](edhrec-annihilator-grants-192.md)).** Eldrazi
  Conscription grants a separate annihilator 2 instance. The correct defender
  sacrifices before blockers; captures preserve the trigger and human choice.
- **Comparative rewards ([193](edhrec-comparative-rewards-193.md)).** Battle
  Angels of Tyr evaluates hand, land and life leaders separately for each
  damaged player. Departed-player information and paused draws are retained.

The [Bane of Bala Ged investigation](bane-defender-routing.md) found correct
exile and damage in the reported final combat. A fixture and browser regression
now reproduce the eight-permanent board, its two exiles and eleven damage.
The recording does not establish how apparent the exiles were on screen.

**Validation.** 12,968 passing tests plus one expected failure across 720 files.
Each cluster has focused rules tests, browser verification, a fresh four-seat
Practice game, lint/build checks and coverage comparisons without regressions.
The fixed audit reads 981/1,000 executable buckets and 1,793/1,823 served rows.
The top 3,000 reads 2,647/3,000 and 5,214/5,917, compared with 2,641/3,000 and
5,202/5,916 at 0.40.0. The supplied corpus improves to 298/310 and 545/584.
All five included precons retain zero classified gaps across 353 unique cards.
These coverage classifications do not assert complete printed behavior for
every card.

The release provides Linux AppImage and deb packages and a Windows installer,
with manifests for the in-app updater.
