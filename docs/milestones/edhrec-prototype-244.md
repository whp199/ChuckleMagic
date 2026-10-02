# EDHREC cluster 244 — prototype

Nineteen Commander-legal artifact creatures print a prototype: "Prototype
{1}{W}{W} — 3/3 (You may cast this spell with different mana cost, color,
and size. It keeps its abilities and types.)" The line was not read, so
Steel Seraph, Combat Thresher, Boulderbranch Golem and the rest could only
be cast for their full cost.

- **The choice.** A card with a prototype asks at cast, like warp and
  dash, when the prototype cost can be paid: "Prototype {1}{W}{W}" or the
  full cost. Model seats name it with `prototyped: true` on the cast, and
  the practice AI casts it prototyped when it cannot pay the full cost.
- **The prototyped spell and permanent** have the prototype's mana cost,
  the color of that cost, its mana value and its power and toughness
  (CR 702.160). Steel Seraph cast for {1}{W}{W} is a white 3/3 with mana
  value 3, and Boulderbranch Golem's entry life gain reads the smaller
  power.
- **Everywhere else it is the printed card.** A prototyped permanent that
  leaves the battlefield, or a prototyped spell that is countered, is the
  colorless {6} 5/4 again in its new zone. The restore runs with the other
  face restores (bestow, face-down, reconfigure), so every zone change
  sees it.

**Validation.** 7 focused tests:
- the prototype read and the swap both ways;
- Steel Seraph prototyped at three engine seats, and its return to the
  printed card in the graveyard;
- Boulderbranch Golem's life gain at both sizes;
- a countered prototyped spell;
- the practice AI's choice between the two costs.

The browser drive casts Steel Seraph from the cast dialog by its
"Prototype {1}{W}{W}" button, and it enters as a white 3/3. The full suite
passes 14,078 tests plus one expected failure across 801 files. A fresh
four-seat Practice game finishes in 82 seconds with zero stalls or
validator refusals.

Coverage has no regressions; these cards rank below the audited top 3,000.
Measured on the 19 cards, 8 execute, as before: the prototype lines now
read as casting costs, so they leave the row count, and the served rows
went from 18 of 45 to 19 of 27.

Not yet served, the cards' other sentences:
- Steel Seraph's choice of flying, vigilance or lifelink;
- Skitterbeam Battalion's and Woodcaller Automaton's "if you cast it"
  entries;
- Hulking Metamorph's copy entry;
- Phyrexian Fleshgorger's ward of life equal to its power;
- Rootwire Amalgam's token sized by its power;
- Arcane Proxy's copy cast;
- Iron-Craw Crusher's attack pump.

This is the first cluster toward 0.53.0. Arbitrary valid Commander deck
support remains in progress.
