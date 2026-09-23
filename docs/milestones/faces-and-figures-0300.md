# 0.30.0 — Faces and Figures

This release adds five more rules families for arbitrary Commander decks:

- library digs;
- the modal spells' second pass;
- transforming double-faced cards;
- effects sized by a count;
- power and toughness that count the board.

It also fixes a set of cards that looked served while the game made the wrong
amount. Running copies of 0.29.0 are offered this release by the in-app
updater.

## Library digs ([cluster 134](edhrec-digs-134.md))

- Look at or reveal the top cards, take some, and put the rest on the bottom,
  on top, into your hand or into the graveyard: Grisly Salvage, Satyr
  Wayfinder, Malevolent Rumble, Professor Onyx, Wrenn and Seven, Experimental
  Augury, Sleight of Hand, Planar Genesis, Genesis Wave, Gishath, Hermit Druid
  and more.
- You answer each pick in a picker that shows only the cards it may take. An
  engine seat picks by a plain rule. Battlefield picks enter together.
- Kinnan, Ureni and Weatherlight's look-picks keep their rungs. A Changeling
  counts as every creature type in searches and digs.

## The modal second pass ([cluster 135](edhrec-modal-135.md))

- **Modal triggers:** a trigger whose mode is chosen as it goes on the stack
  resolves as that mode (Kogla and Yidaro, Voracious Hydra, Atsushi, Aether
  Channeler, Gala Greeters).
- **Spell modes:**
  - Jeska's Will's impulse;
  - Prismari Command's face damage and Treasure;
  - Insatiable Avarice's search and draw;
  - Thirsting Roots' search;
  - Restoration Magic's tiers.
- **A table fix:** a modal trigger no longer asks its mode twice.

## Transforming cards ([cluster 136](edhrec-transform-136.md))

Back faces are now reachable:

- Bloodline Keeper counts its Vampires (Changelings too).
- Westvale Abbey sacrifices five creatures, transforms and untaps.
- Urabrask, Sheoldred and Fable of the Mirror-Breaker's third chapter are
  exiled and return transformed as new objects.
- Dowsing Dagger transforms after combat damage.
- Kefka makes each opponent sacrifice before it transforms.
- Venat, Matzalantli and the Ojer Temples.

A Temple turned back into its god is caught by the legend rule.

## Counts that size an effect ([cluster 137](edhrec-counts-137.md))

- **"For each", "equal to the number of" and "where X is"** size:
  - tokens (Brass's Bounty, Elven Ambush, Garruk's Wurms, Thalisse);
  - damage and life (Kabira Takedown, Consuming Corruption, Arabella);
  - mill (The Water Crystal);
  - pumps (Basilisk Gate, Tyvar, Olivia's Wrath, Mutilate, Xenagos, Fists of
    Flame);
  - doubled power (Bulk Up, Legion Leadership, Two-Handed Axe, Tifa, Thrakkus).
- **When the count is read:** as the effect applies. Assemble the Legion's new
  counter, The Battle of Bywater's wipe and Fists of Flame's draw are counted.
- **Cards that were wrong before:**
  - "X mana of any one color" now makes X: Sanctum Weaver, Kami of Whispered
    Hopes, Baldur's Gate, Arbor Adherent.
  - Hangarback Walker and Assemble the Legion make a token per counter.
  - Railway Brawler's counters go on the entering creature.
  - Cabal Stronghold makes mana.
  - Descent into Avernus's Treasures are no longer lost.
- **Notes:** the card menu and the model are told "X = 3 now".

## Power and toughness that count ([cluster 138](edhrec-statics-138.md))

- **Counting statics:**
  - Ethereal Armor, Lion Sash and Sage's Reverie;
  - Jarad and Multani;
  - Kor Spiritdancer, which the practice seat now enchants on purpose;
  - Beanstalk Giant, Haughty Djinn, Daxos, Renata and Karn;
  - Bruenor, Heroes' Podium, Toxrill, Mirror Box and Jodah;
  - the Treefolk and Gnome Soldier tokens that count the board.
- **Base power and toughness:** Wrecking Ball Arm, Super State, Aettir and
  Priwen, Maha and Porcelain Gallery.
- **Game bug fixed:** Wrecking Ball Arm made its creature fully unblockable.
  Now only power 3 or more can block it.
- **Legend rule:** Mirror Box and Sakashima switch it off for their
  controller.

## Validation

12,165 passing tests plus one expected failure across 663 files; lint and the
vite build pass with the standing warnings.

The fixed top-1,000 audit reads 976 executable buckets and 1,781/1,825 served
rows:
- Jeska's Will is gained.
- Colossus Hammer's "loses flying" is now honestly partial.

The presets are unchanged, and the supplied corpus reads 293/310 and 532/586.
The live top 3,000 reads 2,363/3,000 cards and 4,683/5,935 rows, up from 2,303
and 4,562.

Every new choice was driven in the dev browser through the real controls.
Each cluster also passed:
- an adversarial review, with its defects fixed with tests;
- a fresh four-seat Practice pod with zero stalls or validator refusals.
