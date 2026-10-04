# EDHREC cluster 352 — Spell watchers

Triggers on a cast spell that did nothing:
- Memory Erosion: "Whenever an opponent casts a spell, that player mills two
  cards.";
- Rug of Smothering: "Whenever a player casts a spell, they lose 1 life for
  each spell they've cast this turn.";
- Heartwood Storyteller: "Whenever a player casts a noncreature spell, each
  of that player's opponents may draw a card.";
- Secret Arcade // Dusty Parlor: "Whenever you cast an enchantment spell, put
  a number of +1/+1 counters equal to that spell's mana value on up to one
  target creature.";
- Deekah, Fractal Theorist: "… create a 0/0 green and blue Fractal creature
  token. Put X +1/+1 counters on it, where X is that spell's mana value.";
- Lord of the Nazgûl: "… create a 3/3 black Wraith creature token with
  menace. Then if you control nine or more Wraiths, Wraiths you control have
  base power and toughness 9/9 until end of turn.";
- Ichormoon Gauntlet: "Whenever you cast a noncreature spell, choose a
  counter on target permanent. Put an additional counter of that kind on
  that permanent.";
- Lurking Predators: "Whenever an opponent casts a spell, reveal the top
  card of your library. If it's a creature card, put it onto the
  battlefield. Otherwise, you may put that card on the bottom of your
  library.";
- Cori-Steel Cutter: "Flurry — Whenever you cast your second spell each
  turn, create a 1/1 white Monk creature token with prowess. You may attach
  this Equipment to it."

**Reads.** "That player" and "they" on a cast trigger are the player who
cast the spell, and "each spell they've cast this turn" is counted as the
trigger resolves. "That spell's mana value" sizes counters on a target or
on the token just made. Lord of the Nazgûl counts its Wraiths after the new
one, and all of them become 9/9. Ichormoon Gauntlet adds one counter of a
kind the permanent already has. A human picks the kind when there are
several, and an engine seat picks loyalty or +1/+1 on its own permanent.
Lurking Predators puts a creature onto the battlefield. Any other card goes
to the bottom if its controller says so; an engine seat always says so.
Heartwood Storyteller's opponents decide one at a time, and an engine seat
draws unless its library would run out. Cori-Steel Cutter asks a human
whether to attach. An engine seat attaches an unattached Cutter, and moves
it from a creature only in its own first main phase, so the hasty Monk can
attack.

**Validation.** 26 focused tests, most at three engine seats:
- the reads;
- Memory Erosion milling an opponent who casts and not its controller;
- Rug of Smothering draining an opponent for their third spell;
- Heartwood Storyteller's card for each opponent of the caster, and none for
  a creature spell;
- Dusty Parlor's three counters for Memory Erosion, and Deekah's 3/3
  Fractal for Divination;
- Lord of the Nazgûl's Wraith, and nine 9/9 Wraiths;
- Ichormoon Gauntlet's loyalty for Chandra and +1/+1 for a Hill Giant;
- Lurking Predators' Hill Giant onto the battlefield and a Forest bottomed;
- Cori-Steel Cutter moving to the Monk in a first main phase, staying on its
  creature in a second;
- a human declining Heartwood Storyteller's card, keeping or bottoming
  Lurking Predators' Forest, attaching Cori-Steel Cutter or not, and
  picking Ichormoon Gauntlet's shield counter.

The browser drive `scripts/drive-keywords-349-353.mjs` adds two flows:
- the human casts Sol Ring and Ichormoon Gauntlet puts a second shield
  counter on their Hill Giant;
- the human casts their second Sol Ring and attaches Cori-Steel Cutter to
  the Monk it makes.

The full suite passes 15,908 tests plus one expected failure across 909 files.
A fresh four-seat Practice game finishes in 137 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,793 to 2,794 executable
buckets and from 5,513 to 5,514 served rows (Ichormoon Gauntlet); the fixed
top 1,000, the presets and the supplied corpus are unchanged. The top 5,000
goes from 4,318 to 4,324 executable buckets and from 8,701 to 8,710 served
rows.

Not yet served: Secret Arcade's enchantment type for permanents and
permanent spells, Lord of the Nazgûl's protection from Ring-bearers,
Ichormoon Gauntlet's granted loyalty abilities, and The Lord of Pain's
"another target player".

This is the fourth cluster toward 0.74.0. Arbitrary valid Commander deck
support remains in progress.
