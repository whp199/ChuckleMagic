# EDHREC cluster 303 — Cost reductions

The cost modifiers were served for a family of shapes (clusters 157, 180,
232); these were dead:
- self-reductions with a condition: Mortality Spear ("if you gained life
  this turn"), Winged Words ("if you control a creature with flying"),
  Wizard's Retort ("if you control a Wizard"), Grim Reaper's Sprint
  ("Morbid — … if a creature died this turn"), Hour of Revelation ("if there
  are ten or more nonland permanents on the battlefield"), Ghostfire Slice
  ("if an opponent controls a multicolored permanent") and Drag to the Roots
  ("Delirium — … as long as there are four or more card types among cards
  in your graveyard");
- counted self-reductions: Scion of Draco ("Domain — … for each basic land
  type among lands you control"), The Magic Mirror ("for each instant and
  sorcery card in your graveyard"), Earthquake Dragon ("the total mana
  value of Dragons you control") and Shadow of Mortality ("where X is the
  difference" from the starting life total);
- static discounts: Warden of Evos Isle and Watcher of the Spheres
  ("Creature spells with flying you cast cost {1} less"), Fortune Teller's
  Talent, Savvy Trader and Sage of the Beyond ("Spells you cast from
  anywhere other than your hand"), Alisaie Leveilleur ("The second spell
  you cast each turn") and Artificer Class ("The first artifact spell you
  cast each turn");
- activation discounts: Heartstone ("Activated abilities of creatures",
  every player's) and Zirda, the Dawnwaker ("Abilities you activate that
  aren't mana abilities"), neither below one mana.

**Reads.** Each discount is read as the cost is paid, on the board and the
turn's records then: life gained, a creature died, the spells cast so far.
An ability word before the sentence is a label. A spell "from anywhere
other than your hand" is one cast from a graveyard, from exile, from the
command zone or from the library. A creature spell "with flying" has the
keyword printed.

**Validation.** 13 focused tests:
- the reads: every line is claimed as the cost modifier it is;
- at three engine seats: each conditional self-reduction with its
  condition met and unmet;
- at three engine seats: the counted self-reductions;
- at three engine seats: the static discounts, for the right spells only
  and the right turn's spell;
- at three engine seats: Heartstone's and Zirda's activation discounts,
  and Winged Words cast for {1}{U}.

The browser drive `scripts/drive-keywords-299-303.mjs` adds two flows:
- the human casts Winged Words for {1}{U} beside Serra Angel and draws two;
- after an Ornithopter, the human's Hill Giant costs {2} less beside
  Alisaie Leveilleur: {1}{R}.

The full suite passes 14,918 tests plus one expected failure across 860 files.
A fresh four-seat Practice game finishes in 149 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,122 to 4,134
executable buckets and from 8,334 to 8,344 served rows. A supported
self-reduction is a casting property rather than an ability row, so the
top 5,000 now counts 10,109 rows instead of 10,119.

Not yet served: the target-dependent discounts (Killian, Ink Duelist; Price
of Fame; Not of This World), the colored ones (Morophon, the Defilers,
Eluge), Thryx's "and can't be countered", Chandra's Incinerator's noncombat
damage count, and the costs paid by exiling or sacrificing (March of
Swirling Mist, Rottenmouth Viper).

This is the fifth cluster toward 0.64.0. Arbitrary valid Commander deck
support remains in progress.
