# EDHREC cluster 302 — Goad

Goad was served for one target, all of the opponents' creatures and the
damaged player's (clusters 63, 237, 288); these were dead:
- Geode Rager: "Landfall — Whenever a land you control enters, goad each
  creature target player controls.";
- Alela, Cunning Conqueror: "Whenever one or more Faeries you control deal
  combat damage to a player, goad target creature that player controls.";
- Spectacular Showdown: "Put a double strike counter on target creature,
  then goad each creature that had a double strike counter put on it this
  way.";
- Bothersome Quasit: "Goaded creatures your opponents control can't
  block.";
- The Sound of Drums: "Enchanted creature is goaded." and "If enchanted
  creature would deal combat damage to a permanent or player, it deals
  double that damage instead.";
- Baeloth Barrityl, Entertainer: "Creatures your opponents control with
  power less than Baeloth Barrityl's power are goaded."

**Reads.** "Target creature that player controls" is a creature of the
player the trigger's event names. "Goad each creature target player
controls" aims at a player. Counters named by two words ("a double strike
counter", "a first strike counter") are read. An Aura's "Enchanted creature
is goaded" and Baeloth's power comparison goad without a stamp, for as long
as they apply; the goaded creatures must attack each combat as any goaded
creature does. The Sound of Drums doubles its creature's combat damage
only.

**Engine seats.** An engine seat aims Geode Rager at the opponent with the
most creatures.

**Validation.** 13 focused tests:
- the reads;
- at three engine seats: Geode Rager's goad of the opponent with the most
  creatures; Alela's goad of a creature of the player her Faeries hit, and
  nothing for another creature type;
- at three engine seats: Bothersome Quasit's block lock on goaded opposing
  creatures only; Baeloth goading the smaller creatures;
- at three engine seats: The Sound of Drums' goad and doubled combat
  damage; Spectacular Showdown's counter and goad.

The browser drive `scripts/drive-keywords-299-303.mjs` adds two flows:
- the human plays a Forest with Geode Rager and aims the goad at AI2; both
  of AI2's creatures are goaded;
- the human casts Spectacular Showdown on the AI's Hill Giant: a double
  strike counter, and the Giant goaded.

The full suite passes 14,905 tests plus one expected failure across 859 files.
A fresh four-seat Practice game finishes in 118 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,743 to 2,745 executable
buckets and from 5,407 to 5,409 served rows (Geode Rager, Spectacular
Showdown); the fixed top 1,000, the presets and the supplied corpus are
unchanged. The top 5,000 goes from 4,120 to 4,122 executable buckets and from
8,327 to 8,334 served rows.

Not yet served: Grenzo, Havoc Raiser's modes (its library exile), Agitator
Ant's counters and goad, Death Kiss's "up to X target creatures", Eye of
Nidhogg's Dragon, Take the Bait, and Spectacular Showdown's overload.

This is the fourth cluster toward 0.64.0. Arbitrary valid Commander deck
support remains in progress.
