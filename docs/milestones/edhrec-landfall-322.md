# EDHREC cluster 322 — Landfall

Land-entry payoffs that parsed but did nothing:
- Zo-Zu the Punisher and Ankh of Mishra: "Whenever a land enters, … deals 2
  damage to that land's controller." (the bare wording was classed as its
  controller's landfall, which never fired for it);
- Ob Nixilis, the Fallen: "you may have target player lose 3 life. If you
  do, put three +1/+1 counters on Ob Nixilis.";
- Mightform Harmonizer: "double the power of target creature you control
  until end of turn";
- Chocobo Racetrack: a 2/2 Bird token with "Whenever a land you control
  enters, this token gets +1/+0 until end of turn.";
- The Necrobloom: a 0/1 Plant, or a 2/2 Zombie instead with seven or more
  lands with different names;
- Omnath, Locus of Creation: 4 life the first time each turn, {R}{G}{W}{U}
  the second, and 4 damage to each opponent and each planeswalker they
  control the third;
- Valakut Exploration: the top card exiled to play for as long as it
  remains exiled, and at its controller's end step the cards still exiled
  with it put into their owners' graveyards for that much damage to each
  opponent.

**Reads.** "Whenever a land enters" is every player's land, its
controller's own included, read off the land's entry ("Whenever a land
enters the battlefield under your control" stays landfall). Ob Nixilis's
targeted loss is chosen as it resolves — losing life is never better
declined — and its counters follow. A token's quoted "this token gets" is
its own pump. The count of lands with different names is a condition of
its own. "If this is the first time this ability has resolved this turn"
makes the first time's effect the base, and each later time's replaces it.
A self-impulse "for as long as it remains exiled" has no clock, and what
it exiled is linked to its source. Mightform Harmonizer's target is its
controller's creature.

**Validation.** 23 focused tests, most at three engine seats:
- the reads;
- Zo-Zu and Ankh of Mishra damaging an opponent for its land and their
  controller for their own;
- Ob Nixilis's 3 from one opponent and its three counters;
- Mightform Harmonizer doubling a creature of its controller's;
- Chocobo Racetrack's two Birds, the first pumped by the second land;
- The Necrobloom's Plant with two lands and Zombie with seven names;
- Omnath's three resolutions in one turn, a planeswalker included;
- Valakut Exploration's two exiled cards with no clock, then 2 damage to
  each opponent at the end step;
- a human taking Zo-Zu's 2 for their own land and dealing 2 to an engine
  seat for its land.

The browser drive `scripts/drive-keywords-319-323.mjs` adds two flows:
- the human's Swamp under Ob Nixilis, the Fallen: they choose the AI to
  lose 3, and Ob Nixilis gets three counters;
- the human's Forest under Mightform Harmonizer doubles their Hill Giant's
  power.

The full suite passes 15,262 tests plus one expected failure across 879 files.
A fresh four-seat Practice game finishes in 136 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,768 to 2,770 executable
buckets and from 5,453 to 5,456 served rows (Valakut Exploration, Ob Nixilis,
the Fallen); the fixed top 1,000, the presets and the supplied corpus are
unchanged. The top 5,000 goes from 4,212 to 4,220 executable buckets and from
8,485 to 8,496 served rows.

Not yet served: Nesting Dragon's Egg (a token whose quoted dies trigger
quotes another ability), The Necrobloom's granted dredge, and Ingenious
Artillerist's "one or more artifacts … enter" batch.

This is the fourth cluster toward 0.68.0. Arbitrary valid Commander deck
support remains in progress.
