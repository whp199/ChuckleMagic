# EDHREC cluster 399 — Combat damage payoffs

What "whenever one or more creatures you control deal combat damage to a
player" pays out:
- Quartzwood Crasher: "Whenever one or more creatures you control with
  trample deal combat damage to a player, create an X/X green Dinosaur Beast
  creature token with trample, where X is the amount of damage those
  creatures dealt to that player.";
- Broodcaller Scourge: "Whenever one or more Dragons you control deal combat
  damage to a player, you may put a permanent card with mana value less than
  or equal to that damage from your hand onto the battlefield.";
- Orochi Soul-Reaver: "Whenever one or more creatures you control deal combat
  damage to a player, create a Treasure token and manifest the top card of
  that player's library.";
- Rev, Tithe Extractor: "Whenever one or more creatures you control deal
  combat damage to a player, create a Treasure token, then look at the top
  card of that player's library and exile it face down. You may cast that
  card for as long as it remains exiled.".

**Reads.** A combat damage batch now carries how much each attacker dealt
and its combat keywords, so "one or more creatures you control with trample"
fires only for a trampler, and "that damage" or "the amount of damage those
creatures dealt" is the damage of the attackers the trigger names. A put from
hand can be capped by that damage. A player's top card can be manifested
under another player's control. A damaged player's top card can stay
castable for as long as it remains exiled (exiled face up: the engine has no
face-down exile).

**Validation.** 12 focused tests at three engine seats:
- Quartzwood Crasher and a Grizzly Bears connecting for 8, and a 6/6
  Dinosaur Beast for the Crasher's 6; no token when only the Bears connect;
- Broodcaller Scourge's 5 putting a Hill Giant but not a Colossal Dreadmaw;
- Orochi Soul-Reaver making a Treasure and manifesting the damaged player's
  Hill Giant;
- Rev, Tithe Extractor making a Treasure and exiling the damaged player's
  Lightning Bolt with a cast permission that never expires.

The browser drive `scripts/drive-keywords-399-408.mjs` (scenario
`keywords-399-408`) adds two flows:
- the human's attacking Quartzwood Crasher making a 6/6 Dinosaur Beast;
- the human's attacking Broodcaller Scourge putting their Hill Giant onto the
  battlefield.

The full suite passes 16,826 tests plus one expected failure across 956 files.
A fresh four-seat Practice game finishes in 75 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,813 to 2,814 executable
buckets and from 5,558 to 5,560 served rows (Quartzwood Crasher and Rev, Tithe
Extractor); the fixed top 1,000, the presets and the supplied corpus are
unchanged. The top 5,000 goes from 4,470 to 4,472 executable buckets and from
9,033 to 9,037 served rows.

Not yet served: Parapet Thrasher's "to an opponent" modes, Kastral's put from
hand or graveyard, and the defender's side ("deal combat damage to you",
Norn's Decree, Witch-king of Angmar).

This is the first of ten clusters toward 0.81.0. Arbitrary valid Commander
deck support remains in progress.
