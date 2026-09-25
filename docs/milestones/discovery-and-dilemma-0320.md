# 0.32.0 — Discovery and Dilemma

This release adds five more rules families for arbitrary Commander decks:

- triggers with an intervening "if";
- discover, and cascade granted by other permanents;
- abilities that count their own resolutions each turn;
- the punishers, and the Courts' "if you're the monarch";
- statics that hold "as long as" something is true.

Running copies of 0.31.0 are offered this release by the in-app updater.

## Intervening conditions ([cluster 144](edhrec-conditions-144.md))

- A trigger whose condition is false does not trigger at all, and one whose
  condition stopped holding does nothing: The Gaffer, Resplendent Angel,
  Felidar Sovereign, Queen Marchesa, Kederekt Parasite, Runaway Steam-Kin,
  Angel of Destiny, Ghirapur Orrery, Oversold Cemetery and more.
- The conditions read the turn's tallies (life gained or lost, tokens made,
  attacks), your life against your starting life total, cards in hand, the
  monarch, and the counters on the source.
- **Cards that were wrong before:** Roiling Vortex dealt 5 damage for every
  spell, Grab the Prize and Reckless Handling ignored what was discarded, and
  Runaway Steam-Kin stacked a trigger that did nothing.

## Discover and granted cascade ([cluster 145](edhrec-discover-145.md))

- Discover N: Chimil, Trumpeting Carnosaur, Hit the Mother Lode and its
  Treasures, Monstrous Vortex, Pantlaza (once a turn, a "may" the human is
  asked), Quintorius Kand's −3 and Buried Treasure. The human casts the card
  free or puts it into their hand; the practice seat casts it when it can.
- Imoti and Zhulodok give your big spells cascade.
- **Triggers that fired wrongly:** Up the Beanstalk and the Unsealings read
  their spell's mana value or power ("4, 5, or 6") correctly.

## The Nth time ([cluster 146](edhrec-nth-146.md))

- "If this is the second time this ability has resolved this turn": Rumor
  Gatherer, Tannuk, Scythecat Cub, Nissa, Resurgent Animist, Ashling, Flame
  Dancer and Sephiroth, Fabled SOLDIER. The count is the permanent's, and
  survives it leaving while its triggers wait.
- The rummage ("discard a card, then draw a card"): the human picks the
  discard before drawing. Damage to "each opponent and each creature they
  control". Mana kept as steps end: Ashling, Leyline Tyrant, Electro,
  Upwelling, Kruphix.
- **Fixed:** mana made in the upkeep no longer survives into the draw step.

## The punishers and the Courts ([cluster 147](edhrec-punisher-147.md))

- A player loses life, or takes damage, unless they sacrifice a permanent or
  discard: Torment of Hailfire, Painful Quandary, Tergrid's Lantern,
  Rottenmouth Viper, Mogis, Torment of Scarabs, Court of Ambition. Each player
  chooses in turn order; the human is asked the option and then the card.
- "If you're the monarch, … instead": Court of Grace and Court of Ambition.

## As long as ([cluster 148](edhrec-conditional-148.md))

- Statics that hold only while their condition does: Bloodghast, Serra
  Ascendant, Dragon's Rage Channeler (which must then attack), Righteous
  Valkyrie, Thunderfoot Baloth, Fecund Greenshell, Tendershoot Dryad,
  Illustrious Wanderglyph, Jetmir, Elvish Reclaimer, Angel of Vitality,
  Paradise Druid, Primordial Hydra, Shimmer Dragon and Syr Ginger.
- The card preview says what a static gives a creature now ("Has now:
  flying") and when it must attack; the model seats are told the same.
- **Fixed:** a creature that must attack (goaded, Toski, the Channeler)
  stayed home when an AI seat held its creatures back, or when the human
  skipped to the end step; it now attacks. It also no longer pays
  Propaganda's tax to do so. A split card in a graveyard counts both halves'
  types for delirium.

## Validation

12,450 passing tests plus one expected failure across 673 files. The fixed
top 1,000 reads 979/1,000 and 1,785/1,825 (977/1,000 and 1,783/1,825 at
0.31.0: Chimil and Torment of Hailfire). The live top 3,000 reads
2,442/3,000 and 4,821/5,933 (2,408/3,000 and 4,763/5,935 at 0.31.0). The
supplied corpus is unchanged (294/310, 538/586); the Planar Portal preset
gains Wild-Magic Sorcerer. Each cluster was driven through the table,
reviewed, and played in four-seat Practice pods before and after its review
fixes.
