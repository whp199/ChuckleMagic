# EDHREC cluster 385 — Counted and conditional amounts

Amounts counted or switched by the board, and colour-keyed targets:
- Goblin War Strike: "Goblin War Strike deals damage to target player or
  planeswalker equal to the number of Goblins you control.";
- Galvanic Blast: "Galvanic Blast deals 2 damage to any target." and
  "Metalcraft — Galvanic Blast deals 4 damage instead if you control three or
  more artifacts.";
- Psychotic Fury: "Target multicolored creature gains double strike until end
  of turn.";
- Cerulean Wisps: "Target creature becomes blue until end of turn. Untap that
  creature.";
- Labyrinth of Skophos: "{4}, {T}: Remove target attacking or blocking
  creature from combat.";
- Kaya, Geist Hunter: "−2: Until end of turn, if one or more tokens would be
  created under your control, twice that many of those tokens are created
  instead." and "−6: Exile all cards from all graveyards, then create a 1/1
  white Spirit creature token with flying for each card exiled this way.".

**Reads.** "Deals damage to target player or planeswalker equal to …" is
the counted form of the damage sentence. A metalcraft line's larger amount
is folded into the spell's damage and checked as it resolves. A colour
quality narrows a target ("target multicolored creature"), a creature can
become one colour until end of turn and be untapped, and an attacking or
blocking creature can be removed from combat. Kaya's −6 counts the cards it
exiled.

**Player or planeswalker.** A spell whose one effect is damage to "target
player or planeswalker" (Lava Spike, Lava Axe, Goblin War Strike) had no
cast-time target: a face a model seat aimed it at read as a gone permanent,
and the spell fizzled. Its target is now a face or a planeswalker, chosen as
it is cast, and the damage goes to the face announced or to the
planeswalker's loyalty.

**Token doubling for a turn.** Kaya's −2 was read as a standing doubler, so
every token her controller made while she was on the battlefield came in
twice, her −6's Spirits included. Her −2 now doubles that seat's tokens until
the turn ends, and the turn change clears it.

**Validation.** 24 focused tests at three engine seats:
- Goblin War Strike dealing 3 with three Goblins to a chosen face, and to a
  planeswalker's loyalty, refusing a creature;
- Galvanic Blast dealing 2, and 4 with three artifacts;
- Psychotic Fury on a multicolored creature, refused for a mono-coloured one;
- Cerulean Wisps turning a tapped Hill Giant blue and untapping it;
- Labyrinth of Skophos removing an attacker from combat;
- Kaya's −6 exiling five cards from two graveyards for five Spirits;
- Kaya's −2 doubling her controller's tokens for the turn only, and no
  doubling without it.

The browser drive `scripts/drive-keywords-379-388.mjs` adds two flows:
- the human's Goblin War Strike with three Goblin Guides dealing 3 to the
  AI's face, chosen as it is cast;
- the human's Kaya, Geist Hunter's −6 exiling both graveyards' five cards for
  five Spirits.

The full suite passes 16,572 tests plus one expected failure across 942 files.
A fresh four-seat Practice game finishes in 125 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,425 to 4,429
executable buckets and from 8,951 to 8,956 served rows.

This is the seventh of ten clusters toward 0.79.0. Arbitrary valid Commander
deck support remains in progress.
