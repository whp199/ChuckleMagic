# EDHREC cluster 336 — Emblems

Emblems that did nothing:
- Ob Nixilis Reignited: "−8: Target opponent gets an emblem with
  "Whenever a player draws a card, you lose 2 life."";
- Chandra, Awakened Inferno: "+2: Each opponent gets an emblem with "At the
  beginning of your upkeep, this emblem deals 1 damage to you."";
- Vraska, Golgari Queen: "−9: You get an emblem with "Whenever a creature
  you control deals combat damage to a player, that player loses the
  game."";
- Teferi, Temporal Archmage: "−10: You get an emblem with "You may activate
  loyalty abilities of planeswalkers you control on any player's turn any
  time you could cast an instant."".

**Reads.** An emblem may be given to a target opponent or to each opponent;
it is then that player's, and its "you" is that player. An emblem's trigger
may watch any player's draw or its controller's creatures' combat damage to
a player. The instant-speed loyalty emblem marks every planeswalker its
controller controls: their loyalty abilities take instant timing, and each
gets its once-per-turn activation back at every player's untap step.

**Validation.** 14 focused tests, most at three engine seats:
- the reads;
- Ob Nixilis Reignited's emblem on the target opponent, draining them 2 on
  another player's draw and on their own;
- Chandra, Awakened Inferno's emblem on each opponent, burning one at their
  upkeep and not its caster;
- Vraska, Golgari Queen's emblem eliminating the player a creature
  connects with;
- Teferi, Temporal Archmage's emblem giving Jace Beleren's +2 instant
  timing on another player's turn, and none without it;
- a human as the target of an engine seat's Ob Nixilis emblem.

The browser drive `scripts/drive-keywords-334-338.mjs` adds two flows:
- the human's Chandra, Awakened Inferno gives each of the three opponents
  an emblem;
- the human's Ob Nixilis Reignited gives the AI its emblem, offering only
  the opponents.

The full suite passes 15,611 tests plus one expected failure across 893 files.
A fresh four-seat Practice game finishes in 75 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 8,605 to 8,609
served rows; its 4,264 executable buckets are unchanged.

Not yet served: Vraska, Golgari Queen's sacrifice gate (+2), Tezzeret,
Betrayer of Flesh's tapped-artifact emblem, Wrenn and Realmbreaker's
graveyard emblem, Liliana, Defiant Necromancer's delayed return, Lolth's
emblem and Teferi, Who Slows the Sunset's two emblem statics.

This is the third cluster toward 0.71.0. Arbitrary valid Commander deck
support remains in progress.
